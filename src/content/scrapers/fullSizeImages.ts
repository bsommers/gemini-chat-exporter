export interface FullSizeDownloadResult {
  total: number;
  triggered: number;
  failed: number;
  error?: string;
}

export interface FullSizeDownloadOptions {
  menuTimeoutMs?: number;
  pollIntervalMs?: number;
  betweenDownloadsMs?: number;
}

const MENU_HOST_SELECTOR = 'generated-image-overflow-menu';
const MENU_TRIGGER_SELECTOR = 'button[aria-label="More options"], button.mat-mdc-menu-trigger';
const MENU_PANEL_SELECTOR =
  '.cdk-overlay-container .mat-mdc-menu-panel.generated-image-overflow-menu, .cdk-overlay-container .mat-mdc-menu-panel';
const MENU_ITEM_SELECTOR = 'button[role="menuitem"]';
const DOWNLOAD_ICON_SELECTOR = 'gem-icon[fonticonname="download"], mat-icon[fonticon="download"]';
const MAX_FILENAME_STEM_LENGTH = 60;

/**
 * Converts a prompt or alt text into a readable, filesystem-safe filename stem.
 */
export function slugifyPromptToFilename(text: string, maxLength = MAX_FILENAME_STEM_LENGTH): string {
  const cleaned = text
    .replace(/^\s*you\s+said\s*:?\s*/i, '')
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();

  if (!cleaned) return '';
  if (cleaned.length <= maxLength) return cleaned;

  const truncated = cleaned.slice(0, maxLength);
  const lastHyphen = truncated.lastIndexOf('-');
  if (lastHyphen >= Math.floor(maxLength * 0.5)) {
    return truncated.slice(0, lastHyphen).replace(/-+$/g, '');
  }
  return truncated.replace(/-+$/g, '');
}

/**
 * Finds the prompt text from the `user-query` turn that preceded `host`,
 * falling back to the image's `alt` text inside its `.image-container`.
 */
export function findPromptForImageHost(host: HTMLElement): string {
  const modelResponse = host.closest('model-response');
  if (modelResponse) {
    const turns = Array.from(document.querySelectorAll('user-query, model-response'));
    const idx = turns.indexOf(modelResponse);
    for (let i = idx - 1; i >= 0; i--) {
      const turn = turns[i]!;
      if (turn.tagName.toLowerCase() === 'user-query') {
        const queryEl = turn.querySelector('.query-text, [data-query-text]') ?? turn;
        const promptText = queryEl.textContent?.trim();
        if (promptText) return promptText;
      }
    }
  }

  const container = host.closest('.image-container, generated-image, single-image');
  const alt = container?.querySelector('img')?.getAttribute('alt')?.trim();
  if (alt) return alt;

  return 'gemini-image';
}

function buildUniqueFilenameStems(hosts: HTMLElement[]): string[] {
  const baseStems = hosts.map((host) => slugifyPromptToFilename(findPromptForImageHost(host)) || 'gemini-image');
  const counts = new Map<string, number>();
  for (const stem of baseStems) {
    counts.set(stem, (counts.get(stem) ?? 0) + 1);
  }

  const seen = new Map<string, number>();
  return baseStems.map((stem) => {
    if ((counts.get(stem) ?? 0) <= 1) return stem;
    const n = (seen.get(stem) ?? 0) + 1;
    seen.set(stem, n);
    return `${stem}-${n}`;
  });
}

async function queueDownloadFilename(filenameStem: string): Promise<void> {
  try {
    await chrome.runtime?.sendMessage?.({
      action: 'queueDownloadFilename',
      filenameStem
    });
  } catch {
    // Never block the actual download click if filename queueing fails.
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getMenuPanel(): HTMLElement | null {
  return document.querySelector<HTMLElement>(MENU_PANEL_SELECTOR);
}

function findDownloadMenuItem(panel: HTMLElement): HTMLButtonElement | null {
  const items = Array.from(panel.querySelectorAll<HTMLButtonElement>(MENU_ITEM_SELECTOR));
  const byIcon = items.find((item) => item.querySelector(DOWNLOAD_ICON_SELECTOR));
  if (byIcon) return byIcon;

  return (
    items.find((item) => /^download\b/i.test((item.textContent ?? '').trim())) ?? null
  );
}

function dismissOpenMenu(): void {
  const target = document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
}

async function waitForMenuPanel(
  previousPanel: HTMLElement | null,
  timeoutMs: number,
  pollIntervalMs: number
): Promise<HTMLElement | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() <= deadline) {
    const panel = getMenuPanel();
    if (panel && panel !== previousPanel) {
      return panel;
    }
    if (panel && !previousPanel) {
      return panel;
    }
    await delay(pollIntervalMs);
  }
  return getMenuPanel();
}

/**
 * Triggers Gemini's own authenticated full-size image download for every
 * generated image in the active chat by opening its `...` overflow menu and
 * clicking the Download menu item sequentially.
 */
export async function downloadFullSizeImages(
  options: FullSizeDownloadOptions = {}
): Promise<FullSizeDownloadResult> {
  const menuTimeoutMs = options.menuTimeoutMs ?? 2500;
  const pollIntervalMs = options.pollIntervalMs ?? 50;
  const betweenDownloadsMs = options.betweenDownloadsMs ?? 350;

  const hosts = Array.from(document.querySelectorAll<HTMLElement>(MENU_HOST_SELECTOR));
  if (hosts.length === 0) {
    return { total: 0, triggered: 0, failed: 0 };
  }

  const filenameStems = buildUniqueFilenameStems(hosts);
  let triggered = 0;
  let failed = 0;

  for (let i = 0; i < hosts.length; i++) {
    const host = hosts[i]!;
    const trigger = host.querySelector<HTMLButtonElement>(MENU_TRIGGER_SELECTOR);
    if (!trigger) {
      failed++;
      continue;
    }

    const previousPanel = getMenuPanel();
    if (previousPanel) {
      dismissOpenMenu();
      await delay(pollIntervalMs);
    }

    if (typeof host.scrollIntoView === 'function') {
      host.scrollIntoView({ block: 'center' });
    }

    trigger.click();

    const panel = await waitForMenuPanel(previousPanel, menuTimeoutMs, pollIntervalMs);
    if (!panel) {
      failed++;
      continue;
    }

    const downloadItem = findDownloadMenuItem(panel);
    if (!downloadItem) {
      dismissOpenMenu();
      failed++;
      continue;
    }

    await queueDownloadFilename(filenameStems[i]!);
    downloadItem.click();
    triggered++;
    await delay(betweenDownloadsMs);
  }

  return { total: hosts.length, triggered, failed };
}
