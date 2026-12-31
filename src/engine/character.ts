import { balance, defaultInitialLimits, growthCaps, statKeys, type Stats } from '../config/balance';
import type { Character, Save } from '../types/game';

const { character, customer, fish } = balance;
export const defaultOwner = '사장님';

export function startingCapital(capital: number) {
  return balance.finance.baseCash + (capital - 1) * balance.finance.capitalStep;
}

// Location belongs to the market, independently of the character's six stats.
export function locationTraffic(level: number = customer.location.defaultLevel) {
  return level * customer.location.trafficPerLevel;
}

function fromBase(value: number, below: number, above: number) {
  return (value - character.base) * (value <= character.base ? below : above);
}

export function newVisitorMultiplier(looks: number, luck: number, locationLevel?: number) {
  const base = customer.arrivalBase + character.base * customer.looksTraffic;
  const appearance = fromBase(looks, customer.looksTraffic, customer.looksAboveBase);
  const frequency = 1 + fromBase(luck, customer.luckDemand, customer.luckDemandAboveBase);
  return (base + locationTraffic(locationLevel) + appearance) / (base + locationTraffic()) * frequency;
}

export function satisfactionBonus(personality: number) {
  return fromBase(personality, customer.personalityBonus, customer.bonusAboveBase);
}

export function returnChance(personality: number, titleBonus = 0) {
  const { chance, perPersonality } = customer.returnVisit;
  const rate = chance + (personality - character.base) * perPersonality;
  return Math.max(0, Math.min(1, rate * (1 + titleBonus)));
}

// Preserve levels 1–5 and interpolate the rest to the baseline cap.
function cookingProgress(skill: number) {
  return Math.min(1, (skill - character.base) / (character.effectMax - character.base));
}

export function sideTime(skill: number) {
  const base = fish.sideMs - (character.base - 1) * fish.speedPerStat;
  const ms = skill <= character.base ? fish.sideMs - (skill - 1) * fish.speedPerStat
    : base + (fish.minimumSideMs - base) * cookingProgress(skill);
  return Math.max(fish.minimumSideMs, Math.round(ms));
}

export function initialQuality(skill: number) {
  const base = fish.initialQuality + character.base * fish.qualityPerStat;
  return skill <= character.base ? fish.initialQuality + skill * fish.qualityPerStat
    : base + (fish.maximumQuality - base) * cookingProgress(skill);
}

export function remaining(stats: Stats) {
  return balance.character.points - statKeys.reduce((sum, key) => sum + stats[key], 0);
}

export function normalizeInitialLimits(stored?: Stats): Stats {
  const limits = { ...defaultInitialLimits };
  for (const key of statKeys) {
    const limit = stored?.[key];
    if (limit !== undefined && Number.isInteger(limit)) {
      limits[key] = Math.max(character.initialMax, Math.min(limit, character.initialLimitMax));
    }
  }
  return limits;
}

export function validCharacter({ owner, shop, stats }: Character, limits = defaultInitialLimits) {
  const { min, nameLimit } = balance.character;
  return [owner, shop].every(name => name.trim().length > 0 && name.length <= nameLimit)
    && Object.keys(stats).length === statKeys.length
    && remaining(stats) === 0
    && statKeys.every(key => Number.isInteger(stats[key]) && stats[key] >= min && stats[key] <= limits[key]);
}

export function randomStats(random = Math.random, limits = defaultInitialLimits): Stats {
  const { min } = balance.character;
  const stats = Object.fromEntries(statKeys.map(key => [key, min])) as Stats;
  for (let points = remaining(stats); points > 0; points--) {
    const choices = statKeys.filter(key => stats[key] < limits[key]);
    stats[choices[Math.floor(random() * choices.length)]!]++;
  }
  return stats;
}

export function awardInitialLimits(save: Save, before: Stats): Save {
  const limits = save.initialLimits ?? defaultInitialLimits;
  const earned = statKeys.filter(key => before[key] < growthCaps[key] && save.currentStats[key] === growthCaps[key]
    && limits[key] < character.initialLimitMax && save.initialLimitAwards?.[key] === undefined);
  if (!earned.length) return save;

  const initialLimits = { ...limits };
  const initialLimitAwards = { ...save.initialLimitAwards };
  const initialLimitBeforeAward = { ...save.initialLimitBeforeAward };
  for (const key of earned) {
    initialLimitBeforeAward[key] = limits[key];
    initialLimits[key]++;
    initialLimitAwards[key] = save.day;
  }
  return { ...save, initialLimits, initialLimitAwards, initialLimitBeforeAward };
}

export function hours(_stamina: number) {
  return { open: balance.clock.defaultOpen, close: balance.clock.defaultClose };
}
