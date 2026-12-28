export const MAX_SIDE = 1200;
export const MAX_BYTES = 512_000;
export const ACCEPTED_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
];

const QUALITY = 0.85;

/** The size to redraw a picture at, or `null` to keep the file as it is. */
export function shrinkPlan(
  width: number,
  height: number,
  bytes: number,
): { width: number; height: number } | null {
  const longest = Math.max(width, height);
  if (longest <= MAX_SIDE && bytes <= MAX_BYTES) return null;

  const scale = Math.min(1, MAX_SIDE / longest);
  const scaled = (side: number) => Math.max(1, Math.round(side * scale));
  return { width: scaled(width), height: scaled(height) };
}

/** `toDataURL` is the canvas method, which answers PNG for types it lacks. */
export function encodePicture(
  toDataURL: (type: string, quality?: number) => string,
  sourceType: string,
): string {
  const webp = toDataURL('image/webp', QUALITY);
  if (webp.startsWith('data:image/webp')) return webp;
  // PNG keeps transparency
  if (sourceType === 'image/png') return toDataURL('image/png');
  return toDataURL('image/jpeg', QUALITY);
}
