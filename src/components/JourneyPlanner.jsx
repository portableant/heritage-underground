import React, { useMemo } from 'react';
import { Route, ArrowUpDown, X, ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';
import { getLineColor } from '../utils/colours.js';

/**
 * TfL-Style Heritage Journey Planner panel inside FilterRail.
 * Computes and displays the minimum-transfer route between any two NHLE stations.
 */
export function JourneyPlanner({
  isOpen,
  onToggleOpen,
  stations,
  fromId,
  toId,
  journey,
  isDark,
  onFromChange,
  onToChange,
  onSwap,
  onClear,
  onJumpToStation,
}) {
  const sortedStations = useMemo(
    () => [...stations].sort((a, b) => a.name.localeCompare(b.name)),
    [stations]
  );

  const hasSelection = Boolean(fromId || toId);

  return (
    <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        className="focus-ring flex w-full items-center justify-between rounded-xl border border-indigo-200/90 bg-indigo-50/70 px-3 py-2 text-left transition hover:bg-indigo-50 dark:border-indigo-800/70 dark:bg-indigo-950/40 dark:hover:bg-indigo-950/60"
      >
        <span className="flex items-center gap-2 font-display text-xs font-bold tracking-tight text-indigo-950 dark:text-indigo-200">
          <Route className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
          Heritage Journey Planner
          {journey && (
            <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 font-sans text-[10px] font-bold text-white dark:bg-indigo-400 dark:text-slate-950">
              {journey.totalStops} stops
            </span>
          )}
        </span>
        {isOpen ? (
          <ChevronUp className="h-3.5 w-3.5 text-indigo-700 dark:text-indigo-300" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-indigo-700 dark:text-indigo-300" />
        )}
      </button>

      {isOpen && (
        <div className="mt-2 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700/80 dark:bg-slate-900/60">
          <div className="space-y-1.5">
            <div>
              <label
                htmlFor="journey-from-select"
                className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Origin Station (A)
              </label>
              <select
                id="journey-from-select"
                value={fromId || ''}
                onChange={(e) => onFromChange?.(e.target.value || null)}
                className="focus-ring w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-tube-ink dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="">Choose starting heritage site…</option>
                {sortedStations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.county})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-1.5">
              {hasSelection && (
                <>
                  <button
                    type="button"
                    onClick={onSwap}
                    title="Swap origin and destination"
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold text-slate-500 hover:bg-slate-200 hover:text-tube-ink dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <ArrowUpDown className="h-3 w-3" />
                    Swap
                  </button>
                  <button
                    type="button"
                    onClick={onClear}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60"
                  >
                    <X className="h-3 w-3" />
                    Clear
                  </button>
                </>
              )}
            </div>

            <div>
              <label
                htmlFor="journey-to-select"
                className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Destination Station (B)
              </label>
              <select
                id="journey-to-select"
                value={toId || ''}
                onChange={(e) => onToChange?.(e.target.value || null)}
                className="focus-ring w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-tube-ink dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="">Choose destination heritage site…</option>
                {sortedStations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.county})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Journey Result Summary */}
          {fromId && toId && fromId !== toId && (
            journey ? (
              <div className="space-y-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
                <div className="flex items-center justify-between text-[11px] font-bold text-tube-ink dark:text-slate-100">
                  <span>
                    {journey.totalStops} stop{journey.totalStops === 1 ? '' : 's'}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {journey.transfers === 0
                      ? 'Direct line'
                      : `${journey.transfers} interchange${journey.transfers === 1 ? '' : 's'}`}
                  </span>
                </div>

                <ol className="space-y-2">
                  {journey.legs.map((leg, idx) => {
                    const color = getLineColor(leg.lineId, isDark);
                    return (
                      <li
                        key={`${leg.lineId}-${idx}`}
                        className="rounded-lg border border-slate-200/80 bg-white p-2 dark:border-slate-700/80 dark:bg-slate-900"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                            style={{ backgroundColor: color }}
                          >
                            {leg.shortName}
                          </span>
                          <span className="font-mono text-[10px] font-semibold text-slate-400">
                            {leg.stops} stop{leg.stops === 1 ? '' : 's'}
                          </span>
                        </div>

                        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-tube-ink dark:text-slate-200">
                          <button
                            type="button"
                            onClick={() => onJumpToStation?.(leg.fromStation)}
                            className="truncate hover:text-blue-700 hover:underline dark:hover:text-sky-400"
                          >
                            {leg.fromStation?.shortName || leg.fromStation?.name}
                          </button>
                          <ArrowRight className="h-3 w-3 shrink-0 text-slate-400" />
                          <button
                            type="button"
                            onClick={() => onJumpToStation?.(leg.toStation)}
                            className="truncate hover:text-blue-700 hover:underline dark:hover:text-sky-400"
                          >
                            {leg.toStation?.shortName || leg.toStation?.name}
                          </button>
                        </div>

                        {idx < journey.legs.length - 1 && (
                          <p className="mt-1 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                            Change at {leg.toStation?.shortName || leg.toStation?.name}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
            ) : (
              <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                No interchange route connects those two sites in the current grouping. Try switching to{' '}
                <strong>By Designation</strong> or picking an interchange hub.
              </p>
            )
          )}
        </div>
      )}
    </div>
  );
}
