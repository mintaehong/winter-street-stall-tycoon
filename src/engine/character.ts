import { balance, statKeys, type Stats } from '../config/balance';
import type { Character } from '../types/game';

export function remaining(stats: Stats) {
  return balance.character.points - statKeys.reduce((sum, key) => sum + stats[key], 0);
}

export function validCharacter({ owner, shop, stats }: Character) {
  const { min, max, nameLimit } = balance.character;
  return [owner, shop].every(name => name.trim().length > 0 && name.length <= nameLimit)
    && remaining(stats) === 0
    && statKeys.every(key => Number.isInteger(stats[key]) && stats[key] >= min && stats[key] <= max);
}

export function randomStats(random = Math.random): Stats {
  const { min, max } = balance.character;
  const stats = Object.fromEntries(statKeys.map(key => [key, min])) as Stats;
  for (let points = remaining(stats); points > 0; points--) {
    const choices = statKeys.filter(key => stats[key] < max);
    stats[choices[Math.floor(random() * choices.length)]!]++;
  }
  return stats;
}

export function hours(diligence: number) {
  const { earliestBase, latestBase, diligenceStep } = balance.clock;
  const offset = (diligence - 1) / diligenceStep;
  return { open: earliestBase - Math.floor(offset), close: latestBase + Math.ceil(offset) };
}
