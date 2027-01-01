import React, { useRef } from 'react';
import { getLineColor } from '../utils/colours.js';
import { CHROME_SURFACE } from './ui/chromeStyles.js';
import { getSchematicPalette } from './map/svgTheme.js';

/**
 * Zoom-activated corner Overview Minimap for the Harry Beck schematic.
 * Appears when zoomed in (>= 140%), displaying active corridors, stations,
 * and a live viewport rectangle; click or drag inside to pan directly.
 */
export function OverviewMinimap({
  layout,
  enabledLines,
  viewBox,
  zoomPercent,
  isDark,
  onPanToSvgPoint,
}) {
  const svgRef = useRef(null);
  const draggingRef = useRef(false);

  if (!layout || layout.stations.length === 0 || zoomPercent < 140) return null;

  const palette = getSchematicPalette(isDark);

  const panFromClientEvent = (e) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    onPanToSvgPoint?.(relX * layout.width, relY * layout.height);
  };

  return (
    <div
      aria-label="Schematic overview minimap"
      className={`pointer-events-auto fixed bottom-[114px] right-3 z-20 hidden overflow-hidden p-1.5 sm:right-4 md:block ${CHROME_SURFACE}`}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        className="block h-[108px] w-[148px] cursor-crosshair rounded-xl"
        style={{ backgroundColor: palette.bg }}
        onPointerDown={(e) => {
          e.stopPropagation();
          draggingRef.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          panFromClientEvent(e);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          e.stopPropagation();
          panFromClientEvent(e);
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          e.currentTarget.releasePointerCapture?.(e.pointerId);
        }}
      >
        {layout.lines.map((line) => {
          if (!line.path || !enabledLines.has(line.id)) return null;
          return (
            <path
              key={line.id}
              d={line.path}
              fill="none"
              stroke={getLineColor(line.id, isDark)}
              strokeWidth={14}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.75}
            />
          );
        })}

        {layout.stations.map((s) => (
          <circle
            key={s.id}
            cx={s.x}
            cy={s.y}
            r={s.isInterchange ? 15 : 10}
            fill={palette.ringFill}
            stroke={getLineColor(s.primaryLineId, isDark)}
            strokeWidth={7}
          />
        ))}

        {/* Live Viewport Frame */}
        <rect
          x={viewBox.x}
          y={viewBox.y}
          width={viewBox.w}
          height={viewBox.h}
          fill={isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(0, 54, 136, 0.12)'}
          stroke={palette.selectionStroke}
          strokeWidth={20}
          rx={18}
        />
      </svg>
    </div>
  );
}
