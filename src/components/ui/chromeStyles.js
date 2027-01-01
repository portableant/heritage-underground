/**
 * Shared Tailwind utility class tokens for floating chrome surfaces, form controls,
 * section headings, and icon buttons across all UI components.
 */

export const CHROME_SURFACE =
  'rounded-2xl border border-slate-200/90 bg-white/92 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/92 dark:shadow-chromeDark';

export const CHROME_SURFACE_SOLID =
  'rounded-2xl border border-slate-200/90 bg-white/95 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/95 dark:shadow-chromeDark';

export const SECTION_HEADING =
  'font-display text-xs font-bold tracking-tight text-slate-600 dark:text-slate-300';

export const MICRO_LABEL =
  'block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500';

export const FORM_LABEL =
  'mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';

export const RAIL_SELECT =
  'focus-ring w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs font-semibold text-tube-ink disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-100';

export const PANEL_SELECT =
  'focus-ring w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-tube-ink dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

export const PANEL_INPUT =
  'focus-ring w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-tube-ink placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

export const ICON_BTN =
  'focus-ring rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-tube-ink dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white';
