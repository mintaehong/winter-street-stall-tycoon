import { growthCaps, type Stat } from '../config/balance';
import { activities, developmentRule as rule } from '../config/selfDevelopment';
import type { Save } from '../types/game';
import { checkFoodProgress } from './foods';
import { awardInitialLimits } from './character';
export type Development = { granted: number; available: number; used: number; lastDay: number;
  records: { stat: Stat; day: number; before: number; after: number; cash: number }[] };
export function syncDevelopment(save: Save): Save {
  const ended = !!save.endReason || save.phase === 'runComplete';
  const days = save.survivedDays ?? (save.phase === 'prep' ? save.day - 1 : save.day);
  const count = Math.min(rule.maximum, Math.floor(days / rule.interval));
  const old = save.development ?? { granted: 0, available: 0, used: 0, lastDay: 0, records: [] };
  const granted = ended ? old.granted : Math.max(old.granted, count);
  return { ...save, development: { ...old, granted, available: ended ? 0 : old.available + granted - old.granted,
    lastDay: granted * rule.interval } };
}
export function developmentIssue(save: Save, stat: Stat): string | undefined {
  if (save.phase !== 'prep' || save.endReason) return '영업 준비에서만 가능합니다';
  if (!save.development?.available) return '자기계발 기회 부족';
  if (save.currentStats[stat] >= growthCaps[stat]) return '성장 상한 도달';
  if (save.cash + activities[stat].cash < 0) return '자금 부족';
}
export function developedStat(current: number, stat: Stat) {
  return Math.min(current + rule.growth, growthCaps[stat]);
}

export function develop(save: Save, stat: Stat): Save {
  if (developmentIssue(save, stat)) return save;
  const old = save.development!;
  const before = save.currentStats[stat], after = developedStat(before, stat);
  return checkFoodProgress(awardInitialLimits({ ...save, cash: save.cash + activities[stat].cash, currentStats: { ...save.currentStats, [stat]: after },
    development: { ...old, available: old.available - 1, used: old.used + 1,
      records: [...old.records, { stat, day: save.day, before, after, cash: activities[stat].cash }] } }, save.currentStats));
}
