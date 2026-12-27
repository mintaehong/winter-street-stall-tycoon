export type FoodAchievements = {
  fishSold: number;
  survivedFirstYear: boolean;
  netProfit: number;
  customersServed: number;
  peakCooking: number;
};

type FoodDefinition = {
  name: string;
  implemented: boolean;
  unlock: null | { description: string; target: number; value: (record: FoodAchievements) => number };
};

export const defaultFood = 'fish';

export const foods = {
  fish: { name: '붕어빵', implemented: true, unlock: null },
  takoyaki: { name: '타코야끼', implemented: false,
    unlock: { description: '제조 실력 20 달성', target: 20, value: record => record.peakCooking } },
  gukhwappang: { name: '국화빵', implemented: true,
    unlock: { description: '붕어빵 누적 1,000개 판매', target: 1000, value: record => record.fishSold } },
  eomuk: { name: '오뎅', implemented: false,
    unlock: { description: '누적 고객 1,000명 응대', target: 1000, value: record => record.customersServed } },
  hotteok: { name: '호떡', implemented: false,
    unlock: { description: '누적 순이익 100만 원', target: 1_000_000, value: record => record.netProfit } },
  roastedSweetPotato: { name: '군고구마', implemented: false,
    unlock: { description: '1년 차 생존 성공', target: 1, value: record => Number(record.survivedFirstYear) } },
} as const satisfies Record<string, FoodDefinition>;

export type FoodId = keyof typeof foods;
export const foodIds = Object.keys(foods) as FoodId[];
