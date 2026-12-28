import React from 'react';
import {
  Search,
  SlidersHorizontal,
  Upload,
  AlertTriangle,
  GitFork,
  Share2,
  Map as MapIcon,
  Network,
} from 'lucide-react';

/**
 * Minimal floating transit header with NHLE Underground roundel emblem,
 * Beck Schematic <-> MapLibre Geographic view toggle, live stats pill,
 * search trigger, share deep-link button, and Filter Rail toggle.
 */
export function HeaderBar({
  stats,
  mode,
  viewMode,
  isFilterOpen,
  isCustomData,
  sourceLabel,
  onToggleFilter,
  onViewModeChange,
  onOpenSearch,
  onCopyShareLink,
  onTriggerUpload,
}) {
  return (
    <header className="pointer-events-none fixed left-3 right-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2 sm:left-4 sm:right-4 sm:top-4">
      {/* Brand & Roundel Pill */}
      <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/92 px-3 py-2 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/92 dark:shadow-chromeDark">
        <button
          type="button"
          onClick={onToggleFilter}
          aria-expanded={isFilterOpen}
          aria-label={isFilterOpen ? 'Collapse filter rail (F)' : 'Open filter rail (F)'}
          title="Toggle Filter Rail (F)"
          className={`focus-ring flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
            isFilterOpen
              ? 'bg-tube-ink text-white dark:bg-sky-500 dark:text-slate-950'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>

        {/* Authentic London Underground–inspired NHLE Roundel */}
        <svg viewBox="0 0 44 36" className="h-7 w-9 shrink-0" aria-hidden="true">
          <circle cx="22" cy="18" r="13" fill="none" stroke="#DC241F" strokeWidth="5" />
          <rect x="2" y="13.5" width="40" height="9" rx="2.2" fill="#003688" />
          <text
            x="22"
            y="20.4"
            textAnchor="middle"
            fill="#FFFFFF"
            textRendering="geometricPrecision"
            style={{
              fontSize: '7px',
              fontWeight: 800,
              letterSpacing: '0.08em',
              fontFamily:
                '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
            }}
          >
            NHLE
          </text>
        </svg>

        <div className="pr-1 leading-tight">
          <h1 className="font-display text-[15px] font-bold tracking-tight text-tube-ink dark:text-white sm:text-[17px]">
            Heritage Underground
          </h1>
          <p className="hidden text-[11px] font-medium text-slate-500 dark:text-slate-400 sm:block">
            {isCustomData
              ? sourceLabel
              : `Historic England · ${mode === 'period' ? 'By Period' : 'By Designation'}`}
          </p>
        </div>
      </div>

      {/* Center / Right Controls: Dual View Toggle, Stats, Search, Share, Upload */}
      <div className="pointer-events-auto flex items-center gap-2">
        {/* Dual Mode Switcher: Beck Schematic <-> MapLibre Geographic */}
        <div
          role="radiogroup"
          aria-label="Map projection view"
          className="flex items-center rounded-2xl border border-slate-200/90 bg-white/92 p-1 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/92 dark:shadow-chromeDark"
        >
          <button
            type="button"
            role="radio"
            aria-checked={viewMode === 'beck'}
            onClick={() => onViewModeChange?.('beck')}
            title="Harry Beck octilinear schematic map"
            className={`focus-ring flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
              viewMode === 'beck'
                ? 'bg-tube-ink text-white shadow-sm dark:bg-sky-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-tube-ink dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Network className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Beck</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={viewMode === 'map'}
            onClick={() => onViewModeChange?.('map')}
            title="Geographic MapLibre vector map"
            className={`focus-ring flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
              viewMode === 'map'
                ? 'bg-tube-ink text-white shadow-sm dark:bg-sky-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-tube-ink dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">MapLibre</span>
          </button>
        </div>

        {/* Live stats pill */}
        <div
          aria-label="Live map statistics"
          className="hidden items-center gap-3 rounded-2xl border border-slate-200/90 bg-white/90 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/90 dark:text-slate-200 dark:shadow-chromeDark xl:flex"
        >
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>
              <strong className="font-bold text-tube-ink dark:text-white">
                {stats.visibleStations}
              </strong>
              /{stats.totalStations} sites
            </span>
          </span>
          <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-700" />
          <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
            <GitFork className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
            {stats.interchanges} hubs
          </span>
          {stats.atRisk > 0 && (
            <>
              <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-700" />
              <span className="flex items-center gap-1 text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                {stats.atRisk} at risk
              </span>
            </>
          )}
        </div>

        {/* Search Trigger */}
        <button
          type="button"
          onClick={onOpenSearch}
          title="Search stations (/ or Ctrl+K)"
          className="focus-ring flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-white/92 px-3 py-2 text-xs font-semibold text-slate-600 shadow-chrome backdrop-blur-md transition hover:border-slate-300 hover:text-tube-ink dark:border-slate-700/80 dark:bg-tube-panel/92 dark:text-slate-300 dark:shadow-chromeDark dark:hover:border-slate-600 dark:hover:text-white"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Search…</span>
          <kbd className="hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 lg:inline">
            /
          </kbd>
        </button>

        {/* Share Deep-Link Button */}
        <button
          type="button"
          onClick={onCopyShareLink}
          title="Copy shareable link to current view & filters"
          aria-label="Copy shareable link"
          className="focus-ring flex items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white/92 px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-chrome backdrop-blur-md transition hover:bg-slate-50 dark:border-slate-700/80 dark:bg-tube-panel/92 dark:text-slate-200 dark:shadow-chromeDark dark:hover:bg-slate-800"
        >
          <Share2 className="h-3.5 w-3.5" />
        </button>

        {/* Data Import Trigger */}
        <button
          type="button"
          onClick={onTriggerUpload}
          title="Import NHLE JSON, GeoJSON, or CSV"
          aria-label="Import NHLE data file"
          className="focus-ring hidden items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white/92 px-3 py-2 text-xs font-semibold text-slate-700 shadow-chrome backdrop-blur-md transition hover:bg-slate-50 dark:border-slate-700/80 dark:bg-tube-panel/92 dark:text-slate-200 dark:shadow-chromeDark dark:hover:bg-slate-800 sm:flex"
        >
          <Upload className="h-3.5 w-3.5" />
          <span className="hidden 2xl:inline">Load NHLE</span>
        </button>
      </div>
    </header>
  );
}
