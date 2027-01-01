import React from 'react';
import { Compass } from 'lucide-react';
import { REGIONAL_PRESETS } from '../../utils/regionalPresets.js';
import { SECTION_HEADING, RAIL_SELECT } from '../ui/chromeStyles.js';

const PRESET_GROUPS = ['National & Spotlight', 'Thematic Corridors', 'Regional Networks'];

/**
 * Curated & Regional preset dataset switcher.
 */
export function PresetPackSelect({ activePresetId, isLoadingData, onSelectPreset }) {
  const isKnownPreset = REGIONAL_PRESETS.some((p) => p.id === activePresetId);

  return (
    <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800">
      <label
        htmlFor="nhle-preset-select"
        className={`mb-1.5 flex items-center gap-1.5 ${SECTION_HEADING}`}
      >
        <Compass className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
        Curated &amp; Regional Packs
      </label>
      <select
        id="nhle-preset-select"
        disabled={isLoadingData}
        value={isKnownPreset ? activePresetId : ''}
        onChange={(e) => {
          if (e.target.value) onSelectPreset?.(e.target.value);
        }}
        className={RAIL_SELECT}
      >
        {!isKnownPreset && <option value="">Custom / Live Dataset Active</option>}
        {PRESET_GROUPS.map((groupName) => (
          <optgroup key={groupName} label={groupName}>
            {REGIONAL_PRESETS.filter((p) => p.group === groupName).map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name} — {preset.subtitle}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
