import type { ImageAsset } from '../types';
import { imageExtensionFromDataUrl } from '../../exporters/imageFiles';
import { fetchImageAsDataUrl } from '../../shared/imageFetch';

function resolveUrl(candidate: string): string {
  try {
    return new URL(candidate, document.baseURI).href;
  } catch {
    return '';
  }
}

function resolveImageSrc(img: HTMLImageElement): string {
  const rawSrc = img.getAttribute('src')?.trim();
  if (rawSrc) return img.src;

  const dataSrc = img.getAttribute('data-src')?.trim();
  if (dataSrc) return resolveUrl(dataSrc);

  const srcset = img.getAttribute('srcset')?.trim();
  if (srcset) {
    const firstCandidate = srcset.split(',')[0]?.trim().split(/\s+/)[0];
    if (firstCandidate) return resolveUrl(firstCandidate);
  }

  return '';
}

function tryCanvasToDataUrl(img: HTMLImageElement): string | null {
  if (!(img.complete && img.naturalWidth > 0 && img.naturalHeight > 0)) {
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

/**
 * Convert an img element's src to a base64 data URI.
 * Returns null if the image can't be fetched (or '' when src is empty).
 */
export async function imgToBase64(img: HTMLImageElement): Promise<string | null> {
  const src = resolveImageSrc(img);
  if (!src) return src;

  const dataUrl = await fetchImageAsDataUrl(src, { allowBlob: true, allowHttp: true });
  if (dataUrl) return dataUrl;

  return tryCanvasToDataUrl(img);
}

function isDecorativeImage(img: HTMLImageElement, src: string): boolean {
  return (
    (img.width > 0 && img.width < 32) ||
    src.includes('icon') ||
    src.includes('avatar') ||
    src.includes('googleusercontent.com/a/')
  );
}

/**
 * Finds real content images within a cloned node, fetches+encodes each as
 * base64, appends an ImageAsset to `images`, and rewrites the clone's img
 * src to a `__IMAGE_PLACEHOLDER__<id>` token so exporters can splice in the
 * final asset later. Decorative images (avatars/icons) are stripped instead.
 */
export async function scrapeImages(
  clone: HTMLElement,
  images: ImageAsset[],
  counter: { value: number }
): Promise<void> {
  const imgEls = Array.from(clone.querySelectorAll('img'));
  for (const img of imgEls) {
    try {
      const src = resolveImageSrc(img);
      if (!src || isDecorativeImage(img, src)) {
        img.remove();
        continue;
      }
      const imageId = `image-${counter.value++}`;
      const base64 = await imgToBase64(img);
      images.push({
        id: imageId,
        src,
        alt: img.alt || '',
        base64: base64 || null,
        ext: imageExtensionFromDataUrl(base64) ?? 'png'
      });
      img.dataset.exportId = imageId;
      img.src = `__IMAGE_PLACEHOLDER__${imageId}`;
      img.removeAttribute('srcset');
      img.removeAttribute('data-src');
    } catch {
      // A single broken image shouldn't abort the whole turn.
    }
  }
}
