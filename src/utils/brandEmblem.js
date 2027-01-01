/**
 * Original NHLE Heritage Archway Emblem (48×48 viewBox).
 *
 * Minimal classical pediment & Roman archway silhouette in warm limestone cream on
 * deep heritage slate, traversed by a clean schematic transit line and central station stop.
 */

export const BRAND_EMBLEM_GEOMETRY = {
  viewBox: '0 0 48 48',
  pedimentPath: 'M 10 17.2 L 24 8.2 L 38 17.2 Z',
  archBodyPath: 'M 12 21 H 36 V 37.5 H 30.5 V 29 A 6.5 6.5 0 0 0 17.5 29 V 37.5 H 12 Z',
};

/**
 * Generate standalone SVG inner markup for poster exports, OG images, and static icons.
 */
export function buildBrandEmblemGroupMarkup({ x = 0, y = 0, size = 48 } = {}) {
  const scale = size / 48;
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})">
    <rect x="2" y="2" width="44" height="44" rx="11" fill="#122036" />
    <rect x="3.2" y="3.2" width="41.6" height="41.6" rx="9.8" fill="none" stroke="#FAF8F3" stroke-opacity="0.16" stroke-width="1.2" />
    <path d="${BRAND_EMBLEM_GEOMETRY.pedimentPath}" fill="#FAF8F3" />
    <rect x="9.5" y="18.4" width="29" height="1.9" rx="0.95" fill="#FAF8F3" />
    <path d="${BRAND_EMBLEM_GEOMETRY.archBodyPath}" fill="#FAF8F3" />
    <rect x="9.5" y="38.2" width="29" height="2.2" rx="1.1" fill="#FAF8F3" />
    <line x1="6.5" y1="30.5" x2="41.5" y2="30.5" stroke="#122036" stroke-width="5.2" stroke-linecap="round" />
    <line x1="7" y1="30.5" x2="41" y2="30.5" stroke="#F59E0B" stroke-width="2.9" stroke-linecap="round" />
    <circle cx="24" cy="30.5" r="3.4" fill="#FAF8F3" stroke="#F59E0B" stroke-width="2.2" />
  </g>`;
}
