import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { exportMarkdown, exportMarkdownZip } from '../../../src/exporters/markdown';
import type { ChatData } from '../../../src/content/types';
import { blobToBuffer } from '../../helpers/blob';

const image = (id: string, src: string, base64: string | null) => ({ id, src, alt: id, base64, ext: 'png' });
const chat: ChatData = {
  title: 'Pictures',
  turns: [
    { role: 'user', text: 'look', html: 'look<img src="__IMAGE_PLACEHOLDER__image-0">' },
    { role: 'model', text: 'ok', html: '<p>ok</p><img src="__IMAGE_PLACEHOLDER__image-1">' }
  ],
  images: [
    image('image-0', 'blob:https://gemini.google.com/x', 'data:image/jpeg;base64,AAAA'),
    image('image-1', 'https://example.com/b.png', null)
  ]
};

describe('Markdown image export', () => {
  it('saves captured images, including uploads, beside the Markdown', async () => {
    const zip = await JSZip.loadAsync(await blobToBuffer(await exportMarkdownZip(chat, 'Pictures.md')));
    const md = await zip.file('Pictures.md')!.async('string');
    expect(md).toContain('![image-0](images/image-0.jpg)');
    expect(zip.file('images/image-0.jpg')).not.toBeNull();
    // A failed capture keeps its web address instead of a dead file link.
    expect(md).toContain('![image-1](https://example.com/b.png)');
  });

  it('never links to unsaved files in text-only output', () => {
    const md = exportMarkdown(chat);
    expect(md).not.toContain('](images/');
    expect(md).toContain('[Image not saved: image-0]');
  });
});
