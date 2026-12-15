import type { Attachment, ImageAsset, Turn } from '../types';
import { scrapeImages } from './imageScraper';

function scrapeAttachments(node: Element): Attachment[] {
  try {
    const chips = Array.from(node.querySelectorAll('.file-attachment-chip'));
    return chips
      .map((chip) => {
        const name = chip.querySelector('.file-name')?.textContent?.trim() || chip.textContent?.trim() || '';
        return { name, type: 'file' };
      })
      .filter((a) => a.name);
  } catch {
    return [];
  }
}

/**
 * Extracts a user-query turn: prompt text plus any image/file attachments.
 */
export async function scrapeUserTurn(
  node: Element,
  images: ImageAsset[],
  imageCounter: { value: number }
): Promise<Turn> {
  const queryEl = node.querySelector('.query-text') || node.querySelector('[data-query-text]') || node;

  // Clone so image extraction (which mutates src/removes decorative imgs)
  // doesn't touch the live page.
  const clone = queryEl.cloneNode(true) as HTMLElement;
  // Screen-reader labels ("You said ...") repeat the prompt.
  clone.querySelectorAll('.cdk-visually-hidden, [class*="screen-reader"]').forEach((el) => el.remove());

  // Read the prompt before images are added. Gemini renders one element per line.
  const lines = Array.from(clone.querySelectorAll('.query-text-line'));
  const text = (
    lines.length > 0
      ? lines.map((line) => line.textContent?.trim() ?? '').join('\n')
      : (clone as HTMLElement).innerText || clone.textContent || ''
  ).trim();

  // Uploaded images sit outside `.query-text`, in containers that vary between
  // Gemini releases, so take every other image in the turn.
  if (queryEl !== node) {
    node.querySelectorAll('img').forEach((img) => {
      if (!queryEl.contains(img)) clone.appendChild(img.cloneNode(true));
    });
  }

  await scrapeImages(clone, images, imageCounter);

  const html = clone.innerHTML.trim();
  const attachments = scrapeAttachments(node);

  const turn: Turn = { role: 'user', html, text };
  if (attachments.length > 0) turn.attachments = attachments;
  return turn;
}
