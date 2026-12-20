export type StallLevel = 1 | 2 | 3 | 4 | 5;

function stall(level: StallLevel, name: string, cost: number, upkeep: number, maxCookingEquipment: number,
  maxQueueSize: number, maxFoodTypes: number, maxEmployees: number, storageMultiplier: number, influx: number) {
  return { influx, level, name, cost, upkeep, maxCookingEquipment, maxQueueSize, maxFoodTypes, maxEmployees, storageMultiplier };
}

// Pre-C2 prices also identify the opening upkeep of checkpoints without a snapshot.
export const legacyStalls = [
  stall(1, '작은 노점', 0, 5_000, 1, 3, 1, 0, 1, 1),
  stall(2, '천막 노점', 250_000, 9_000, 2, 5, 2, 1, 2, 1.1),
  stall(3, '작은 포장마차', 500_000, 15_000, 3, 7, 3, 2, 4, 1.2),
  stall(4, '대형 포장마차', 850_000, 24_000, 4, 10, 4, 3, 7, 1.35),
  stall(5, '전설의 포장마차', 1_300_000, 36_000, 6, 15, 6, 5, 12, 1.5),
] as const;

const reviewStalls = [
  stall(1, '작은 노점', 0, 5_000, 1, 3, 1, 0, 1, 1),
  stall(2, '천막 노점', 150_000, 7_000, 2, 5, 2, 0, 1.5, 1.1),
  stall(3, '작은 포장마차', 250_000, 9_000, 3, 7, 3, 1, 2.25, 1.2),
  stall(4, '대형 포장마차', 450_000, 12_000, 4, 10, 4, 2, 3, 1.35),
  stall(5, '전설의 포장마차', 700_000, 16_000, 6, 15, 6, 3, 4.5, 1.5),
] as const;

declare const __DEV__: boolean;
const review = typeof __DEV__ === 'undefined' || __DEV__;
// Temporary DEV-012 playtest. Keep Node balance runs and release limits unchanged.
export const staffPlaytest = typeof __DEV__ !== 'undefined' && __DEV__;
export const stalls = staffPlaytest ? reviewStalls.map(stall => ({
  ...stall, maxEmployees: 3, maxCookingEquipment: Math.max(4, stall.maxCookingEquipment),
})) : review ? reviewStalls : legacyStalls;
export const baseStorageKg = review ? 24 : 18;
export const stallAt = (level: StallLevel) => stalls[level - 1]!;
