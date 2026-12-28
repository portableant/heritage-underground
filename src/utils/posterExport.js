/**
 * Poster-Grade Harry Beck SVG & 2× PNG Exporter
 *
 * Wraps the live filtered SVG schematic inside a clean A3/A2-proportioned print poster
 * complete with:
 * - Authentic Harry Beck Title Cartouche with NHLE Roundel emblem
 * - Active dataset, layout mode, and site count subtitle
 * - Crisp North compass indicator
 * - Embedded active Heritage Line & Symbol Key legend
 * - Historic England Open Government Licence v3.0 attribution footer
 */

import { getLineColor } from './colours.js';

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Build a complete, print-ready standalone SVG poster document.
 */
export function buildPosterSvg({
  svgEl,
  layout,
  mode,
  enabledLines,
  sourceLabel,
  stats,
  isDark,
}) {
  if (!svgEl || !layout) return null;

  const b = layout.bounds;
  const mapW = Math.max(960, Math.round(b.maxX - b.minX + 100));
  const mapH = Math.max(680, Math.round(b.maxY - b.minY + 100));

  const headerH = 112;
  const footerH = 128;
  const framePad = 28;
  const totalW = mapW + framePad * 2;
  const totalH = headerH + mapH + footerH + framePad * 2;

  const bg = isDark ? '#0B1220' : '#FAF8F3';
  const cardBg = isDark ? '#121B2E' : '#FFFFFF';
  const border = isDark ? '#27354E' : '#D9D4C8';
  const ink = isDark ? '#F8FAFC' : '#122036';
  const muted = isDark ? '#94A3B8' : '#526075';

  // Clone inner map graphics cleanly
  const clone = svgEl.cloneNode(true);
  clone.removeAttribute('class');
  clone.removeAttribute('id');
  clone.setAttribute('x', String(framePad));
  clone.setAttribute('y', String(framePad + headerH));
  clone.setAttribute('width', String(mapW));
  clone.setAttribute('height', String(mapH));
  clone.setAttribute(
    'viewBox',
    `${(b.minX - 50).toFixed(1)} ${(b.minY - 50).toFixed(1)} ${mapW} ${mapH}`
  );

  const serializer = new XMLSerializer();
  const innerSvg = serializer.serializeToString(clone);

  // Build active legend entries
  const activeLines = layout.lines.filter(
    (l) => enabledLines.has(l.id) && l.stationCount > 0
  );
  const cols = Math.min(4, Math.max(1, activeLines.length));
  const colWidth = Math.floor((mapW - 280) / cols);

  const legendItemsMarkup = activeLines
    .map((line, idx) => {
      const colIdx = idx % cols;
      const rowIdx = Math.floor(idx / cols);
      const x = framePad + 24 + colIdx * colWidth;
      const y = framePad + headerH + mapH + 34 + rowIdx * 24;
      const color = getLineColor(line.id, isDark);
      return `
        <g>
          <rect x="${x}" y="${y - 6}" width="24" height="7" rx="3.5" fill="${color}" />
          <text x="${x + 32}" y="${y + 1}" fill="${ink}" font-size="12" font-weight="700" font-family="ui-sans-serif, system-ui, sans-serif">
            ${escapeXml(line.shortName)} (${line.stationCount})
          </text>
        </g>
      `;
    })
    .join('\n');

  const symX = framePad + mapW - 245;
  const symY = framePad + headerH + mapH + 28;
  const compassX = framePad + mapW - 44;
  const compassY = framePad + 54;

  const markup = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
  <title>NHLE Heritage Underground — ${escapeXml(sourceLabel)}</title>
  <style>
    .station-label-light { paint-order: stroke; stroke: #FAF8F3; stroke-width: 4.5px; stroke-linejoin: round; stroke-linecap: round; }
    .station-label-dark { paint-order: stroke; stroke: #0B1220; stroke-width: 4.5px; stroke-linejoin: round; stroke-linecap: round; }
    text { font-family: "Plus Jakarta Sans", Inter, ui-sans-serif, system-ui, -apple-system, sans-serif; }
    .poster-title { font-family: "Plus Jakarta Sans", Inter, ui-sans-serif, system-ui, sans-serif; letter-spacing: -0.02em; }
  </style>

  <!-- Full-bleed poster paper backdrop -->
  <rect x="0" y="0" width="${totalW}" height="${totalH}" fill="${bg}" />

  <!-- Outer editorial poster frame -->
  <rect x="${framePad}" y="${framePad}" width="${mapW}" height="${headerH + mapH + footerH}" rx="16" fill="none" stroke="${border}" stroke-width="2" />

  <!-- Title Cartouche Header -->
  <rect x="${framePad}" y="${framePad}" width="${mapW}" height="${headerH}" rx="16" fill="${cardBg}" />
  <line x1="${framePad}" y1="${framePad + headerH}" x2="${framePad + mapW}" y2="${framePad + headerH}" stroke="${border}" stroke-width="1.5" />

  <!-- NHLE Roundel Emblem -->
  <g transform="translate(${framePad + 28}, ${framePad + 26})">
    <circle cx="30" cy="30" r="21" fill="none" stroke="#DC241F" stroke-width="8" />
    <rect x="2" y="22.5" width="56" height="15" rx="3.5" fill="#003688" />
    <text x="30" y="33.5" text-anchor="middle" fill="#FFFFFF" font-size="11" font-weight="800" letter-spacing="1.2">NHLE</text>
  </g>

  <!-- Title & Live Stats Subtitle -->
  <text x="${framePad + 104}" y="${framePad + 54}" fill="${ink}" font-size="30" font-weight="700" class="poster-title">
    NHLE Heritage Underground
  </text>
  <text x="${framePad + 104}" y="${framePad + 82}" fill="${muted}" font-size="13.5" font-weight="600">
    ${escapeXml(sourceLabel)} · Grouped ${mode === 'period' ? 'by Historical Period' : 'by Statutory Designation'} · ${stats.visibleStations} sites · ${stats.interchanges} interchanges${stats.atRisk > 0 ? ` · ${stats.atRisk} Heritage at Risk` : ''}
  </text>

  <!-- Minimal Schematic North Arrow -->
  <g transform="translate(${compassX}, ${compassY})">
    <circle cx="0" cy="0" r="22" fill="none" stroke="${border}" stroke-width="1.5" />
    <polygon points="0,-15 6,4 0,0 -6,4" fill="#DC241F" />
    <polygon points="0,15 6,4 0,0 -6,4" fill="${muted}" opacity="0.45" />
    <text x="0" y="-26" text-anchor="middle" fill="${ink}" font-size="10" font-weight="800" letter-spacing="1">N</text>
  </g>

  <!-- Embedded Live Filtered Beck Schematic Map -->
  ${innerSvg}

  <!-- Legend & Attribution Footer -->
  <rect x="${framePad}" y="${framePad + headerH + mapH}" width="${mapW}" height="${footerH}" rx="0" fill="${cardBg}" />
  <line x1="${framePad}" y1="${framePad + headerH + mapH}" x2="${framePad + mapW}" y2="${framePad + headerH + mapH}" stroke="${border}" stroke-width="1.5" />

  ${legendItemsMarkup}

  <!-- Schematic Symbol Key -->
  <g transform="translate(${symX}, ${symY})">
    <line x1="0" y1="6" x2="22" y2="6" stroke="#003688" stroke-width="4" stroke-linecap="round" />
    <line x1="11" y1="6" x2="11" y2="-3" stroke="#003688" stroke-width="4" stroke-linecap="round" />
    <circle cx="11" cy="6" r="3.5" fill="${cardBg}" stroke="#003688" stroke-width="2.2" />
    <text x="30" y="10" fill="${ink}" font-size="11.5" font-weight="700">Single-Line Site</text>

    <circle cx="11" cy="30" r="6.5" fill="${cardBg}" stroke="${ink}" stroke-width="2.6" />
    <circle cx="11" cy="30" r="2.4" fill="#DC241F" />
    <text x="30" y="34" fill="${ink}" font-size="11.5" font-weight="700">Interchange Hub</text>

    <rect x="4" y="47" width="14" height="14" rx="2" fill="none" stroke="#DC2626" stroke-width="2" transform="rotate(45 11 54)" />
    <circle cx="11" cy="54" r="3" fill="#D97706" />
    <text x="30" y="58" fill="${ink}" font-size="11.5" font-weight="700">Heritage at Risk</text>
  </g>

  <!-- Historic England OGL v3.0 Attribution -->
  <text x="${framePad + 24}" y="${framePad + headerH + mapH + footerH - 14}" fill="${muted}" font-size="10.5" font-weight="500">
    Contains Historic England National Heritage List for England (NHLE) data © Historic England · Open Government Licence v3.0 · Schematic rendered in Harry Beck octilinear style
  </text>
</svg>`;

  return {
    markup,
    width: totalW,
    height: totalH,
    bgColor: bg,
  };
}
