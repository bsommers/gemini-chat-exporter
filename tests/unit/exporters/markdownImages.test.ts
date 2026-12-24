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

  it('writes non-base64 data:image/svg+xml URIs and resolves prefixed placeholder URLs', async () => {
    const svgChat: ChatData = {
      title: 'Vector',
      turns: [
        {
          role: 'model',
          text: 'icon',
          html: '<p><img src="chrome-extension://abc/__IMAGE_PLACEHOLDER__image-0" alt="vec" /></p>'
        }
      ],
      images: [
        image(
          'image-0',
          'https://example.com/vec.svg',
          'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3C%2Fsvg%3E'
        )
      ]
    };

    const zip = await JSZip.loadAsync(await blobToBuffer(await exportMarkdownZip(svgChat, 'Vector.md')));
    const md = await zip.file('Vector.md')!.async('string');
    expect(md).toContain('![image-0](images/image-0.svg)');
    const svgContent = await zip.file('images/image-0.svg')!.async('string');
    expect(svgContent).toBe('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  });
});
