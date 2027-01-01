import React from 'react';
import { Building2, Calendar, MapPin, Compass } from 'lucide-react';

/**
 * Structured NHLE record metadata grid (Grade, Period, County/District, NGR, Parish & Date).
 */
export function StationMetadataGrid({ station }) {
  const countyText =
    station.district && station.district !== station.county
      ? `${station.county} · ${station.district}`
      : station.county;

  const items = [
    {
      label: 'Grade / Status',
      icon: Building2,
      value: station.grade,
      valueClass: 'font-bold text-tube-ink dark:text-slate-100',
    },
    {
      label: 'Period',
      icon: Calendar,
      value: station.periodLabel,
      valueClass: 'font-bold text-tube-ink dark:text-slate-100',
    },
    {
      label: 'County / District',
      icon: MapPin,
      value: countyText,
      valueClass: 'font-semibold text-slate-700 dark:text-slate-200',
    },
    {
      label: 'Grid Ref (NGR)',
      icon: Compass,
      value: station.ngr,
      valueClass: 'font-mono font-semibold text-slate-700 dark:text-slate-200',
    },
  ];

  return (
    <dl className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/50">
      {items.map(({ label, icon: Icon, value, valueClass }) => (
        <div key={label}>
          <dt className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            <Icon className="h-3 w-3" /> {label}
          </dt>
          <dd className={`mt-0.5 ${valueClass}`}>{value}</dd>
        </div>
      ))}
      <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span>
          Parish: <strong className="text-slate-700 dark:text-slate-200">{station.parish}</strong>
        </span>
        {station.dateText && <span className="font-mono text-[11px]">{station.dateText}</span>}
      </div>
    </dl>
  );
}
