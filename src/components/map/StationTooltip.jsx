import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { LineBadge } from '../ui/LineBadge.jsx';

/**
 * Floating station hover tooltip shared by both TubeMapCanvas (Beck SVG)
 * and GeoMapCanvas (MapLibre geographic view), with automatic viewport clamping.
 */
export function StationTooltip({ station, position, isDark, footerHint }) {
  if (!station) return null;

  const maxX = typeof window !== 'undefined' ? window.innerWidth - 290 : 800;
  const maxY = typeof window !== 'undefined' ? window.innerHeight - 170 : 600;
  const left = Math.min(maxX, Math.max(16, position.x + 18));
  const top = Math.min(maxY, Math.max(72, position.y - 24));

  return (
    <div
      role="tooltip"
      style={{ left: `${left}px`, top: `${top}px` }}
      className="pointer-events-none fixed z-30 w-68 max-w-[275px] rounded-xl border border-slate-200/90 bg-white/95 p-3 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/95 dark:shadow-chromeDark"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold leading-snug text-tube-ink dark:text-slate-100">
            {station.name}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            NHLE #{station.listEntry} · {station.county}
          </p>
        </div>
        {station.atRisk && (
          <span
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/80 dark:text-amber-300"
            title="Heritage at Risk"
          >
            <AlertTriangle className="h-3 w-3" />
            At Risk
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-1">
        {station.activeLineIds.map((lid) => (
          <LineBadge key={lid} lineId={lid} isDark={isDark} variant="compact" />
        ))}
      </div>

      {footerHint && (
        <p className="mt-2 border-t border-slate-100 pt-1.5 text-[10px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
          {footerHint}
        </p>
      )}
    </div>
  );
}
