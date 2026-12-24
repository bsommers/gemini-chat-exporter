import type { ChatData, Citation, ImageAsset, Turn } from './types';
import { scrapeCode } from './scrapers/codeScraper';
import { scrapeMath } from './scrapers/mathScraper';
import { scrapeImages } from './scrapers/imageScraper';

const TURN_SELECTOR = '[data-scope-id="turn"]';
const AIMC_SELECTOR = '[data-subtree="aimc"]';
const MAIN_COL_SELECTOR = '[data-container-id="main-col"]';
const ACTION_BAR_SELECTOR = '[data-xid="Gd7Hsc"]';
const FEEDBACK_BUTTON_SELECTOR =
  'button[aria-label="Good response"], [role="button"][aria-label="Good response"]';
const BLOCK_DESCENDANT_SELECTOR =
  'div, p, ul, ol, li, table, pre, blockquote, hr, h1, h2, h3, h4, h5, h6';

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getElementText(el: Element): string {
  return (el as HTMLElement).innerText || el.textContent || '';
}

function isInsideAimc(el: Element, root: Element): boolean {
  const aimc = el.closest(AIMC_SELECTOR);
  return aimc !== null && root.contains(aimc);
}

/**
 * Returns true when an active or shared Google Search AI Mode thread is
 * present in the DOM. Returns false on google.com/webhp and standard SERPs.
 */
export function hasAiModeConversation(doc: Document = document): boolean {
  return Boolean(doc.querySelector(`${TURN_SELECTOR}, ${AIMC_SELECTOR}`));
}

function extractFirstUserQueryText(doc: Document): string | null {
  const turns = Array.from(doc.querySelectorAll(TURN_SELECTOR));
  for (const turn of turns) {
    const text = extractUserTextFromTurn(turn);
    if (text) return text;
  }
  return null;
}

/**
 * Resolves the conversation title for an AI Mode session.
 * Returns null if no AI Mode conversation is open on the page.
 */
export function getAiModeTitle(doc: Document = document): string | null {
  if (!hasAiModeConversation(doc)) return null;

  const h1s = Array.from(doc.querySelectorAll('[role="main"] h1'));
  for (const h1 of h1s) {
    const match = (h1.textContent || '').trim().match(/^AI Mode Conversation:\s*(.+)$/i);
    if (match?.[1]?.trim()) {
      return match[1].trim();
    }
  }

  const cleanedDocTitle = (doc.title || '').replace(/\s*[-|]\s*Google Search.*$/i, '').trim();
  if (cleanedDocTitle && cleanedDocTitle.toLowerCase() !== 'google') {
    return cleanedDocTitle;
  }

  const firstQuery = extractFirstUserQueryText(doc);
  if (firstQuery) {
    return firstQuery.slice(0, 50);
  }

  return 'Google AI Mode';
}

function extractUserTextFromTurn(turnNode: Element): string {
  const querySpans = Array.from(
    turnNode.querySelectorAll('span[jsname="y5v2y"], span[jsname="eFVkfb"]')
  );
  for (const span of querySpans) {
    if (isInsideAimc(span, turnNode)) continue;
    const text = (span.textContent || '').trim();
    if (text) return text;
  }

  const headings = Array.from(turnNode.querySelectorAll('h2'));
  for (const h2 of headings) {
    if (isInsideAimc(h2, turnNode)) continue;
    const raw = (h2.textContent || '').trim();
    const match = raw.match(/^You said:\s*(.+)$/is);
    if (match?.[1]?.trim()) return match[1].trim();
  }

  return '';
}

export async function scrapeAiModeUserTurn(
  turnNode: Element,
  images: ImageAsset[],
  imageCounter: { value: number }
): Promise<Turn | null> {
  const text = extractUserTextFromTurn(turnNode);

  // Clone the turn node so we can inspect/extract user-uploaded images without
  // mutating the live page or picking up AI response / UI button images.
  const clone = turnNode.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll(`${AIMC_SELECTOR}, button, [role="button"], [aria-hidden="true"]`)
    .forEach((el) => el.remove());
  await scrapeImages(clone, images, imageCounter);

  const imgHtml = Array.from(clone.querySelectorAll('img'))
    .map((img) => img.outerHTML)
    .join('');

  if (!text && !imgHtml) return null;

  const textHtml = text ? `<p>${escapeHtml(text)}</p>` : '';
  return {
    role: 'user',
    text,
    html: `${textHtml}${imgHtml}`
  };
}

