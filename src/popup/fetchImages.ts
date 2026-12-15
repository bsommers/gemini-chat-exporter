import type { ImageAsset } from '../content/types';

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * Download the images the content script could not. Uploaded images redirect
 * between Google hosts, which the page's cross-origin rules block; the popup
 * has permission for those hosts. Returns how many are still missing.
 */
export async function fetchMissingImages(images: ImageAsset[]): Promise<number> {
  let missing = 0;
  await Promise.all(
    images.map(async (img) => {
      if (img.base64) return;
      try {
        if (!img.src.startsWith('https:')) throw new Error('not downloadable');
        const resp = await fetch(img.src, { credentials: 'include' });
        const blob = await resp.blob();
        // A sign-in page comes back as a successful HTML response.
        if (!resp.ok || !blob.type.startsWith('image/')) throw new Error('not an image');
        img.base64 = await toDataUrl(blob);
      } catch {
        missing++;
      }
    })
  );
  return missing;
}
