import React from 'react';
import { Eye, EyeOff, Crosshair } from 'lucide-react';
import { getLineColor } from '../../utils/colours.js';
import { SECTION_HEADING } from '../ui/chromeStyles.js';

/**
 * Designation / Period line checkboxes with All/None shortcuts, Solo ("Only") button,
 * and Hide vs. Dim inactive lines toggle.
 */
export function LineFilterSection({
  mode,
  lines,
  enabledLines,
  hideInactiveLines,
  hoveredLineId,
  isDark,
  onToggleLine,
  onSoloLine,
  onFocusLine,
  onEnableAllLines,
  onDisableAllLines,
  onToggleHideInactive,
  onHoverLine,
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className={SECTION_HEADING}>
          {mode === 'period' ? 'Period Lines' : 'Designation Lines'}
        </span>
        <div className="flex items-center gap-2 text-[11px] font-semibold">
          <button
            type="button"
            onClick={onEnableAllLines}
            className="text-blue-700 hover:underline dark:text-sky-400"
          >
            All
          </button>
          <span className="text-slate-300 dark:text-slate-600">·</span>
          <button
            type="button"
            onClick={onDisableAllLines}
            className="text-slate-500 hover:underline dark:text-slate-400"
          >
            None
          </button>
        </div>
      </div>

      <div className="space-y-1">
        {lines.map((line) => {
          const isChecked = enabledLines.has(line.id);
          const lineColor = getLineColor(line.id, isDark);
          const isHovered = hoveredLineId === line.id;

          return (
            <div
              key={line.id}
              onMouseEnter={() => onHoverLine?.(line.id)}
              onMouseLeave={() => onHoverLine?.(null)}
              className={`group flex items-center justify-between rounded-xl px-2 py-1.5 transition ${
                isHovered
                  ? 'bg-slate-100 dark:bg-slate-800/90'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleLine(line.id)}
                  className="h-3.5 w-3.5 rounded border-slate-300 accent-tube-ink dark:border-slate-600 dark:accent-sky-400"
                />
                <span
                  className="h-2.5 w-5 shrink-0 rounded-full transition-opacity"
                  style={{ backgroundColor: lineColor, opacity: isChecked ? 1 : 0.25 }}
                />
                <span
                  className={`truncate text-xs font-semibold transition ${
                    isChecked
                      ? 'text-tube-ink dark:text-slate-100'
                      : 'text-slate-400 line-through dark:text-slate-500'
                  }`}
                >
                  {line.shortName}
                </span>
              </label>

              <div className="flex items-center gap-1">
                {line.stationCount > 0 && onFocusLine && (
                  <button
                    type="button"
                    onClick={() => onFocusLine(line.id)}
                    title={`Zoom to ${line.name}`}
                    aria-label={`Zoom to ${line.name}`}
                    className="hidden rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-tube-ink group-hover:inline-flex dark:hover:bg-slate-700 dark:hover:text-white"
                  >
                    <Crosshair className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSoloLine(line.id)}
                  title={`Solo ${line.name}`}
                  className="hidden rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-400 hover:bg-slate-200 hover:text-tube-ink group-hover:inline-block dark:hover:bg-slate-700 dark:hover:text-white"
                >
                  Only
                </button>
                <span className="min-w-[22px] rounded-full bg-slate-100 px-1.5 py-0.5 text-center font-mono text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {line.stationCount}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onToggleHideInactive}
        className="mt-2 flex w-full items-center justify-between rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200"
      >
        <span className="flex items-center gap-1.5">
          {hideInactiveLines ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          Inactive lines: {hideInactiveLines ? 'Hidden' : 'Dimmed (12%)'}
        </span>
        <span className="text-[10px] font-bold uppercase text-blue-700 dark:text-sky-400">
          Switch
        </span>
      </button>
    </div>
  );
}
