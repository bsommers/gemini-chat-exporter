import type { ImageAsset, Turn } from '../content/types';

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
  'image/bmp': 'bmp'
};

/** File extension derived from a `data:image/...` URL, or null if unknown. */
export function imageExtensionFromDataUrl(dataUrl?: string | null): string | null {
  const mime = dataUrl?.match(/^data:([^;,]+)/i)?.[1]?.trim().toLowerCase() ?? '';
  return EXTENSIONS[mime] ?? null;
}

/** Path of an image inside an export ZIP, named for its real type. */
export function imageFile(img: ImageAsset): string {
  return `images/${img.id}.${imageExtensionFromDataUrl(img.base64) ?? img.ext ?? 'png'}`;
}

/** Ids of the images attached to a turn. */
export function imageIds(turn: Turn): string[] {
  return Array.from(turn.html.matchAll(/__IMAGE_PLACEHOLDER__(image-\d+)/g), (m) => m[1]!);
}
