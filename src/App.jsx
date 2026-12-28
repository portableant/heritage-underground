import React, {
  useState,
  useMemo,
  useRef,
  useEffect,
  useCallback,
  lazy,
  Suspense,
} from 'react';
import { AlertCircle, CheckCircle2, X, Loader2 } from 'lucide-react';
import { useNhleData } from './hooks/useNhleData.js';
import { useSchematicLayout } from './hooks/useSchematicLayout.js';
import { usePanZoom } from './hooks/usePanZoom.js';
import { useVisitedSites } from './hooks/useVisitedSites.js';
import { readUrlState, writeUrlState, getShareableUrl } from './hooks/useUrlState.js';
import { getLinesForMode, PERIOD_LINES } from './utils/colours.js';
import { planHeritageJourney } from './utils/journeyPlanner.js';
import { buildPosterSvg } from './utils/posterExport.js';
import { TubeMapCanvas } from './components/TubeMapCanvas.jsx';
import { HeaderBar } from './components/HeaderBar.jsx';
import { FilterRail } from './components/FilterRail.jsx';
import { StationDrawer } from './components/StationDrawer.jsx';
import { LegendPanel } from './components/LegendPanel.jsx';
import { MapControls } from './components/MapControls.jsx';
import { TimelineScrubber } from './components/TimelineScrubber.jsx';

const GeoMapCanvas = lazy(() => import('./components/GeoMapCanvas.jsx'));

