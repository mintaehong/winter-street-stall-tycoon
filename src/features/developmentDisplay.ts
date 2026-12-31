import { growthCaps, type Stat } from '../config/balance';
import { activities, developmentRule } from '../config/selfDevelopment';
import { awardInitialLimits } from '../engine/character';
import { developedStat, developmentIssue } from '../engine/selfDevelopment';
import { statChanges, type StatChange } from '../engine/statChanges';
import type { Save } from '../types/game';
import { abilityMetrics } from './abilityEffects';

export function chanceProgress(save: Save) {
  const { interval, maximum } = developmentRule;
  const complete = (save.development?.granted ?? 0) >= maximum;
  const elapsed = (save.survivedDays ?? save.day - 1) - (save.development?.lastDay ?? 0);
  const filled = complete ? interval : Math.max(0, Math.min(interval, elapsed));
  return { complete, filled, days: interval - filled, count: save.development?.available ?? 0 };
}

export function activityPreview(save: Save, stat: Stat) {
  const before = save.currentStats[stat];
  const after = developedStat(before, stat);
  const done = before >= growthCaps[stat];
  const ready = !done && after === growthCaps[stat];
  const issue = developmentIssue(save, stat);
  const missing = issue === '자금 부족' ? -(save.cash + activities[stat].cash) : 0;
  // Preview only the existing cap award, without creating an activity or triggering unlocks.
  const projected = ready && !issue ? awardInitialLimits({
    ...save, currentStats: { ...save.currentStats, [stat]: after },
  }, save.currentStats) : save;
  const change = statChanges(save, projected)[0];
  const reward = change && change.limit > change.oldLimit ? change : undefined;
  return { before, after, done, ready, issue, missing, reward };
}

export function activityEffects(save: Save, stat: Stat, before: number, after: number) {
  if (stat === 'capital') return [];
  const next = abilityMetrics(save, stat, after, true);
  return abilityMetrics(save, stat, before, true).flatMap(({ label, value }, i) => {
    const result = next[i]!.value;
    return result === value ? [] : [{ label, before: value, after: result }];
  });
}

export function activityResult(save: Save, change: StatChange) {
  const record = save.development?.records.at(-1);
  const paid = change.stat === 'capital' && record?.stat === change.stat && record.day === save.day
    && record.before === change.before && record.after === change.after && record.cash > 0 ? record.cash : 0;
  return { paid, effect: activityEffects(save, change.stat, change.before, change.after)[0] };
}
