import type { Stat } from './balance';
export const developmentRule = { interval: 14, maximum: 21, growth: 1 };
export const activities: Record<Stat, { name: string; cash: number }> = {
  looks: { name: '미용실', cash: -10000 }, capital: { name: '단기 알바', cash: 10000 },
  luck: { name: '행운 기원', cash: -5000 }, personality: { name: '서비스 교육', cash: -10000 },
  cooking: { name: '요리 연습', cash: -15000 }, stamina: { name: '운동', cash: -5000 },
};
