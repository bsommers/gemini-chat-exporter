import type { ChatData, ChatSource } from '../content/types';
import { detectPageSource } from '../shared/supportedUrls';
import { exportMarkdown, exportMarkdownZip } from '../exporters/markdown';
import { exportJson } from '../exporters/json';
import { exportDocx } from '../exporters/docx';
import { exportHtmlSingle } from '../exporters/htmlSingle';
import { exportHtmlLinked } from '../exporters/htmlLinked';
import { fetchMissingImages } from './fetchImages';
import type { FullSizeDownloadResult } from '../content/scrapers/fullSizeImages';

const statusEl = document.getElementById('status')!;
const chatTitleEl = document.getElementById('chatTitle')!;

export function showStatus(msg: string, type: 'info' | 'error' | 'success' | 'loading' = 'info'): void {
  statusEl.textContent = msg;
  statusEl.className = `status ${type}`;
}

export function setButtonsDisabled(disabled: boolean): void {
  document.querySelectorAll<HTMLButtonElement>('.export-btn').forEach((b) => (b.disabled = disabled));
}

/**
 * Builds a filesystem-safe filename stem from a chat title: strips
 * anything but word chars/whitespace/hyphens, collapses whitespace to
 * single hyphens, and caps length so exports never fail on odd titles.
 */
export function buildSafeFilename(title: string, source?: ChatSource): string {
  const fallback = source === 'ai-mode' ? 'ai-mode-chat' : 'gemini-chat';
  return (
    title
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 60) || fallback
  );
}

export async function getActiveSupportedTab(): Promise<{ tab: chrome.tabs.Tab; source: ChatSource } | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return null;
  const source = detectPageSource(tab.url);
  if (!source) return null;
  return { tab, source };
}

export async function getActiveGeminiTab(): Promise<chrome.tabs.Tab | null> {
  return (await getActiveSupportedTab())?.tab ?? null;
}

/**
 * Ensure the content script is running in the given tab.
 * If the tab was already open when the extension was installed,
 * chrome.tabs.sendMessage throws "Receiving end does not exist".
 * We catch that and inject the script programmatically, then retry.
 */
export async function sendMessageWithInject<T>(tabId: number, message: unknown): Promise<T> {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch (err) {
    const errMessage = err instanceof Error ? err.message : String(err);
    if (
      !errMessage.includes('Receiving end does not exist') &&
      !errMessage.includes('Could not establish connection')
    ) {
      throw err;
    }
    // Inject content script on demand
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js']
    });
    // Small delay to let script initialise
    await new Promise((r) => setTimeout(r, 300));
    return await chrome.tabs.sendMessage(tabId, message);
  }
}

export async function init(): Promise<void> {
  const supported = await getActiveSupportedTab();
  if (!supported) {
    chatTitleEl.textContent = 'Not on Gemini or Google AI Mode – open a chat first';
    setButtonsDisabled(true);
    return;
  }

  const { tab, source } = supported;
  try {
    const result = await sendMessageWithInject<{
      title?: string | null;
      source?: ChatSource;
      hasChat?: boolean;
    }>(tab.id!, { action: 'getTitle' });
    if (result?.hasChat === false) {
      chatTitleEl.textContent = 'No AI Mode conversation open on this page';
      setButtonsDisabled(true);
      return;
    }
    if (result?.title) {
      chatTitleEl.textContent = result.title;
    } else {
      chatTitleEl.textContent =
        source === 'ai-mode' ? 'Google AI Mode detected' : 'Gemini chat detected';
    }
  } catch {
    chatTitleEl.textContent =
      source === 'ai-mode'
        ? 'Open a Google AI Mode chat to export'
        : 'Open a Gemini chat to export';
  }
}

