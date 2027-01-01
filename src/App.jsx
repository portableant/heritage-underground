import React, {
  useState,
  useMemo,
  useRef,
  useEffect,
  useCallback,
  lazy,
  Suspense,
} from 'react';
import { AlertCircle, CheckCircle2, X, Loader2, Crosshair } from 'lucide-react';
import { useNhleData } from './hooks/useNhleData.js';
import { useSchematicLayout } from './hooks/useSchematicLayout.js';
import { usePanZoom } from './hooks/usePanZoom.js';
import { useMapFilters } from './hooks/useMapFilters.js';
import { useVisitedSites } from './hooks/useVisitedSites.js';
import { useReducedMotion } from './hooks/useReducedMotion.js';
import { useViewMorph } from './hooks/useViewMorph.js';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts.js';
import { usePosterExport } from './hooks/usePosterExport.js';
import { readUrlState, writeUrlState, getShareableUrl } from './hooks/useUrlState.js';
import { planHeritageJourney } from './utils/journeyPlanner.js';
import { TubeMapCanvas } from './components/TubeMapCanvas.jsx';
import { SplitCompareCurtain } from './components/SplitCompareCurtain.jsx';
import { HeaderBar } from './components/HeaderBar.jsx';
import { FilterRail } from './components/FilterRail.jsx';
import { ActiveFilterChips } from './components/ActiveFilterChips.jsx';
import { StationDrawer } from './components/StationDrawer.jsx';
import { LegendPanel } from './components/LegendPanel.jsx';
import { OverviewMinimap } from './components/OverviewMinimap.jsx';
import { MapControls } from './components/MapControls.jsx';
import { TimelineScrubber } from './components/TimelineScrubber.jsx';
import { PosterExportModal } from './components/PosterExportModal.jsx';

const GeoMapCanvas = lazy(() => import('./components/GeoMapCanvas.jsx'));