export default function App() {
  const initialUrl = useMemo(() => readUrlState(), []);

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
    loadFromFile,
    resetToSample,
    clearError,
  } = useNhleData();

  // Heritage Passport (localStorage visited tracker)
  const {
    visitedIds,
    toggleVisited,
    isVisited,
    exportPassportJson,
    clearPassport,
  } = useVisitedSites();

  // Theme, display & projection state (initialised from deep-link URL hash if present)
  const [isDark, setIsDark] = useState(() => initialUrl.theme === 'dark');
  const [showGrid, setShowGrid] = useState(true);
  const [colorblindMode, setColorblindMode] = useState(false);
  const [viewMode, setViewMode] = useState(() => initialUrl.view || 'beck'); // 'beck' | 'map'
  const [morphProgress, setMorphProgress] = useState(0); // 0 = Beck, 1 = Geo morph
  const [mapZoomPercent, setMapZoomPercent] = useState(100);

  // Layout mode: 'designation' | 'period'
  const [mode, setMode] = useState(() => initialUrl.mode || 'designation');

  // Historical Timeline Scrubber state (active in 'period' mode)
  const [timelineEraIndex, setTimelineEraIndex] = useState(PERIOD_LINES.length - 1);
  const [timelinePlaying, setTimelinePlaying] = useState(false);

  // Filter state
  const [enabledLines, setEnabledLines] = useState(
    () => new Set(getLinesForMode(initialUrl.mode || 'designation').map((l) => l.id))
  );
  const [hideInactiveLines, setHideInactiveLines] = useState(false);
  const [atRiskOnly, setAtRiskOnly] = useState(() => Boolean(initialUrl.risk));
  const [interchangesOnly, setInterchangesOnly] = useState(() => Boolean(initialUrl.hubs));
  const [selectedArea, setSelectedArea] = useState(() => initialUrl.area || 'all');
  const [searchQuery, setSearchQuery] = useState('');

  // TfL-style Heritage Journey Planner state
  const [journeyOpen, setJourneyOpen] = useState(
    () => Boolean(initialUrl.from || initialUrl.to)
  );
  const [journeyFromId, setJourneyFromId] = useState(() => initialUrl.from || null);
  const [journeyToId, setJourneyToId] = useState(() => initialUrl.to || null);

  // UI chrome state (FilterRail defaults open on wide desktop, collapsed on mobile/tablet)
  const [isFilterOpen, setIsFilterOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1120 : true
  );
  const [selectedStationId, setSelectedStationId] = useState(
    () => initialUrl.station || null
  );
  const [hoveredLineId, setHoveredLineId] = useState(null);
  const [hoveredStation, setHoveredStation] = useState(null);
  const [toast, setToast] = useState(null);

  const svgRef = useRef(null);
  const geoMapRef = useRef(null);
  const fileInputRef = useRef(null);
  const searchInputRef = useRef(null);
  const morphRafRef = useRef(null);

  const showToast = useCallback((message) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Restore deep-linked regional preset on first mount if specified in URL hash
  const restoredPresetRef = useRef(false);
  useEffect(() => {
    if (restoredPresetRef.current) return;
    restoredPresetRef.current = true;
    if (initialUrl.preset && initialUrl.preset !== 'national-highlights') {
      loadPreset(initialUrl.preset);
    }
  }, [initialUrl.preset, loadPreset]);

  // Sync Tailwind darkMode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  // Sync shareable deep-link URL hash whenever key view/filter/station state changes
  useEffect(() => {
    writeUrlState({
      preset: activePresetId,
      mode,
      view: viewMode,
      isDark,
      stationId: selectedStationId,
      atRiskOnly,
      interchangesOnly,
      selectedArea,
      journeyFromId,
      journeyToId,
    });
  }, [
    activePresetId,
    mode,
    viewMode,
    isDark,
    selectedStationId,
    atRiskOnly,
    interchangesOnly,
    selectedArea,
    journeyFromId,
    journeyToId,
  ]);

  // Compute Harry Beck schematic layout
  const layout = useSchematicLayout(records, mode);

  // Sidebar-aware SVG pan/zoom: frames England cleanly beside open desktop FilterRail / StationDrawer
  const panZoom = usePanZoom({
    contentWidth: layout.width,
    contentHeight: layout.height,
    initialBounds: layout.bounds,
    leftInset: isFilterOpen ? 356 : 0,
    rightInset: selectedStationId ? 420 : 0,
  });

  // Smooth animated morph transition when switching between Beck Schematic <-> MapLibre Geo
  const handleViewModeChange = useCallback(
    (targetView) => {
      if (targetView === viewMode) return;
      if (morphRafRef.current) {
        cancelAnimationFrame(morphRafRef.current);
        morphRafRef.current = null;
      }

      if (targetView === 'map') {
        // Animate stations smoothly from Beck grid (0) -> linear geographic positions (1), then mount MapLibre
        const start = performance.now();
        const duration = 340;
        const step = (now) => {
          const t = Math.min(1, (now - start) / duration);
          const ease = 1 - Math.pow(1 - t, 3);
          setMorphProgress(ease);
          if (t < 1) {
            morphRafRef.current = requestAnimationFrame(step);
          } else {
            morphRafRef.current = null;
            setViewMode('map');
            setMorphProgress(0);
          }
        };
        morphRafRef.current = requestAnimationFrame(step);
      } else {
        // Switch back to Beck SVG starting at geographic morph (1) -> snap smoothly to Beck grid (0)
        setViewMode('beck');
        setMorphProgress(1);
        const start = performance.now();
        const duration = 380;
        const step = (now) => {
          const t = Math.min(1, (now - start) / duration);
          const ease = 1 - Math.pow(1 - t, 3);
          setMorphProgress(1 - ease);
          if (t < 1) {
            morphRafRef.current = requestAnimationFrame(step);
          } else {
            morphRafRef.current = null;
            setMorphProgress(0);
          }
        };
        morphRafRef.current = requestAnimationFrame(step);
      }
    },
    [viewMode]
  );

  useEffect(
    () => () => {
      if (morphRafRef.current) cancelAnimationFrame(morphRafRef.current);
    },
    []
  );

  // Sync timeline scrubber with enabled period lines when in 'period' mode
  const handleTimelineEraChange = useCallback((nextOrUpdater) => {
    setTimelineEraIndex((prev) => {
      const nextIdx =
        typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      const activeIds = PERIOD_LINES.slice(0, nextIdx + 1).map((p) => p.id);
      setEnabledLines(new Set(activeIds));
      return nextIdx;
    });
  }, []);

  // Compute active Heritage Journey route
  const activeJourney = useMemo(() => {
    if (!journeyFromId || !journeyToId || journeyFromId === journeyToId) return null;
    return planHeritageJourney(layout, journeyFromId, journeyToId);
  }, [layout, journeyFromId, journeyToId]);

  // Switch layout mode cleanly and enable all lines in the new mode
  const handleModeChange = useCallback((nextMode) => {
    setMode(nextMode);
    setTimelinePlaying(false);
    setTimelineEraIndex(PERIOD_LINES.length - 1);
    setEnabledLines(new Set(getLinesForMode(nextMode).map((l) => l.id)));
    setHoveredLineId(null);
  }, []);

  // Compute visible stations based on active line, risk, interchange, and area filters
  const visibleStationIds = useMemo(() => {
    const set = new Set();
    layout.stations.forEach((s) => {
      const matchesLine = s.activeLineIds.some((lid) => enabledLines.has(lid));
      if (!matchesLine) return;
      if (atRiskOnly && !s.atRisk) return;
      if (interchangesOnly && !s.isInterchange) return;

      if (selectedArea !== 'all') {
        const [kind, value] = selectedArea.split(':');
        if (kind === 'region' && s.region !== value) return;
        if (kind === 'county' && s.county !== value) return;
        if (kind === 'district' && s.district !== value) return;
      }

      set.add(s.id);
    });
    return set;
  }, [layout.stations, enabledLines, atRiskOnly, interchangesOnly, selectedArea]);

  const selectedStation = useMemo(
    () => layout.stations.find((s) => s.id === selectedStationId) || null,
    [layout.stations, selectedStationId]
  );

  // Live stats pill
  const stats = useMemo(() => {
    let interchanges = 0;
    let atRisk = 0;
    layout.stations.forEach((s) => {
      if (!visibleStationIds.has(s.id)) return;
      if (s.isInterchange) interchanges += 1;
      if (s.atRisk) atRisk += 1;
    });
    return {
      visibleStations: visibleStationIds.size,
      totalStations: layout.stations.length,
      interchanges,
      atRisk,
    };
  }, [layout.stations, visibleStationIds]);

  // Zoom / fly helper supporting both Beck SVG and MapLibre Geo views
  const focusStationOnActiveView = useCallback(
    (station, zoomLevel = 2.25) => {
      if (!station) return;
      if (viewMode === 'map') {
        geoMapRef.current?.flyToStation(station);
      } else {
        panZoom.zoomToPoint(station.x, station.y, zoomLevel);
      }
    },
    [viewMode, panZoom]
  );

  const handleSelectStation = useCallback((station) => {
    if (!station) {
      setSelectedStationId(null);
      return;
    }
    setSelectedStationId(station.id);
  }, []);

  const handleJumpToStation = useCallback(
    (station) => {
      if (!station) return;
      setEnabledLines((prev) => {
        if (station.activeLineIds.some((lid) => prev.has(lid))) return prev;
        const next = new Set(prev);
        station.activeLineIds.forEach((lid) => next.add(lid));
        return next;
      });
      setSelectedStationId(station.id);
      focusStationOnActiveView(station, 2.25);
      if (window.innerWidth < 1024) {
        setIsFilterOpen(false);
      }
    },
    [focusStationOnActiveView]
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
    const url = getShareableUrl();
    try {
      await navigator.clipboard.writeText(url);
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

  // Reset filter selections & smoothly fit viewport after loading any new dataset
  const onDatasetLoaded = useCallback(
    (message) => {
      setSelectedStationId(null);
      setSelectedArea('all');
      setAtRiskOnly(false);
      setInterchangesOnly(false);
      setJourneyFromId(null);
      setJourneyToId(null);
      setTimelinePlaying(false);
      setTimelineEraIndex(PERIOD_LINES.length - 1);
      setEnabledLines(new Set(getLinesForMode(mode).map((l) => l.id)));
      showToast(message);
      setTimeout(() => {
        if (viewMode === 'map') geoMapRef.current?.fitToNetwork();
        else panZoom.fitToBounds(undefined, true);
      }, 140);
    },
    [mode, viewMode, panZoom, showToast]
  );

  const handleSelectPreset = useCallback(
    async (presetId) => {
      const res = await loadPreset(presetId);
      if (res && res.ok) {
        onDatasetLoaded(`Loaded ${res.label} (${res.count} sites)`);
      }
    },
    [loadPreset, onDatasetLoaded]
  );

  const handleFetchLiveNhle = useCallback(
    async (options) => {
      const res = await loadLiveHistoricEngland(options);
      if (res && res.ok) {
        onDatasetLoaded(`Fetched ${res.count} live NHLE sites from ${res.label}`);
      }
    },
    [loadLiveHistoricEngland, onDatasetLoaded]
  );

  const handleFetchLiveHar = useCallback(
    async (options) => {
      const res = await loadLiveHeritageAtRisk(options);
      if (res && res.ok) {
        onDatasetLoaded(`Fetched ${res.count} live 2026 Heritage at Risk sites in ${res.label}`);
      }
    },
    [loadLiveHeritageAtRisk, onDatasetLoaded]
  );

  const handleFetchByPostcode = useCallback(
    async (options) => {
      const res = await loadByPostcodeOrPlace(options);
      if (res && res.ok) {
        onDatasetLoaded(`Built local tube map for ${res.label} (${res.count} sites)`);
      }
    },
    [loadByPostcodeOrPlace, onDatasetLoaded]
  );

  const handleFetchMapBounds = useCallback(
    async (bbox) => {
      const res = await loadLiveHistoricEngland({
        customBbox: bbox,
        customLabel: 'Map Viewport',
        layerIds: ['grade-i', 'grade-ii-star', 'scheduled-monument', 'park-garden', 'world-heritage'],
        maxTotal: 65,
      });
      if (res && res.ok) {
        onDatasetLoaded(`Loaded ${res.count} live NHLE sites in current map view`);
      }
    },
    [loadLiveHistoricEngland, onDatasetLoaded]
  );

  const handleFileUpload = useCallback(
    async (file) => {
      const res = await loadFromFile(file);
      if (res && res.ok) {
        onDatasetLoaded(`Loaded ${res.label} (${res.count} sites)`);
      }
    },
    [loadFromFile, onDatasetLoaded]
  );

  const handleResetSample = useCallback(() => {
    resetToSample();
    onDatasetLoaded('Restored England Highlights dataset');
  }, [resetToSample, onDatasetLoaded]);

  // Poster-grade standalone SVG export
  const handleExportSvg = useCallback(() => {
    if (viewMode !== 'beck' || !svgRef.current) {
      showToast('Switch to Beck Schematic view to export a print poster SVG');
      return;
    }
    const res = buildPosterSvg({
      svgEl: svgRef.current,
      layout,
      mode,
      enabledLines,
      sourceLabel,
      stats,
      isDark,
    });
    if (!res) return;
    const blob = new Blob([res.markup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nhle-heritage-underground-poster-${mode}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported print-ready Beck poster SVG');
  }, [viewMode, layout, mode, enabledLines, sourceLabel, stats, isDark, showToast]);

  // Poster-grade 2× PNG export
  const handleExportPng = useCallback(() => {
    if (viewMode !== 'beck' || !svgRef.current) {
      showToast('Switch to Beck Schematic view to export a print poster PNG');
      return;
    }
    const res = buildPosterSvg({
      svgEl: svgRef.current,
      layout,
      mode,
      enabledLines,
      sourceLabel,
      stats,
      isDark,
    });
    if (!res) return;
    const svgBlob = new Blob([res.markup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = res.width * scale;
      canvas.height = res.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = res.bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, res.width, res.height);
      URL.revokeObjectURL(url);

      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return;
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `nhle-heritage-underground-poster-${mode}.png`;
        a.click();
        URL.revokeObjectURL(pngUrl);
        showToast('Exported 2× print-ready poster PNG');
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      showToast('PNG export failed — try SVG export');
    };
    img.src = url;
  }, [viewMode, layout, mode, enabledLines, sourceLabel, stats, isDark, showToast]);

  // Unified zoom & fit handlers
  const handleZoomIn = useCallback(() => {
    if (viewMode === 'map') geoMapRef.current?.zoomIn();
    else panZoom.zoomIn();
  }, [viewMode, panZoom]);

  const handleZoomOut = useCallback(() => {
    if (viewMode === 'map') geoMapRef.current?.zoomOut();
    else panZoom.zoomOut();
  }, [viewMode, panZoom]);

  const handleFitToNetwork = useCallback(() => {
    if (viewMode === 'map') geoMapRef.current?.fitToNetwork();
    else panZoom.fitToBounds(layout.bounds, true);
  }, [viewMode, panZoom, layout.bounds]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      const target = e.target;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        handleOpenSearch();
        return;
      }

      if (e.key === 'Escape') {
        if (isTyping) target.blur();
        setSelectedStationId(null);
        setHoveredLineId(null);
        setHoveredStation(null);
        return;
      }

      if (isTyping) return;

      if (e.key === '/') {
        e.preventDefault();
        handleOpenSearch();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomIn();
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === '0' || e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleFitToNetwork();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setIsFilterOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleOpenSearch, handleZoomIn, handleZoomOut, handleFitToNetwork]);

  // Line filter helpers
  const toggleLine = useCallback((lineId) => {
    setTimelinePlaying(false);
    setEnabledLines((prev) => {
      const next = new Set(prev);
      if (next.has(lineId)) next.delete(lineId);
      else next.add(lineId);
      return next;
    });
  }, []);

  const soloLine = useCallback((lineId) => {
    setTimelinePlaying(false);
    setEnabledLines(new Set([lineId]));
  }, []);

  const enableAllLines = useCallback(() => {
    setTimelinePlaying(false);
    setTimelineEraIndex(PERIOD_LINES.length - 1);
    setEnabledLines(new Set(getLinesForMode(mode).map((l) => l.id)));
  }, [mode]);

  const disableAllLines = useCallback(() => {
    setTimelinePlaying(false);
    setEnabledLines(new Set());
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-tube-cream font-sans text-tube-ink dark:bg-tube-slate dark:text-slate-100">
      {/* Hidden File Input for NHLE JSON / GeoJSON / CSV Upload */}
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

      {/* Full-Screen Viewport: Harry Beck Octilinear SVG OR Lazy-Loaded MapLibre Geographic View */}
      {viewMode === 'beck' ? (
        <TubeMapCanvas
          svgRef={svgRef}
          layout={layout}
          panZoom={panZoom}
          mode={mode}
          enabledLines={enabledLines}
          hideInactiveLines={hideInactiveLines}
          visibleStationIds={visibleStationIds}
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
          onClearSelection={() => {
            setSelectedStationId(null);
            setHoveredLineId(null);
          }}
          onDropFile={handleFileUpload}
        />
      ) : (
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
            enabledLines={enabledLines}
            hideInactiveLines={hideInactiveLines}
            visibleStationIds={visibleStationIds}
            selectedStation={selectedStation}
            activeJourney={activeJourney}
            isDark={isDark}
            isLoadingData={isLoadingData}
            onSelectStation={handleSelectStation}
            onClearSelection={() => setSelectedStationId(null)}
            onZoomChange={setMapZoomPercent}
            onFetchCurrentBounds={handleFetchMapBounds}
          />
        </Suspense>
      )}

      {/* Minimal Floating Header Bar */}
      <HeaderBar
        stats={stats}
        mode={mode}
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

      {/* Collapsible Left Filter Rail */}
      <FilterRail
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        searchInputRef={searchInputRef}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        stations={layout.stations}
        onJumpToStation={handleJumpToStation}
        mode={mode}
        onModeChange={handleModeChange}
        lines={layout.lines}
        enabledLines={enabledLines}
        onToggleLine={toggleLine}
        onSoloLine={soloLine}
        onEnableAllLines={enableAllLines}
        onDisableAllLines={disableAllLines}
        hideInactiveLines={hideInactiveLines}
        onToggleHideInactive={() => setHideInactiveLines((v) => !v)}
        atRiskOnly={atRiskOnly}
        onToggleAtRiskOnly={() => setAtRiskOnly((v) => !v)}
        interchangesOnly={interchangesOnly}
        onToggleInterchangesOnly={() => setInterchangesOnly((v) => !v)}
        selectedArea={selectedArea}
        onSelectedAreaChange={setSelectedArea}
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
        onTriggerUpload={() => fileInputRef.current?.click()}
        onResetSample={handleResetSample}
        journeyOpen={journeyOpen}
        onToggleJourneyOpen={() => setJourneyOpen((v) => !v)}
        journeyFromId={journeyFromId}
        journeyToId={journeyToId}
        activeJourney={activeJourney}
        onJourneyFromChange={setJourneyFromId}
        onJourneyToChange={setJourneyToId}
        onJourneySwap={() => {
          setJourneyFromId(journeyToId);
          setJourneyToId(journeyFromId);
        }}
        onJourneyClear={() => {
          setJourneyFromId(null);
          setJourneyToId(null);
        }}
        visitedIds={visitedIds}
        onExportPassport={() => {
          exportPassportJson();
          showToast('Exported Heritage Passport JSON');
        }}
        onClearPassport={() => {
          clearPassport();
          showToast('Cleared Heritage Passport');
        }}
      />

      {/* Interactive Historical Timeline Scrubber (visible in By Period mode on Beck view) */}
      {mode === 'period' && viewMode === 'beck' && (
        <TimelineScrubber
          activeEraIndex={timelineEraIndex}
          isPlaying={timelinePlaying}
          isDark={isDark}
          onEraIndexChange={handleTimelineEraChange}
          onTogglePlay={setTimelinePlaying}
          onResetAll={enableAllLines}
        />
      )}

      {/* Compact Schematic Legend Panel (visible when FilterRail is closed on desktop) */}
      {!isFilterOpen && (
        <LegendPanel
          lines={layout.lines}
          enabledLines={enabledLines}
          colorblindMode={colorblindMode}
          isDark={isDark}
          mode={mode}
          onHoverLine={setHoveredLineId}
          onToggleLine={toggleLine}
        />
      )}

      {/* Slide-Over Station Inspector Drawer */}
      <StationDrawer
        station={selectedStation}
        isDark={isDark}
        isVisited={selectedStation ? isVisited(selectedStation.listEntry) : false}
        onToggleVisited={(id) => {
          const wasVisited = isVisited(id);
          toggleVisited(id);
          showToast(wasVisited ? 'Removed from Heritage Passport' : 'Stamped in Heritage Passport!');
        }}
        onClose={() => setSelectedStationId(null)}
        onSelectStation={(nb) => {
          const full = layout.stations.find((s) => s.id === nb.id);
          if (full) handleJumpToStation(full);
        }}
        onZoomToStation={(st) => focusStationOnActiveView(st, 2.35)}
        onStartJourneyFrom={handleStartJourneyFrom}
        onCopyShareLink={handleCopyShareLink}
      />

      {/* Bottom-Right Map Controls */}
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
            showToast(!v ? 'Colorblind-safe line patterns enabled' : 'Colorblind-safe line patterns disabled');
            return !v;
          });
        }}
        onExportSvg={handleExportSvg}
        onExportPng={handleExportPng}
      />

      {/* Data Error Banner */}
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

      {/* Ephemeral Toast Notification */}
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
