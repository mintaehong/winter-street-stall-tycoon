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
  unlock: null | { description: string; reached: (record: FoodAchievements) => boolean };
};

export const defaultFood = 'fish';

export const foods = {
  fish: { name: '붕어빵', implemented: true, unlock: null },
  takoyaki: { name: '타코야끼', implemented: false,
    unlock: { description: '제조 실력 20 달성', reached: record => record.peakCooking >= 20 } },
  gukhwappang: { name: '국화빵', implemented: true,
    unlock: { description: '붕어빵 누적 1,000개 판매', reached: record => record.fishSold >= 1000 } },
  eomuk: { name: '오뎅', implemented: false,
    unlock: { description: '누적 고객 1,000명 응대', reached: record => record.customersServed >= 1000 } },
  hotteok: { name: '호떡', implemented: false,
    unlock: { description: '누적 순이익 100만 원', reached: record => record.netProfit >= 1_000_000 } },
  roastedSweetPotato: { name: '군고구마', implemented: false,
    unlock: { description: '1년 차 생존 성공', reached: record => record.survivedFirstYear } },
} as const satisfies Record<string, FoodDefinition>;

export type FoodId = keyof typeof foods;
export const foodIds = Object.keys(foods) as FoodId[];
