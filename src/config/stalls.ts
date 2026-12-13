export type StallLevel = 1 | 2 | 3 | 4 | 5;

function stall(level: StallLevel, name: string, cost: number, upkeep: number, maxCookingEquipment: number,
  maxQueueSize: number, maxFoodTypes: number, maxEmployees: number, storageMultiplier: number) {
  return { level, name, cost, upkeep, maxCookingEquipment, maxQueueSize, maxFoodTypes, maxEmployees, storageMultiplier };
}

export const stalls = [
  stall(1, '작은 노점', 0, 5_000, 1, 3, 1, 0, 1),
  stall(2, '천막 노점', 250_000, 9_000, 2, 5, 2, 1, 2),
  stall(3, '작은 포장마차', 500_000, 15_000, 3, 7, 3, 2, 4),
  stall(4, '대형 포장마차', 850_000, 24_000, 4, 10, 4, 3, 7),
  stall(5, '전설의 포장마차', 1_300_000, 36_000, 6, 15, 6, 5, 12),
] as const;

export const baseStorageKg = 18;
export const stallAt = (level: StallLevel) => stalls[level - 1]!;
