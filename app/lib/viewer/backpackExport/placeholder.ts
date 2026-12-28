/** Stands in for a picture that cannot be read, at the same size. */
export function placeholderImage(width: number, height: number): string {
  const w = width || 400;
  const h = height || 300;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" ` +
    `viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#444"/>` +
    `<path d="M0 0L${w} ${h}M${w} 0L0 ${h}" stroke="#777" stroke-width="2"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
