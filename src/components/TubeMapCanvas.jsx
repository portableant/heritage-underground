import React, { useState, useCallback, useMemo } from 'react';
import { NetworkLayer } from './NetworkLayer.jsx';
import { StationNode } from './StationNode.jsx';
import { getSchematicPalette } from './map/svgTheme.js';
import { StationTooltip } from './map/StationTooltip.jsx';
import {
  SchematicBackdrop,
  JourneyEndpointPins,
  FileDropOverlay,
} from './map/SchematicBackdrop.jsx';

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
  onFocusLine,
  onClearSelection,
  onDropFile,
}) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  const hoveredStationLineIds = useMemo(
    () => (hoveredStation ? new Set(hoveredStation.activeLineIds) : null),
    [hoveredStation]
  );
  const selectedStationLineIds = useMemo(
    () => (selectedStation ? new Set(selectedStation.activeLineIds) : null),
    [selectedStation]
  );
  const palette = useMemo(() => getSchematicPalette(isDark), [isDark]);

  const handleStationLeave = useCallback(() => onHoverStation?.(null), [onHoverStation]);
  const handleSelectLine = useCallback(
    (lineId) => onHoverLine?.(lineId === hoveredLineId ? null : lineId),
    [onHoverLine, hoveredLineId]
  );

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
    if (file) onDropFile?.(file);
  };

  const hasHighlight =
    Boolean(hoveredLineId) || Boolean(hoveredStation) || Boolean(activeJourney);
  const showLabels = panZoom.zoomPercent >= 55;

  const isStationDimmed = (station, isVisible, isHovered) => {
    if (!hasHighlight || !isVisible) return false;
    if (activeJourney && !hoveredLineId && !hoveredStation) {
      return !activeJourney.stationIds.has(station.id);
    }
    if (hoveredLineId) {
      return !station.activeLineIds.includes(hoveredLineId);
    }
    if (hoveredStation) {
      const sharesLine = station.activeLineIds.some((lid) => hoveredStationLineIds?.has(lid));
      return !isHovered && !sharesLine;
    }
    return false;
  };

  return (
    <div
      ref={panZoom.setContainerRef}
      className={`relative h-screen w-screen overflow-hidden touch-none select-none ${
        panZoom.isDragging ? 'cursor-grabbing' : 'cursor-grab'
      } bg-tube-cream transition-colors duration-200 dark:bg-tube-slate`}
      onMouseMove={handleCanvasMouseMove}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => {
        if (!panZoom.isDragging) onClearSelection?.();
      }}
      {...panZoom.bind}
    >
      <svg
        ref={svgRef}
        id="nhle-schematic-svg"
        xmlns="http://www.w3.org/2000/svg"
        viewBox={panZoom.viewBoxString}
        className="block h-full w-full touch-none"
        role="img"
        aria-labelledby="nhle-map-title nhle-map-desc"
        preserveAspectRatio="xMidYMid meet"
      >
        <title id="nhle-map-title">
          Historic England NHLE Heritage Underground Schematic Map
        </title>
        <desc id="nhle-map-desc">
          Interactive Harry Beck-style London Underground schematic transit map displaying National
          Heritage List for England sites organised{' '}
          {mode === 'period' ? 'by historical period' : 'by statutory designation'}.
        </desc>

        <SchematicBackdrop layout={layout} showGrid={showGrid} palette={palette} />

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
            onSelectLine={handleSelectLine}
            onDoubleClickLine={onFocusLine}
          />
        </g>

        <JourneyEndpointPins activeJourney={activeJourney} />

        {/* Station Roundels, Perpendicular Ticks, Heritage at Risk Badges & Labels */}
        <g id="nhle-stations-layer" aria-label="Heritage stations">
          {layout.stations.map((station) => {
            const isVisible = visibleStationIds.has(station.id);
            if (!isVisible && hideInactiveLines) return null;

            const isSelected = selectedStation?.id === station.id;
            const isHovered = hoveredStation?.id === station.id;

            return (
              <StationNode
                key={station.id}
                station={station}
                isVisible={isVisible}
                isDimmed={isStationDimmed(station, isVisible, isHovered)}
                isHovered={isHovered}
                isSelected={isSelected}
                isVisited={visitedIds?.has(station.listEntry)}
                morphProgress={morphProgress}
                isDark={isDark}
                showLabels={showLabels}
                onHover={handleStationHover}
                onLeave={handleStationLeave}
                onSelect={onSelectStation}
                onDoubleClick={onDoubleClickStation}
              />
            );
          })}
        </g>
      </svg>

      {!panZoom.isDragging && (
        <StationTooltip
          station={hoveredStation}
          position={tooltipPos}
          isDark={isDark}
          footerHint="Click to inspect record · Double-click to zoom"
        />
      )}

      <FileDropOverlay visible={isDragOver} />
    </div>
  );
}
