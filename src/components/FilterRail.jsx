import React, { useRef } from 'react';
import { X, Layers, Clock } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap.js';
import { CHROME_SURFACE_SOLID, SECTION_HEADING } from './ui/chromeStyles.js';
import { SegmentedControl } from './ui/SegmentedControl.jsx';
import { JourneyPlanner } from './JourneyPlanner.jsx';
import { StationSearchBox } from './filter/StationSearchBox.jsx';
import { LineFilterSection } from './filter/LineFilterSection.jsx';
import { HighlightFiltersSection } from './filter/HighlightFiltersSection.jsx';
import { AreaFilterSelect } from './filter/AreaFilterSelect.jsx';
import { PresetPackSelect } from './filter/PresetPackSelect.jsx';
import { LiveNhlePanel } from './filter/LiveNhlePanel.jsx';
import { HeritagePassportPanel } from './filter/HeritagePassportPanel.jsx';
import { DatasetUploadCard } from './filter/DatasetUploadCard.jsx';

const MODE_OPTIONS = [
  { value: 'designation', label: 'By Designation', icon: Layers },
  { value: 'period', label: 'By Period', icon: Clock },
];

/**
 * Floating collapsible left Filter Rail (collapses into an overlay sheet on mobile).
 * Composes station search, schematic mode, line toggles, highlight filters, area facet,
 * Journey Planner, regional preset packs, live NHLE queries, Heritage Passport, and upload.
 */
export function FilterRail({
  isOpen,
  onClose,
  isDark,
  searchInputRef,
  stations,
  lines,
  facets,
  hoveredLineId,
  onHoverLine,
  onJumpToStation,
  onFocusLine,
  onModeChange,
  filters,
  dataset,
  journey,
  passport,
}) {
  const railRef = useRef(null);
  const isMobileOverlay =
    isOpen && typeof window !== 'undefined' && window.innerWidth < 1024;
  useFocusTrap(railRef, isMobileOverlay);

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-20 bg-slate-950/35 backdrop-blur-[1px] lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        ref={railRef}
        aria-label="Map filters and station search"
        className={`fixed bottom-3 left-3 top-[68px] z-30 flex w-[calc(100vw-24px)] max-w-[336px] flex-col overflow-hidden sm:bottom-4 sm:left-4 sm:top-[76px] ${CHROME_SURFACE_SOLID}`}
      >
        <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-bold tracking-tight text-tube-ink dark:text-slate-100">
              Network Controls
            </h2>
            {dataset.sourceType === 'live' && (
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

        <div className="tube-scroll flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
          <StationSearchBox
            searchInputRef={searchInputRef}
            stations={stations}
            isDark={isDark}
            onJumpToStation={onJumpToStation}
          />

          <div>
            <span className={`mb-1.5 block ${SECTION_HEADING}`}>Schematic Lines Mode</span>
            <SegmentedControl
              ariaLabel="Schematic lines grouping"
              value={filters.mode}
              options={MODE_OPTIONS}
              onChange={onModeChange}
              variant="inset"
            />
          </div>

          <LineFilterSection
            mode={filters.mode}
            lines={lines}
            enabledLines={filters.enabledLines}
            hideInactiveLines={filters.hideInactiveLines}
            hoveredLineId={hoveredLineId}
            isDark={isDark}
            onToggleLine={filters.toggleLine}
            onSoloLine={filters.soloLine}
            onFocusLine={onFocusLine}
            onEnableAllLines={filters.enableAllLines}
            onDisableAllLines={filters.disableAllLines}
            onToggleHideInactive={() => filters.setHideInactiveLines((v) => !v)}
            onHoverLine={onHoverLine}
          />

          <HighlightFiltersSection
            atRiskOnly={filters.atRiskOnly}
            onToggleAtRiskOnly={() => filters.setAtRiskOnly((v) => !v)}
            interchangesOnly={filters.interchangesOnly}
            onToggleInterchangesOnly={() => filters.setInterchangesOnly((v) => !v)}
          />

          <AreaFilterSelect
            selectedArea={filters.selectedArea}
            onSelectedAreaChange={filters.setSelectedArea}
            facets={facets}
          />

          <JourneyPlanner
            isOpen={journey.isOpen}
            onToggleOpen={journey.toggleOpen}
            stations={stations}
            fromId={journey.fromId}
            toId={journey.toId}
            journey={journey.active}
            pickingTarget={journey.pickingTarget}
            isDark={isDark}
            onFromChange={journey.setFromId}
            onToChange={journey.setToId}
            onTogglePickTarget={journey.onTogglePickTarget}
            onSwap={journey.swap}
            onClear={journey.clear}
            onJumpToStation={onJumpToStation}
            onExportGpx={journey.onExportGpx}
          />

          <PresetPackSelect
            activePresetId={dataset.activePresetId}
            isLoadingData={dataset.isLoading}
            onSelectPreset={dataset.selectPreset}
          />

          <LiveNhlePanel
            isDark={isDark}
            isLoadingData={dataset.isLoading}
            onFetchLiveNhle={dataset.fetchLiveNhle}
            onFetchLiveHar={dataset.fetchLiveHar}
            onFetchByPostcode={dataset.fetchByPostcode}
            onFetchNearMe={dataset.fetchNearMe}
          />

          <HeritagePassportPanel
            stations={stations}
            lines={lines}
            visitedIds={passport.visitedIds}
            isDark={isDark}
            onExportPassport={passport.onExport}
            onImportPassport={passport.onImport}
            onClearPassport={passport.onClear}
          />

          <DatasetUploadCard
            sourceLabel={dataset.sourceLabel}
            isCustomData={dataset.isCustomData}
            onTriggerUpload={dataset.triggerUpload}
            onResetSample={dataset.resetSample}
          />
        </div>
      </aside>
    </>
  );
}
