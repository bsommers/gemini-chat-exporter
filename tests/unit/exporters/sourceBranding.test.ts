import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import type { ChatData } from '../../../src/content/types';
import { exportMarkdown } from '../../../src/exporters/markdown';
import { exportHtmlSingle } from '../../../src/exporters/htmlSingle';
import { exportHtmlLinked } from '../../../src/exporters/htmlLinked';
import { exportJson } from '../../../src/exporters/json';
import { exportDocx } from '../../../src/exporters/docx';
import { blobToBuffer } from '../../helpers/blob';

const aiModeChat: ChatData = {
  title: 'AI Mode Session',
  source: 'ai-mode',
  turns: [
    { role: 'user', text: 'What is a harness?', html: '<p>What is a harness?</p>' },
    { role: 'model', text: 'An execution runtime.', html: '<p>An execution runtime.</p>' }
  ],
  images: []
};

describe('exporter source branding', () => {
  it('labels Google AI Mode exports properly across formats', async () => {
    const md = exportMarkdown(aiModeChat);
    expect(md).toContain('Exported from Google AI Mode');
    expect(md).toContain('## 🤖 Google AI Mode');
    expect(md).not.toContain('Gemini');

    const htmlSingle = exportHtmlSingle(aiModeChat);
    expect(htmlSingle).toContain('✦ Google AI Mode');
    expect(htmlSingle).toContain('<div class="turn-role">Google AI Mode</div>');

    const linkedBlob = await exportHtmlLinked(aiModeChat);
    const linkedZip = await JSZip.loadAsync(await blobToBuffer(linkedBlob));
    const linkedHtml = await linkedZip.file('index.html')!.async('string');
    expect(linkedHtml).toContain('✦ Google AI Mode');
    expect(linkedHtml).toContain('<div class="turn-role">Google AI Mode</div>');

    const json = JSON.parse(exportJson(aiModeChat));
    expect(json.source).toBe('ai-mode');

    const docxBlob = await exportDocx(aiModeChat);
    const docxZip = await JSZip.loadAsync(await blobToBuffer(docxBlob));
    const documentXml = await docxZip.file('word/document.xml')!.async('string');
    expect(documentXml).toContain('Exported from Google AI Mode');
    expect(documentXml).toContain('✦ Google AI Mode');
  });

  it('defaults to Gemini when source is omitted', () => {
    const legacyChat: ChatData = {
      title: 'Legacy Chat',
      turns: [{ role: 'model', text: 'Hi', html: '<p>Hi</p>' }],
      images: []
    };
    const md = exportMarkdown(legacyChat);
    expect(md).toContain('Exported from Gemini');
    expect(md).toContain('## 🤖 Gemini');

    const json = JSON.parse(exportJson(legacyChat));
    expect(json.source).toBe('gemini');
  });
});
