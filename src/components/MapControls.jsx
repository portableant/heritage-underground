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
  Sliders,
} from 'lucide-react';
import { CHROME_SURFACE, CHROME_SURFACE_SOLID } from './ui/chromeStyles.js';

const SHORTCUTS = [
  ['/ or ⌘K', 'Focus station search'],
  ['+ / -', 'Zoom in / Zoom out'],
  ['0 or R', 'Fit network to screen'],
  ['F', 'Toggle filter rail'],
  ['Esc', 'Close drawer / clear highlight'],
];

const TOOLBAR_ACTION_BTN =
  'focus-ring flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800';

const ZOOM_ICON_BTN =
  'focus-ring rounded-xl p-2 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800';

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
  onOpenPosterStudio,
}) {
  const [showShortcuts, setShowShortcuts] = useState(false);

  const exportButtons = [
    {
      label: 'SVG',
      icon: Download,
      title: 'Download standalone SVG schematic',
      ariaLabel: 'Export map as SVG',
      onClick: onExportSvg,
    },
    {
      label: 'PNG',
      icon: ImageIcon,
      title: 'Download high-resolution PNG image',
      ariaLabel: 'Export map as PNG',
      onClick: onExportPng,
    },
  ];

  const toggleButtons = [
    {
      icon: Eye,
      active: colorblindMode,
      activeClass: 'bg-blue-100 text-blue-800 dark:bg-sky-900/60 dark:text-sky-300',
      inactiveClass:
        'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200',
      title: colorblindMode
        ? 'Disable colorblind-safe line patterns'
        : 'Enable colorblind-safe dash/dot line patterns',
      ariaLabel: 'Toggle colorblind-safe line patterns',
      onClick: onToggleColorblind,
    },
    {
      icon: Grid3X3,
      active: showGrid,
      activeClass: 'bg-slate-100 text-tube-ink dark:bg-slate-800 dark:text-sky-300',
      inactiveClass:
        'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200',
      title: showGrid ? 'Hide drafting grid' : 'Show drafting grid',
      ariaLabel: 'Toggle drafting grid',
      onClick: onToggleGrid,
    },
  ];

  return (
    <div className="pointer-events-none fixed bottom-3 right-3 z-20 flex flex-col items-end gap-2 sm:bottom-4 sm:right-4">
      {showShortcuts && (
        <div
          role="dialog"
          aria-label="Keyboard shortcuts"
          className={`pointer-events-auto mb-1 w-64 p-3.5 text-xs ${CHROME_SURFACE_SOLID}`}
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
            {SHORTCUTS.map(([keys, desc]) => (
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
      <div className={`pointer-events-auto flex items-center gap-1 p-1 ${CHROME_SURFACE}`}>
        {exportButtons.map(({ label, icon: Icon, title, ariaLabel, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            title={title}
            aria-label={ariaLabel}
            className={TOOLBAR_ACTION_BTN}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}

        {onOpenPosterStudio && (
          <button
            type="button"
            onClick={onOpenPosterStudio}
            title="Customize poster title, paper size & resolution"
            aria-label="Open Poster Export Studio"
            className="focus-ring rounded-xl p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-tube-ink dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Sliders className="h-3.5 w-3.5" />
          </button>
        )}

        <span className="mx-0.5 h-5 w-px bg-slate-200 dark:bg-slate-700" />

        {toggleButtons.map(({ icon: Icon, active, activeClass, inactiveClass, title, ariaLabel, onClick }) => (
          <button
            key={ariaLabel}
            type="button"
            onClick={onClick}
            title={title}
            aria-label={ariaLabel}
            aria-pressed={active}
            className={`focus-ring rounded-xl p-1.5 transition ${active ? activeClass : inactiveClass}`}
          >
            <Icon className="h-4 w-4" />
          </button>
        ))}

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
      <div className={`pointer-events-auto flex items-center gap-1 p-1 ${CHROME_SURFACE}`}>
        <button
          type="button"
          onClick={onZoomOut}
          title="Zoom out (-)"
          aria-label="Zoom out"
          className={ZOOM_ICON_BTN}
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
          className={ZOOM_ICON_BTN}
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
