import React, { useMemo, useRef, useState } from 'react';
import { Award, Download, Upload } from 'lucide-react';
import { getLineColor } from '../../utils/colours.js';
import { CollapsibleSection } from '../ui/CollapsibleSection.jsx';

/**
 * Collapsible offline Heritage Passport tracker showing visited progress per line
 * with JSON export and reset controls.
 */
export function HeritagePassportPanel({
  stations,
  lines,
  visitedIds,
  isDark,
  onExportPassport,
  onImportPassport,
  onClearPassport,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const importInputRef = useRef(null);

  const visitedInCurrent = useMemo(() => {
    if (!visitedIds || visitedIds.size === 0) return 0;
    return stations.filter((s) => visitedIds.has(s.listEntry)).length;
  }, [stations, visitedIds]);

  const totalSaved = visitedIds?.size || 0;

  return (
    <CollapsibleSection
      isOpen={isOpen}
      onToggle={() => setIsOpen((v) => !v)}
      icon={Award}
      title="Heritage Passport"
      tone="slate"
      badge={
        <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
          {visitedInCurrent}/{stations.length}
        </span>
      }
    >
      <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
        Click any station and press <strong>Mark Visited</strong> to stamp your personal offline
        Heritage Passport ({totalSaved} total saved locally).
      </p>

      <div className="space-y-1.5">
        {lines.map((line) => {
          if (line.stationCount === 0) return null;
          const lineVisited = (line.stationIds || []).filter((sid) => visitedIds?.has(sid)).length;
          const pct = Math.round((lineVisited / line.stationCount) * 100);
          return (
            <div key={line.id} className="space-y-0.5">
              <div className="flex items-center justify-between text-[10px] font-semibold">
                <span className="truncate text-slate-700 dark:text-slate-200">
                  {line.shortName}
                </span>
                <span className="font-mono text-slate-500 dark:text-slate-400">
                  {lineVisited}/{line.stationCount}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: getLineColor(line.id, isDark),
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onImportPassport?.(file);
            e.target.value = '';
          }
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
        <button
          type="button"
          onClick={onExportPassport}
          disabled={totalSaved === 0}
          className="focus-ring inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Download className="h-3 w-3" />
          Export
        </button>
        {onImportPassport && (
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="focus-ring inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Upload className="h-3 w-3" />
            Import
          </button>
        )}
        {totalSaved > 0 && (
          <button
            type="button"
            onClick={onClearPassport}
            className="focus-ring rounded-lg px-2 py-1.5 text-[11px] font-bold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60"
          >
            Clear
          </button>
        )}
      </div>
    </CollapsibleSection>
  );
}
