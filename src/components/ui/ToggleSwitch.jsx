import React from 'react';

const ACTIVE_TONES = {
  amber: {
    button:
      'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-500/70 dark:bg-amber-950/60 dark:text-amber-200',
    icon: 'text-amber-600 dark:text-amber-400',
    track: 'bg-amber-500',
  },
  blue: {
    button:
      'border-blue-500 bg-blue-50 text-blue-900 dark:border-sky-500/70 dark:bg-sky-950/60 dark:text-sky-200',
    icon: 'text-blue-700 dark:text-sky-400',
    track: 'bg-blue-600 dark:bg-sky-500',
  },
};

/**
 * Accessible switch button with sliding pill indicator.
 */
export function ToggleSwitch({ checked, onToggle, icon: Icon, label, tone = 'blue' }) {
  const palette = ACTIVE_TONES[tone] || ACTIVE_TONES.blue;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`focus-ring flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
        checked
          ? palette.button
          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900/50 dark:text-slate-200 dark:hover:bg-slate-800/70'
      }`}
    >
      <span className="flex items-center gap-2">
        {Icon && <Icon className={`h-3.5 w-3.5 ${palette.icon}`} />}
        {label}
      </span>
      <span
        className={`h-4 w-7 rounded-full p-0.5 transition-colors ${
          checked ? palette.track : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`block h-3 w-3 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-3' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
}