function findCardTitle(card: Element, anchor: HTMLAnchorElement, url: string): string {
  const ariaLabel = anchor.getAttribute('aria-label')?.trim();
  if (ariaLabel) return ariaLabel;

  const snippetEl = card.querySelector('[data-crb-snippet-text]');
  const candidates = Array.from(card.querySelectorAll('h1, h2, h3, h4, [role="heading"], span'));
  for (const el of candidates) {
    if (el.children.length > 0) continue;
    if (snippetEl && (el === snippetEl || snippetEl.contains(el))) continue;
    const candidate = (el.textContent || '').trim();
    if (candidate && candidate !== '·') return candidate;
  }

  return url;
}

export function scrapeAiModeCitations(aimcNode: Element, mainCol: Element | null): Citation[] {
  const seenUrls = new Set<string>();
  const citations: Citation[] = [];

  let cards = Array.from(aimcNode.querySelectorAll('[data-src-id]')).filter(
    (el) => !mainCol || !mainCol.contains(el)
  );

  if (cards.length === 0) {
    cards = Array.from(aimcNode.querySelectorAll('li')).filter(
      (li) => (!mainCol || !mainCol.contains(li)) && Boolean(li.querySelector('a[href^="http"]'))
    );
  }

  for (const card of cards) {
    const anchor = card.querySelector<HTMLAnchorElement>('a[href]');
    if (!anchor) continue;

    const url = anchor.getAttribute('href')?.trim() || '';
    if (!/^https?:\/\//i.test(url) || seenUrls.has(url)) continue;

    seenUrls.add(url);
    const title = findCardTitle(card, anchor, url);
    const snippet = card.querySelector('[data-crb-snippet-text]')?.textContent?.trim() || '';

    citations.push({
      index: String(citations.length + 1),
      title,
      url,
      snippet
    });
  }

  return citations;
}

function removeFeedbackFooter(clone: HTMLElement): void {
  clone.querySelectorAll(ACTION_BAR_SELECTOR).forEach((el) => el.remove());

  // Belt-and-suspenders fallback in case data-xid changes across Google pushes.
  const feedbackButtons = Array.from(clone.querySelectorAll(FEEDBACK_BUTTON_SELECTOR));
  for (const btn of feedbackButtons) {
    if (!clone.contains(btn)) continue;
    let target: HTMLElement = btn as HTMLElement;
    let parent = target.parentElement;
    while (parent && parent !== clone) {
      if (parent.querySelector('ul, ol, table, [role="heading"]')) break;
      target = parent;
      parent = parent.parentElement;
    }
    target.remove();
  }
}

function removeNoiseAndCitations(clone: HTMLElement): void {
  // Remove inline citation pills and copy-ignored UI chrome.
  clone
    .querySelectorAll('span[data-suuid], div[data-suuid], [data-ignore-copy="true"]')
    .forEach((el) => el.remove());

  // Remove <button> elements only — do NOT remove <span role="button"> because
  // Google renders clickable Knowledge Graph entity names inside tables/prose
  // (e.g., "Claude Code") as <span role="button">.
  clone.querySelectorAll('button').forEach((el) => el.remove());

  // Remove decorative/hidden nodes (favicon stacks, spacers, icons).
  clone.querySelectorAll('[aria-hidden="true"]').forEach((el) => el.remove());

  // Remove visually-hidden screen-reader reply heading.
  clone.querySelectorAll('h3').forEach((h3) => {
    if (/^AI Mode reply for\b/i.test((h3.textContent || '').trim())) {
      h3.remove();
    }
  });
}

function cleanHighlights(clone: HTMLElement): void {
  clone.querySelectorAll('[data-skip-highlighting]').forEach((el) => {
    if (/^\[Highlight (start|end)\]$/i.test((el.textContent || '').trim())) {
      el.remove();
    }
  });

  clone.querySelectorAll('span').forEach((span) => {
    if (span.children.length === 0 && /^\[Highlight (start|end)\]$/i.test((span.textContent || '').trim())) {
      span.remove();
    }
  });

  // Unwrap <mark> elements so highlighted text stays inline without extra markup.
  const marks = Array.from(clone.querySelectorAll('mark'));
  for (const mark of marks) {
    const parent = mark.parentNode;
    if (!parent) continue;
    while (mark.firstChild) {
      parent.insertBefore(mark.firstChild, mark);
    }
    parent.removeChild(mark);
  }
}

function convertAriaHeadings(clone: HTMLElement): void {
  const headings = Array.from(clone.querySelectorAll('[role="heading"]'));
  for (const el of headings) {
    const parsedLevel = Number.parseInt(el.getAttribute('aria-level') || '', 10);
    const level = Number.isFinite(parsedLevel) ? Math.min(6, Math.max(2, parsedLevel - 1)) : 3;
    const heading = document.createElement(`h${level}`);
    while (el.firstChild) {
      heading.appendChild(el.firstChild);
    }
    el.replaceWith(heading);
  }
}

function convertProseDivs(clone: HTMLElement): void {
  const divs = Array.from(clone.querySelectorAll('div')).reverse();
  for (const div of divs) {
    if (div.parentNode === null) continue;
    const hasBlockChild = Boolean(div.querySelector(BLOCK_DESCENDANT_SELECTOR));
    const hasText = Boolean((div.textContent || '').trim());
    const hasMedia = Boolean(div.querySelector('img, hr, table, pre'));

    if (!hasBlockChild && (hasText || div.querySelector('img'))) {
      // Unwrap divs inside table cells / list items so exporters (especially
      // Turndown GFM tables) don't emit blank lines inside a single cell.
      if (div.closest('td, th, li')) {
        const parent = div.parentNode;
        while (div.firstChild) {
          parent.insertBefore(div.firstChild, div);
        }
        parent.removeChild(div);
        continue;
      }
      const p = document.createElement('p');
      while (div.firstChild) {
        p.appendChild(div.firstChild);
      }
      div.replaceWith(p);
    } else if (!hasText && !hasMedia) {
      div.remove();
    }
  }
}

function collapseNestedFormatting(clone: HTMLElement): void {
  for (const tag of ['strong', 'b', 'em', 'i'] as const) {
    const els = Array.from(clone.querySelectorAll(tag)).reverse();
    for (const el of els) {
      const parent = el.parentElement;
      if (parent && parent.tagName.toLowerCase() === el.tagName.toLowerCase()) {
        while (el.firstChild) {
          parent.insertBefore(el.firstChild, el);
        }
        el.remove();
      }
    }
  }
}

export async function scrapeAiModeModelTurn(
  aimcNode: Element,
  images: ImageAsset[],
  imageCounter: { value: number }
): Promise<Turn | null> {
  const mainCol = aimcNode.querySelector(MAIN_COL_SELECTOR) || aimcNode;
  const clone = mainCol.cloneNode(true) as HTMLElement;

  removeFeedbackFooter(clone);
  removeNoiseAndCitations(clone);
  cleanHighlights(clone);
  convertAriaHeadings(clone);
  convertProseDivs(clone);
  collapseNestedFormatting(clone);

  scrapeCode(mainCol, clone);
  scrapeMath(clone);
  await scrapeImages(clone, images, imageCounter);

  const html = clone.innerHTML.trim();
  const temp = document.createElement('div');
  temp.innerHTML = html;
  const text = getElementText(temp).trim();
  const citations = scrapeAiModeCitations(aimcNode, mainCol);

  if (!text && !html) return null;

  const turn: Turn = { role: 'model', html, text };
  if (citations.length > 0) turn.citations = citations;
  return turn;
}

export async function extractAiModeChat(doc: Document = document): Promise<ChatData> {
  const title = getAiModeTitle(doc) || 'Google AI Mode';
  const images: ImageAsset[] = [];
  const imageCounter = { value: 0 };
  const turns: Turn[] = [];

  const turnNodes = Array.from(doc.querySelectorAll(TURN_SELECTOR));

  if (turnNodes.length === 0) {
    const aimcNodes = Array.from(doc.querySelectorAll(AIMC_SELECTOR));
    if (aimcNodes.length === 0) {
      return { title, source: 'ai-mode', turns: [], images: [] };
    }
    for (const aimc of aimcNodes) {
      try {
        const modelTurn = await scrapeAiModeModelTurn(aimc, images, imageCounter);
        if (modelTurn) turns.push(modelTurn);
      } catch {
        // Skip malformed turn without aborting extraction.
      }
    }
    return { title, source: 'ai-mode', turns, images };
  }

  for (const turnNode of turnNodes) {
    try {
      const userTurn = await scrapeAiModeUserTurn(turnNode, images, imageCounter);
      if (userTurn) turns.push(userTurn);
    } catch {
      // Skip malformed user turn without aborting the rest of the thread.
    }

    const aimcNode = turnNode.querySelector(AIMC_SELECTOR);
    if (aimcNode) {
      try {
        const modelTurn = await scrapeAiModeModelTurn(aimcNode, images, imageCounter);
        if (modelTurn) turns.push(modelTurn);
      } catch {
        // Skip malformed model turn without aborting the rest of the thread.
      }
    }
  }

  return { title, source: 'ai-mode', turns, images };
}
