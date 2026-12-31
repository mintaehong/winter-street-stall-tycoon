import { balance, defaultInitialLimits, growthCaps, type Stat } from '../config/balance';
import { naturalGrowth } from '../config/naturalGrowth';
import type { Save } from '../types/game';

export function allocationDisplay(save: Save, stat: Stat) {
  const limit = save.initialLimits?.[stat] ?? defaultInitialLimits[stat];
  const final = limit >= balance.character.initialLimitMax;
  const awarded = save.initialLimitAwards?.[stat] !== undefined;
  const old = save.initialLimitBeforeAward?.[stat];
  const badge = final ? '최대 상한 달성' : awarded ? '이번 회차 달성'
    : limit === defaultInitialLimits[stat] ? '미달성'
    : save.initialLimitAwards ? '이전 회차 달성' : '상한 확장';
  if (awarded && old !== undefined && old < limit) {
    return { badge, from: old, to: limit, label: final ? '최대 배분 상한 달성' : '이번 회차 상한 상승' };
  }
  if (final) return { badge, label: '최대 배분 상한 달성', to: limit };
  if (awarded || save.currentStats[stat] >= growthCaps[stat]) {
    return { badge, label: '현재 배분 상한 유지', to: limit };
  }
  return { badge, from: limit, to: limit + 1, label: growthCaps[stat] + ' 달성 시 다음 회차 상한' };
}

function bands([low, mid, high]: readonly [number, number, number], format: (n: number) => string) {
  return [
    { min: high, label: format(high) + ' 이상' },
    { min: mid, label: format(mid) + ' 이상 ' + format(high) + ' 미만' },
    { min: low, label: format(low) + ' 이상 ' + format(mid) + ' 미만' },
    { min: -Infinity, label: format(low) + ' 미만' },
  ];
}

export const staminaBands = bands(naturalGrowth.staminaHours, n => n + '시간');
export const capitalBands = bands(naturalGrowth.profit, n => n.toLocaleString('ko-KR') + '원');
