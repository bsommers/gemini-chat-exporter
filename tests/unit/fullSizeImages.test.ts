import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  downloadFullSizeImages,
  findPromptForImageHost,
  slugifyPromptToFilename
} from '../../src/content/scrapers/fullSizeImages';

function createOverlayPanel(options: { includeDownloadIcon?: boolean; includeDownloadLabel?: boolean } = {}) {
  const { includeDownloadIcon = true, includeDownloadLabel = true } = options;
  const overlay = document.createElement('div');
  overlay.className = 'cdk-overlay-container';

  const panel = document.createElement('div');
  panel.className = 'mat-mdc-menu-panel generated-image-overflow-menu';

  const content = document.createElement('div');
  content.className = 'mat-mdc-menu-content';

  const downloadBtn = document.createElement('button');
  downloadBtn.setAttribute('role', 'menuitem');
  downloadBtn.type = 'button';
  downloadBtn.innerHTML = `
    <span class="mat-mdc-menu-item-text">
      ${includeDownloadIcon ? '<gem-icon fonticonname="download"><mat-icon fonticon="download"></mat-icon></gem-icon>' : ''}
      <span class="gem-menu-item-label">${includeDownloadLabel ? ' Download ' : ' Copy '}</span>
    </span>
  `;

  content.appendChild(downloadBtn);
  panel.appendChild(content);
  overlay.appendChild(panel);
  return { overlay, panel, downloadBtn };
}

