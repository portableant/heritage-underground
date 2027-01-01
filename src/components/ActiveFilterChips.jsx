import React from 'react';
import { X, AlertTriangle, GitFork, MapPin, Layers, Route } from 'lucide-react';
import { CHROME_SURFACE } from './ui/chromeStyles.js';

/**
 * Compact floating chip bar shown when FilterRail is collapsed and one or more
 * filters or journeys are actively narrowing the map, letting users see & clear them in 1 click.
 */
export function ActiveFilterChips({
  isFilterOpen,
  atRiskOnly,
  interchangesOnly,
  selectedArea,
  enabledLineCount,
  totalLineCount,
  activeJourney,
  onClearAtRisk,
  onClearInterchanges,
  onClearArea,
  onEnableAllLines,
  onClearJourney,
  onResetAll,
}) {
  if (isFilterOpen) return null;

  const chips = [];

  if (enabledLineCount < totalLineCount) {
    chips.push({
      id: 'lines',
      icon: Layers,
      label: `${enabledLineCount}/${totalLineCount} lines`,
      tone: 'text-tube-ink dark:text-slate-100',
      onClear: onEnableAllLines,
    });
  }
  if (atRiskOnly) {
    chips.push({
      id: 'risk',
      icon: AlertTriangle,
      label: 'Heritage at Risk',
      tone: 'text-amber-800 dark:text-amber-300',
      onClear: onClearAtRisk,
    });
  }
  if (interchangesOnly) {
    chips.push({
      id: 'hubs',
      icon: GitFork,
      label: 'Interchanges only',
      tone: 'text-blue-800 dark:text-sky-300',
      onClear: onClearInterchanges,
    });
  }
  if (selectedArea && selectedArea !== 'all') {
    const [, areaLabel] = selectedArea.split(':');
    chips.push({
      id: 'area',
      icon: MapPin,
      label: areaLabel || selectedArea,
      tone: 'text-tube-ink dark:text-slate-100',
      onClear: onClearArea,
    });
  }
  if (activeJourney) {
    chips.push({
      id: 'journey',
      icon: Route,
      label: `${activeJourney.from?.shortName || 'A'} → ${activeJourney.to?.shortName || 'B'}`,
      tone: 'text-indigo-800 dark:text-indigo-300',
      onClear: onClearJourney,
    });
  }

  if (chips.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Active map filters"
      className="pointer-events-none fixed left-3 right-3 top-[68px] z-20 flex flex-wrap items-center gap-1.5 sm:left-4 sm:right-auto sm:top-[76px]"
    >
      {chips.map(({ id, icon: Icon, label, tone, onClear }) => (
        <span
          key={id}
          className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${tone} ${CHROME_SURFACE}`}
        >
          <Icon className="h-3 w-3 shrink-0" />
          <span className="max-w-[160px] truncate">{label}</span>
          <button
            type="button"
            onClick={onClear}
            aria-label={`Remove ${label} filter`}
            className="rounded-full p-0.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-tube-ink dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}

      {chips.length > 1 && (
        <button
          type="button"
          onClick={onResetAll}
          className={`pointer-events-auto rounded-full px-2.5 py-1 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60 ${CHROME_SURFACE}`}
        >
          Clear all
        </button>
      )}
    </div>
  );
}
