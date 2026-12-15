import type { ImageAsset, Turn } from '../content/types';

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg'
};

/** Path of an image inside an export ZIP, named for its real type. */
export function imageFile(img: ImageAsset): string {
  const mime = img.base64?.match(/^data:([^;,]+)/)?.[1] ?? '';
  return `images/${img.id}.${EXTENSIONS[mime] ?? img.ext ?? 'png'}`;
}

/** Ids of the images attached to a turn. */
export function imageIds(turn: Turn): string[] {
  return Array.from(turn.html.matchAll(/__IMAGE_PLACEHOLDER__(image-\d+)/g), (m) => m[1]!);
}