export async function handleExportClick(format: string | undefined): Promise<void> {
  const supported = await getActiveSupportedTab();
  if (!supported) {
    showStatus('Please open a Gemini or Google AI Mode tab first.', 'error');
    return;
  }

  const { tab, source } = supported;

  if (format === 'download_images') {
    showStatus('Triggering full-size image downloads…', 'loading');
    setButtonsDisabled(true);
    try {
      const result = await sendMessageWithInject<FullSizeDownloadResult>(tab.id!, {
        action: 'downloadFullSizeImages'
      });
      if (result?.error) {
        showStatus(`Error: ${result.error}`, 'error');
        return;
      }
      if (!result || result.total === 0) {
        showStatus('No generated image … menus found on this page.', 'info');
        return;
      }
      if (result.failed > 0) {
        showStatus(
          `Started ${result.triggered}/${result.total} image download${result.total === 1 ? '' : 's'} (${result.failed} failed).`,
          result.triggered > 0 ? 'info' : 'error'
        );
        return;
      }
      showStatus(
        `✓ Started ${result.triggered} full-size image download${result.triggered === 1 ? '' : 's'}.`,
        'success'
      );
    } catch (err) {
      console.error('Full-size image download error:', err);
      const message = err instanceof Error ? err.message : String(err);
      showStatus(`Error: ${message}`, 'error');
    } finally {
      setButtonsDisabled(false);
    }
    return;
  }

  showStatus('Extracting chat content…', 'loading');
  setButtonsDisabled(true);

  try {
    const chatData = await sendMessageWithInject<ChatData>(tab.id!, { action: 'extractChat' });

    if (!chatData || !chatData.turns || chatData.turns.length === 0) {
      showStatus('No chat content found. Make sure a conversation is open.', 'error');
      setButtonsDisabled(false);
      return;
    }

    // Copy keeps web links, so it needs no image data.
    const missing = format === 'copy' ? 0 : await fetchMissingImages(chatData.images ?? []);

    showStatus('Generating export…', 'loading');

    const safeName = buildSafeFilename(chatData.title, chatData.source ?? source);

    if (format === 'copy') {
      await navigator.clipboard.writeText(exportMarkdown(chatData));
      showStatus('✓ Copied Markdown to clipboard!', 'success');
      return;
    }

    let filename: string;
    let blob: Blob;

    switch (format) {
      case 'markdown': {
        // Images need files alongside the Markdown, so those chats become a ZIP.
        if (chatData.images.some((img) => img.base64?.startsWith('data:'))) {
          blob = await exportMarkdownZip(chatData, `${safeName}.md`);
          filename = `${safeName}-markdown.zip`;
        } else {
          filename = `${safeName}.md`;
          blob = new Blob([exportMarkdown(chatData)], { type: 'text/markdown' });
        }
        break;
      }
      case 'json': {
        filename = `${safeName}.json`;
        blob = new Blob([exportJson(chatData)], { type: 'application/json' });
        break;
      }
      case 'docx': {
        blob = await exportDocx(chatData);
        filename = `${safeName}.docx`;
        break;
      }
      case 'html_single': {
        const html = exportHtmlSingle(chatData);
        filename = `${safeName}.html`;
        blob = new Blob([html], { type: 'text/html' });
        break;
      }
      case 'html_linked': {
        blob = await exportHtmlLinked(chatData);
        filename = `${safeName}.zip`;
        break;
      }
      default:
        throw new Error(`Unknown format: ${format}`);
    }

    // Trigger download via object URL
    const url = URL.createObjectURL(blob);
    await chrome.downloads.download({ url, filename, saveAs: false });
    // download() resolves when the download starts, not when it finishes;
    // Firefox can fail the download if the URL is revoked straight away.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);

    const note = missing > 0 ? ` (${missing} image${missing === 1 ? '' : 's'} could not be downloaded)` : '';
    showStatus(`✓ Exported as ${filename}${note}`, 'success');
  } catch (err) {
    console.error('Export error:', err);
    const message = err instanceof Error ? err.message : String(err);
    showStatus(`Error: ${message}`, 'error');
  } finally {
    setButtonsDisabled(false);
  }
}

document.querySelectorAll<HTMLButtonElement>('.export-btn').forEach((btn) => {
  btn.addEventListener('click', () => handleExportClick(btn.dataset.format));
});

init();
