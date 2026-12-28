import React, { useState, useEffect, lazy, Suspense } from 'react';
import {
  X,
  ExternalLink,
  AlertTriangle,
  MapPin,
  Calendar,
  Compass,
  FileJson,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Building2,
  Route,
  Share2,
  Camera,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { LINE_LOOKUP, getLineColor } from '../utils/colours.js';
import { fetchStationMedia } from '../utils/wikidataMedia.js';

const StationMiniMap = lazy(() => import('./StationMiniMap.jsx'));

const SUMMARY_COLLAPSE_THRESHOLD = 300;

/**
 * Slide-over NHLE Station Inspector Drawer.
 * Features:
 * - Authentic Wikimedia Commons / Wikidata (P1216) photography
 * - Interactive MapLibre Geographic Locator with Historic England live statutory polygon boundary
 * - Official NHLE List Entry links, Heritage at Risk alert, collapsible summary (>300 chars)
 * - "Plan Journey From Here", "Copy Deep Link", and Connected Stations quick-jumps
 */
export function StationDrawer({
  station,
  isDark,
  isVisited,
  onToggleVisited,
  onClose,
  onSelectStation,
  onZoomToStation,
  onStartJourneyFrom,
  onCopyShareLink,
}) {
  const [summaryExpanded, setSummaryExpanded] = useState(false);
  const [media, setMedia] = useState(null);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [imgError, setImgError] = useState(false);

  // Reset collapse state & load Wikidata/Wikimedia Commons photo when station changes
  useEffect(() => {
    setSummaryExpanded(false);
    setMedia(null);
    setImgError(false);
    if (!station) return undefined;

    const controller = new AbortController();
    setMediaLoading(true);
    fetchStationMedia(station, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setMedia(res);
          setMediaLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setMediaLoading(false);
      });

    return () => controller.abort();
  }, [station?.id]);

  if (!station) return null;

  const isLongSummary = (station.summary || '').length > SUMMARY_COLLAPSE_THRESHOLD;
  const displayedSummary =
    isLongSummary && !summaryExpanded
      ? `${station.summary.slice(0, SUMMARY_COLLAPSE_THRESHOLD).trimEnd()}…`
      : station.summary;

  const primaryColor = getLineColor(station.primaryLineId, isDark);

  return (
    <aside
      role="dialog"
      aria-label={`NHLE Record Inspector: ${station.name}`}
      className="fixed bottom-0 left-0 right-0 z-30 flex max-h-[82vh] flex-col overflow-hidden rounded-t-2xl border-t border-slate-200/90 bg-white/97 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/97 dark:shadow-chromeDark sm:bottom-4 sm:left-auto sm:right-4 sm:top-[76px] sm:max-h-none sm:w-[404px] sm:rounded-2xl sm:border"
    >
      {/* Top accent stripe matching station's primary heritage line */}
      <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: primaryColor }} />

      {/* Drawer Header */}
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
          <button
            type="button"
            onClick={() => onCopyShareLink?.()}
            title="Copy shareable link to this station"
            aria-label="Copy shareable link"
            className="focus-ring rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-tube-ink dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Share2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onZoomToStation?.(station)}
            title="Zoom to station on map"
            aria-label="Zoom to station on map"
            className="focus-ring rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-tube-ink dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Crosshair className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close inspector (Esc)"
            aria-label="Close station inspector"
            className="focus-ring rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-tube-ink dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Record Content */}
      <div className="tube-scroll flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {/* Wikimedia Commons / Wikidata P1216 Site Photo */}
        {mediaLoading && (
          <div className="h-36 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
        )}
        {!mediaLoading && media?.thumbUrl && !imgError && (
          <figure className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
            <img
              src={media.thumbUrl}
              alt={station.name}
              loading="lazy"
              onError={() => setImgError(true)}
              className="h-40 w-full object-cover"
            />
            <figcaption className="flex items-center justify-between gap-2 px-3 py-1.5 text-[10px] text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1 truncate">
                <Camera className="h-3 w-3 shrink-0" />
                {media.source}
              </span>
              <div className="flex shrink-0 items-center gap-2 font-semibold">
                {media.wikipediaUrl && (
                  <a
                    href={media.wikipediaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-700 hover:underline dark:text-sky-400"
                  >
                    Wikipedia
                  </a>
                )}
                {media.wikidataUrl && (
                  <a
                    href={media.wikidataUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-700 hover:underline dark:text-sky-400"
                  >
                    Wikidata
                  </a>
                )}
              </div>
            </figcaption>
          </figure>
        )}

        {/* Heritage at Risk Alert Pill */}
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

        {/* Designation Badges */}
        <div>
          <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Statutory Designations
          </span>
          <div className="flex flex-wrap gap-1.5">
            {station.designations.map((did) => {
              const def = LINE_LOOKUP[did];
              const col = getLineColor(did, isDark);
              return (
                <span
                  key={did}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold"
                  style={{
                    backgroundColor: `${col}1F`,
                    color: col,
                    border: `1px solid ${col}44`,
                  }}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: col }} />
                  {def ? def.name : did}
                </span>
              );
            })}
          </div>
        </div>

        {/* Key Metadata Grid */}
        <dl className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/50">
          <div>
            <dt className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              <Building2 className="h-3 w-3" /> Grade / Status
            </dt>
            <dd className="mt-0.5 font-bold text-tube-ink dark:text-slate-100">
              {station.grade}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              <Calendar className="h-3 w-3" /> Period
            </dt>
            <dd className="mt-0.5 font-bold text-tube-ink dark:text-slate-100">
              {station.periodLabel}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              <MapPin className="h-3 w-3" /> County / District
            </dt>
            <dd className="mt-0.5 font-semibold text-slate-700 dark:text-slate-200">
              {station.county}
              {station.district && station.district !== station.county
                ? ` · ${station.district}`
                : ''}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              <Compass className="h-3 w-3" /> Grid Ref (NGR)
            </dt>
            <dd className="mt-0.5 font-mono font-semibold text-slate-700 dark:text-slate-200">
              {station.ngr}
            </dd>
          </div>
          <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>
              Parish: <strong className="text-slate-700 dark:text-slate-200">{station.parish}</strong>
            </span>
            {station.dateText && (
              <span className="font-mono text-[11px]">{station.dateText}</span>
            )}
          </div>
        </dl>

        {/* Interactive MapLibre Geographic Locator + Official Statutory Polygon Boundary */}
        <div>
          <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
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

        {/* Collapsible Long-Form Summary (>300 chars auto-collapsed) */}
        <div>
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Historic Summary
          </span>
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

        {/* Quick Actions: Visited Passport + Plan Journey + Official NHLE Links */}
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

        {/* Connected Stations Along Active Corridors */}
        {station.connections && station.connections.length > 0 && (
          <div className="border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
            <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Connected Stations on Line
            </span>
            <div className="space-y-2.5">
              {station.connections.map((conn) => {
                const lineDef = LINE_LOOKUP[conn.lineId];
                const col = getLineColor(conn.lineId, isDark);
                const neighbours = [conn.prev, conn.next].filter(Boolean);
                if (neighbours.length === 0) return null;

                return (
                  <div
                    key={conn.lineId}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-2.5 dark:border-slate-800 dark:bg-slate-900/40"
                  >
                    <div className="mb-1.5 flex items-center gap-2">
                      <span
                        className="h-2 w-4 rounded-full"
                        style={{ backgroundColor: col }}
                      />
                      <span className="text-[11px] font-bold text-tube-ink dark:text-slate-200">
                        {lineDef ? lineDef.name : conn.lineId}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      {neighbours.map((nb) => (
                        <button
                          key={`${conn.lineId}-${nb.id}`}
                          type="button"
                          onClick={() => onSelectStation?.(nb)}
                          className="focus-ring flex items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs font-semibold text-slate-700 transition hover:bg-white hover:text-tube-ink hover:shadow-sm dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <span className="truncate">{nb.name}</span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
