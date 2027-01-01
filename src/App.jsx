import React, { useState, useMemo, useRef, useCallback } from 'react';
import { useNhleData } from './hooks/useNhleData.js';
import { useDatasetActions } from './hooks/useDatasetActions.js';
import { useSchematicLayout } from './hooks/useSchematicLayout.js';
import { usePanZoom } from './hooks/usePanZoom.js';
import { useMapFilters } from './hooks/useMapFilters.js';
import { useMapViewport } from './hooks/useMapViewport.js';
import { useJourneyPlanner } from './hooks/useJourneyPlanner.js';
import { useVisitedSites } from './hooks/useVisitedSites.js';
import { useReducedMotion } from './hooks/useReducedMotion.js';
import { useViewMorph } from './hooks/useViewMorph.js';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts.js';
import { usePosterExport } from './hooks/usePosterExport.js';
import { useToast } from './hooks/useToast.js';
import { useTheme } from './hooks/useTheme.js';
import { readUrlState, useUrlStateSync, getShareableUrl } from './hooks/useUrlState.js';
import { MapViewport } from './components/MapViewport.jsx';
import { HeaderBar } from './components/HeaderBar.jsx';
import { FilterRail } from './components/FilterRail.jsx';
import { ActiveFilterChips } from './components/ActiveFilterChips.jsx';
import { StationDrawer } from './components/StationDrawer.jsx';
import { LegendPanel } from './components/LegendPanel.jsx';
import { OverviewMinimap } from './components/OverviewMinimap.jsx';
import { MapControls } from './components/MapControls.jsx';
import { TimelineScrubber } from './components/TimelineScrubber.jsx';
import { PosterExportModal } from './components/PosterExportModal.jsx';
import { StatusOverlays } from './components/StatusOverlays.jsx';

const isMobileViewport = () => typeof window !== 'undefined' && window.innerWidth < 1024;

