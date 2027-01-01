import React, { useMemo } from 'react';
import { Compass } from 'lucide-react';
import { REGIONAL_PRESETS } from '../../utils/regionalPresets.js';
import { SECTION_HEADING } from '../ui/chromeStyles.js';
import { SelectDropdown } from '../ui/SelectDropdown.jsx';

const PRESET_GROUPS = ['National & Spotlight', 'Thematic Corridors', 'Regional Networks'];

/**
 * Curated & Regional preset dataset switcher.
 */
export function PresetPackSelect({ activePresetId, isLoadingData, onSelectPreset }) {
  const isKnownPreset = REGIONAL_PRESETS.some((p) => p.id === activePresetId);

  const groups = useMemo(
    () =>
      PRESET_GROUPS.map((groupName) => ({
        label: groupName,
        options: REGIONAL_PRESETS.filter((p) => p.group === groupName).map((preset) => ({
          value: preset.id,
          label: preset.name,
          description: preset.subtitle,
          selectedLabel: `${preset.name} — ${preset.subtitle}`,
        })),
      })),
    []
  );

  return (
    <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800">
      <label
        htmlFor="nhle-preset-select"
        className={`mb-2 flex items-center gap-1.5 ${SECTION_HEADING}`}
      >
        <Compass className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
        Curated &amp; Regional Packs
      </label>
      <SelectDropdown
        id="nhle-preset-select"
        disabled={isLoadingData}
        value={isKnownPreset ? activePresetId : ''}
        placeholder="Custom / Live Dataset Active"
        groups={groups}
        onChange={(val) => {
          if (val) onSelectPreset?.(val);
        }}
        variant="rail"
      />
    </div>
  );
}
