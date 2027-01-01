import React from 'react';
import { AlertCircle, CheckCircle2, Crosshair, X } from 'lucide-react';

/**
 * Floating status overlays: click-on-map journey picking banner, dataset error alert,
 * and ephemeral confirmation toast.
 */
export function StatusOverlays({
  journeyPickingTarget,
  onCancelJourneyPick,
  dataError,
  onClearDataError,
  toast,
}) {
  return (
    <>
      {journeyPickingTarget && (
        <div
          role="status"
          className="fixed left-1/2 top-[72px] z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-indigo-400/90 bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white shadow-xl dark:bg-indigo-500"
        >
          <Crosshair className="h-3.5 w-3.5" />
          <span>
            Click any station on the map to set{' '}
            {journeyPickingTarget === 'from' ? 'Origin (A)' : 'Destination (B)'}
          </span>
          <button
            type="button"
            onClick={onCancelJourneyPick}
            className="ml-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] hover:bg-white/30"
          >
            Cancel
          </button>
        </div>
      )}

      {dataError && (
        <div
          role="alert"
          className="fixed bottom-4 left-1/2 z-40 flex max-w-md -translate-x-1/2 items-center gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-800 shadow-lg dark:border-red-800 dark:bg-red-950/95 dark:text-red-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{dataError}</span>
          <button
            type="button"
            onClick={onClearDataError}
            aria-label="Dismiss error"
            className="ml-1 rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-900"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-200 bg-tube-ink px-4 py-2 text-xs font-bold text-white shadow-xl dark:border-slate-700 dark:bg-sky-400 dark:text-slate-950"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 dark:text-slate-950" />
          <span>{toast}</span>
        </div>
      )}
    </>
  );
}
