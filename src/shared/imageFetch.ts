/**
 * Detect common image MIME types from leading raw bytes when a CDN responds
 * with a missing or generic (`application/octet-stream`) Content-Type header.
 */
export function detectImageMime(bytes: Uint8Array): string | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  if (
    bytes.length >= 4 &&
    bytes[0] === 0x47 && // G
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x38 // 8
  ) {
    return 'image/gif';
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return 'image/webp';
  }

  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'image/bmp';
  }

  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 && // f
    bytes[5] === 0x74 && // t
    bytes[6] === 0x79 && // y
    bytes[7] === 0x70 && // p
    bytes[8] === 0x61 && // a
    bytes[9] === 0x76 && // v
    bytes[10] === 0x69 && // i
    (bytes[11] === 0x66 || bytes[11] === 0x73) // f or s
  ) {
    return 'image/avif';
  }

  if (bytes.length > 0) {
    const text = new TextDecoder('utf-8', { fatal: false })
      .decode(bytes)
      .replace(/^\uFEFF/, '')
      .trimStart()
      .toLowerCase();
    if (text.startsWith('<html') || text.startsWith('<!doctype html')) {
      return null;
    }
    if (text.startsWith('<svg') || (text.startsWith('<?xml') && text.includes('<svg'))) {
      return 'image/svg+xml';
    }
  }

  return null;
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob as data URL'));
    reader.readAsDataURL(blob);
  });
}

async function readBlobAsArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob bytes'));
    reader.readAsArrayBuffer(blob);
  });
}

/**
 * Validates that a Blob contains image data (by MIME type or leading magic
 * bytes for generic/missing types) and encodes it as a base64 data URI.
 */
export async function blobToImageDataUrl(blob: Blob): Promise<string | null> {
  if (!blob || blob.size === 0) return null;

  const mime = (blob.type || '').split(';')[0]!.trim().toLowerCase();

  if (mime.startsWith('image/')) {
    try {
      return await readBlobAsDataUrl(blob);
    } catch {
      return null;
    }
  }

  if (mime === '' || mime === 'application/octet-stream' || mime === 'binary/octet-stream') {
    try {
      const head = await readBlobAsArrayBuffer(blob.slice(0, 64));
      const detectedMime = detectImageMime(new Uint8Array(head));
      if (!detectedMime) return null;
      return await readBlobAsDataUrl(new Blob([blob], { type: detectedMime }));
    } catch {
      return null;
    }
  }

  return null;
}

async function tryFetchImage(url: string, credentials?: RequestCredentials): Promise<string | null> {
  try {
    const resp = credentials ? await fetch(url, { credentials }) : await fetch(url);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await blobToImageDataUrl(blob);
  } catch {
    return null;
  }
}

export interface FetchImageOptions {
  allowBlob?: boolean;
  allowHttp?: boolean;
}

/**
 * Fetches an image URL and returns a validated `data:image/...` URI, or null.
 *
 * For HTTP(S) URLs, tries `credentials: 'include'` first (required for
 * authenticated Google images), then falls back to `credentials: 'omit'`
 * because the Fetch spec rejects `credentials: 'include'` against CDNs that
 * respond with `Access-Control-Allow-Origin: *` or without
 * `Access-Control-Allow-Credentials: true`.
 */
export async function fetchImageAsDataUrl(
  url: string,
  options: FetchImageOptions = {}
): Promise<string | null> {
  if (!url) return null;

  if (/^data:/i.test(url)) {
    return /^data:image\//i.test(url) ? url : null;
  }

  if (/^blob:/i.test(url)) {
    if (!options.allowBlob) return null;
    return await tryFetchImage(url);
  }

  const isHttps = /^https:/i.test(url);
  const isHttp = /^http:/i.test(url);
  if (!isHttps && !(options.allowHttp && isHttp)) {
    return null;
  }

  const withCredentials = await tryFetchImage(url, 'include');
  if (withCredentials) return withCredentials;

  return await tryFetchImage(url, 'omit');
}
