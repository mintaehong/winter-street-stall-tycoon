import { growthCaps, statKeys, type Stat, type Stats } from '../config/balance';
import { naturalGrowth as rule } from '../config/naturalGrowth';
import type { Result } from '../types/game';

export function growthProbability(level: number, factor: number, cap: number) {
  return level >= cap ? 0 : (rule.basePercent - rule.stepPercent * (level - 1)) * factor / 100;
}

function tier(value: number, [low, mid, high]: readonly [number, number, number]) {
  return value >= high ? rule.excellent : value >= mid ? rule.normal : value >= low ? rule.minimum : 0;
}

export function growthFactors(day: Result, event: boolean): Stats {
  const hours = day.energy?.hours ?? 0;
  const normal = day.energy?.status === '정상 마감' && day.buyers > 0;
  const [start, short, medium, long] = rule.looksHours;
  const [[few, satisfied], [many, happy]] = rule.service;
  const mean = day.buyers ? day.satisfactionTotal / day.buyers : 0;
  const made = day.ownerMade ?? 0;
  return {
    looks: !normal || hours < start ? 0 : hours <= short ? rule.excellent : hours <= medium ? rule.normal : hours <= long ? rule.minimum : 0,
    capital: tier(day.profit, rule.profit),
    luck: event ? rule.excellent : 0,
    personality: day.buyers >= many && mean >= happy ? (day.newRegulars ? rule.excellent : rule.normal)
      : day.buyers >= few && mean >= satisfied ? rule.minimum : 0,
    cooking: made >= rule.successRate * (made + (day.ownerFailed ?? 0)) ? tier(made, rule.production) : 0,
    stamina: normal ? tier(hours, rule.staminaHours) : 0,
  };
}

export type GrowthRoll = { stat: Stat; factor: number; probability: number; success: boolean; before: number; after: number };
export function rollGrowth(stats: Stats, factors: Stats, caps = growthCaps, random = Math.random): GrowthRoll[] {
  return statKeys.map(stat => {
    const before = stats[stat], factor = factors[stat];
    const probability = growthProbability(before, factor, caps[stat]);
    const success = probability > 0 && random() < probability;
    return { stat, factor, probability, success, before, after: before + Number(success) };
  });
}
