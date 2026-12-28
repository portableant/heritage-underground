import React, { useMemo, useState } from 'react';
import {
  Search,
  X,
  AlertTriangle,
  GitFork,
  Eye,
  EyeOff,
  UploadCloud,
  RotateCcw,
  MapPin,
  Layers,
  Clock,
  Compass,
  Radio,
  Loader2,
  ChevronDown,
  ChevronUp,
  Navigation,
  Award,
  Download,
} from 'lucide-react';
import { getLineColor } from '../utils/colours.js';
import { REGIONAL_PRESETS } from '../utils/regionalPresets.js';
import { NHLE_LIVE_BBOXES, NHLE_LIVE_LAYERS } from '../utils/historicEnglandApi.js';
import { JourneyPlanner } from './JourneyPlanner.jsx';

/**
 * Floating collapsible left Filter Rail (collapses into an overlay sheet on mobile).
 * Controls station search, regional preset packs, live Historic England FeatureServer queries,
 * layout mode (By Designation / By Period), line toggles, risk/interchange toggles,
 * County/Region filter, and local file import.
 */
export function FilterRail({
  isOpen,
  onClose,
  searchInputRef,
  searchQuery,
  onSearchChange,
  stations,
  onJumpToStation,
  mode,
  onModeChange,
  lines,
  enabledLines,
  onToggleLine,
  onSoloLine,
  onEnableAllLines,
  onDisableAllLines,
  hideInactiveLines,
  onToggleHideInactive,
  atRiskOnly,
  onToggleAtRiskOnly,
  interchangesOnly,
  onToggleInterchangesOnly,
  selectedArea,
  onSelectedAreaChange,
  facets,
  isDark,
  hoveredLineId,
  onHoverLine,
  activePresetId,
  isCustomData,
  isLoadingData,
  sourceLabel,
  sourceType,
  onSelectPreset,
  onFetchLiveNhle,
  onFetchLiveHar,
  onFetchByPostcode,
  onTriggerUpload,
  onResetSample,
  journeyOpen,
  onToggleJourneyOpen,
  journeyFromId,
  journeyToId,
  activeJourney,
  onJourneyFromChange,
  onJourneyToChange,
  onJourneySwap,
  onJourneyClear,
  visitedIds,
  onExportPassport,
  onClearPassport,
}) {
  // Live Historic England FeatureServer + Postcode Local Tube Map state
  const [livePanelOpen, setLivePanelOpen] = useState(false);
  const [passportOpen, setPassportOpen] = useState(false);
  const [postcodeQuery, setPostcodeQuery] = useState('');
  const [postcodeRadiusKm, setPostcodeRadiusKm] = useState(5);
  const [liveBboxId, setLiveBboxId] = useState('central-london');
  const [liveKeyword, setLiveKeyword] = useState('');
  const [liveLayerIds, setLiveLayerIds] = useState(
    () => new Set(['grade-i', 'scheduled-monument', 'park-garden', 'world-heritage'])
  );

  // Autocomplete search results by name, NHLE List Entry #, county, district, or parish
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return stations
      .filter((s) => {
        return (
          s.name.toLowerCase().includes(q) ||
          s.listEntry.toLowerCase().includes(q) ||
          s.county.toLowerCase().includes(q) ||
          s.district.toLowerCase().includes(q) ||
          s.parish.toLowerCase().includes(q) ||
          s.region.toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [searchQuery, stations]);

  const toggleLiveLayer = (id) => {
    setLiveLayerIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        if (next.size > 1) next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleLiveSubmit = (e) => {
    e.preventDefault();
    onFetchLiveNhle?.({
      bboxId: liveBboxId,
      layerIds: Array.from(liveLayerIds),
      keyword: liveKeyword,
      maxTotal: 65,
    });
  };

  const handlePostcodeSubmit = (e) => {
    e.preventDefault();
    if (!postcodeQuery.trim()) return;
    onFetchByPostcode?.({
      query: postcodeQuery.trim(),
      radiusKm: postcodeRadiusKm,
      layerIds: Array.from(liveLayerIds),
    });
  };

  const visitedInCurrent = useMemo(() => {
    if (!visitedIds || visitedIds.size === 0) return 0;
    return stations.filter((s) => visitedIds.has(s.listEntry)).length;
  }, [stations, visitedIds]);

  if (!isOpen) return null;

  return (
    <>
      {/* Subtle mobile backdrop */}
      <div
        className="fixed inset-0 z-20 bg-slate-950/35 backdrop-blur-[1px] lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        aria-label="Map filters and station search"
        className="fixed bottom-3 left-3 top-[68px] z-30 flex w-[calc(100vw-24px)] max-w-[336px] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/95 dark:shadow-chromeDark sm:bottom-4 sm:left-4 sm:top-[76px]"
      >
        {/* Rail Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-bold tracking-tight text-tube-ink dark:text-slate-100">
              Network Controls
            </h2>
            {sourceType === 'live' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live API
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filter rail"
            className="focus-ring rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="tube-scroll flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
          {/* 1. Station Search & Instant Jump */}
          <div className="relative">
            <label
              htmlFor="nhle-station-search"
              className="mb-1.5 block font-display text-xs font-bold tracking-tight text-slate-600 dark:text-slate-300"
            >
              Station Jump
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                id="nhle-station-search"
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Name, NHLE #, county, parish…"
                autoComplete="off"
                className="focus-ring w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2 pl-8 pr-8 text-xs font-medium text-tube-ink placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Instant Autocomplete Results */}
            {searchQuery.trim().length > 0 && (
              <div className="mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
                {searchResults.length === 0 ? (
                  <p className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                    No stations matching “{searchQuery}”.
                  </p>
                ) : (
                  <ul role="listbox" aria-label="Matching heritage stations">
                    {searchResults.map((s) => (
                      <li key={s.id} role="option">
                        <button
                          type="button"
                          onClick={() => {
                            onJumpToStation(s);
                            onSearchChange('');
                          }}
                          className="flex w-full items-start justify-between gap-2 border-b border-slate-100 px-3 py-2 text-left transition last:border-b-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/80"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-tube-ink dark:text-slate-100">
                              {s.name}
                            </p>
                            <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                              #{s.listEntry} · {s.county}
                              {s.parish !== 'Non-Civil Parish' ? ` · ${s.parish}` : ''}
                            </p>
                          </div>
                          <span
                            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: getLineColor(s.primaryLineId, isDark) }}
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* 2. Layout Mode Switcher: By Designation vs By Period */}
          <div>
            <span className="mb-1.5 block font-display text-xs font-bold tracking-tight text-slate-600 dark:text-slate-300">
              Schematic Lines Mode
            </span>
            <div
              role="radiogroup"
              aria-label="Schematic lines grouping"
              className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900/80"
            >
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'designation'}
                onClick={() => onModeChange('designation')}
                className={`focus-ring flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
                  mode === 'designation'
                    ? 'bg-white text-tube-ink shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                By Designation
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'period'}
                onClick={() => onModeChange('period')}
                className={`focus-ring flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
                  mode === 'period'
                    ? 'bg-white text-tube-ink shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                By Period
              </button>
            </div>
          </div>

          {/* 3. Heritage Line Toggles */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-display text-xs font-bold tracking-tight text-slate-600 dark:text-slate-300">
                {mode === 'period' ? 'Period Lines' : 'Designation Lines'}
              </span>
              <div className="flex items-center gap-2 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={onEnableAllLines}
                  className="text-blue-700 hover:underline dark:text-sky-400"
                >
                  All
                </button>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <button
                  type="button"
                  onClick={onDisableAllLines}
                  className="text-slate-500 hover:underline dark:text-slate-400"
                >
                  None
                </button>
              </div>
            </div>

            <div className="space-y-1">
              {lines.map((line) => {
                const isChecked = enabledLines.has(line.id);
                const lineColor = getLineColor(line.id, isDark);
                const isHovered = hoveredLineId === line.id;

                return (
                  <div
                    key={line.id}
                    onMouseEnter={() => onHoverLine?.(line.id)}
                    onMouseLeave={() => onHoverLine?.(null)}
                    className={`group flex items-center justify-between rounded-xl px-2 py-1.5 transition ${
                      isHovered
                        ? 'bg-slate-100 dark:bg-slate-800/90'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleLine(line.id)}
                        className="h-3.5 w-3.5 rounded border-slate-300 accent-tube-ink dark:border-slate-600 dark:accent-sky-400"
                      />
                      <span
                        className="h-2.5 w-5 shrink-0 rounded-full transition-opacity"
                        style={{
                          backgroundColor: lineColor,
                          opacity: isChecked ? 1 : 0.25,
                        }}
                      />
                      <span
                        className={`truncate text-xs font-semibold transition ${
                          isChecked
                            ? 'text-tube-ink dark:text-slate-100'
                            : 'text-slate-400 line-through dark:text-slate-500'
                        }`}
                      >
                        {line.shortName}
                      </span>
                    </label>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSoloLine(line.id)}
                        title={`Solo ${line.name}`}
                        className="hidden rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-400 hover:bg-slate-200 hover:text-tube-ink group-hover:inline-block dark:hover:bg-slate-700 dark:hover:text-white"
                      >
                        Only
                      </button>
                      <span className="min-w-[22px] rounded-full bg-slate-100 px-1.5 py-0.5 text-center font-mono text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {line.stationCount}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Inactive line visibility behaviour */}
            <button
              type="button"
              onClick={onToggleHideInactive}
              className="mt-2 flex w-full items-center justify-between rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200"
            >
              <span className="flex items-center gap-1.5">
                {hideInactiveLines ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                Inactive lines: {hideInactiveLines ? 'Hidden' : 'Dimmed (12%)'}
              </span>
              <span className="text-[10px] font-bold uppercase text-blue-700 dark:text-sky-400">
                Switch
              </span>
            </button>
          </div>

          {/* 4. Quick Filter Toggles */}
          <div className="space-y-1.5 border-t border-slate-200/70 pt-3 dark:border-slate-800">
            <span className="block font-display text-xs font-bold tracking-tight text-slate-600 dark:text-slate-300">
              Highlight Filters
            </span>

            <button
              type="button"
              role="switch"
              aria-checked={atRiskOnly}
              onClick={onToggleAtRiskOnly}
              className={`focus-ring flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                atRiskOnly
                  ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-500/70 dark:bg-amber-950/60 dark:text-amber-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900/50 dark:text-slate-200 dark:hover:bg-slate-800/70'
              }`}
            >
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                Heritage at Risk Only
              </span>
              <span
                className={`h-4 w-7 rounded-full p-0.5 transition-colors ${
                  atRiskOnly ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block h-3 w-3 rounded-full bg-white shadow transition-transform ${
                    atRiskOnly ? 'translate-x-3' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={interchangesOnly}
              onClick={onToggleInterchangesOnly}
              className={`focus-ring flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                interchangesOnly
                  ? 'border-blue-500 bg-blue-50 text-blue-900 dark:border-sky-500/70 dark:bg-sky-950/60 dark:text-sky-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900/50 dark:text-slate-200 dark:hover:bg-slate-800/70'
              }`}
            >
              <span className="flex items-center gap-2">
                <GitFork className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
                Interchanges Only
              </span>
              <span
                className={`h-4 w-7 rounded-full p-0.5 transition-colors ${
                  interchangesOnly ? 'bg-blue-600 dark:bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block h-3 w-3 rounded-full bg-white shadow transition-transform ${
                    interchangesOnly ? 'translate-x-3' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>

          {/* 5. County / Region / Local Authority Filter */}
          <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800">
            <label
              htmlFor="nhle-area-select"
              className="mb-1.5 flex items-center gap-1.5 font-display text-xs font-bold tracking-tight text-slate-600 dark:text-slate-300"
            >
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              Region / County / Authority
            </label>
            <select
              id="nhle-area-select"
              value={selectedArea}
              onChange={(e) => onSelectedAreaChange(e.target.value)}
              className="focus-ring w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs font-semibold text-tube-ink dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-100"
            >
              <option value="all">All Loaded Areas</option>
              {facets.regions.length > 0 && (
                <optgroup label="Regions">
                  {facets.regions.map((r) => (
                    <option key={`region:${r}`} value={`region:${r}`}>
                      {r}
                    </option>
                  ))}
                </optgroup>
              )}
              {facets.counties.length > 0 && (
                <optgroup label="Counties">
                  {facets.counties.map((c) => (
                    <option key={`county:${c}`} value={`county:${c}`}>
                      {c}
                    </option>
                  ))}
                </optgroup>
              )}
              {facets.districts.length > 0 && (
                <optgroup label="Local Authorities">
                  {facets.districts.map((d) => (
                    <option key={`district:${d}`} value={`district:${d}`}>
                      {d}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {/* 5.5 TfL-Style Heritage Journey Planner */}
          <JourneyPlanner
            isOpen={journeyOpen}
            onToggleOpen={onToggleJourneyOpen}
            stations={stations}
            fromId={journeyFromId}
            toId={journeyToId}
            journey={activeJourney}
            isDark={isDark}
            onFromChange={onJourneyFromChange}
            onToChange={onJourneyToChange}
            onSwap={onJourneySwap}
            onClear={onJourneyClear}
            onJumpToStation={onJumpToStation}
          />

          {/* 6. Regional & Thematic Preset Packs */}
          <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800">
            <label
              htmlFor="nhle-preset-select"
              className="mb-1.5 flex items-center gap-1.5 font-display text-xs font-bold tracking-tight text-slate-600 dark:text-slate-300"
            >
              <Compass className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
              Curated &amp; Regional Packs
            </label>
            <select
              id="nhle-preset-select"
              disabled={isLoadingData}
              value={
                REGIONAL_PRESETS.some((p) => p.id === activePresetId)
                  ? activePresetId
                  : ''
              }
              onChange={(e) => {
                if (e.target.value) onSelectPreset?.(e.target.value);
              }}
              className="focus-ring w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs font-semibold text-tube-ink disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-100"
            >
              {!REGIONAL_PRESETS.some((p) => p.id === activePresetId) && (
                <option value="">Custom / Live Dataset Active</option>
              )}
              {['National & Spotlight', 'Thematic Corridors', 'Regional Networks'].map(
                (groupName) => (
                  <optgroup key={groupName} label={groupName}>
                    {REGIONAL_PRESETS.filter((p) => p.group === groupName).map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.name} — {preset.subtitle}
                      </option>
                    ))}
                  </optgroup>
                )
              )}
            </select>
          </div>

          {/* 7. Live Historic England API + UK Postcode Local Tube Map */}
          <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setLivePanelOpen((v) => !v)}
              aria-expanded={livePanelOpen}
              className="focus-ring flex w-full items-center justify-between rounded-xl border border-emerald-200/90 bg-emerald-50/70 px-3 py-2 text-left transition hover:bg-emerald-50 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/60"
            >
              <span className="flex items-center gap-2 font-display text-xs font-bold tracking-tight text-emerald-900 dark:text-emerald-200">
                <Radio className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Local Postcode &amp; Live NHLE API
              </span>
              {livePanelOpen ? (
                <ChevronUp className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300" />
              )}
            </button>

            {livePanelOpen && (
              <div className="mt-2 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700/80 dark:bg-slate-900/60">
                {/* UK Postcode / Town -> Instant Local Tube Map */}
                <form onSubmit={handlePostcodeSubmit} className="space-y-2 border-b border-slate-200/80 pb-3 dark:border-slate-800">
                  <label
                    htmlFor="postcode-local-input"
                    className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300"
                  >
                    <Navigation className="h-3 w-3" />
                    My Local Tube Map (UK Postcode / Town)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      id="postcode-local-input"
                      type="text"
                      value={postcodeQuery}
                      onChange={(e) => setPostcodeQuery(e.target.value)}
                      placeholder="e.g. YO1 7HH, Bath, SW1A…"
                      className="focus-ring min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-tube-ink placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <select
                      aria-label="Search radius"
                      value={postcodeRadiusKm}
                      onChange={(e) => setPostcodeRadiusKm(Number(e.target.value))}
                      className="focus-ring rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-tube-ink dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {[2, 5, 10, 20].map((km) => (
                        <option key={km} value={km}>
                          {km} km
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={isLoadingData || !postcodeQuery.trim()}
                    className="focus-ring flex w-full items-center justify-center gap-1.5 rounded-lg bg-tube-ink px-3 py-1.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                  >
                    {isLoadingData ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Building Local Map…
                      </>
                    ) : (
                      <>
                        <Navigation className="h-3.5 w-3.5" />
                        Generate Local Tube Map
                      </>
                    )}
                  </button>
                </form>

                {/* Preset Bounding Box + Live FeatureServer Form */}
                <form onSubmit={handleLiveSubmit} className="space-y-2.5">
                  <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                    Queries Historic England’s public NHLE &amp; 2026 HAR ArcGIS FeatureServers directly (OGL v3.0).
                  </p>

                <div>
                  <label
                    htmlFor="live-bbox-select"
                    className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    Area Bounding Box
                  </label>
                  <select
                    id="live-bbox-select"
                    value={liveBboxId}
                    onChange={(e) => setLiveBboxId(e.target.value)}
                    className="focus-ring w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-tube-ink dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {NHLE_LIVE_BBOXES.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="live-keyword-input"
                    className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    Optional Name Keyword
                  </label>
                  <input
                    id="live-keyword-input"
                    type="text"
                    value={liveKeyword}
                    onChange={(e) => setLiveKeyword(e.target.value)}
                    placeholder="e.g. Castle, Abbey, Bridge, Roman…"
                    className="focus-ring w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-tube-ink placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    FeatureServer Layers
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {NHLE_LIVE_LAYERS.map((layer) => {
                      const active = liveLayerIds.has(layer.id);
                      const col = getLineColor(layer.id, isDark);
                      return (
                        <button
                          key={layer.id}
                          type="button"
                          onClick={() => toggleLiveLayer(layer.id)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold transition ${
                            active
                              ? 'border-transparent text-white shadow-sm'
                              : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                          }`}
                          style={active ? { backgroundColor: col } : undefined}
                        >
                          {layer.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-1.5">
                  <button
                    type="submit"
                    disabled={isLoadingData}
                    className="focus-ring flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                  >
                    {isLoadingData ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Querying Historic England…
                      </>
                    ) : (
                      <>
                        <Radio className="h-3.5 w-3.5" />
                        Fetch Live NHLE Data
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isLoadingData}
                    onClick={() =>
                      onFetchLiveHar?.({
                        bboxId: liveBboxId,
                        keyword: liveKeyword,
                        maxTotal: 55,
                      })
                    }
                    className="focus-ring flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/90 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60 dark:border-amber-500/60 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-950"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    Fetch Live HAR 2026 Register
                  </button>
                </div>
                </form>
              </div>
            )}
          </div>

          {/* 7.5 Heritage Passport (LocalStorage Visited Tracker) */}
          <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setPassportOpen((v) => !v)}
              aria-expanded={passportOpen}
              className="focus-ring flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-left transition hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-900/60 dark:hover:bg-slate-800/80"
            >
              <span className="flex items-center gap-2 font-display text-xs font-bold tracking-tight text-tube-ink dark:text-slate-100">
                <Award className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Heritage Passport
                <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                  {visitedInCurrent}/{stations.length}
                </span>
              </span>
              {passportOpen ? (
                <ChevronUp className="h-3.5 w-3.5 text-slate-500" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
              )}
            </button>

            {passportOpen && (
              <div className="mt-2 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700/80 dark:bg-slate-900/60">
                <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Click any station and press <strong>Mark Visited</strong> to stamp your personal offline Heritage Passport ({visitedIds?.size || 0} total saved locally).
                </p>

                <div className="space-y-1.5">
                  {lines.map((line) => {
                    if (line.stationCount === 0) return null;
                    const lineVisited = (line.stationIds || []).filter((sid) =>
                      visitedIds?.has(sid)
                    ).length;
                    const pct = Math.round((lineVisited / line.stationCount) * 100);
                    return (
                      <div key={line.id} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[10px] font-semibold">
                          <span className="truncate text-slate-700 dark:text-slate-200">
                            {line.shortName}
                          </span>
                          <span className="font-mono text-slate-500 dark:text-slate-400">
                            {lineVisited}/{line.stationCount}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: getLineColor(line.id, isDark),
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onExportPassport}
                    disabled={!visitedIds || visitedIds.size === 0}
                    className="focus-ring inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Download className="h-3 w-3" />
                    Export JSON
                  </button>
                  {visitedIds && visitedIds.size > 0 && (
                    <button
                      type="button"
                      onClick={onClearPassport}
                      className="focus-ring rounded-lg px-2 py-1.5 text-[11px] font-bold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 8. Zero-Backend Local File Upload */}
          <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800">
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-900/50">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display text-xs font-bold text-tube-ink dark:text-slate-100">
                    Active Dataset
                  </p>
                  <p className="truncate text-[10px] text-slate-500 dark:text-slate-400" title={sourceLabel}>
                    {sourceLabel}
                  </p>
                </div>
                {isCustomData && (
                  <button
                    type="button"
                    onClick={onResetSample}
                    title="Reset to England Highlights dataset"
                    className="focus-ring inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-200 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={onTriggerUpload}
                className="focus-ring mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-tube-ink px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                Load JSON / GeoJSON / CSV
              </button>
              <p className="mt-1.5 text-center text-[10px] text-slate-400 dark:text-slate-500">
                Or drag &amp; drop a file anywhere on the map
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
