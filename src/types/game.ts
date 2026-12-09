import type { balance, Flavor, Ingredient, Stats, Weather } from '../config/balance';

export type Character = { owner: string; shop: string; stats: Stats };
export type Ingredients = { batter: number; beans: number; cream?: number };
export type IngredientOrder = Record<Ingredient, number>;
export type IngredientLot = { quantity: number; value: number; usableThrough: number };
export type IngredientLots = Record<Ingredient, IngredientLot[]>;
export type ExpiredIngredients = { quantities: Record<Ingredient, number>; cost: number };
export type Bundle = Record<Flavor, number> & { pricePercent: number };
export type Schedule = {
  open: number; close: number; price?: number; unitPrices?: Record<Flavor, number>;
  mixedDiscount?: number; bundle?: Bundle; bundles?: Bundle[];
};
export type DayStats = {
  revenue: number; sold: number; ingredientCost: number; waste: number;
  visits: number; buyers: number; lost: number; satisfactionTotal: number;
};
export type WasteBreakdown = { burnt: number; unsold: number; unfinished: number; poorQuality?: number };
export type BundleSales = { bundles: number; revenue: number; discount: number };
export type MixedSales = BundleSales & {
  rate: number; bundle?: Bundle; byBundle?: (BundleSales & { bundle: Bundle })[];
};
export type CustomerType = typeof balance.customer.types[number]['id'];
export type Result = DayStats & {
  day: number; year: number; satisfaction: number; living: number; profit: number; cash: number;
  wasteBreakdown?: WasteBreakdown;
  returnCandidates?: CustomerType[];
  mixedSales?: MixedSales;
  expiredIngredientCost?: number;
};
export type Save = {
  version: 1; character: Character; currentStats: Stats; product: '붕어빵';
  day: number; year: number; cash: number; ingredients: Ingredients; schedule: Schedule;
  totalRevenue: number; totalSold: number; history: Result[]; phase: 'prep' | 'settlement';
  weather?: Weather;
  marketPrices?: Record<Ingredient, number>;
  previousMarketPrices?: Record<Ingredient, number>;
  ingredientValues?: Partial<Record<Ingredient, number>>;
  ingredientLots?: IngredientLots;
  expiredIngredients?: ExpiredIngredients;
};
export type Slot = (
  | { phase: 'empty' | 'batter' | 'burnt' }
  | { phase: 'filled'; flavor: Flavor }
  | { phase: 'cook' | 'flipped'; flavor: Flavor; since: number; quality: number }
) & { feedback?: { kind: 'early' | 'poorQuality'; until: number } };
export type Customer = {
  id: number; type: CustomerType; quantity: number; items: Record<Flavor, number>;
  name: string; arrival: number; deadline: number; satisfaction: number; returning: boolean;
};
export type Shift = {
  elapsed: number; duration: number; cash: number; ingredients: Ingredients; slots: Slot[];
  ingredientLots: IngredientLots;
  food: Record<Flavor, number[]>; orderOffers: { items: Record<Flavor, number>; chance: number; fixed: boolean }[];
  customers: Customer[]; arrivals: number[]; nextArrivalIndex: number;
  returnVisits: Partial<Record<number, CustomerType>>; returnCandidates: CustomerType[];
  mixedSales?: MixedSales;
  stats: Omit<DayStats, 'waste'> & { burnt: number; poorQuality: number };
};
