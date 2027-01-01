import React, { memo } from 'react';
import { getLineColor, getLinePattern } from '../utils/colours.js';
import { SVG_FONT_STACK, getSchematicPalette } from './map/svgTheme.js';

/**
 * Compute an offset terminus badge anchor just beyond the start or end point of a line.
 */
function terminusAnchor(points, atEnd = false) {
  if (!points || points.length < 2) return null;
  const p = atEnd ? points[points.length - 1] : points[0];
  const neighbor = atEnd ? points[points.length - 2] : points[1];
  const dx = p.x - neighbor.x;
  const dy = p.y - neighbor.y;
  const len = Math.hypot(dx, dy) || 1;
  const dist = 24;
  return {
    x: p.x + (dx / len) * dist,
    y: p.y + (dy / len) * dist,
  };
}

/**
 * Renders octilinear (0°, 45°, 90°) coloured SVG transit lines with Beck rounded bends,
 * crisp line casing at crossings, hover corridor highlighting, optional colorblind-safe
 * pattern overlays, and TfL-style terminus badges.
 */
export const NetworkLayer = memo(function NetworkLayer({
  lines,
  enabledLines,
  hideInactiveLines,
  hoveredLineId,
  hoveredStationLineIds,
  selectedStationLineIds,
  journeyLineIds,
  colorblindMode,
  showTerminusBadges = true,
  isDark,
  onHoverLine,
  onSelectLine,
  onDoubleClickLine,
}) {
  const { casing: casingColor } = getSchematicPalette(isDark);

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

        const isEmphasised =
          hoveredLineId === line.id ||
          hoveredStationLineIds?.has(line.id) ||
          journeyLineIds?.has(line.id);
        const isSelectedConnected = selectedStationLineIds?.has(line.id);

        const opacity = !isEnabled
          ? 0.12
          : hasActiveHighlight
            ? isEmphasised
              ? 1
              : 0.16
            : 1;

        const strokeColor = getLineColor(line.id, isDark);
        const strokeWidth = isEmphasised ? 8 : isSelectedConnected ? 6.8 : 5.8;
        const dashPattern = colorblindMode ? getLinePattern(line.id) : '';
        const endCapPos = showTerminusBadges && isEnabled ? terminusAnchor(line.points, true) : null;

        const lineInteractionProps = {
          className: 'cursor-pointer',
          onMouseEnter: () => onHoverLine?.(line.id),
          onMouseLeave: () => onHoverLine?.(null),
          onClick: (e) => {
            e.stopPropagation();
            onSelectLine?.(line.id);
          },
          onDoubleClick: (e) => {
            e.stopPropagation();
            onDoubleClickLine?.(line.id);
          },
        };

        return (
          <g
            key={line.id}
            data-line-id={line.id}
            style={{ opacity, transition: 'opacity 180ms ease, stroke-width 180ms ease' }}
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

            {/* Optional colorblind-safe geometric dash/dot centreline overlay */}
            {colorblindMode && dashPattern && (
              <path
                d={line.path}
                fill="none"
                stroke={casingColor}
                strokeWidth={2.2}
                strokeDasharray={dashPattern}
                strokeLinecap="round"
                strokeLinejoin="round"
                pointerEvents="none"
              />
            )}

            {/* Authentic TfL-style terminus line code pill */}
            {endCapPos && line.code && (
              <g
                transform={`translate(${endCapPos.x.toFixed(1)}, ${endCapPos.y.toFixed(1)})`}
                {...lineInteractionProps}
              >
                <rect
                  x={-16}
                  y={-9}
                  width={32}
                  height={18}
                  rx={9}
                  fill={strokeColor}
                  stroke={casingColor}
                  strokeWidth={2}
                />
                <text
                  x={0}
                  y={3.4}
                  textAnchor="middle"
                  fill={line.textColor || '#FFFFFF'}
                  textRendering="geometricPrecision"
                  style={{
                    fontSize: '8.5px',
                    fontWeight: 800,
                    letterSpacing: '0.04em',
                    fontFamily: SVG_FONT_STACK,
                    userSelect: 'none',
                  }}
                >
                  {line.code}
                </text>
              </g>
            )}

            {/* Generous invisible hit area for effortless line hover & click */}
            {isEnabled && (
              <path
                d={line.path}
                fill="none"
                stroke="transparent"
                strokeWidth={20}
                strokeLinecap="round"
                strokeLinejoin="round"
                {...lineInteractionProps}
              >
                <title>{`${line.name} (${line.stationCount} sites)`}</title>
              </path>
            )}
          </g>
        );
      })}
    </g>
  );
});