describe('downloadFullSizeImages', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('returns zero counts when no generated-image-overflow-menu elements exist', async () => {
    const result = await downloadFullSizeImages({ menuTimeoutMs: 20, pollIntervalMs: 5, betweenDownloadsMs: 0 });
    expect(result).toEqual({ total: 0, triggered: 0, failed: 0 });
  });

  it('opens each overflow menu and clicks the Download menuitem', async () => {
    const clickedDownloads: number[] = [];

    document.body.innerHTML = `
      <generated-image-overflow-menu>
        <button class="mat-mdc-menu-trigger" aria-label="More options"></button>
      </generated-image-overflow-menu>
      <generated-image-overflow-menu>
        <button class="mat-mdc-menu-trigger" aria-label="More options"></button>
      </generated-image-overflow-menu>
    `;

    const triggers = document.querySelectorAll<HTMLButtonElement>('button[aria-label="More options"]');
    triggers.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        document.querySelector('.cdk-overlay-container')?.remove();
        const { overlay, downloadBtn } = createOverlayPanel();
        downloadBtn.addEventListener('click', () => {
          clickedDownloads.push(idx);
          overlay.remove();
        });
        document.body.appendChild(overlay);
      });
    });

    const result = await downloadFullSizeImages({ menuTimeoutMs: 200, pollIntervalMs: 5, betweenDownloadsMs: 0 });
    expect(result).toEqual({ total: 2, triggered: 2, failed: 0 });
    expect(clickedDownloads).toEqual([0, 1]);
  });

  it('falls back to matching Download label text if icon attribute is absent', async () => {
    const onDownload = vi.fn();

    document.body.innerHTML = `
      <generated-image-overflow-menu>
        <button class="mat-mdc-menu-trigger"></button>
      </generated-image-overflow-menu>
    `;

    const trigger = document.querySelector<HTMLButtonElement>('button.mat-mdc-menu-trigger')!;
    trigger.addEventListener('click', () => {
      const { overlay, downloadBtn } = createOverlayPanel({ includeDownloadIcon: false, includeDownloadLabel: true });
      downloadBtn.addEventListener('click', () => {
        onDownload();
        overlay.remove();
      });
      document.body.appendChild(overlay);
    });

    const result = await downloadFullSizeImages({ menuTimeoutMs: 100, pollIntervalMs: 5, betweenDownloadsMs: 0 });
    expect(result).toEqual({ total: 1, triggered: 1, failed: 0 });
    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  it('counts failures when trigger is missing or menu lacks Download item', async () => {
    document.body.innerHTML = `
      <generated-image-overflow-menu></generated-image-overflow-menu>
      <generated-image-overflow-menu>
        <button aria-label="More options"></button>
      </generated-image-overflow-menu>
    `;

    const trigger = document.querySelector<HTMLButtonElement>('button[aria-label="More options"]')!;
    trigger.addEventListener('click', () => {
      const { overlay } = createOverlayPanel({ includeDownloadIcon: false, includeDownloadLabel: false });
      document.body.appendChild(overlay);
    });

    const result = await downloadFullSizeImages({ menuTimeoutMs: 100, pollIntervalMs: 5, betweenDownloadsMs: 0 });
    expect(result).toEqual({ total: 2, triggered: 0, failed: 2 });
  });

  it('counts a failure when the menu panel never opens', async () => {
    document.body.innerHTML = `
      <generated-image-overflow-menu>
        <button aria-label="More options"></button>
      </generated-image-overflow-menu>
    `;

    const result = await downloadFullSizeImages({ menuTimeoutMs: 25, pollIntervalMs: 5, betweenDownloadsMs: 0 });
    expect(result).toEqual({ total: 1, triggered: 0, failed: 1 });
  });

  it('queues unique filename stems derived from preceding user-query prompts', async () => {
    const chromeMock = (globalThis as any).chrome;
    chromeMock.runtime.sendMessage.mockResolvedValue({ ok: true });

    document.body.innerHTML = `
      <user-query><div class="query-text">You said Create a gothic library with a witch!</div></user-query>
      <model-response>
        <generated-image-overflow-menu>
          <button class="mat-mdc-menu-trigger" aria-label="More options"></button>
        </generated-image-overflow-menu>
        <generated-image-overflow-menu>
          <button class="mat-mdc-menu-trigger" aria-label="More options"></button>
        </generated-image-overflow-menu>
      </model-response>
    `;

    const triggers = document.querySelectorAll<HTMLButtonElement>('button[aria-label="More options"]');
    triggers.forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelector('.cdk-overlay-container')?.remove();
        const { overlay, downloadBtn } = createOverlayPanel();
        downloadBtn.addEventListener('click', () => overlay.remove());
        document.body.appendChild(overlay);
      });
    });

    const result = await downloadFullSizeImages({ menuTimeoutMs: 200, pollIntervalMs: 5, betweenDownloadsMs: 0 });
    expect(result).toEqual({ total: 2, triggered: 2, failed: 0 });
    expect(chromeMock.runtime.sendMessage).toHaveBeenNthCalledWith(1, {
      action: 'queueDownloadFilename',
      filenameStem: 'create-a-gothic-library-with-a-witch-1'
    });
    expect(chromeMock.runtime.sendMessage).toHaveBeenNthCalledWith(2, {
      action: 'queueDownloadFilename',
      filenameStem: 'create-a-gothic-library-with-a-witch-2'
    });
  });
});

describe('slugifyPromptToFilename', () => {
  it('strips "You said", lowercases, removes punctuation, and truncates at word boundary', () => {
    expect(slugifyPromptToFilename('You said: A cozy cabin, in the snow!')).toBe('a-cozy-cabin-in-the-snow');
    const long = 'a cinematic gameplay screenshot of a massive multi tiered gothic university library interior';
    const slug = slugifyPromptToFilename(long, 40);
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug).not.toMatch(/-$/);
    expect(slug).toBe('a-cinematic-gameplay-screenshot-of-a');
  });
});

describe('findPromptForImageHost', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('falls back to img alt text when no preceding user-query exists', () => {
    document.body.innerHTML = `
      <div class="image-container">
        <img alt="Sunset over snowy peaks" />
        <generated-image-overflow-menu></generated-image-overflow-menu>
      </div>
    `;
    const host = document.querySelector<HTMLElement>('generated-image-overflow-menu')!;
    expect(findPromptForImageHost(host)).toBe('Sunset over snowy peaks');
  });
});
