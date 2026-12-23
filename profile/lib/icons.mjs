import * as si from 'simple-icons';

const bySlug = new Map(Object.values(si).filter((x) => x && x.slug && x.path).map((x) => [x.slug, x]));

const LINE = {
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  repo: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4zM5 17a3 3 0 0 1 3-3h11"/>',
  generic: '<rect x="4" y="4" width="16" height="16" rx="3"/>',
};

/** SVG markup for an icon at (x,y) with the given pixel size. Uses simple-icons, else a line icon. */
export function icon({ slug, fallback }, x, y, size, color) {
  const s = size / 24;
  const brand = slug && bySlug.get(slug);
  if (brand) return `<path transform="translate(${x} ${y}) scale(${+s.toFixed(3)})" d="${brand.path}" fill="${color}"/>`;
  const inner = LINE[fallback || slug] || LINE.generic;
  return `<g transform="translate(${x} ${y}) scale(${+s.toFixed(3)})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
}
export const hasBrand = (slug) => !!(slug && bySlug.get(slug));
