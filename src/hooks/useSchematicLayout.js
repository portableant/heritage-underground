import { useMemo } from 'react';
import { computeBeckSchematic } from '../utils/beckRouter.js';

/**
 * Memoised Beck schematic layout hook.
 * Recomputes octilinear geometry only when the underlying dataset or layout mode changes,
 * keeping line filtering, hover highlighting, and pan/zoom completely silky at 60fps.
 */
export function useSchematicLayout(records, mode) {
  return useMemo(() => computeBeckSchematic(records, mode), [records, mode]);
}
