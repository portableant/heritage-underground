import React, { useState, useCallback } from 'react';
import { UploadCloud, AlertTriangle } from 'lucide-react';
import { NetworkLayer } from './NetworkLayer.jsx';
import { StationNode } from './StationNode.jsx';
import { LINE_LOOKUP, getLineColor } from '../utils/colours.js';

/**
 * Full-screen 100vw × 100vh interactive SVG Harry Beck schematic viewport.
 * Supports smooth pan/zoom, stylized rivers/grid, hover tooltips, keyboard access,
 * and drag-and-drop NHLE JSON/GeoJSON/CSV upload.
 */
export function TubeMapCanvas({
  svgRef,
  layout,
  panZoom,
  mode,
  enabledLines,
  hideInactiveLines,
  visibleStationIds,
  selectedStation,
  hoveredLineId,
  hoveredStation,
  activeJourney,
  visitedIds,
  colorblindMode,
  morphProgress = 0,
  isDark,
  showGrid,
  onHoverLine,
  onHoverStation,
  onSelectStation,
  onDoubleClickStation,
  onClearSelection,
  onDropFile,
}) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  const hoveredStationLineIds = hoveredStation
    ? new Set(hoveredStation.activeLineIds)
    : null;
  const selectedStationLineIds = selectedStation
    ? new Set(selectedStation.activeLineIds)
    : null;

  const handleStationHover = useCallback(
    (station, event) => {
      onHoverStation?.(station);
      if (event && event.clientX !== undefined && event.clientY !== undefined) {
        setTooltipPos({ x: event.clientX, y: event.clientY });
      } else if (panZoom.containerRef.current) {
        const rect = panZoom.containerRef.current.getBoundingClientRect();
        setTooltipPos({ x: rect.width / 2, y: rect.height / 2 });
      }
    },
    [onHoverStation, panZoom.containerRef]
  );

  const handleCanvasMouseMove = useCallback(
    (e) => {
      if (hoveredStation) {
        setTooltipPos({ x: e.clientX, y: e.clientY });
      }
    },
    [hoveredStation]
  );

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      onDropFile?.(file);
    }
  };

  const hasHighlight =
    Boolean(hoveredLineId) || Boolean(hoveredStation) || Boolean(activeJourney);
  const showLabels = panZoom.zoomPercent >= 55;

  const bgFill = isDark ? '#0B1220' : '#FAF8F3';
  const gridStroke = isDark ? 'rgba(148, 163, 184, 0.07)' : 'rgba(18, 32, 54, 0.055)';
  const riverStroke = isDark ? '#173654' : '#CBE6F5';
  const riverLabelFill = isDark ? '#4B7AA6' : '#5395BA';

  // Clamp tooltip position safely inside viewport
  const tipX = Math.min(
    typeof window !== 'undefined' ? window.innerWidth - 290 : 800,
    Math.max(16, tooltipPos.x + 18)
  );
  const tipY = Math.min(
    typeof window !== 'undefined' ? window.innerHeight - 170 : 600,
    Math.max(72, tooltipPos.y - 24)
  );

  return (
    <div
      ref={panZoom.containerRef}
      className={`relative w-screen h-screen overflow-hidden touch-none ${
        panZoom.isDragging ? 'cursor-grabbing' : 'cursor-grab'
      } bg-tube-cream dark:bg-tube-slate transition-colors duration-200`}
      onMouseMove={handleCanvasMouseMove}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => {
        if (!panZoom.isDragging) {
          onClearSelection?.();
        }
      }}
      {...panZoom.bind}
    >
      <svg
        ref={svgRef}
        id="nhle-schematic-svg"
        xmlns="http://www.w3.org/2000/svg"
        viewBox={panZoom.viewBoxString}
        className="w-full h-full block"
        role="img"
        aria-labelledby="nhle-map-title nhle-map-desc"
        preserveAspectRatio="xMidYMid meet"
      >
        <title id="nhle-map-title">
          Historic England NHLE Heritage Underground Schematic Map
        </title>
        <desc id="nhle-map-desc">
          Interactive Harry Beck-style London Underground schematic transit map displaying
          National Heritage List for England sites organised {mode === 'period' ? 'by historical period' : 'by statutory designation'}.
        </desc>

        <defs>
          <pattern
            id="beck-grid-pattern"
            width="76"
            height="76"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 76 0 L 0 0 0 76"
              fill="none"
              stroke={gridStroke}
              strokeWidth="1"
            />
          </pattern>
        </defs>

        {/* Full-bleed background rect (ensures standalone exported SVG/PNG has crisp backdrop) */}
        <rect
          x={-2000}
          y={-2000}
          width={layout.width + 4000}
          height={layout.height + 4000}
          fill={bgFill}
        />

        {/* Subtle Beck drafting grid */}
        {showGrid && (
          <rect
            x={-1200}
            y={-1200}
            width={layout.width + 2400}
            height={layout.height + 2400}
            fill="url(#beck-grid-pattern)"
            pointerEvents="none"
          />
        )}

        {/* Stylized Geographic Context: River Thames, Severn Estuary & River Humber ribbons */}
        <g id="nhle-geography-layer" aria-label="Schematic rivers" pointerEvents="none">
          {layout.rivers.map((river) => (
            <g key={river.id}>
              <path
                d={river.path}
                fill="none"
                stroke={riverStroke}
                strokeWidth={river.strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {river.labelPos && (
                <text
                  x={river.labelPos.x}
                  y={river.labelPos.y}
                  fill={riverLabelFill}
                  textRendering="geometricPrecision"
                  style={{
                    fontFamily:
                      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.16em',
                    fontStyle: 'italic',
                    userSelect: 'none',
                  }}
                >
                  {river.name}
                </text>
              )}
            </g>
          ))}
        </g>

        {/* Octilinear Heritage Lines (fade smoothly during Beck <-> MapLibre morph) */}
        <g style={{ opacity: Math.max(0.15, 1 - morphProgress * 0.85) }}>
          <NetworkLayer
            lines={layout.lines}
            enabledLines={enabledLines}
            hideInactiveLines={hideInactiveLines}
            hoveredLineId={hoveredLineId}
            hoveredStationLineIds={hoveredStationLineIds}
            selectedStationLineIds={selectedStationLineIds}
            journeyLineIds={activeJourney?.lineIds || null}
            colorblindMode={colorblindMode}
            isDark={isDark}
            onHoverLine={onHoverLine}
            onSelectLine={(lineId) => {
              onHoverLine?.(lineId === hoveredLineId ? null : lineId);
            }}
          />
        </g>

        {/* Planned Journey Route Highlight Badges (Origin A, Destination B, Transfers) */}
        {activeJourney && (
          <g id="nhle-journey-overlay" pointerEvents="none">
            {[
              { st: activeJourney.from, tag: 'A', fill: '#059669' },
              { st: activeJourney.to, tag: 'B', fill: '#DC2626' },
            ].map(({ st, tag, fill }) =>
              st ? (
                <g key={tag} transform={`translate(${st.x}, ${st.y - 24})`}>
                  <circle cx="0" cy="0" r="10.5" fill={fill} stroke="#FFFFFF" strokeWidth="2.2" />
                  <text
                    x="0"
                    y="3.8"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    style={{ fontSize: '10px', fontWeight: 800 }}
                  >
                    {tag}
                  </text>
                </g>
              ) : null
            )}
          </g>
        )}

        {/* Station Roundels, Perpendicular Ticks, Heritage at Risk Badges & Labels */}
        <g id="nhle-stations-layer" aria-label="Heritage stations">
          {layout.stations.map((station) => {
            const isVisible = visibleStationIds.has(station.id);
            if (!isVisible && hideInactiveLines) return null;

            const isSelected = selectedStation?.id === station.id;
            const isHovered = hoveredStation?.id === station.id;

            let isDimmed = false;
            if (hasHighlight && isVisible) {
              if (activeJourney && !hoveredLineId && !hoveredStation) {
                isDimmed = !activeJourney.stationIds.has(station.id);
              } else if (hoveredLineId) {
                isDimmed = !station.activeLineIds.includes(hoveredLineId);
              } else if (hoveredStation) {
                const sharesLine = station.activeLineIds.some((lid) =>
                  hoveredStationLineIds?.has(lid)
                );
                isDimmed = !isHovered && !sharesLine;
              }
            }

            return (
              <StationNode
                key={station.id}
                station={station}
                isVisible={isVisible}
                isDimmed={isDimmed}
                isHovered={isHovered}
                isSelected={isSelected}
                isVisited={visitedIds?.has(station.listEntry)}
                morphProgress={morphProgress}
                isDark={isDark}
                showLabels={showLabels}
                onHover={handleStationHover}
                onLeave={() => onHoverStation?.(null)}
                onSelect={onSelectStation}
                onDoubleClick={onDoubleClickStation}
              />
            );
          })}
        </g>
      </svg>

      {/* Crisp Floating Station Hover Tooltip */}
      {hoveredStation && !panZoom.isDragging && (
        <div
          role="tooltip"
          style={{ left: `${tipX}px`, top: `${tipY}px` }}
          className="pointer-events-none fixed z-30 w-68 max-w-[275px] rounded-xl border border-slate-200/90 bg-white/95 p-3 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/95 dark:shadow-chromeDark"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold leading-snug text-tube-ink dark:text-slate-100">
                {hoveredStation.name}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                NHLE #{hoveredStation.listEntry} · {hoveredStation.county}
              </p>
            </div>
            {hoveredStation.atRisk && (
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/80 dark:text-amber-300"
                title="Heritage at Risk"
              >
                <AlertTriangle className="h-3 w-3" />
                At Risk
              </span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap gap-1">
            {hoveredStation.activeLineIds.map((lid) => {
              const def = LINE_LOOKUP[lid];
              if (!def) return null;
              return (
                <span
                  key={lid}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: `${getLineColor(lid, isDark)}20`,
                    color: getLineColor(lid, isDark),
                  }}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: getLineColor(lid, isDark) }}
                  />
                  {def.shortName}
                </span>
              );
            })}
          </div>

          <p className="mt-2 border-t border-slate-100 pt-1.5 text-[10px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
            Click to inspect record · Double-click to zoom
          </p>
        </div>
      )}

      {/* Drag-and-Drop NHLE File Import Overlay */}
      {isDragOver && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-tube-ink/60 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-sky-400 bg-white/95 px-10 py-8 text-center shadow-2xl dark:bg-tube-panel/95">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
              <UploadCloud className="h-7 w-7" />
            </div>
            <h2 className="font-display text-xl font-bold text-tube-ink dark:text-white">
              Drop NHLE JSON, GeoJSON, or CSV
            </h2>
            <p className="max-w-xs text-xs text-slate-600 dark:text-slate-300">
              Runs entirely in your browser through the Harry Beck octilinear router — zero backend required.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
