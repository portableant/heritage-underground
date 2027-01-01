import React from 'react';
import { CHROME_SURFACE } from './chromeStyles.js';

const VARIANT_STYLES = {
  chrome: {
    container: `flex items-center p-1 ${CHROME_SURFACE}`,
    button: 'flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition',
    active: 'bg-tube-ink text-white shadow-sm dark:bg-sky-500 dark:text-slate-950',
    inactive: 'text-slate-600 hover:text-tube-ink dark:text-slate-300 dark:hover:text-white',
  },
  inset: {
    container: 'grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900/80',
    button: 'flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition',
    active: 'bg-white text-tube-ink shadow-sm dark:bg-slate-800 dark:text-white',
    inactive: 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
  },
};

/**
 * Accessible radio-group segmented switcher shared by HeaderBar (Beck / MapLibre)
 * and FilterRail (By Designation / By Period).
 */
export function SegmentedControl({
  ariaLabel,
  value,
  options,
  onChange,
  variant = 'inset',
  hideLabelsOnMobile = false,
}) {
  const styles = VARIANT_STYLES[variant] || VARIANT_STYLES.inset;

  return (
    <div role="radiogroup" aria-label={ariaLabel} className={styles.container}>
      {options.map(({ value: optValue, label, icon: Icon, title }) => {
        const isSelected = value === optValue;
        return (
          <button
            key={optValue}
            type="button"
            role="radio"
            aria-checked={isSelected}
            title={title}
            onClick={() => onChange?.(optValue)}
            className={`focus-ring ${styles.button} ${isSelected ? styles.active : styles.inactive}`}
          >
            {Icon && <Icon className="h-3.5 w-3.5" />}
            <span className={hideLabelsOnMobile ? 'hidden sm:inline' : undefined}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
