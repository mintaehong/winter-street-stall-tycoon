export const items = {
  sns: { name: 'SNS 광고 이용권', price: 10000, days: 3, bonus: 30 },
  preserve: { name: '재료 보존권', price: 3000, days: 2 },
  fame: { name: '유명세 부스터', price: 5000, days: 3, bonus: 50 },
};
export type Item = keyof typeof items;
export const itemIds = Object.keys(items) as Item[];
export const attendanceRewards = [1000, 1000, 'random', 5000, 5000, 'random', 'grant'] as const;
export const discountRates = { ingredients: 20, expansion: 10, equipment: 20, recipe: 30 };
export type Target = keyof typeof discountRates;
export const policy = { period: 30, offerChance: 0.1, supplyPacks: 1, saleCount: 2 };
export const discounted = (price: number, target: Target) => Math.round(price * (100 - discountRates[target]) / 100);
