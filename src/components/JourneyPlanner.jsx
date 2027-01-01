import React, { useMemo } from 'react';
import { Route, ArrowUpDown, X, ArrowRight, Download, ExternalLink, Crosshair } from 'lucide-react';
import { getLineColor } from '../utils/colours.js';
import {
  downloadJourneyGpx,
  buildGoogleMapsJourneyUrl,
} from '../utils/itineraryExport.js';
import { CollapsibleSection } from './ui/CollapsibleSection.jsx';
import { FORM_LABEL } from './ui/chromeStyles.js';
import { SelectDropdown } from './ui/SelectDropdown.jsx';

function StationSelect({ id, label, placeholder, value, options, isPicking, onTogglePick, onChange }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className={`${FORM_LABEL} mb-0`}>
          {label}
        </label>
        {onTogglePick && (
          <button
            type="button"
            onClick={onTogglePick}
            title={isPicking ? 'Cancel picking on map' : `Click a station on the map to set ${label}`}
            className={`focus-ring inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold transition ${
              isPicking
                ? 'bg-indigo-600 text-white dark:bg-indigo-400 dark:text-slate-950'
                : 'text-indigo-700 hover:bg-indigo-100/80 dark:text-indigo-300 dark:hover:bg-indigo-950/70'
            }`}
          >
            <Crosshair className="h-2.5 w-2.5" />
            {isPicking ? 'Picking…' : 'Pick on map'}
          </button>
        )}
      </div>
      <SelectDropdown
        id={id}
        value={value || ''}
        placeholder={placeholder}
        options={options}
        searchable
        searchPlaceholder="Filter heritage stations…"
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
  pickingTarget,
  isDark,
  onFromChange,
  onToChange,
  onTogglePickTarget,
  onSwap,
  onClear,
  onJumpToStation,
  onExportGpx,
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
          isPicking={pickingTarget === 'from'}
          onTogglePick={onTogglePickTarget ? () => onTogglePickTarget('from') : undefined}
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
          isPicking={pickingTarget === 'to'}
          onTogglePick={onTogglePickTarget ? () => onTogglePickTarget('to') : undefined}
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

            {/* Real-world Itinerary Export: GPX & Google Maps Multi-Stop */}
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (downloadJourneyGpx(journey)) onExportGpx?.();
                }}
                className="focus-ring inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10.5px] font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3 w-3" />
                Export GPX
              </button>
              <a
                href={buildGoogleMapsJourneyUrl(journey) || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring inline-flex items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1.5 text-[10.5px] font-bold text-indigo-800 transition hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-950"
              >
                Google Maps
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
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
