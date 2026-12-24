import JSZip from 'jszip';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';
import type { ChatData, Citation, ImageAsset, Thought } from '../content/types';
import { getSourceLabel } from '../content/types';
import { imageFile, imageIds } from './imageFiles';

function renderThought(thought: Thought): string {
  const header = thought.duration ? `Thinking (${thought.duration})` : 'Thinking';
  const body = thought.text.trim();
  const quoted = [`> [!NOTE] ${header}`, ...body.split('\n').map((line) => `> ${line}`)];
  return quoted.join('\n');
}

function renderCitations(citations: Citation[]): string {
  const lines = ['**Sources:**', ''];
  citations.forEach((c, i) => {
    const label = c.index ?? String(i + 1);
    const suffix = c.snippet ? ` — ${c.snippet}` : '';
    lines.push(`[${label}] [${c.title || c.url}](${c.url})${suffix}`);
  });
  return lines.join('\n');
}

/**
 * Link to an image. With `bundled`, captured images point into the ZIP;
 * otherwise (or if the capture failed) they point at the web address, when
 * there is one that works outside the page.
 */
function imageMarkdown(img: ImageAsset, bundled: boolean): string {
  const alt = (img.alt || img.id).replace(/[\[\]\n]/g, ' ');
  if (bundled && img.base64?.startsWith('data:')) return `![${alt}](${imageFile(img)})`;
  if (/^https?:/.test(img.src)) return `![${alt}](${img.src})`;
  return `*[Image not saved: ${alt}]*`;
}

/** Markdown file plus the images it links to. */
export async function exportMarkdownZip(chatData: ChatData, filename: string): Promise<Blob> {
  const zip = new JSZip();
  zip.file(filename, exportMarkdown(chatData, true));
  for (const img of chatData.images) {
    if (!img.base64?.startsWith('data:')) continue;
    const commaIdx = img.base64.indexOf(',');
    if (commaIdx === -1) continue;
    const meta = img.base64.slice(0, commaIdx);
    const payload = img.base64.slice(commaIdx + 1);
    if (/;base64$/i.test(meta)) {
      zip.file(imageFile(img), payload, { base64: true });
    } else {
      try {
        zip.file(imageFile(img), decodeURIComponent(payload));
      } catch {
        // Skip malformed percent-encoded data URI rather than aborting the ZIP.
      }
    }
  }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

export function exportMarkdown(chatData: ChatData, bundled = false): string {
  const { title, turns, images, source } = chatData;
  const sourceLabel = getSourceLabel(source);
  const lines: string[] = [];

  lines.push(`# ${title}`);
  lines.push('');
  lines.push(`*Exported from ${sourceLabel} on ${new Date().toLocaleString()}*`);
  lines.push('');
  lines.push('---');
  lines.push('');

  const td = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-'
  });
  td.use(gfm);

  // Preserve code blocks
  td.addRule('codeBlock', {
    filter: (node) => node.nodeName === 'PRE' && !!node.querySelector('code'),
    replacement: (_content, node) => {
      const code = (node as HTMLElement).querySelector('code')!;
      const lang = (code.className.match(/language-(\w+)/) || [])[1] || '';
      const text = code.textContent || '';
      return `\n\`\`\`${lang}\n${text}\n\`\`\`\n`;
    }
  });

  // Handle image placeholders. Read the raw `src` attribute rather than the
  // `.src` IDL property - the latter resolves against the parsing document's
  // base URI (e.g. `chrome-extension://<id>/__IMAGE_PLACEHOLDER__image-0`),
  // which would corrupt the extracted placeholder id.
  td.addRule('imagePlaceholder', {
    filter: (node) => node.nodeName === 'IMG' && !!(node as HTMLImageElement).getAttribute('src')?.includes('__IMAGE_PLACEHOLDER__'),
    replacement: (_content, node) => {
      const rawSrc = (node as HTMLImageElement).getAttribute('src') || '';
      const id = rawSrc.match(/__IMAGE_PLACEHOLDER__(image-\d+)/)?.[1] ?? rawSrc.replace('__IMAGE_PLACEHOLDER__', '');
      const imgMeta = images.find((i) => i.id === id);
      return imgMeta ? `\n${imageMarkdown(imgMeta, bundled)}\n` : '';
    }
  });

  for (const turn of turns) {
    if (turn.role === 'user') {
      lines.push(`## 👤 You`);
      lines.push('');
      lines.push(turn.text.trim());
      // turn.text has no images, so add the ones uploaded with this prompt.
      for (const id of imageIds(turn)) {
        const img = images.find((i) => i.id === id);
        if (img) lines.push('', imageMarkdown(img, bundled));
      }
    } else {
      lines.push(`## 🤖 ${sourceLabel}`);
      lines.push('');

      if (turn.thought) {
        lines.push(renderThought(turn.thought));
        lines.push('');
      }

      try {
        const md = td.turndown(turn.html);
        lines.push(md);
      } catch {
        lines.push(turn.text);
      }

      if (turn.citations?.length) {
        lines.push('');
        lines.push(renderCitations(turn.citations));
      }
    }

    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}
