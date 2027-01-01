import React from 'react';
import { MapPin } from 'lucide-react';
import { SECTION_HEADING, RAIL_SELECT } from '../ui/chromeStyles.js';

const FACET_GROUPS = [
  { key: 'regions', prefix: 'region', label: 'Regions' },
  { key: 'counties', prefix: 'county', label: 'Counties' },
  { key: 'districts', prefix: 'district', label: 'Local Authorities' },
];

/**
 * Grouped Region / County / Local Authority filter dropdown.
 */
export function AreaFilterSelect({ selectedArea, onSelectedAreaChange, facets }) {
  return (
    <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800">
      <label
        htmlFor="nhle-area-select"
        className={`mb-1.5 flex items-center gap-1.5 ${SECTION_HEADING}`}
      >
        <MapPin className="h-3.5 w-3.5 text-slate-400" />
        Region / County / Authority
      </label>
      <select
        id="nhle-area-select"
        value={selectedArea}
        onChange={(e) => onSelectedAreaChange(e.target.value)}
        className={RAIL_SELECT}
      >
        <option value="all">All Loaded Areas</option>
        {FACET_GROUPS.map(({ key, prefix, label }) => {
          const items = facets[key] || [];
          if (items.length === 0) return null;
          return (
            <optgroup key={key} label={label}>
              {items.map((item) => (
                <option key={`${prefix}:${item}`} value={`${prefix}:${item}`}>
                  {item}
                </option>
              ))}
            </optgroup>
          );
        })}
      </select>
    </div>
  );
}
