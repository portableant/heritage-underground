import React from 'react';
import { AlertTriangle, GitFork } from 'lucide-react';
import { SECTION_HEADING } from '../ui/chromeStyles.js';
import { ToggleSwitch } from '../ui/ToggleSwitch.jsx';

/**
 * Quick boolean highlight toggles (Heritage at Risk Only, Interchanges Only).
 */
export function HighlightFiltersSection({
  atRiskOnly,
  onToggleAtRiskOnly,
  interchangesOnly,
  onToggleInterchangesOnly,
}) {
  return (
    <div className="space-y-1.5 border-t border-slate-200/70 pt-3 dark:border-slate-800">
      <span className={`block ${SECTION_HEADING}`}>Highlight Filters</span>
      <ToggleSwitch
        checked={atRiskOnly}
        onToggle={onToggleAtRiskOnly}
        icon={AlertTriangle}
        label="Heritage at Risk Only"
        tone="amber"
      />
      <ToggleSwitch
        checked={interchangesOnly}
        onToggle={onToggleInterchangesOnly}
        icon={GitFork}
        label="Interchanges Only"
        tone="blue"
      />
    </div>
  );
}
