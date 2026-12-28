// Service worker entry point.
//
// Most export/download logic lives in the popup (src/popup/popup.ts) because
// the docx/jszip exporters need DOM access that MV3 service workers don't have.
// This worker handles renaming full-size image downloads triggered by Gemini's
// own `...` -> Download menu item, since `downloads.onDeterminingFilename`
// runs reliably in the background context even after the popup closes.

interface PendingFilename {
  stem: string;
  expiresAt: number;
}

interface QueueFilenameMessage {
  action: 'queueDownloadFilename';
  filenameStem: string;
}

const FILENAME_TTL_MS = 30_000;
const GEMINI_DOWNLOAD_HOSTS = ['googleusercontent.com', 'lh3.google.com', 'gemini.google.com'];

const MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'image/bmp': '.bmp'
};

const pendingFilenames: PendingFilename[] = [];

function pruneExpired(now: number): void {
  while (pendingFilenames.length > 0 && pendingFilenames[0]!.expiresAt <= now) {
    pendingFilenames.shift();
  }
}

function isGeminiImageDownload(item: chrome.downloads.DownloadItem): boolean {
  const candidates = [item.url, item.finalUrl].filter(Boolean);
  const fromGeminiHost = candidates.some((url) => {
    try {
      const host = new URL(url).hostname.toLowerCase();
      return GEMINI_DOWNLOAD_HOSTS.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
    } catch {
      return false;
    }
  });
  return fromGeminiHost || Boolean(item.mime?.toLowerCase().startsWith('image/'));
}

function extractExtension(item: chrome.downloads.DownloadItem): string {
  const match = item.filename?.match(/(\.[a-z0-9]{2,5})$/i);
  if (match) return match[1]!.toLowerCase();

  const mime = item.mime?.split(';')[0]?.trim().toLowerCase();
  if (mime && MIME_TO_EXT[mime]) return MIME_TO_EXT[mime]!;

  return '.png';
}

function sanitizeStem(stem: string): string {
  return stem
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

chrome.runtime.onInstalled?.addListener(() => {
  // No first-run setup needed yet.
});

chrome.runtime.onMessage?.addListener((msg: QueueFilenameMessage, _sender, sendResponse) => {
  if (msg?.action === 'queueDownloadFilename' && typeof msg.filenameStem === 'string') {
    const stem = sanitizeStem(msg.filenameStem);
    if (stem) {
      pruneExpired(Date.now());
      pendingFilenames.push({ stem, expiresAt: Date.now() + FILENAME_TTL_MS });
    }
    sendResponse({ ok: true });
    return true;
  }
  return undefined;
});

// `downloads.onDeterminingFilename` is Chrome/Chromium-only; guard for Firefox.
chrome.downloads?.onDeterminingFilename?.addListener((item, suggest) => {
  pruneExpired(Date.now());
  if (pendingFilenames.length > 0 && isGeminiImageDownload(item)) {
    const next = pendingFilenames.shift()!;
    const ext = extractExtension(item);
    suggest({ filename: `${next.stem}${ext}`, conflictAction: 'uniquify' });
    return;
  }
  suggest();
});
