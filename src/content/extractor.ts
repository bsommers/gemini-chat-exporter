import type { ChatData, ChatSource, ImageAsset, Turn } from './types';
import { scrapeUserTurn } from './scrapers/userTurn';
import { scrapeModelTurn } from './scrapers/modelTurn';
import { loadFullHistory } from './scrapers/loadHistory';
import { detectPageSource } from '../shared/supportedUrls';
import { extractAiModeChat, getAiModeTitle, hasAiModeConversation } from './aiMode';

// Re-exported for callers that imported imgToBase64 from here pre-Milestone 2;
// the real implementation now lives in scrapers/imageScraper.ts.
export { imgToBase64 } from './scrapers/imageScraper';

/**
 * Determine which chat site adapter applies to the current document.
 * Uses document.querySelector (never querySelectorAll) so callers/tests that
 * inspect querySelectorAll on Gemini extraction are unaffected.
 */
export function detectActiveSource(): ChatSource {
  const urlSource = detectPageSource(location.href);
  if (urlSource === 'ai-mode') return 'ai-mode';
  if (urlSource === 'gemini') return 'gemini';

  if (hasAiModeConversation(document) && !document.querySelector('user-query, model-response')) {
    return 'ai-mode';
  }
  return 'gemini';
}

/**
 * Extract a clean text version of a turn's HTML content.
 */
export function htmlToText(html: string): string {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.innerText || div.textContent || '';
}

/**
 * Conversation title, per docs/GEMINI_DOM_SPEC.md section 3.1's priority chain:
 * sidebar title -> top-bar heading -> cleaned document.title -> first user
 * query text as a last resort.
 */
export function getChatTitle(): string {
  if (detectActiveSource() === 'ai-mode') {
    return getAiModeTitle(document) ?? '';
  }

  const sidebarTitle = document
    .querySelector('[data-test-id="conversation-title"], .conversation-title.active')
    ?.textContent?.trim();
  if (sidebarTitle) return sidebarTitle;

  const headerTitle = document.querySelector('header .conversation-title, h1.chat-title')?.textContent?.trim();
  if (headerTitle) return headerTitle;

  const cleanedDocTitle = document.title.replace(/\s*[-|]\s*Gemini.*$/i, '').trim();
  if (cleanedDocTitle) return cleanedDocTitle;

  const firstQuery = document
    .querySelector('user-query .query-text, user-query [data-query-text], user-query')
    ?.textContent?.trim();
  if (firstQuery) return firstQuery.slice(0, 50);

  return 'Gemini Chat';
}

/**
 * Main extraction function - dispatches to AI Mode or walks all Gemini
 * user-query and model-response elements.
 */
export async function extractChat(): Promise<ChatData> {
  if (detectActiveSource() === 'ai-mode') {
    return extractAiModeChat(document);
  }

  await loadFullHistory();
  const title = getChatTitle();

  // Collect all turns in DOM order
  const allTurnNodes = Array.from(document.querySelectorAll('user-query, model-response'));

  if (allTurnNodes.length === 0) {
    return { title, source: 'gemini', turns: [], images: [] };
  }

  const images: ImageAsset[] = [];
  const imageCounter = { value: 0 };
  const turns: Turn[] = [];

  for (const node of allTurnNodes) {
    try {
      const isUser = node.tagName.toLowerCase() === 'user-query';
      const turn = isUser
        ? await scrapeUserTurn(node, images, imageCounter)
        : await scrapeModelTurn(node, images, imageCounter);
      turns.push(turn);
    } catch {
      // A single malformed turn shouldn't abort extraction of the rest of
      // the conversation.
    }
  }

  return { title, source: 'gemini', turns, images };
}
