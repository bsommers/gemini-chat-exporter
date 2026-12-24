import { describe, it, expect, vi, beforeEach } from 'vitest';
import { imgToBase64, scrapeImages } from '../../../src/content/scrapers/imageScraper';
import type { ImageAsset } from '../../../src/content/types';

function mockFetchOk(base64DataUrl: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob(['fake-image-bytes'], { type: 'image/png' })
    })
  );
  // FileReader.readAsDataURL is exercised for real by jsdom's FileReader, but
  // its result depends on the Blob's actual bytes, not `base64DataUrl` - the
  // param is unused; kept for readability at call sites that only care that
  // *some* data URI comes back.
  void base64DataUrl;
}

describe('imgToBase64', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the src unchanged when it is already a data: URI', async () => {
    const img = document.createElement('img');
    img.src = 'data:image/png;base64,AAAA';
    await expect(imgToBase64(img)).resolves.toBe('data:image/png;base64,AAAA');
  });

  it('returns null when fetch fails (non-ok response)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    const img = document.createElement('img');
    img.src = 'https://example.com/photo.png';
    await expect(imgToBase64(img)).resolves.toBeNull();
  });

  it('returns null when fetch throws', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    const img = document.createElement('img');
    img.src = 'https://example.com/photo.png';
    await expect(imgToBase64(img)).resolves.toBeNull();
  });

  it('converts a successful fetch response to a base64 data URI', async () => {
    mockFetchOk('');
    const img = document.createElement('img');
    img.src = 'https://example.com/photo.png';
    const result = await imgToBase64(img);
    expect(result).toMatch(/^data:/);
  });

  it('returns null when fetch returns non-image HTML (e.g. sign-in page)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        blob: async () => new Blob(['<html>sign in</html>'], { type: 'text/html' })
      })
    );
    const img = document.createElement('img');
    img.src = 'https://example.com/photo.png';
    await expect(imgToBase64(img)).resolves.toBeNull();
  });

  it('falls back to credentials: omit when credentials: include fails with CORS', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({
        ok: true,
        blob: async () => new Blob(['fake-webp'], { type: 'image/webp' })
      });
    vi.stubGlobal('fetch', fetchMock);

    const img = document.createElement('img');
    img.src = 'https://cdn.example.com/photo.webp';
    const result = await imgToBase64(img);
    expect(result).toMatch(/^data:image\/webp;base64,/);
    expect(fetchMock).toHaveBeenNthCalledWith(1, 'https://cdn.example.com/photo.webp', {
      credentials: 'include'
    });
    expect(fetchMock).toHaveBeenNthCalledWith(2, 'https://cdn.example.com/photo.webp', {
      credentials: 'omit'
    });
  });

  it('returns empty string unchanged when src is empty', async () => {
    const img = document.createElement('img');
    await expect(imgToBase64(img)).resolves.toBe('');
  });
});

describe('scrapeImages', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    mockFetchOk('');
  });

  it('collects a real content image, assigns a placeholder id, and pushes ImageAsset metadata', async () => {
    const container = document.createElement('div');
    container.innerHTML = '<p>Some text</p><img src="https://example.com/diagram.png" alt="diagram" />';

    const images: ImageAsset[] = [];
    const counter = { value: 0 };
    await scrapeImages(container, images, counter);

    expect(images).toHaveLength(1);
    expect(images[0]!.id).toBe('image-0');
    expect(images[0]!.alt).toBe('diagram');
    expect(images[0]!.base64).toMatch(/^data:/);
    expect(counter.value).toBe(1);

    const img = container.querySelector('img')!;
    expect(img.getAttribute('src')).toBe('__IMAGE_PLACEHOLDER__image-0');
    expect(img.hasAttribute('srcset')).toBe(false);
  });

  it('strips decorative images (small width) instead of collecting them', async () => {
    const container = document.createElement('div');
    container.innerHTML = '<img src="https://example.com/tiny.png" width="16" />';

    const images: ImageAsset[] = [];
    const counter = { value: 0 };
    await scrapeImages(container, images, counter);

    expect(images).toHaveLength(0);
    expect(container.querySelector('img')).toBeNull();
  });

  it.each(['https://cdn.example.com/icon-close.png', 'https://cdn.example.com/user-avatar.png', 'https://lh3.googleusercontent.com/a/avatar123'])(
    'strips decorative images matched by URL pattern: %s',
    async (src) => {
      const container = document.createElement('div');
      container.innerHTML = `<img src="${src}" />`;

      const images: ImageAsset[] = [];
      const counter = { value: 0 };
      await scrapeImages(container, images, counter);

      expect(images).toHaveLength(0);
    }
  );

  it('assigns sequential ids across multiple images sharing one counter', async () => {
    const container = document.createElement('div');
    container.innerHTML =
      '<img src="https://example.com/a.png" /><img src="https://example.com/b.png" />';

    const images: ImageAsset[] = [];
    const counter = { value: 0 };
    await scrapeImages(container, images, counter);

    expect(images.map((i) => i.id)).toEqual(['image-0', 'image-1']);
  });

  it('extracts lazy-loaded data-src and srcset images and derives ext from MIME type', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        blob: async () => new Blob(['fake-webp'], { type: 'image/webp' })
      })
    );

    const container = document.createElement('div');
    container.innerHTML =
      '<img data-src="https://example.com/lazy.webp" alt="lazy" />' +
      '<img srcset="https://example.com/resp-1x.webp 1x, https://example.com/resp-2x.webp 2x" alt="resp" />';

    const images: ImageAsset[] = [];
    const counter = { value: 0 };
    await scrapeImages(container, images, counter);

    expect(images).toHaveLength(2);
    expect(images[0]!.src).toBe('https://example.com/lazy.webp');
    expect(images[0]!.ext).toBe('webp');
    expect(images[1]!.src).toBe('https://example.com/resp-1x.webp');
    expect(images[1]!.ext).toBe('webp');
    expect(container.querySelectorAll('img')[0]!.hasAttribute('data-src')).toBe(false);
    expect(container.querySelectorAll('img')[1]!.hasAttribute('srcset')).toBe(false);
  });

  it('does not throw when a single image fetch fails, and still processes the rest', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url: string) => {
        if (url.includes('broken.png')) throw new Error('boom');
        return { ok: true, blob: async () => new Blob(['x'], { type: 'image/png' }) };
      })
    );

    const container = document.createElement('div');
    container.innerHTML =
      '<img src="https://example.com/broken.png" /><img src="https://example.com/ok.png" />';

    const images: ImageAsset[] = [];
    const counter = { value: 0 };
    await expect(scrapeImages(container, images, counter)).resolves.toBeUndefined();

    expect(images).toHaveLength(2);
    expect(images[0]!.base64).toBeNull();
    expect(images[1]!.base64).toMatch(/^data:/);
  });
});
