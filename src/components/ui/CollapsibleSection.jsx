import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

const TONE_STYLES = {
  indigo: {
    button:
      'border-indigo-200/90 bg-indigo-50/70 hover:bg-indigo-50 dark:border-indigo-800/70 dark:bg-indigo-950/40 dark:hover:bg-indigo-950/60',
    title: 'text-indigo-950 dark:text-indigo-200',
    icon: 'text-indigo-600 dark:text-indigo-400',
    chevron: 'text-indigo-700 dark:text-indigo-300',
  },
  emerald: {
    button:
      'border-emerald-200/90 bg-emerald-50/70 hover:bg-emerald-50 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/60',
    title: 'text-emerald-900 dark:text-emerald-200',
    icon: 'text-emerald-600 dark:text-emerald-400',
    chevron: 'text-emerald-700 dark:text-emerald-300',
  },
  slate: {
    button:
      'border-slate-200 bg-slate-50/80 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-900/60 dark:hover:bg-slate-800/80',
    title: 'text-tube-ink dark:text-slate-100',
    icon: 'text-emerald-600 dark:text-emerald-400',
    chevron: 'text-slate-500',
  },
};

/**
 * Reusable collapsible accordion panel used across FilterRail sections
 * (Journey Planner, Local Postcode & Live NHLE API, Heritage Passport).
 */
export function CollapsibleSection({
  isOpen,
  onToggle,
  icon: Icon,
  title,
  badge,
  tone = 'slate',
  bodyClassName = 'space-y-2.5',
  children,
}) {
  const styles = TONE_STYLES[tone] || TONE_STYLES.slate;

  return (
    <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className={`focus-ring flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${styles.button}`}
      >
        <span
          className={`flex items-center gap-2 font-display text-xs font-bold tracking-tight ${styles.title}`}
        >
          {Icon && <Icon className={`h-3.5 w-3.5 ${styles.icon}`} />}
          {title}
          {badge}
        </span>
        {isOpen ? (
          <ChevronUp className={`h-3.5 w-3.5 ${styles.chevron}`} />
        ) : (
          <ChevronDown className={`h-3.5 w-3.5 ${styles.chevron}`} />
        )}
      </button>

      {isOpen && (
        <div
          className={`mt-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700/80 dark:bg-slate-900/60 ${bodyClassName}`}
        >
          {children}
        </div>
      )}
    </div>
  );
}
