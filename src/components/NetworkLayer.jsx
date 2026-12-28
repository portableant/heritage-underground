import React from 'react';
import { getLineColor } from '../utils/colours.js';

/**
 * Renders octilinear (0°, 45°, 90°) coloured SVG transit lines with Beck rounded bends,
 * crisp line casing at crossings, hover corridor highlighting, and faint context dimming.
 */
export function NetworkLayer({
  lines,
  enabledLines,
  hideInactiveLines,
  hoveredLineId,
  hoveredStationLineIds,
  selectedStationLineIds,
  journeyLineIds,
  isDark,
  onHoverLine,
  onSelectLine,
}) {
  const casingColor = isDark ? '#0B1220' : '#FAF8F3';

  const hasActiveHighlight =
    Boolean(hoveredLineId) ||
    (hoveredStationLineIds && hoveredStationLineIds.size > 0) ||
    (journeyLineIds && journeyLineIds.size > 0);

  return (
    <g id="nhle-network-layer" aria-label="Heritage schematic lines">
      {lines.map((line) => {
        if (!line.path || line.stationCount < 2) return null;

        const isEnabled = enabledLines.has(line.id);
        if (!isEnabled && hideInactiveLines) return null;

        const isDirectlyHovered = hoveredLineId === line.id;
        const isStationHovered = hoveredStationLineIds?.has(line.id);
        const isJourneyLine = journeyLineIds?.has(line.id);
        const isSelectedConnected = selectedStationLineIds?.has(line.id);
        const isEmphasised = isDirectlyHovered || isStationHovered || isJourneyLine;

        let opacity = 1;
        if (!isEnabled) {
          opacity = 0.12;
        } else if (hasActiveHighlight) {
          opacity = isEmphasised ? 1 : 0.16;
        }

        const strokeColor = getLineColor(line.id, isDark);
        const strokeWidth = isEmphasised ? 8 : isSelectedConnected ? 6.8 : 5.8;

        return (
          <g
            key={line.id}
            data-line-id={line.id}
            style={{
              opacity,
              transition: 'opacity 180ms ease, stroke-width 180ms ease',
            }}
          >
            {/* Background casing gives authentic Harry Beck crisp separation at line crossings */}
            <path
              d={line.path}
              fill="none"
              stroke={casingColor}
              strokeWidth={strokeWidth + 4.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              pointerEvents="none"
            />

            {/* Primary coloured octilinear line */}
            <path
              d={line.path}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              pointerEvents="none"
            />

            {/* Generous invisible hit area for effortless line hover & click */}
            {isEnabled && (
              <path
                d={line.path}
                fill="none"
                stroke="transparent"
                strokeWidth={20}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="cursor-pointer"
                onMouseEnter={() => onHoverLine?.(line.id)}
                onMouseLeave={() => onHoverLine?.(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectLine?.(line.id);
                }}
              >
                <title>{`${line.name} (${line.stationCount} sites)`}</title>
              </path>
            )}
          </g>
        );
      })}
    </g>
  );
}
