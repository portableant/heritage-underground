import React, { useMemo } from 'react';
import { Route, ArrowUpDown, X, ArrowRight } from 'lucide-react';
import { getLineColor } from '../utils/colours.js';
import { CollapsibleSection } from './ui/CollapsibleSection.jsx';
import { FORM_LABEL } from './ui/chromeStyles.js';
import { SelectDropdown } from './ui/SelectDropdown.jsx';

function StationSelect({ id, label, placeholder, value, options, onChange }) {
  return (
    <div>
      <label htmlFor={id} className={FORM_LABEL}>
        {label}
      </label>
      <SelectDropdown
        id={id}
        value={value || ''}
        placeholder={placeholder}
        options={options}
        onChange={(val) => onChange?.(val || null)}
        variant="panel"
      />
    </div>
  );
}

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
  const stationOptions = useMemo(
    () =>
      [...stations]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((s) => ({
          value: s.id,
          label: s.name,
          description: s.county,
          selectedLabel: `${s.name} (${s.county})`,
        })),
    [stations]
  );

  const hasSelection = Boolean(fromId || toId);

  return (
    <CollapsibleSection
      isOpen={isOpen}
      onToggle={onToggleOpen}
      icon={Route}
      title="Heritage Journey Planner"
      tone="indigo"
      badge={
        journey && (
          <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 font-sans text-[10px] font-bold text-white dark:bg-indigo-400 dark:text-slate-950">
            {journey.totalStops} stops
          </span>
        )
      }
    >
      <div className="space-y-2.5">
        <StationSelect
          id="journey-from-select"
          label="Origin Station (A)"
          placeholder="Choose starting heritage site…"
          value={fromId}
          options={stationOptions}
          onChange={onFromChange}
        />

        {hasSelection && (
          <div className="flex items-center justify-end gap-1.5">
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
          </div>
        )}

        <StationSelect
          id="journey-to-select"
          label="Destination Station (B)"
          placeholder="Choose destination heritage site…"
          value={toId}
          options={stationOptions}
          onChange={onToChange}
        />
      </div>

      {fromId &&
        toId &&
        fromId !== toId &&
        (journey ? (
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
              {journey.legs.map((leg, idx) => (
                <li
                  key={`${leg.lineId}-${idx}`}
                  className="rounded-lg border border-slate-200/80 bg-white p-2 dark:border-slate-700/80 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: getLineColor(leg.lineId, isDark) }}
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
              ))}
            </ol>
          </div>
        ) : (
          <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
            No interchange route connects those two sites in the current grouping. Try switching to{' '}
            <strong>By Designation</strong> or picking an interchange hub.
          </p>
        ))}
    </CollapsibleSection>
  );
}
