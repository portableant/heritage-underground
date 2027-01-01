import React from 'react';
import { ArrowRight } from 'lucide-react';
import { LINE_LOOKUP, getLineColor } from '../../utils/colours.js';
import { MICRO_LABEL } from '../ui/chromeStyles.js';

/**
 * Neighbouring stations connected along each active heritage corridor.
 */
export function StationConnectionsList({ connections, isDark, onSelectStation }) {
  if (!connections || connections.length === 0) return null;

  return (
    <div className="border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
      <span className={`mb-2 ${MICRO_LABEL}`}>Connected Stations on Line</span>
      <div className="space-y-2.5">
        {connections.map((conn) => {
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
                <span className="h-2 w-4 rounded-full" style={{ backgroundColor: col }} />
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
  );
}
