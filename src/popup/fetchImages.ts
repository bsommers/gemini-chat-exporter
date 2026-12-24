import type { ImageAsset } from '../content/types';
import { imageExtensionFromDataUrl } from '../exporters/imageFiles';
import { fetchImageAsDataUrl } from '../shared/imageFetch';

/**
 * Download the images the content script could not. Uploaded and generated
 * images can redirect across Google hosts or use CDNs that block page CORS
 * or credentialed fetches; the popup has permission for those hosts and falls
 * back to `credentials: 'omit'`. Returns how many are still missing.
 */
export async function fetchMissingImages(images: ImageAsset[]): Promise<number> {
  let missing = 0;
  await Promise.all(
    images.map(async (img) => {
      if (img.base64) return;
      const dataUrl = await fetchImageAsDataUrl(img.src, { allowBlob: false, allowHttp: false });
      if (dataUrl) {
        img.base64 = dataUrl;
        img.ext = imageExtensionFromDataUrl(dataUrl) ?? img.ext;
      } else {
        missing++;
      }
    })
  );
  return missing;
}
