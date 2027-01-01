import React, { useState, useEffect, lazy, Suspense } from 'react';
import {
  X,
  ExternalLink,
  AlertTriangle,
  FileJson,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Route,
  Share2,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { getLineColor } from '../utils/colours.js';
import { ICON_BTN, MICRO_LABEL } from './ui/chromeStyles.js';
import { LineBadge } from './ui/LineBadge.jsx';
import { StationMediaFigure } from './drawer/StationMediaFigure.jsx';
import { StationMetadataGrid } from './drawer/StationMetadataGrid.jsx';
import { StationConnectionsList } from './drawer/StationConnectionsList.jsx';
import { StationVisitNotes } from './drawer/StationVisitNotes.jsx';

const StationMiniMap = lazy(() => import('./StationMiniMap.jsx'));

const SUMMARY_COLLAPSE_THRESHOLD = 300;

/**
 * Slide-over NHLE Station Inspector Drawer.
 * Composes Wikimedia/Wikidata photography, Heritage at Risk alert, statutory designations,
 * metadata grid, MapLibre statutory footprint locator, collapsible summary, actions, and neighbours.
 */
export function StationDrawer({
  station,
  isDark,
  isVisited,
  visitMeta,
  onToggleVisited,
  onUpdateVisitMeta,
  onClose,
  onSelectStation,
  onZoomToStation,
  onStartJourneyFrom,
  onCopyShareLink,
}) {
  const [summaryExpanded, setSummaryExpanded] = useState(false);

  useEffect(() => {
    setSummaryExpanded(false);
  }, [station?.id]);

  if (!station) return null;

  const isLongSummary = (station.summary || '').length > SUMMARY_COLLAPSE_THRESHOLD;
  const displayedSummary =
    isLongSummary && !summaryExpanded
      ? `${station.summary.slice(0, SUMMARY_COLLAPSE_THRESHOLD).trimEnd()}…`
      : station.summary;

  const primaryColor = getLineColor(station.primaryLineId, isDark);

  const headerActions = [
    {
      icon: Share2,
      title: 'Copy shareable link to this station',
      ariaLabel: 'Copy shareable link',
      onClick: () => onCopyShareLink?.(),
    },
    {
      icon: Crosshair,
      title: 'Zoom to station on map',
      ariaLabel: 'Zoom to station on map',
      onClick: () => onZoomToStation?.(station),
    },
    {
      icon: X,
      title: 'Close inspector (Esc)',
      ariaLabel: 'Close station inspector',
      onClick: onClose,
    },
  ];

  return (
    <aside
      role="dialog"
      aria-label={`NHLE Record Inspector: ${station.name}`}
      className="fixed bottom-0 left-0 right-0 z-30 flex max-h-[82vh] flex-col overflow-hidden rounded-t-2xl border-t border-slate-200/90 bg-white/97 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/97 dark:shadow-chromeDark sm:bottom-4 sm:left-auto sm:right-4 sm:top-[76px] sm:max-h-none sm:w-[404px] sm:rounded-2xl sm:border"
    >
      <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: primaryColor }} />

      {/* Mobile bottom-sheet dismiss handle */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss station drawer"
        className="flex w-full justify-center py-1.5 sm:hidden"
      >
        <span className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-600" />
      </button>

      <div className="flex items-start justify-between gap-2 border-b border-slate-200/80 px-5 py-3.5 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              NHLE #{station.listEntry}
            </span>
            {station.isInterchange && (
              <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-blue-800 dark:bg-sky-950/70 dark:text-sky-300">
                Interchange Hub
              </span>
            )}
          </div>
          <h2 className="mt-1.5 font-display text-lg font-bold leading-snug tracking-tight text-tube-ink dark:text-white">
            {station.name}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {headerActions.map(({ icon: Icon, title, ariaLabel, onClick }) => (
            <button
              key={ariaLabel}
              type="button"
              onClick={onClick}
              title={title}
              aria-label={ariaLabel}
              className={ICON_BTN}
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      <div className="tube-scroll flex-1 space-y-4 overflow-y-auto px-5 py-4">
        <StationMediaFigure station={station} />

        {station.atRisk && (
          <div className="rounded-xl border border-amber-300/90 bg-amber-50 p-3 dark:border-amber-500/40 dark:bg-amber-950/50">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              Heritage at Risk Register
            </div>
            {station.riskNote && (
              <p className="mt-1 text-xs leading-relaxed text-amber-800/90 dark:text-amber-200/85">
                {station.riskNote}
              </p>
            )}
          </div>
        )}

        <div>
          <span className={`mb-1.5 ${MICRO_LABEL}`}>Statutory Designations</span>
          <div className="flex flex-wrap gap-1.5">
            {station.designations.map((did) => (
              <LineBadge key={did} lineId={did} isDark={isDark} variant="pill" />
            ))}
          </div>
        </div>

        <StationMetadataGrid station={station} />

        <div>
          <span className={`mb-1.5 ${MICRO_LABEL}`}>
            Geographic Location &amp; Statutory Footprint
          </span>
          <Suspense
            fallback={
              <div className="flex h-36 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">
                Loading MapLibre locator…
              </div>
            }
          >
            <StationMiniMap station={station} isDark={isDark} />
          </Suspense>
        </div>

        <div>
          <span className={`mb-1 ${MICRO_LABEL}`}>Historic Summary</span>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            {displayedSummary}
          </p>
          {isLongSummary && (
            <button
              type="button"
              onClick={() => setSummaryExpanded((prev) => !prev)}
              className="focus-ring mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline dark:text-sky-400"
            >
              {summaryExpanded ? (
                <>
                  Show less <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  Show more <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          )}
        </div>

        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onToggleVisited?.(station.listEntry)}
              className={`focus-ring flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                isVisited
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {isVisited ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Visited
                </>
              ) : (
                <>
                  <Circle className="h-3.5 w-3.5 text-slate-400" />
                  Mark Visited
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onStartJourneyFrom?.(station)}
              className="focus-ring flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-900 transition hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-950"
            >
              <Route className="h-3.5 w-3.5" />
              Plan Journey
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <a
              href={station.listUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring flex items-center justify-center gap-1.5 rounded-xl bg-tube-ink px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              Official NHLE Entry
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href={station.linkedArtUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FileJson className="h-3.5 w-3.5" />
              List / HAR Register
            </a>
          </div>
        </div>

        {isVisited && (
          <StationVisitNotes
            listEntry={station.listEntry}
            visitMeta={visitMeta}
            onUpdateVisitMeta={onUpdateVisitMeta}
          />
        )}

        <StationConnectionsList
          connections={station.connections}
          isDark={isDark}
          onSelectStation={onSelectStation}
        />
      </div>
    </aside>
  );
}
