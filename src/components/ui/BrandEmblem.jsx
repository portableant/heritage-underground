import React from 'react';
import { BRAND_EMBLEM_GEOMETRY } from '../../utils/brandEmblem.js';

/**
 * Original NHLE Heritage Archway emblem: minimal classical pediment & archway
 * traversed by a clean schematic transit line and central station stop.
 */
export function BrandEmblem({ className = 'h-8 w-8 shrink-0' }) {
  return (
    <svg viewBox={BRAND_EMBLEM_GEOMETRY.viewBox} className={className} aria-hidden="true">
      <rect x="2" y="2" width="44" height="44" rx="11" fill="#122036" />
      <rect
        x="3.2"
        y="3.2"
        width="41.6"
        height="41.6"
        rx="9.8"
        fill="none"
        stroke="#FAF8F3"
        strokeOpacity="0.16"
        strokeWidth="1.2"
      />
      <path d={BRAND_EMBLEM_GEOMETRY.pedimentPath} fill="#FAF8F3" />
      <rect x="9.5" y="18.4" width="29" height="1.9" rx="0.95" fill="#FAF8F3" />
      <path d={BRAND_EMBLEM_GEOMETRY.archBodyPath} fill="#FAF8F3" />
      <rect x="9.5" y="38.2" width="29" height="2.2" rx="1.1" fill="#FAF8F3" />
      <line
        x1="6.5"
        y1="30.5"
        x2="41.5"
        y2="30.5"
        stroke="#122036"
        strokeWidth="5.2"
        strokeLinecap="round"
      />
      <line
        x1="7"
        y1="30.5"
        x2="41"
        y2="30.5"
        stroke="#F59E0B"
        strokeWidth="2.9"
        strokeLinecap="round"
      />
      <circle cx="24" cy="30.5" r="3.4" fill="#FAF8F3" stroke="#F59E0B" strokeWidth="2.2" />
    </svg>
  );
}