export default function App() {
  const initialUrl = useMemo(() => readUrlState(), []);
  const reducedMotion = useReducedMotion();

  const {
    records,
    activePresetId,
    sourceLabel,
    sourceType,
    isCustomData,
    isLoading: isLoadingData,
    error: dataError,
    facets,
    loadPreset,
    loadLiveHistoricEngland,
    loadLiveHeritageAtRisk,
    loadByPostcodeOrPlace,
    loadNearCoordinates,
    loadFromFile,
    resetToSample,
    clearError,
  } = useNhleData(initialUrl.preset);

  const {
    visitedIds,
    toggleVisited,
    isVisited,
    getVisitMeta,
    updateVisitMeta,
    exportPassportJson,
    importPassportJson,
    clearPassport,
  } = useVisitedSites();

  // Theme, display & view morph state
  const [isDark, setIsDark] = useState(() => initialUrl.theme === 'dark');
  const [showGrid, setShowGrid] = useState(true);
  const [colorblindMode, setColorblindMode] = useState(false);
  const [mapZoomPercent, setMapZoomPercent] = useState(100);
  const [posterModalOpen, setPosterModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const { viewMode, morphProgress, handleViewModeChange } = useViewMorph(
    initialUrl.view || 'beck',
    reducedMotion
  );

  // Journey Planner state (supports direct click-on-map station picking)
  const [journeyOpen, setJourneyOpen] = useState(() => Boolean(initialUrl.from || initialUrl.to));
  const [journeyFromId, setJourneyFromId] = useState(() => initialUrl.from || null);
  const [journeyToId, setJourneyToId] = useState(() => initialUrl.to || null);
  const [journeyPickingTarget, setJourneyPickingTarget] = useState(null); // 'from' | 'to' | null

  // UI chrome state
  const [isFilterOpen, setIsFilterOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1120 : true
  );
  const [selectedStationId, setSelectedStationId] = useState(() => initialUrl.station || null);
  const [hoveredLineId, setHoveredLineId] = useState(null);
  const [hoveredStation, setHoveredStation] = useState(null);
  const [toast, setToast] = useState(null);

  const svgRef = useRef(null);
  const geoMapRef = useRef(null);
  const fileInputRef = useRef(null);
  const searchInputRef = useRef(null);

  const showToast = useCallback((message) => setToast(message), []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Compute Beck schematic layout & filter state
  const [modeHolder, setModeHolder] = useState(() => initialUrl.mode || 'designation');
  const layout = useSchematicLayout(records, modeHolder);
  const filters = useMapFilters(initialUrl, layout.stations);

  // Keep layout mode synced with filter hook mode
  useEffect(() => {
    if (filters.mode !== modeHolder) setModeHolder(filters.mode);
  }, [filters.mode, modeHolder]);

  // Sync shareable deep-link URL hash
  useEffect(() => {
    writeUrlState({
      preset: activePresetId,
      mode: filters.mode,
      view: viewMode,
      isDark,
      stationId: selectedStationId,
      atRiskOnly: filters.atRiskOnly,
      interchangesOnly: filters.interchangesOnly,
      selectedArea: filters.selectedArea,
      journeyFromId,
      journeyToId,
    });
  }, [
    activePresetId,
    filters.mode,
    viewMode,
    isDark,
    selectedStationId,
    filters.atRiskOnly,
    filters.interchangesOnly,
    filters.selectedArea,
    journeyFromId,
    journeyToId,
  ]);

  const panZoom = usePanZoom({
    contentWidth: layout.width,
    contentHeight: layout.height,
    initialBounds: layout.bounds,
    leftInset: isFilterOpen ? 356 : 0,
    rightInset: selectedStationId ? 420 : 0,
  });

  // Fit viewport once the initial lazy-loaded dataset populates stations
  const didInitialFitRef = useRef(false);
  useEffect(() => {
    if (didInitialFitRef.current || layout.stations.length === 0) return;
    didInitialFitRef.current = true;
    panZoom.fitToBounds(layout.bounds, false);
  }, [layout.stations.length, layout.bounds, panZoom]);

  const activeJourney = useMemo(() => {
    if (!journeyFromId || !journeyToId || journeyFromId === journeyToId) return null;
    return planHeritageJourney(layout, journeyFromId, journeyToId);
  }, [layout, journeyFromId, journeyToId]);

  const selectedStation = useMemo(
    () => layout.stations.find((s) => s.id === selectedStationId) || null,
    [layout.stations, selectedStationId]
  );

  const focusStationOnActiveView = useCallback(
    (station, zoomLevel = 2.25) => {
      if (!station) return;
      if (viewMode === 'map') geoMapRef.current?.flyToStation(station);
      else if (viewMode === 'split') {
        panZoom.zoomToPoint(station.x, station.y, zoomLevel);
        geoMapRef.current?.flyToStation(station);
      } else {
        panZoom.zoomToPoint(station.x, station.y, zoomLevel);
      }
    },
    [viewMode, panZoom]
  );

  const handleFocusLine = useCallback(
    (lineId) => {
      const lineStations = layout.stations.filter((s) => s.activeLineIds.includes(lineId));
      if (lineStations.length === 0) return;

      filters.ensureLinesEnabled([lineId]);

      if (viewMode === 'map' || viewMode === 'split') {
        geoMapRef.current?.fitToStations(lineStations);
        if (viewMode === 'map') return;
      }

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      lineStations.forEach((s) => {
        if (s.x < minX) minX = s.x;
        if (s.y < minY) minY = s.y;
        if (s.x > maxX) maxX = s.x;
        if (s.y > maxY) maxY = s.y;
      });
      panZoom.fitToBounds(
        { minX: minX - 110, minY: minY - 90, maxX: maxX + 110, maxY: maxY + 90 },
        !reducedMotion
      );
    },
    [layout.stations, filters, viewMode, panZoom, reducedMotion]
  );

  const handleSelectStation = useCallback(
    (station) => {
      if (station && journeyPickingTarget) {
        if (journeyPickingTarget === 'from') {
          setJourneyFromId(station.id);
          showToast(`Journey Origin (A) set to ${station.shortName || station.name}`);
        } else {
          setJourneyToId(station.id);
          showToast(`Journey Destination (B) set to ${station.shortName || station.name}`);
        }
        setJourneyPickingTarget(null);
        setJourneyOpen(true);
        return;
      }
      setSelectedStationId(station ? station.id : null);
    },
    [journeyPickingTarget, showToast]
  );

  const handleJumpToStation = useCallback(
    (station) => {
      if (!station) return;
      filters.ensureLinesEnabled(station.activeLineIds);
      setSelectedStationId(station.id);
      focusStationOnActiveView(station, 2.25);
      if (window.innerWidth < 1024) setIsFilterOpen(false);
    },
    [filters, focusStationOnActiveView]
  );

  const handleDoubleClickStation = useCallback(
    (station) => {
      if (!station) return;
      setSelectedStationId(station.id);
      focusStationOnActiveView(station, 2.4);
    },
    [focusStationOnActiveView]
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
      setJourneyFromId(station.id);
      setJourneyOpen(true);
      setIsFilterOpen(true);
      showToast(`Journey origin set to ${station.shortName || station.name}`);
    },
    [showToast]
  );

  const resetAllFiltersAndJourney = useCallback(() => {
    filters.resetFilters();
    setJourneyFromId(null);
    setJourneyToId(null);
    setJourneyPickingTarget(null);
  }, [filters]);

  const onDatasetLoaded = useCallback(
    (message) => {
      setSelectedStationId(null);
      resetAllFiltersAndJourney();
      showToast(message);
      setTimeout(() => {
        if (viewMode === 'map' || viewMode === 'split') geoMapRef.current?.fitToNetwork();
        if (viewMode !== 'map') panZoom.fitToBounds(undefined, !reducedMotion);
      }, 140);
    },
    [resetAllFiltersAndJourney, viewMode, panZoom, reducedMotion, showToast]
  );

  const handleSelectPreset = useCallback(
    async (presetId) => {
      const res = await loadPreset(presetId);
      if (res?.ok) onDatasetLoaded(`Loaded ${res.label} (${res.count} sites)`);
    },
    [loadPreset, onDatasetLoaded]
  );

  const handleFetchLiveNhle = useCallback(
    async (options) => {
      const res = await loadLiveHistoricEngland(options);
      if (res?.ok) onDatasetLoaded(`Fetched ${res.count} live NHLE sites from ${res.label}`);
    },
    [loadLiveHistoricEngland, onDatasetLoaded]
  );

  const handleFetchLiveHar = useCallback(
    async (options) => {
      const res = await loadLiveHeritageAtRisk(options);
      if (res?.ok) {
        onDatasetLoaded(`Fetched ${res.count} live 2026 Heritage at Risk sites in ${res.label}`);
      }
    },
    [loadLiveHeritageAtRisk, onDatasetLoaded]
  );

  const handleFetchByPostcode = useCallback(
    async (options) => {
      const res = await loadByPostcodeOrPlace(options);
      if (res?.ok) onDatasetLoaded(`Built local tube map for ${res.label} (${res.count} sites)`);
    },
    [loadByPostcodeOrPlace, onDatasetLoaded]
  );

  const handleFetchNearMe = useCallback(
    async (options) => {
      const res = await loadNearCoordinates(options);
      if (res?.ok) onDatasetLoaded(`Built local tube map near you (${res.count} sites)`);
    },
    [loadNearCoordinates, onDatasetLoaded]
  );

  const handleFetchMapBounds = useCallback(
    async (bbox) => {
      const res = await loadLiveHistoricEngland({
        customBbox: bbox,
        customLabel: 'Map Viewport',
        layerIds: ['grade-i', 'grade-ii-star', 'scheduled-monument', 'park-garden', 'world-heritage'],
        maxTotal: 65,
      });
      if (res?.ok) onDatasetLoaded(`Loaded ${res.count} live NHLE sites in current map view`);
    },
    [loadLiveHistoricEngland, onDatasetLoaded]
  );

  const handleFileUpload = useCallback(
    async (file) => {
      const res = await loadFromFile(file);
      if (res?.ok) onDatasetLoaded(`Loaded ${res.label} (${res.count} sites)`);
    },
    [loadFromFile, onDatasetLoaded]
  );

  const handleResetSample = useCallback(async () => {
    const res = await resetToSample();
    if (res?.ok) onDatasetLoaded('Restored England Highlights dataset');
  }, [resetToSample, onDatasetLoaded]);

  const { exportSvg, exportPng } = usePosterExport({
    svgRef,
    viewMode: viewMode === 'split' ? 'beck' : viewMode,
    layout,
    mode: filters.mode,
    enabledLines: filters.enabledLines,
    sourceLabel,
    stats: filters.stats,
    isDark,
    showToast,
  });

  const handleZoomIn = useCallback(() => {
    if (viewMode === 'map' || viewMode === 'split') geoMapRef.current?.zoomIn();
    if (viewMode !== 'map') panZoom.zoomIn();
  }, [viewMode, panZoom]);

  const handleZoomOut = useCallback(() => {
    if (viewMode === 'map' || viewMode === 'split') geoMapRef.current?.zoomOut();
    if (viewMode !== 'map') panZoom.zoomOut();
  }, [viewMode, panZoom]);

  const handleFitToNetwork = useCallback(() => {
    if (viewMode === 'map' || viewMode === 'split') geoMapRef.current?.fitToNetwork();
    if (viewMode !== 'map') panZoom.fitToBounds(layout.bounds, !reducedMotion);
  }, [viewMode, panZoom, layout.bounds, reducedMotion]);

  useKeyboardShortcuts({
    onOpenSearch: handleOpenSearch,
    onZoomIn: handleZoomIn,
    onZoomOut: handleZoomOut,
    onFitToNetwork: handleFitToNetwork,
    onToggleFilter: () => setIsFilterOpen((prev) => !prev),
    onEscape: () => {
      setPosterModalOpen(false);
      setJourneyPickingTarget(null);
      setSelectedStationId(null);
      setHoveredLineId(null);
      setHoveredStation(null);
    },
  });

  const handleImportPassport = useCallback(
    async (file) => {
      const res = await importPassportJson(file);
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
    [importPassportJson, showToast]
  );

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
      onHoverLine={setHoveredLineId}
      onHoverStation={setHoveredStation}
      onSelectStation={handleSelectStation}
      onDoubleClickStation={handleDoubleClickStation}
      onFocusLine={handleFocusLine}
      onClearSelection={() => {
        setSelectedStationId(null);
        setHoveredLineId(null);
      }}
      onDropFile={handleFileUpload}
    />
  );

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
        onSelectStation={handleSelectStation}
        onClearSelection={() => setSelectedStationId(null)}
        onZoomChange={setMapZoomPercent}
        onFetchCurrentBounds={viewMode === 'map' ? handleFetchMapBounds : undefined}
      />
    </Suspense>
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
            handleFileUpload(file);
            e.target.value = '';
          }
        }}
      />

      {viewMode === 'beck' ? (
        beckPane
      ) : viewMode === 'map' ? (
        geoPane
      ) : (
        <SplitCompareCurtain leftPane={beckPane} rightPane={geoPane} />
      )}

      <HeaderBar
        stats={filters.stats}
        mode={filters.mode}
        viewMode={viewMode}
        isFilterOpen={isFilterOpen}
        isCustomData={isCustomData}
        sourceLabel={sourceLabel}
        onToggleFilter={() => setIsFilterOpen((v) => !v)}
        onViewModeChange={handleViewModeChange}
        onOpenSearch={handleOpenSearch}
        onCopyShareLink={handleCopyShareLink}
        onTriggerUpload={() => fileInputRef.current?.click()}
      />

      {/* Active Click-on-Map Journey Picking Prompt */}
      {journeyPickingTarget && (
        <div
          role="status"
          className="fixed left-1/2 top-[72px] z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-indigo-400/90 bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white shadow-xl dark:bg-indigo-500"
        >
          <Crosshair className="h-3.5 w-3.5" />
          <span>
            Click any station on the map to set{' '}
            {journeyPickingTarget === 'from' ? 'Origin (A)' : 'Destination (B)'}
          </span>
          <button
            type="button"
            onClick={() => setJourneyPickingTarget(null)}
            className="ml-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] hover:bg-white/30"
          >
            Cancel
          </button>
        </div>
      )}

      <ActiveFilterChips
        isFilterOpen={isFilterOpen}
        atRiskOnly={filters.atRiskOnly}
        interchangesOnly={filters.interchangesOnly}
        selectedArea={filters.selectedArea}
        enabledLineCount={filters.enabledLines.size}
        totalLineCount={layout.lines.length}
        activeJourney={activeJourney}
        onClearAtRisk={() => filters.setAtRiskOnly(false)}
        onClearInterchanges={() => filters.setInterchangesOnly(false)}
        onClearArea={() => filters.setSelectedArea('all')}
        onEnableAllLines={filters.enableAllLines}
        onClearJourney={() => {
          setJourneyFromId(null);
          setJourneyToId(null);
        }}
        onResetAll={resetAllFiltersAndJourney}
      />

      <FilterRail
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        searchInputRef={searchInputRef}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        stations={layout.stations}
        onJumpToStation={handleJumpToStation}
        mode={filters.mode}
        onModeChange={(nextMode) => {
          filters.handleModeChange(nextMode);
          setHoveredLineId(null);
        }}
        lines={layout.lines}
        enabledLines={filters.enabledLines}
        onToggleLine={filters.toggleLine}
        onSoloLine={filters.soloLine}
        onFocusLine={handleFocusLine}
        onEnableAllLines={filters.enableAllLines}
        onDisableAllLines={filters.disableAllLines}
        hideInactiveLines={filters.hideInactiveLines}
        onToggleHideInactive={() => filters.setHideInactiveLines((v) => !v)}
        atRiskOnly={filters.atRiskOnly}
        onToggleAtRiskOnly={() => filters.setAtRiskOnly((v) => !v)}
        interchangesOnly={filters.interchangesOnly}
        onToggleInterchangesOnly={() => filters.setInterchangesOnly((v) => !v)}
        selectedArea={filters.selectedArea}
        onSelectedAreaChange={filters.setSelectedArea}
        facets={facets}
        isDark={isDark}
        hoveredLineId={hoveredLineId}
        onHoverLine={setHoveredLineId}
        activePresetId={activePresetId}
        isCustomData={isCustomData}
        isLoadingData={isLoadingData}
        sourceLabel={sourceLabel}
        sourceType={sourceType}
        onSelectPreset={handleSelectPreset}
        onFetchLiveNhle={handleFetchLiveNhle}
        onFetchLiveHar={handleFetchLiveHar}
        onFetchByPostcode={handleFetchByPostcode}
        onFetchNearMe={handleFetchNearMe}
        onTriggerUpload={() => fileInputRef.current?.click()}
        onResetSample={handleResetSample}
        journeyOpen={journeyOpen}
        onToggleJourneyOpen={() => setJourneyOpen((v) => !v)}
        journeyFromId={journeyFromId}
        journeyToId={journeyToId}
        activeJourney={activeJourney}
        journeyPickingTarget={journeyPickingTarget}
        onJourneyFromChange={setJourneyFromId}
        onJourneyToChange={setJourneyToId}
        onToggleJourneyPickTarget={(target) => {
          setJourneyPickingTarget((prev) => (prev === target ? null : target));
          if (window.innerWidth < 1024) setIsFilterOpen(false);
        }}
        onJourneySwap={() => {
          setJourneyFromId(journeyToId);
          setJourneyToId(journeyFromId);
        }}
        onJourneyClear={() => {
          setJourneyFromId(null);
          setJourneyToId(null);
          setJourneyPickingTarget(null);
        }}
        onExportGpx={() => showToast('Exported Heritage Journey GPX route')}
        visitedIds={visitedIds}
        onExportPassport={() => {
          exportPassportJson();
          showToast('Exported Heritage Passport JSON');
        }}
        onImportPassport={handleImportPassport}
        onClearPassport={() => {
          clearPassport();
          showToast('Cleared Heritage Passport');
        }}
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
        isVisited={selectedStation ? isVisited(selectedStation.listEntry) : false}
        visitMeta={selectedStation ? getVisitMeta(selectedStation.listEntry) : null}
        onToggleVisited={(id) => {
          const wasVisited = isVisited(id);
          toggleVisited(id);
          showToast(wasVisited ? 'Removed from Heritage Passport' : 'Stamped in Heritage Passport!');
        }}
        onUpdateVisitMeta={updateVisitMeta}
        onClose={() => setSelectedStationId(null)}
        onSelectStation={(nb) => {
          const full = layout.stations.find((s) => s.id === nb.id);
          if (full) handleJumpToStation(full);
        }}
        onZoomToStation={(st) => focusStationOnActiveView(st, 2.35)}
        onStartJourneyFrom={handleStartJourneyFrom}
        onCopyShareLink={handleCopyShareLink}
      />

      <MapControls
        zoomPercent={viewMode === 'map' ? mapZoomPercent : panZoom.zoomPercent}
        isDark={isDark}
        showGrid={showGrid}
        colorblindMode={colorblindMode}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFitToNetwork={handleFitToNetwork}
        onToggleTheme={() => setIsDark((d) => !d)}
        onToggleGrid={() => setShowGrid((g) => !g)}
        onToggleColorblind={() => {
          setColorblindMode((v) => {
            showToast(
              !v
                ? 'Colorblind-safe line patterns enabled'
                : 'Colorblind-safe line patterns disabled'
            );
            return !v;
          });
        }}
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

      {dataError && (
        <div
          role="alert"
          className="fixed bottom-4 left-1/2 z-40 flex max-w-md -translate-x-1/2 items-center gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-800 shadow-lg dark:border-red-800 dark:bg-red-950/95 dark:text-red-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{dataError}</span>
          <button
            type="button"
            onClick={clearError}
            aria-label="Dismiss error"
            className="ml-1 rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-900"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-200 bg-tube-ink px-4 py-2 text-xs font-bold text-white shadow-xl dark:border-slate-700 dark:bg-sky-400 dark:text-slate-950"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 dark:text-slate-950" />
          <span>{toast}</span>
        </div>
      )}
    </main>
  );
}
