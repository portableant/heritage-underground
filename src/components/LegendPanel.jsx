import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Map } from 'lucide-react';
import { getLineColor, getLinePattern } from '../utils/colours.js';

/**
 * Compact collapsible Harry Beck schematic key (lines, pattern swatches, single ticks,
 * interchange roundels, Heritage at Risk hazard diamond, and schematic river ribbon).
 */
export function LegendPanel({
  lines,
  enabledLines,
  colorblindMode,
  isDark,
  mode,
  onHoverLine,
  onToggleLine,
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <section
      aria-label="Schematic map legend"
      className="pointer-events-auto fixed bottom-3 left-3 z-20 hidden max-w-[270px] overflow-hidden rounded-2xl border border-slate-200/90 bg-white/92 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/92 dark:shadow-chromeDark md:block sm:bottom-4 sm:left-4"
    >
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        className="focus-ring flex w-full items-center justify-between gap-4 px-3.5 py-2 text-left font-display text-xs font-bold tracking-tight text-tube-ink dark:text-slate-100"
      >
        <span className="flex items-center gap-1.5">
          <Map className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
          Map Key · {mode === 'period' ? 'Periods' : 'Designations'}
        </span>
        {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {!collapsed && (
        <div className="border-t border-slate-200/70 px-3.5 py-2.5 dark:border-slate-800">
          {/* Active Lines */}
          <div className="grid grid-cols-1 gap-1">
            {lines.map((line) => {
              const active = enabledLines.has(line.id);
              const color = getLineColor(line.id, isDark);
              const dash = colorblindMode ? getLinePattern(line.id) : '';
              return (
                <button
                  key={line.id}
                  type="button"
                  onClick={() => onToggleLine?.(line.id)}
                  onMouseEnter={() => onHoverLine?.(line.id)}
                  onMouseLeave={() => onHoverLine?.(null)}
                  className={`flex items-center justify-between gap-2 rounded-md px-1 py-0.5 text-left text-[11px] transition hover:bg-slate-100 dark:hover:bg-slate-800/80 ${
                    active
                      ? 'font-semibold text-tube-ink dark:text-slate-200'
                      : 'text-slate-400 opacity-50 line-through dark:text-slate-500'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <svg viewBox="0 0 24 8" className="h-2 w-6 shrink-0" aria-hidden="true">
                      <line
                        x1="2"
                        y1="4"
                        x2="22"
                        y2="4"
                        stroke={color}
                        strokeWidth="5"
                        strokeLinecap="round"
                      />
                      {dash && (
                        <line
                          x1="2"
                          y1="4"
                          x2="22"
                          y2="4"
                          stroke={isDark ? '#0B1220' : '#FAF8F3'}
                          strokeWidth="1.8"
                          strokeDasharray={dash}
                          strokeLinecap="round"
                        />
                      )}
                    </svg>
                    <span className="truncate">{line.shortName}</span>
                  </span>
                  <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
                    {line.stationCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Schematic Symbol Key */}
          <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-slate-200/70 pt-2.5 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-300">
            <div className="flex items-center gap-1.5">
              <svg viewBox="0 0 22 14" className="h-3.5 w-5 shrink-0" aria-hidden="true">
                <line x1="2" y1="9" x2="20" y2="9" stroke="#003688" strokeWidth="3" strokeLinecap="round" />
                <line x1="11" y1="9" x2="11" y2="2" stroke="#003688" strokeWidth="3" strokeLinecap="round" />
                <circle cx="11" cy="9" r="3" fill="#FFF" stroke="#003688" strokeWidth="2" />
              </svg>
              <span>Heritage Site</span>
            </div>
            <div className="flex items-center gap-1.5">
              <svg viewBox="0 0 22 16" className="h-3.5 w-5 shrink-0" aria-hidden="true">
                <circle
                  cx="11"
                  cy="8"
                  r="5.5"
                  fill={isDark ? '#0B1220' : '#FFFFFF'}
                  stroke={isDark ? '#F8FAFC' : '#122036'}
                  strokeWidth="2.4"
                />
                <circle cx="11" cy="8" r="2" fill="#DC241F" />
              </svg>
              <span>Interchange Hub</span>
            </div>
            <div className="flex items-center gap-1.5">
              <svg viewBox="0 0 22 16" className="h-3.5 w-5 shrink-0" aria-hidden="true">
                <rect
                  x="6"
                  y="3"
                  width="10"
                  height="10"
                  rx="1.5"
                  fill="none"
                  stroke="#DC2626"
                  strokeWidth="1.8"
                  transform="rotate(45 11 8)"
                />
                <circle cx="11" cy="8" r="2.5" fill="#D97706" />
              </svg>
              <span>Heritage at Risk</span>
            </div>
            <div className="flex items-center gap-1.5">
              <svg viewBox="0 0 22 14" className="h-3.5 w-5 shrink-0" aria-hidden="true">
                <path
                  d="M 2 9 L 9 9 L 13 5 L 20 5"
                  fill="none"
                  stroke={isDark ? '#173654' : '#CBE6F5'}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Thames / Rivers</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
