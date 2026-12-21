import type { Flavor, Ingredient } from './balance';

export const eventPolicy = { chance: 0.25, positivePerLuck: 0.025 };
export const events = {
  boom: { name: '붕어빵 대유행', days: 2, positive: true, traffic: 15 },
  trend: { name: '특정 맛 유행', days: 3, positive: true, weight: 1.6 },
  influencer: { name: '인플루언서 방문', days: 1, positive: true, rewardDays: 2, traffic: 20 },
  viral: { name: '바이럴 영상', days: 2, positive: true, traffic: 30 },
  review: { name: 'SNS 부정적 후기', days: 2, positive: false, traffic: -15 },
  sale: { name: '재료 특가 행사', days: 1, positive: true, price: -20 },
  surge: { name: '원재료 가격 폭등', days: 2, positive: false, price: 20 },
  delay: { name: '재료 배송 지연', days: 1, positive: false },
};

export type DailyEvent = { remaining: number } & (
  | { kind: 'boom' | 'viral' | 'review' }
  | { kind: 'trend'; flavor: Flavor }
  | { kind: 'influencer'; reward: boolean }
  | { kind: 'sale' | 'surge' | 'delay'; ingredient: Ingredient }
);
