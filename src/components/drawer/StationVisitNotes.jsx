import React from 'react';
import { CalendarCheck, NotebookPen } from 'lucide-react';
import { MICRO_LABEL } from '../ui/chromeStyles.js';

/**
 * Local-only Heritage Passport visit date and personal field notes editor
 * displayed inside StationDrawer once a heritage site has been stamped Visited.
 */
export function StationVisitNotes({ listEntry, visitMeta, onUpdateVisitMeta }) {
  if (!visitMeta || !onUpdateVisitMeta) return null;

  return (
    <div className="space-y-2 rounded-xl border border-emerald-200/90 bg-emerald-50/55 p-3 dark:border-emerald-800/60 dark:bg-emerald-950/35">
      <div className="flex items-center justify-between gap-2">
        <span className={`flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 ${MICRO_LABEL}`}>
          <NotebookPen className="h-3 w-3" />
          Passport Field Notes
        </span>
        <label className="flex items-center gap-1 text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">
          <CalendarCheck className="h-3 w-3" />
          <input
            type="date"
            aria-label="Visit date"
            value={visitMeta.visitedAt || ''}
            onChange={(e) => onUpdateVisitMeta(listEntry, { visitedAt: e.target.value })}
            className="focus-ring rounded-md border border-emerald-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-tube-ink dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </label>
      </div>
      <textarea
        rows={2}
        value={visitMeta.note || ''}
        onChange={(e) => onUpdateVisitMeta(listEntry, { note: e.target.value })}
        placeholder="Jot down architectural details, access tips, or memories (saved offline)…"
        className="focus-ring w-full resize-none rounded-lg border border-emerald-200/80 bg-white/95 px-2.5 py-1.5 text-xs text-tube-ink placeholder:text-slate-400 dark:border-emerald-800/70 dark:bg-slate-900/90 dark:text-slate-100 dark:placeholder:text-slate-500"
      />
    </div>
  );
}
