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
});
