import type { ChatSource } from '../content/types';

const GOOGLE_SEARCH_HOST_RE = /^(www\.)?google\.[a-z.]+$/i;

/**
 * Classifies a tab URL as Gemini, Google Search AI Mode, or unsupported.
 * Because Google Search AI Mode lives on google.com/search and webhp (and
 * share.google/aimode/* redirects there), URL matching alone only indicates
 * eligibility; the content script verifies an active AI Mode thread in the DOM.
 */
export function detectPageSource(url: string | undefined): ChatSource | null {
  if (!url) return null;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;

  if (host === 'gemini.google.com') {
    return 'gemini';
  }

  if (host === 'share.google' && path.startsWith('/aimode')) {
    return 'ai-mode';
  }

  if (GOOGLE_SEARCH_HOST_RE.test(host) && (path === '/search' || path === '/webhp' || path === '/')) {
    return 'ai-mode';
  }

  return null;
}
