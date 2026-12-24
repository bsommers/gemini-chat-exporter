import type { ChatData } from '../content/types';

/** Structured dump of everything the scraper captured, including image data. */
export function exportJson(chatData: ChatData): string {
  const { title, turns, images, source } = chatData;
  const resolvedSource = source ?? 'gemini';
  const defaultTitle = resolvedSource === 'ai-mode' ? 'Google AI Mode' : 'Gemini Chat';
  return JSON.stringify(
    {
      title: title || defaultTitle,
      source: resolvedSource,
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
