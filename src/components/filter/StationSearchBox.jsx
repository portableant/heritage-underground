import React, { useState, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import { getLineColor } from '../../utils/colours.js';
import { SECTION_HEADING } from '../ui/chromeStyles.js';

/**
 * Station search input with instant autocomplete by name, NHLE #, county, district, parish, or region.
 */
export function StationSearchBox({
  searchInputRef,
  stations,
  isDark,
  onJumpToStation,
}) {
  const [searchQuery, setSearchQuery] = useState('');

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return stations
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.listEntry.toLowerCase().includes(q) ||
          s.county.toLowerCase().includes(q) ||
          s.district.toLowerCase().includes(q) ||
          s.parish.toLowerCase().includes(q) ||
          s.region.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [searchQuery, stations]);

  return (
    <div className="relative">
      <label htmlFor="nhle-station-search" className={`mb-1.5 block ${SECTION_HEADING}`}>
        Station Jump
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          ref={searchInputRef}
          id="nhle-station-search"
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Name, NHLE #, county, parish…"
          autoComplete="off"
          className="focus-ring w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2 pl-8 pr-8 text-xs font-medium text-tube-ink placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:placeholder:text-slate-500"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {searchQuery.trim().length > 0 && (
        <div className="mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
          {searchResults.length === 0 ? (
            <p className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
              No stations matching “{searchQuery}”.
            </p>
          ) : (
            <ul role="listbox" aria-label="Matching heritage stations">
              {searchResults.map((s) => (
                <li key={s.id} role="option">
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToStation(s);
                      setSearchQuery('');
                    }}
                    className="flex w-full items-start justify-between gap-2 border-b border-slate-100 px-3 py-2 text-left transition last:border-b-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/80"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-tube-ink dark:text-slate-100">
                        {s.name}
                      </p>
                      <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                        #{s.listEntry} · {s.county}
                        {s.parish !== 'Non-Civil Parish' ? ` · ${s.parish}` : ''}
                      </p>
                    </div>
                    <span
                      className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: getLineColor(s.primaryLineId, isDark) }}
                    />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
