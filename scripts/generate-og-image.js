#!/usr/bin/env node
/**
 * Generates a crisp 1200×630 Harry Beck–style Open Graph social preview card
 * (`public/og-image.svg`) directly from the real NHLE dataset & Beck octilinear router.
 */

import fs from 'node:fs';
import path from 'node:path';
import { SAMPLE_NHLE_DATA } from '../src/utils/sampleNhleData.js';
import { normaliseNhleRecord } from '../src/utils/nhleSchema.js';
import { computeBeckSchematic } from '../src/utils/beckRouter.js';
import { DESIGNATION_LINES, getLineColor } from '../src/utils/colours.js';

const recs = SAMPLE_NHLE_DATA.map((r, i) => normaliseNhleRecord(r, i));
const layout = computeBeckSchematic(recs, 'designation');

// Iconic stations to label clearly on the compact 1200×630 social card
const FEATURED_LABELS = new Set([
  '1000092', // Tower of London
  '1000097', // Stonehenge
  '1000089', // Durham Cathedral
  '1018585', // Hadrian's Wall
  '1000103', // City of Bath
  '1000094', // Fountains Abbey
  '1000091', // Blenheim Palace
  '1000093', // Canterbury Cathedral
  '1000075', // Mary Rose Wreck
  '1000090', // Ironbridge Gorge
  '1129718', // Birnbeck Pier (At Risk)
  '1466112', // Jodrell Bank
  '1331690', // Ely Cathedral
  '1000105', // Cornwall Mining
]);

const b = layout.bounds;
const mapBoxW = b.maxX - b.minX + 60;
const mapBoxH = b.maxY - b.minY + 60;

// Render stylized rivers
const riversMarkup = layout.rivers
  .map(
    (r) =>
      `<path d="${r.path}" fill="none" stroke="#CBE6F5" stroke-width="${r.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" />`
  )
  .join('\n');

// Render octilinear coloured lines with crisp casing
const linesMarkup = layout.lines
  .filter((l) => l.path && l.stationCount >= 2)
  .map((l) => {
    const col = getLineColor(l.id, false);
    return `
      <path d="${l.path}" fill="none" stroke="#FAF8F3" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${l.path}" fill="none" stroke="${col}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" />
    `;
  })
  .join('\n');

// Render station nodes, interchanges, Heritage at Risk diamonds & crisp featured labels
const stationsMarkup = layout.stations
  .map((s) => {
    const col = getLineColor(s.primaryLineId, false);
    const riskMarkup = s.atRisk
      ? `<circle cx="${s.x}" cy="${s.y}" r="${s.isInterchange ? 16 : 13}" fill="rgba(239,68,68,0.22)" />
         <rect x="${s.x - (s.isInterchange ? 11.5 : 9)}" y="${s.y - (s.isInterchange ? 11.5 : 9)}" width="${s.isInterchange ? 23 : 18}" height="${s.isInterchange ? 23 : 18}" rx="2.5" fill="none" stroke="#DC2626" stroke-width="2.4" transform="rotate(45 ${s.x} ${s.y})" />`
      : '';

    const nodeMarkup = s.isInterchange
      ? `<circle cx="${s.x}" cy="${s.y}" r="9" fill="#FFFFFF" stroke="#122036" stroke-width="3.4" />
         <circle cx="${s.x}" cy="${s.y}" r="3" fill="${col}" />`
      : `<line x1="${s.x}" y1="${s.y}" x2="${(s.x + (s.tickNormal?.x ?? 0) * 12).toFixed(1)}" y2="${(s.y + (s.tickNormal?.y ?? -1) * 12).toFixed(1)}" stroke="${col}" stroke-width="4.6" stroke-linecap="round" />
         <circle cx="${s.x}" cy="${s.y}" r="4.8" fill="#FFFFFF" stroke="${col}" stroke-width="2.8" />`;

    let labelMarkup = '';
    if (FEATURED_LABELS.has(s.listEntry) && s.label) {
      const cleanName = (s.shortName || s.name).replace(/&/g, '&amp;');
      labelMarkup = `<text x="${s.label.x}" y="${s.label.y}" text-anchor="${s.label.anchor}" fill="#122036" font-size="16" font-weight="800" paint-order="stroke" stroke="#FAF8F3" stroke-width="6.5" stroke-linejoin="round" font-family="ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">${cleanName}</text>`;
    }

    return `${riskMarkup}\n${nodeMarkup}\n${labelMarkup}`;
  })
  .join('\n');

