import React, { useMemo } from 'react';
import { MapPin } from 'lucide-react';
import { SECTION_HEADING } from '../ui/chromeStyles.js';
import { SelectDropdown } from '../ui/SelectDropdown.jsx';

const FACET_GROUPS = [
  { key: 'regions', prefix: 'region', label: 'Regions' },
  { key: 'counties', prefix: 'county', label: 'Counties' },
  { key: 'districts', prefix: 'district', label: 'Local Authorities' },
];

const ALL_OPTION = [{ value: 'all', label: 'All Loaded Areas' }];

/**
 * Grouped Region / County / Local Authority filter dropdown.
 */
export function AreaFilterSelect({ selectedArea, onSelectedAreaChange, facets }) {
  const groups = useMemo(
    () =>
      FACET_GROUPS.map(({ key, prefix, label }) => ({
        label,
        options: (facets[key] || []).map((item) => ({
          value: `${prefix}:${item}`,
          label: item,
        })),
      })).filter((g) => g.options.length > 0),
    [facets]
  );

  return (
    <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800">
      <label
        htmlFor="nhle-area-select"
        className={`mb-2 flex items-center gap-1.5 ${SECTION_HEADING}`}
      >
        <MapPin className="h-3.5 w-3.5 text-slate-400" />
        Region / County / Authority
      </label>
      <SelectDropdown
        id="nhle-area-select"
        value={selectedArea}
        onChange={onSelectedAreaChange}
        options={ALL_OPTION}
        groups={groups}
        searchable
        searchPlaceholder="Filter regions, counties…"
        variant="rail"
      />
    </div>
  );
}