export default function App() {
  const initialUrl = useMemo(() => readUrlState(), []);
  const reducedMotion = useReducedMotion();
  const { toast, showToast } = useToast();
  const { isDark, toggleTheme } = useTheme(initialUrl.theme);

  const nhleData = useNhleData(initialUrl.preset);
  const visited = useVisitedSites();

  const [mode, setMode] = useState(() => initialUrl.mode || 'designation');
  const [showGrid, setShowGrid] = useState(true);
  const [colorblindMode, setColorblindMode] = useState(false);
  const [posterModalOpen, setPosterModalOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1120 : true
  );
  const [selectedStationId, setSelectedStationId] = useState(() => initialUrl.station || null);
  const [hoveredLineId, setHoveredLineId] = useState(null);
  const [hoveredStation, setHoveredStation] = useState(null);

  const svgRef = useRef(null);
  const geoMapRef = useRef(null);
  const fileInputRef = useRef(null);
  const searchInputRef = useRef(null);

  const { viewMode, morphProgress, handleViewModeChange } = useViewMorph(
    initialUrl.view || 'beck',
    reducedMotion
  );

  const layout = useSchematicLayout(nhleData.records, mode);
  const filters = useMapFilters(initialUrl, layout.stations, mode, setMode);
  const journey = useJourneyPlanner({ layout, initialUrl, showToast });

  const panZoom = usePanZoom({
    contentWidth: layout.width,
    contentHeight: layout.height,
    initialBounds: layout.bounds,
    leftInset: isFilterOpen ? 356 : 0,
    rightInset: selectedStationId ? 420 : 0,
  });

  const viewport = useMapViewport({
    viewMode,
    layout,
    panZoom,
    geoMapRef,
    reducedMotion,
  });

  useUrlStateSync({
    preset: nhleData.activePresetId,
    mode: filters.mode,
    view: viewMode,
    isDark,
    stationId: selectedStationId,
    atRiskOnly: filters.atRiskOnly,
    interchangesOnly: filters.interchangesOnly,
    selectedArea: filters.selectedArea,
    journeyFromId: journey.fromId,
    journeyToId: journey.toId,
  });

  const selectedStation = useMemo(
    () => layout.stations.find((s) => s.id === selectedStationId) || null,
    [layout.stations, selectedStationId]
  );

  const resetAllFiltersAndJourney = useCallback(() => {
    filters.resetFilters();
    journey.clear();
  }, [filters.resetFilters, journey.clear]);

  const onDatasetLoaded = useCallback(
    (message) => {
      setSelectedStationId(null);
      resetAllFiltersAndJourney();
      showToast(message);
      viewport.scheduleFitAfterDatasetLoad();
    },
    [resetAllFiltersAndJourney, showToast, viewport.scheduleFitAfterDatasetLoad]
  );

  const datasetActions = useDatasetActions(nhleData, onDatasetLoaded);

  const { exportSvg, exportPng } = usePosterExport({
    svgRef,
    viewMode: viewMode === 'split' ? 'beck' : viewMode,
    layout,
    mode: filters.mode,
    enabledLines: filters.enabledLines,
    sourceLabel: nhleData.sourceLabel,
    stats: filters.stats,
    isDark,
    showToast,
  });

  const handleFocusLine = useCallback(
    (lineId) => viewport.focusLine(lineId, filters.ensureLinesEnabled),
    [viewport.focusLine, filters.ensureLinesEnabled]
  );

  const handleSelectStation = useCallback(
    (station) => {
      if (journey.consumeStationPick(station)) return;
      setSelectedStationId(station ? station.id : null);
    },
    [journey.consumeStationPick]
  );

  const handleJumpToStation = useCallback(
    (station) => {
      if (!station) return;
      filters.ensureLinesEnabled(station.activeLineIds);
      setSelectedStationId(station.id);
      viewport.focusStation(station, 2.25);
      if (isMobileViewport()) setIsFilterOpen(false);
    },
    [filters.ensureLinesEnabled, viewport.focusStation]
  );

  const handleDoubleClickStation = useCallback(
    (station) => {
      if (!station) return;
      setSelectedStationId(station.id);
      viewport.focusStation(station, 2.4);
    },
    [viewport.focusStation]
  );

  const handleOpenSearch = useCallback(() => {
    setIsFilterOpen(true);
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    });
  }, []);

  const handleCopyShareLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(getShareableUrl());
      showToast('Copied shareable deep link to clipboard');
    } catch {
      showToast('URL updated — copy from your browser address bar');
    }
  }, [showToast]);

  const handleStartJourneyFrom = useCallback(
    (station) => {
      if (!station) return;
      journey.startFrom(station);
      setIsFilterOpen(true);
    },
    [journey.startFrom]
  );

  const handleToggleColorblind = useCallback(() => {
    const next = !colorblindMode;
    setColorblindMode(next);
    showToast(
      next ? 'Colorblind-safe line patterns enabled' : 'Colorblind-safe line patterns disabled'
    );
  }, [colorblindMode, showToast]);

  const handleImportPassport = useCallback(
    async (file) => {
      const res = await visited.importPassportJson(file);
      if (res.ok) {
        showToast(
          res.added > 0
            ? `Imported ${res.added} new site${res.added === 1 ? '' : 's'} into Heritage Passport`
            : `Passport up to date (${res.total} sites already stamped)`
        );
      } else {
        showToast(res.error);
      }
    },
    [visited.importPassportJson, showToast]
  );

  const triggerUpload = useCallback(() => fileInputRef.current?.click(), []);

  useKeyboardShortcuts({
    onOpenSearch: handleOpenSearch,
    onZoomIn: viewport.zoomIn,
    onZoomOut: viewport.zoomOut,
    onFitToNetwork: viewport.fitToNetwork,
    onToggleFilter: () => setIsFilterOpen((prev) => !prev),
    onEscape: () => {
      setPosterModalOpen(false);
      journey.cancelPicking();
      setSelectedStationId(null);
      setHoveredLineId(null);
      setHoveredStation(null);
    },
  });

  const filterRailDataset = useMemo(
    () => ({
      activePresetId: nhleData.activePresetId,
      isCustomData: nhleData.isCustomData,
      isLoading: nhleData.isLoading,
      sourceLabel: nhleData.sourceLabel,
      sourceType: nhleData.sourceType,
      triggerUpload,
      ...datasetActions,
    }),
    [
      nhleData.activePresetId,
      nhleData.isCustomData,
      nhleData.isLoading,
      nhleData.sourceLabel,
      nhleData.sourceType,
      triggerUpload,
      datasetActions,
    ]
  );

  const filterRailJourney = useMemo(
    () => ({
      ...journey,
      onTogglePickTarget: (target) => {
        journey.togglePickTarget(target);
        if (isMobileViewport()) setIsFilterOpen(false);
      },
      onExportGpx: () => showToast('Exported Heritage Journey GPX route'),
    }),
    [journey, showToast]
  );

  const filterRailPassport = useMemo(
    () => ({
      visitedIds: visited.visitedIds,
      onExport: () => {
        visited.exportPassportJson();
        showToast('Exported Heritage Passport JSON');
      },
      onImport: handleImportPassport,
      onClear: () => {
        visited.clearPassport();
        showToast('Cleared Heritage Passport');
      },
    }),
    [visited.visitedIds, visited.exportPassportJson, visited.clearPassport, handleImportPassport, showToast]
  );

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-tube-cream font-sans text-tube-ink dark:bg-tube-slate dark:text-slate-100">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.geojson,.csv,application/json,application/geo+json,text/csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            datasetActions.uploadFile(file);
            e.target.value = '';
          }
        }}
      />

      <MapViewport
        viewMode={viewMode}
        svgRef={svgRef}
        geoMapRef={geoMapRef}
        layout={layout}
        panZoom={panZoom}
        filters={filters}
        selectedStation={selectedStation}
        hoveredLineId={hoveredLineId}
        hoveredStation={hoveredStation}
        activeJourney={journey.active}
        visitedIds={visited.visitedIds}
        colorblindMode={colorblindMode}
        morphProgress={morphProgress}
        isDark={isDark}
        showGrid={showGrid}
        isLoadingData={nhleData.isLoading}
        onHoverLine={setHoveredLineId}
        onHoverStation={setHoveredStation}
        onSelectStation={handleSelectStation}
        onDoubleClickStation={handleDoubleClickStation}
        onFocusLine={handleFocusLine}
        onClearSelection={() => {
          setSelectedStationId(null);
          setHoveredLineId(null);
        }}
        onClearGeoSelection={() => setSelectedStationId(null)}
        onDropFile={datasetActions.uploadFile}
        onGeoZoomChange={viewport.setMapZoomPercent}
        onFetchMapBounds={datasetActions.fetchMapBounds}
      />

      <HeaderBar
        stats={filters.stats}
        mode={filters.mode}
        viewMode={viewMode}
        isFilterOpen={isFilterOpen}
        isCustomData={nhleData.isCustomData}
        sourceLabel={nhleData.sourceLabel}
        onToggleFilter={() => setIsFilterOpen((v) => !v)}
        onViewModeChange={handleViewModeChange}
        onOpenSearch={handleOpenSearch}
        onCopyShareLink={handleCopyShareLink}
        onTriggerUpload={triggerUpload}
      />

      <ActiveFilterChips
        isFilterOpen={isFilterOpen}
        atRiskOnly={filters.atRiskOnly}
        interchangesOnly={filters.interchangesOnly}
        selectedArea={filters.selectedArea}
        enabledLineCount={filters.enabledLines.size}
        totalLineCount={layout.lines.length}
        activeJourney={journey.active}
        onClearAtRisk={() => filters.setAtRiskOnly(false)}
        onClearInterchanges={() => filters.setInterchangesOnly(false)}
        onClearArea={() => filters.setSelectedArea('all')}
        onEnableAllLines={filters.enableAllLines}
        onClearJourney={journey.clear}
        onResetAll={resetAllFiltersAndJourney}
      />

      <FilterRail
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        isDark={isDark}
        searchInputRef={searchInputRef}
        stations={layout.stations}
        lines={layout.lines}
        facets={nhleData.facets}
        hoveredLineId={hoveredLineId}
        onHoverLine={setHoveredLineId}
        onJumpToStation={handleJumpToStation}
        onFocusLine={handleFocusLine}
        onModeChange={(nextMode) => {
          filters.handleModeChange(nextMode);
          setHoveredLineId(null);
        }}
        filters={filters}
        dataset={filterRailDataset}
        journey={filterRailJourney}
        passport={filterRailPassport}
      />

      {filters.mode === 'period' && viewMode === 'beck' && (
        <TimelineScrubber
          activeEraIndex={filters.timelineEraIndex}
          isPlaying={filters.timelinePlaying}
          isDark={isDark}
          onEraIndexChange={filters.handleTimelineEraChange}
          onTogglePlay={filters.setTimelinePlaying}
          onResetAll={filters.enableAllLines}
        />
      )}

      {!isFilterOpen && (
        <LegendPanel
          lines={layout.lines}
          enabledLines={filters.enabledLines}
          colorblindMode={colorblindMode}
          isDark={isDark}
          mode={filters.mode}
          onHoverLine={setHoveredLineId}
          onToggleLine={filters.toggleLine}
        />
      )}

      {viewMode === 'beck' && !selectedStation && (
        <OverviewMinimap
          layout={layout}
          enabledLines={filters.enabledLines}
          viewBox={panZoom.viewBox}
          zoomPercent={panZoom.zoomPercent}
          isDark={isDark}
          onPanToSvgPoint={panZoom.panToPoint}
        />
      )}

      <StationDrawer
        station={selectedStation}
        isDark={isDark}
        isVisited={selectedStation ? visited.isVisited(selectedStation.listEntry) : false}
        visitMeta={selectedStation ? visited.getVisitMeta(selectedStation.listEntry) : null}
        onToggleVisited={(id) => {
          const wasVisited = visited.isVisited(id);
          visited.toggleVisited(id);
          showToast(wasVisited ? 'Removed from Heritage Passport' : 'Stamped in Heritage Passport!');
        }}
        onUpdateVisitMeta={visited.updateVisitMeta}
        onClose={() => setSelectedStationId(null)}
        onSelectStation={(nb) => {
          const full = layout.stations.find((s) => s.id === nb.id);
          if (full) handleJumpToStation(full);
        }}
        onZoomToStation={(st) => viewport.focusStation(st, 2.35)}
        onStartJourneyFrom={handleStartJourneyFrom}
        onCopyShareLink={handleCopyShareLink}
      />

      <MapControls
        zoomPercent={viewport.zoomPercent}
        isDark={isDark}
        showGrid={showGrid}
        colorblindMode={colorblindMode}
        onZoomIn={viewport.zoomIn}
        onZoomOut={viewport.zoomOut}
        onFitToNetwork={viewport.fitToNetwork}
        onToggleTheme={toggleTheme}
        onToggleGrid={() => setShowGrid((g) => !g)}
        onToggleColorblind={handleToggleColorblind}
        onExportSvg={() => exportSvg()}
        onExportPng={() => exportPng()}
        onOpenPosterStudio={() => {
          if (viewMode === 'map') {
            showToast('Switch to Beck Schematic view to customize print posters');
          } else {
            setPosterModalOpen(true);
          }
        }}
      />

      <PosterExportModal
        isOpen={posterModalOpen}
        defaultTitle="NHLE Heritage Underground"
        showGrid={showGrid}
        onClose={() => setPosterModalOpen(false)}
        onExportSvg={(opts) => exportSvg(opts)}
        onExportPng={(opts) => exportPng(opts)}
      />

      <StatusOverlays
        journeyPickingTarget={journey.pickingTarget}
        onCancelJourneyPick={journey.cancelPicking}
        dataError={nhleData.error}
        onClearDataError={nhleData.clearError}
        toast={toast}
      />
    </main>
  );
}