// Build 7-line designation badges for the left editorial column
const pillPositions = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
  [0, 2],
  [1, 2],
  [0, 3],
];
const pillsMarkup = DESIGNATION_LINES.map((line, i) => {
  const [col, row] = pillPositions[i];
  const x = 60 + col * 224;
  const y = 376 + row * 38;
  return `
    <g transform="translate(${x}, ${y})">
      <rect x="0" y="0" width="212" height="28" rx="14" fill="#FFFFFF" stroke="#E2DDD2" stroke-width="1.2" />
      <rect x="10" y="10" width="22" height="8" rx="4" fill="${line.color}" />
      <text x="42" y="18.5" fill="#122036" font-size="12.5" font-weight="700" font-family="ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">${line.shortName.replace(/&/g, '&amp;')}</text>
    </g>
  `;
}).join('\n');

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <pattern id="og-grid" width="38" height="38" patternUnits="userSpaceOnUse">
      <path d="M 38 0 L 0 0 0 38" fill="none" stroke="rgba(18,32,54,0.055)" stroke-width="1" />
    </pattern>
    <linearGradient id="left-fade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#FAF8F3" stop-opacity="1" />
      <stop offset="82%" stop-color="#FAF8F3" stop-opacity="0.96" />
      <stop offset="100%" stop-color="#FAF8F3" stop-opacity="0" />
    </linearGradient>
    <clipPath id="card-clip">
      <rect x="0" y="0" width="1200" height="630" />
    </clipPath>
  </defs>

  <g clip-path="url(#card-clip)">
    <!-- Classic Beck Cream Map Paper -->
    <rect x="0" y="0" width="1200" height="630" fill="#FAF8F3" />
    <rect x="0" y="0" width="1200" height="630" fill="url(#og-grid)" />

    <!-- Right-hand Live Harry Beck Schematic Map -->
    <svg x="515" y="18" width="675" height="594" viewBox="${(b.minX - 30).toFixed(1)} ${(b.minY - 30).toFixed(1)} ${mapBoxW.toFixed(1)} ${mapBoxH.toFixed(1)}" preserveAspectRatio="xMidYMid meet">
      ${riversMarkup}
      ${linesMarkup}
      ${stationsMarkup}
    </svg>

    <!-- Soft backdrop fade behind editorial column -->
    <rect x="0" y="0" width="565" height="630" fill="url(#left-fade)" />

    <!-- Left Top Accent Bar (London Underground Multi-Line Stripe) -->
    <rect x="0" y="0" width="240" height="7" fill="#DC241F" />
    <rect x="240" y="0" width="240" height="7" fill="#003688" />
    <rect x="480" y="0" width="240" height="7" fill="#00782A" />
    <rect x="720" y="0" width="240" height="7" fill="#D49200" />
    <rect x="960" y="0" width="240" height="7" fill="#751056" />

    <!-- Authentic NHLE Underground Roundel Emblem -->
    <g transform="translate(60, 56)">
      <circle cx="42" cy="36" r="28" fill="none" stroke="#DC241F" stroke-width="11" />
      <rect x="2" y="25.5" width="80" height="21" rx="4.5" fill="#003688" />
      <text x="42" y="40.5" text-anchor="middle" fill="#FFFFFF" font-size="14.5" font-weight="800" letter-spacing="1.6" font-family="ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">NHLE</text>
    </g>

    <!-- Kicker Badge -->
    <rect x="160" y="75" width="234" height="28" rx="14" fill="#EEF2F9" stroke="#D3DDF0" stroke-width="1.2" />
    <text x="277" y="93.5" text-anchor="middle" fill="#003688" font-size="11.5" font-weight="800" letter-spacing="1.1" font-family="ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">HISTORIC ENGLAND SCHEMATIC</text>

    <!-- Main Title -->
    <text x="60" y="196" fill="#122036" font-size="52" font-weight="800" letter-spacing="-1.4" font-family="ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">Heritage</text>
    <text x="60" y="252" fill="#003688" font-size="52" font-weight="800" letter-spacing="-1.4" font-family="ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">Underground</text>

    <!-- Concise Value Proposition -->
    <text x="60" y="298" fill="#475569" font-size="18.5" font-weight="600" font-family="ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">Interactive Harry Beck–style transit map of the</text>
    <text x="60" y="324" fill="#475569" font-size="18.5" font-weight="600" font-family="ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">National Heritage List for England &amp; Heritage at Risk.</text>

    <!-- 7 Heritage Lines Pills -->
    ${pillsMarkup}

    <!-- Bottom Attribution & Capability Strip -->
    <line x1="60" y1="554" x2="505" y2="554" stroke="#E2DDD2" stroke-width="1.5" />
    <text x="60" y="582" fill="#64748B" font-size="13" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">
      111 VERIFIED NHLE SITES · BECK + MAPLIBRE · LIVE API
    </text>

    <!-- Crisp Poster Border -->
    <rect x="14" y="14" width="1172" height="602" rx="14" fill="none" stroke="rgba(18,32,54,0.12)" stroke-width="1.5" />
  </g>
</svg>`;

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });
const outSvg = path.join(outDir, 'og-image.svg');
fs.writeFileSync(outSvg, svg, 'utf8');
console.log(`Generated ${outSvg} (${svg.length} bytes)`);
