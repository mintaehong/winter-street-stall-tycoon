import { defaultInitialLimits, growthCaps, statKeys } from '../config/balance';
import type { Save } from '../types/game';

export function statChanges(previous: Save, next: Save) {
  return statKeys.flatMap(stat => {
    const before = previous.currentStats[stat], after = next.currentStats[stat];
    if (after <= before) return [];
    const oldLimit = (previous.initialLimits ?? defaultInitialLimits)[stat];
    const limit = (next.initialLimits ?? defaultInitialLimits)[stat];
    return [{stat, before, after, oldLimit, limit, max: after === growthCaps[stat]}];
  }).sort((a,b) => Number(b.max) - Number(a.max));
}

export type StatChange = ReturnType<typeof statChanges>[number];
