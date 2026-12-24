import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchMissingImages } from '../../../src/popup/fetchImages';
import type { ImageAsset } from '../../../src/content/types';

const asset = (src: string): ImageAsset => ({ id: 'image-0', src, alt: '', base64: null, ext: 'png' });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchMissingImages', () => {
  it('fills in an image the page could not download', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(['x'], { type: 'image/webp' }) }));
    const images = [asset('https://lh3.googleusercontent.com/gg/abc')];

    expect(await fetchMissingImages(images)).toBe(0);
    expect(images[0]!.base64).toMatch(/^data:image\/webp;base64,/);
  });

  it('counts a sign-in page as still missing', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(['<html>'], { type: 'text/html' }) }));
    const images = [asset('https://lh3.google.com/rd-gg/abc')];

    expect(await fetchMissingImages(images)).toBe(1);
    expect(images[0]!.base64).toBeNull();
  });

  it('falls back to credentials: omit on CORS failure and updates ext', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('CORS error'))
      .mockResolvedValueOnce({
        ok: true,
        blob: async () => new Blob(['x'], { type: 'image/webp' })
      });
    vi.stubGlobal('fetch', fetchMock);
    const images = [asset('https://cdn.example.com/generated.webp')];

    expect(await fetchMissingImages(images)).toBe(0);
    expect(images[0]!.base64).toMatch(/^data:image\/webp;base64,/);
    expect(images[0]!.ext).toBe('webp');
    expect(fetchMock).toHaveBeenNthCalledWith(1, 'https://cdn.example.com/generated.webp', {
      credentials: 'include'
    });
    expect(fetchMock).toHaveBeenNthCalledWith(2, 'https://cdn.example.com/generated.webp', {
      credentials: 'omit'
    });
  });

  it('accepts application/octet-stream responses with valid PNG magic bytes', async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        blob: async () => new Blob([pngBytes], { type: 'application/octet-stream' })
      })
    );
    const images = [asset('https://contribution.usercontent.google.com/download?id=1')];

    expect(await fetchMissingImages(images)).toBe(0);
    expect(images[0]!.base64).toMatch(/^data:image\/png;base64,/);
    expect(images[0]!.ext).toBe('png');
  });
});
