import React, { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { TubeMapCanvas } from './TubeMapCanvas.jsx';
import { SplitCompareCurtain } from './SplitCompareCurtain.jsx';

const GeoMapCanvas = lazy(() => import('./GeoMapCanvas.jsx'));

/**
 * Renders the active map viewport: Beck schematic SVG, lazy-loaded MapLibre geographic map,
 * or the interactive split-compare curtain combining both.
 */
export function MapViewport({
  viewMode,
  svgRef,
  geoMapRef,
  layout,
  panZoom,
  filters,
  selectedStation,
  hoveredLineId,
  hoveredStation,
  activeJourney,
  visitedIds,
  colorblindMode,
  morphProgress,
  isDark,
  showGrid,
  isLoadingData,
  onHoverLine,
  onHoverStation,
  onSelectStation,
  onDoubleClickStation,
  onFocusLine,
  onClearSelection,
  onClearGeoSelection,
  onDropFile,
  onGeoZoomChange,
  onFetchMapBounds,
}) {
  const beckPane = (
    <TubeMapCanvas
      svgRef={svgRef}
      layout={layout}
      panZoom={panZoom}
      mode={filters.mode}
      enabledLines={filters.enabledLines}
      hideInactiveLines={filters.hideInactiveLines}
      visibleStationIds={filters.visibleStationIds}
      selectedStation={selectedStation}
      hoveredLineId={hoveredLineId}
      hoveredStation={hoveredStation}
      activeJourney={activeJourney}
      visitedIds={visitedIds}
      colorblindMode={colorblindMode}
      morphProgress={morphProgress}
      isDark={isDark}
      showGrid={showGrid}
      onHoverLine={onHoverLine}
      onHoverStation={onHoverStation}
      onSelectStation={onSelectStation}
      onDoubleClickStation={onDoubleClickStation}
      onFocusLine={onFocusLine}
      onClearSelection={onClearSelection}
      onDropFile={onDropFile}
    />
  );

  if (viewMode === 'beck') return beckPane;

  const geoPane = (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center gap-2 bg-tube-cream text-sm font-semibold text-slate-600 dark:bg-tube-slate dark:text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading MapLibre Geographic View…
        </div>
      }
    >
      <GeoMapCanvas
        ref={geoMapRef}
        layout={layout}
        enabledLines={filters.enabledLines}
        hideInactiveLines={filters.hideInactiveLines}
        visibleStationIds={filters.visibleStationIds}
        selectedStation={selectedStation}
        activeJourney={activeJourney}
        isDark={isDark}
        isLoadingData={isLoadingData}
        onSelectStation={onSelectStation}
        onClearSelection={onClearGeoSelection}
        onZoomChange={onGeoZoomChange}
        onFetchCurrentBounds={viewMode === 'map' ? onFetchMapBounds : undefined}
      />
    </Suspense>
  );

  if (viewMode === 'map') return geoPane;

  return <SplitCompareCurtain leftPane={beckPane} rightPane={geoPane} />;
}
