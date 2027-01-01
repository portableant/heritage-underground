import React from 'react';
import { LINE_LOOKUP, getLineColor } from '../../utils/colours.js';

/**
 * Coloured heritage line pill with dot swatch, shared by StationTooltip and StationDrawer.
 */
export function LineBadge({ lineId, isDark, variant = 'compact' }) {
  const def = LINE_LOOKUP[lineId];
  const color = getLineColor(lineId, isDark);

  if (variant === 'compact') {
    if (!def) return null;
    return (
      <span
        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
        style={{
          backgroundColor: `${color}20`,
          color,
        }}
      >
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
        {def.shortName}
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold"
      style={{
        backgroundColor: `${color}1F`,
        color,
        border: `1px solid ${color}44`,
      }}
    >
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      {def ? def.name : lineId}
    </span>
  );
}
