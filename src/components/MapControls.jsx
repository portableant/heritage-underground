import React, { useState } from 'react';
import {
  Plus,
  Minus,
  Maximize2,
  Sun,
  Moon,
  Download,
  Image as ImageIcon,
  Grid3X3,
  Keyboard,
  X,
  Eye,
} from 'lucide-react';

/**
 * Floating bottom-right map controls:
 * Zoom in/out, zoom readout, Fit to Network, schematic grid toggle,
 * standalone SVG & PNG export, Light/Night Tube theme toggle, and keyboard shortcuts popover.
 */
export function MapControls({
  zoomPercent,
  isDark,
  showGrid,
  colorblindMode,
  onZoomIn,
  onZoomOut,
  onFitToNetwork,
  onToggleTheme,
  onToggleGrid,
  onToggleColorblind,
  onExportSvg,
  onExportPng,
}) {
  const [showShortcuts, setShowShortcuts] = useState(false);

  return (
    <div className="pointer-events-none fixed bottom-3 right-3 z-20 flex flex-col items-end gap-2 sm:bottom-4 sm:right-4">
      {/* Keyboard Shortcuts Reference Popover */}
      {showShortcuts && (
        <div
          role="dialog"
          aria-label="Keyboard shortcuts"
          className="pointer-events-auto mb-1 w-64 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 text-xs shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/95 dark:shadow-chromeDark"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="font-display text-sm font-bold tracking-tight text-tube-ink dark:text-slate-100">
              Keyboard Shortcuts
            </span>
            <button
              type="button"
              onClick={() => setShowShortcuts(false)}
              aria-label="Close keyboard shortcuts"
              className="rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
            {[
              ['/ or ⌘K', 'Focus station search'],
              ['+ / -', 'Zoom in / Zoom out'],
              ['0 or R', 'Fit network to screen'],
              ['F', 'Toggle filter rail'],
              ['Esc', 'Close drawer / clear highlight'],
            ].map(([keys, desc]) => (
              <li key={keys} className="flex items-center justify-between gap-2">
                <span>{desc}</span>
                <kbd className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {keys}
                </kbd>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Export & Display Bar */}
      <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-slate-200/90 bg-white/92 p-1 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/92 dark:shadow-chromeDark">
        <button
          type="button"
          onClick={onExportSvg}
          title="Download standalone SVG schematic"
          aria-label="Export map as SVG"
          className="focus-ring flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" />
          <span>SVG</span>
        </button>
        <button
          type="button"
          onClick={onExportPng}
          title="Download high-resolution PNG image"
          aria-label="Export map as PNG"
          className="focus-ring flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ImageIcon className="h-3.5 w-3.5" />
          <span>PNG</span>
        </button>

        <span className="mx-0.5 h-5 w-px bg-slate-200 dark:bg-slate-700" />

        <button
          type="button"
          onClick={onToggleColorblind}
          title={
            colorblindMode
              ? 'Disable colorblind-safe line patterns'
              : 'Enable colorblind-safe dash/dot line patterns'
          }
          aria-label="Toggle colorblind-safe line patterns"
          aria-pressed={colorblindMode}
          className={`focus-ring rounded-xl p-1.5 transition ${
            colorblindMode
              ? 'bg-blue-100 text-blue-800 dark:bg-sky-900/60 dark:text-sky-300'
              : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Eye className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleGrid}
          title={showGrid ? 'Hide drafting grid' : 'Show drafting grid'}
          aria-label="Toggle drafting grid"
          aria-pressed={showGrid}
          className={`focus-ring rounded-xl p-1.5 transition ${
            showGrid
              ? 'bg-slate-100 text-tube-ink dark:bg-slate-800 dark:text-sky-300'
              : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Grid3X3 className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={isDark ? 'Switch to Classic Cream Map Mode' : 'Switch to Night Tube Slate Mode'}
          aria-label={isDark ? 'Switch to light map mode' : 'Switch to dark Night Tube mode'}
          className="focus-ring rounded-xl p-1.5 text-slate-700 transition hover:bg-slate-100 dark:text-amber-300 dark:hover:bg-slate-800"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => setShowShortcuts((s) => !s)}
          title="Keyboard shortcuts"
          aria-label="Show keyboard shortcuts"
          aria-expanded={showShortcuts}
          className={`focus-ring hidden rounded-xl p-1.5 transition sm:inline-flex ${
            showShortcuts
              ? 'bg-slate-100 text-tube-ink dark:bg-slate-800 dark:text-sky-300'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Keyboard className="h-4 w-4" />
        </button>
      </div>

      {/* Zoom & Fit Controls */}
      <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-slate-200/90 bg-white/92 p-1 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/92 dark:shadow-chromeDark">
        <button
          type="button"
          onClick={onZoomOut}
          title="Zoom out (-)"
          aria-label="Zoom out"
          className="focus-ring rounded-xl p-2 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Minus className="h-4 w-4" />
        </button>

        <span
          aria-label="Current zoom level"
          className="min-w-[46px] text-center font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300"
        >
          {zoomPercent}%
        </span>

        <button
          type="button"
          onClick={onZoomIn}
          title="Zoom in (+)"
          aria-label="Zoom in"
          className="focus-ring rounded-xl p-2 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
        </button>

        <span className="mx-0.5 h-5 w-px bg-slate-200 dark:bg-slate-700" />

        <button
          type="button"
          onClick={onFitToNetwork}
          title="Fit network to screen (0 or R)"
          aria-label="Fit network to screen"
          className="focus-ring flex items-center gap-1 rounded-xl px-2.5 py-2 text-[11px] font-bold text-tube-ink transition hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Fit</span>
        </button>
      </div>
    </div>
  );
}
