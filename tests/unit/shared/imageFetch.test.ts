import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  blobToImageDataUrl,
  detectImageMime,
  fetchImageAsDataUrl
} from '../../../src/shared/imageFetch';

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const GIF_BYTES = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50
]);
const BMP_BYTES = new Uint8Array([0x42, 0x4d, 0x36, 0x00]);
const AVIF_BYTES = new Uint8Array([
  0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66
]);
const SVG_BYTES = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
const XML_SVG_BYTES = new TextEncoder().encode('<?xml version="1.0"?><svg></svg>');
const HTML_BYTES = new TextEncoder().encode('<!DOCTYPE html><html><body>sign in</body></html>');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('detectImageMime', () => {
  it('detects PNG, JPEG, GIF, WebP, BMP, AVIF, and SVG magic bytes', () => {
    expect(detectImageMime(PNG_BYTES)).toBe('image/png');
    expect(detectImageMime(JPEG_BYTES)).toBe('image/jpeg');
    expect(detectImageMime(GIF_BYTES)).toBe('image/gif');
    expect(detectImageMime(WEBP_BYTES)).toBe('image/webp');
    expect(detectImageMime(BMP_BYTES)).toBe('image/bmp');
    expect(detectImageMime(AVIF_BYTES)).toBe('image/avif');
    expect(detectImageMime(SVG_BYTES)).toBe('image/svg+xml');
    expect(detectImageMime(XML_SVG_BYTES)).toBe('image/svg+xml');
  });

  it('rejects HTML and unrecognized bytes', () => {
    expect(detectImageMime(HTML_BYTES)).toBeNull();
    expect(detectImageMime(new Uint8Array([0x01, 0x02, 0x03, 0x04]))).toBeNull();
  });
});

describe('blobToImageDataUrl', () => {
  it('sniffs octet-stream and empty MIME blobs containing valid image bytes', async () => {
    const pngOctet = new Blob([PNG_BYTES], { type: 'application/octet-stream' });
    const webpEmpty = new Blob([WEBP_BYTES], { type: '' });

    expect(await blobToImageDataUrl(pngOctet)).toMatch(/^data:image\/png;base64,/);
    expect(await blobToImageDataUrl(webpEmpty)).toMatch(/^data:image\/webp;base64,/);
  });

  it('rejects empty, HTML, and unrecognized octet-stream blobs', async () => {
    expect(await blobToImageDataUrl(new Blob([], { type: 'image/png' }))).toBeNull();
    expect(await blobToImageDataUrl(new Blob(['<html>'], { type: 'text/html' }))).toBeNull();
    expect(
      await blobToImageDataUrl(new Blob([HTML_BYTES], { type: 'application/octet-stream' }))
    ).toBeNull();
    expect(
      await blobToImageDataUrl(new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'application/octet-stream' }))
    ).toBeNull();
  });
});

describe('fetchImageAsDataUrl', () => {
  it('passes through data:image/ URLs and rejects non-image data: URLs', async () => {
    expect(await fetchImageAsDataUrl('data:image/png;base64,AAAA')).toBe('data:image/png;base64,AAAA');
    expect(await fetchImageAsDataUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
  });

  it('handles blob: URLs only when allowBlob is true', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob([PNG_BYTES], { type: 'image/png' })
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(await fetchImageAsDataUrl('blob:https://gemini.google.com/abc', { allowBlob: false })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    expect(await fetchImageAsDataUrl('blob:https://gemini.google.com/abc', { allowBlob: true })).toMatch(
      /^data:image\/png;base64,/
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns on first pass when credentials: include succeeds without retrying', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob([PNG_BYTES], { type: 'image/png' })
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchImageAsDataUrl('https://lh3.googleusercontent.com/gg/123');
    expect(result).toMatch(/^data:image\/png;base64,/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('https://lh3.googleusercontent.com/gg/123', {
      credentials: 'include'
    });
  });

  it('falls back to credentials: omit when include throws a CORS TypeError', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({
        ok: true,
        blob: async () => new Blob([JPEG_BYTES], { type: 'image/jpeg' })
      });
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchImageAsDataUrl('https://cdn.example.com/pic.jpg');
    expect(result).toMatch(/^data:image\/jpeg;base64,/);
    expect(fetchMock).toHaveBeenNthCalledWith(1, 'https://cdn.example.com/pic.jpg', {
      credentials: 'include'
    });
    expect(fetchMock).toHaveBeenNthCalledWith(2, 'https://cdn.example.com/pic.jpg', {
      credentials: 'omit'
    });
  });

  it('falls back to credentials: omit when include returns non-ok or text/html', async () => {
    const nonOkMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, blob: async () => new Blob() })
      .mockResolvedValueOnce({
        ok: true,
        blob: async () => new Blob([GIF_BYTES], { type: 'image/gif' })
      });
    vi.stubGlobal('fetch', nonOkMock);
    expect(await fetchImageAsDataUrl('https://cdn.example.com/a.gif')).toMatch(/^data:image\/gif;base64,/);
    expect(nonOkMock).toHaveBeenCalledTimes(2);

    const htmlMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        blob: async () => new Blob(['<html>login</html>'], { type: 'text/html' })
      })
      .mockResolvedValueOnce({
        ok: true,
        blob: async () => new Blob([PNG_BYTES], { type: 'image/png' })
      });
    vi.stubGlobal('fetch', htmlMock);
    expect(await fetchImageAsDataUrl('https://cdn.example.com/b.png')).toMatch(/^data:image\/png;base64,/);
    expect(htmlMock).toHaveBeenCalledTimes(2);
  });
});
