import React, { useEffect } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { PERIOD_LINES, getLineColor } from '../utils/colours.js';

const ERA_DATES = {
  prehistoric: '3000 BC',
  roman: 'AD 43',
  medieval: '1066',
  'tudor-stuart': '1485',
  georgian: '1714',
  'victorian-modern': '1837+',
};

/**
 * Interactive Historical Timeline Scrubber (active in "By Period" mode).
 * Lets users scrub or animate chronologically across England's 6 heritage eras,
 * progressively lighting up lines and stations from Prehistoric to Modern.
 */
export function TimelineScrubber({
  activeEraIndex,
  isPlaying,
  isDark,
  onEraIndexChange,
  onTogglePlay,
  onResetAll,
}) {
  // Auto-advance eras when playing
  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setInterval(() => {
      onEraIndexChange((prev) => {
        if (prev >= PERIOD_LINES.length - 1) {
          onTogglePlay(false);
          return PERIOD_LINES.length - 1;
        }
        return prev + 1;
      });
    }, 1400);
    return () => clearInterval(timer);
  }, [isPlaying, onEraIndexChange, onTogglePlay]);

  const currentEra = PERIOD_LINES[activeEraIndex] || PERIOD_LINES[PERIOD_LINES.length - 1];
  const isShowingAll = activeEraIndex >= PERIOD_LINES.length - 1;

  return (
    <div
      role="region"
      aria-label="Historical period timeline scrubber"
      className="pointer-events-auto fixed bottom-16 left-1/2 z-20 w-[calc(100vw-24px)] max-w-[540px] -translate-x-1/2 rounded-2xl border border-slate-200/90 bg-white/94 px-4 py-2.5 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/94 dark:shadow-chromeDark sm:bottom-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!isPlaying && isShowingAll) {
                onEraIndexChange(0);
              }
              onTogglePlay(!isPlaying);
            }}
            aria-label={isPlaying ? 'Pause historical timeline' : 'Play historical timeline'}
            className="focus-ring flex h-7 w-7 items-center justify-center rounded-full bg-tube-ink text-white transition hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
          </button>
          <div>
            <p className="text-[11px] font-bold leading-tight text-tube-ink dark:text-white">
              Through {currentEra.shortName}
            </p>
            <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {isShowingAll
                ? 'All 6 historical eras visible'
                : `Showing eras up to ${currentEra.shortName}`}
            </p>
          </div>
        </div>

        {!isShowingAll && (
          <button
            type="button"
            onClick={onResetAll}
            className="focus-ring inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-blue-700 hover:bg-blue-50 dark:text-sky-400 dark:hover:bg-sky-950/60"
          >
            <RotateCcw className="h-3 w-3" />
            All Eras
          </button>
        )}
      </div>

      {/* Interactive Era Stops */}
      <div className="mt-2 grid grid-cols-6 gap-1">
        {PERIOD_LINES.map((era, idx) => {
          const active = idx <= activeEraIndex;
          const isCurrent = idx === activeEraIndex;
          const color = getLineColor(era.id, isDark);
          return (
            <button
              key={era.id}
              type="button"
              onClick={() => {
                onTogglePlay(false);
                onEraIndexChange(idx);
              }}
              className="group flex flex-col items-center gap-1 rounded-lg px-1 py-1 text-center transition hover:bg-slate-100/80 dark:hover:bg-slate-800/70"
            >
              <span
                className={`h-2 w-full rounded-full transition-all ${
                  isCurrent ? 'ring-2 ring-offset-1 ring-tube-ink dark:ring-sky-400 dark:ring-offset-tube-panel' : ''
                }`}
                style={{
                  backgroundColor: color,
                  opacity: active ? 1 : 0.2,
                }}
              />
              <span
                className={`font-mono text-[9.5px] font-bold leading-none ${
                  active
                    ? 'text-tube-ink dark:text-slate-200'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {ERA_DATES[era.id]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
