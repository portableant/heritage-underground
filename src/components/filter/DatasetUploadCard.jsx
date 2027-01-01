import React from 'react';
import { UploadCloud, RotateCcw } from 'lucide-react';

/**
 * Active dataset status card with zero-backend JSON/GeoJSON/CSV upload trigger and reset button.
 */
export function DatasetUploadCard({
  sourceLabel,
  isCustomData,
  onTriggerUpload,
  onResetSample,
}) {
  return (
    <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800">
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-900/50">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-display text-xs font-bold text-tube-ink dark:text-slate-100">
              Active Dataset
            </p>
            <p
              className="truncate text-[10px] text-slate-500 dark:text-slate-400"
              title={sourceLabel}
            >
              {sourceLabel}
            </p>
          </div>
          {isCustomData && (
            <button
              type="button"
              onClick={onResetSample}
              title="Reset to England Highlights dataset"
              className="focus-ring inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-200 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onTriggerUpload}
          className="focus-ring mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-tube-ink px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
        >
          <UploadCloud className="h-3.5 w-3.5" />
          Load JSON / GeoJSON / CSV
        </button>
        <p className="mt-1.5 text-center text-[10px] text-slate-400 dark:text-slate-500">
          Or drag &amp; drop a file anywhere on the map
        </p>
      </div>
    </div>
  );
}
