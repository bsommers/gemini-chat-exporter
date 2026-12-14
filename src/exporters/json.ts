import type { ChatData } from '../content/types';

/** Structured dump of everything the scraper captured, including image data. */
export function exportJson(chatData: ChatData): string {
  const { title, turns, images } = chatData;
  return JSON.stringify(
    {
      title: title || 'Gemini Chat',
      exportedAt: new Date().toISOString(),
      generator: 'Gemini Chat Exporter',
      version: chrome.runtime.getManifest().version,
      turns,
      images
    },
    null,
    2
  );
}
