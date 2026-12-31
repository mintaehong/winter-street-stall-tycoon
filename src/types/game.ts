import type { balance, Flavor, Ingredient, Stat, Stats, Weather } from '../config/balance';
import type { TitleId, Unlock } from '../config/progression';

export type Character = { owner: string; shop: string; stats: Stats; gender?: 'male' | 'female' };
export type FlavorMap<T> = { beans: T; cream: T } & Partial<Record<Flavor, T>>;
export type Ingredients = { batter: number; flowerBatter?: number; beans: number } & Partial<Record<Flavor, number>>;
export type IngredientOrder = Partial<Record<Ingredient, number>>;
export type IngredientLot = { quantity: number; value: number; usableThrough: number };
export type IngredientLots = { batter: IngredientLot[]; flowerBatter?: IngredientLot[] } & FlavorMap<IngredientLot[]>;
export type ExpiredIngredients = { quantities: Ingredients; cost: number };
export type Bundle = FlavorMap<number> & { pricePercent: number };
export type Schedule = {
  open: number; close: number; restToday?: boolean; price?: number; unitPrices?: FlavorMap<number>;
  mixedDiscount?: number; bundle?: Bundle; bundles?: Bundle[];
};
export type Traffic = {
  productionMisses?: number;
  materialNeeds?: IngredientOrder;
  level: StallLevel; overflow: number; timedOut: number; closing: number;
  peak: number; personMs: number; fullMs: number; serviceMs: number; missedEstimate: number;
};
export type DayStats = {
  roastFailed?: number; roastUnsold?: number; flowerMade?: number; flowerFailed?: number; ownerMade?: number; ownerFailed?: number;
  qualityCount?: number; qualitySum?: number;
  traffic?: Traffic;
  revenue: number; sold: number; ingredientCost: number; waste: number;
  soldByFlavor?: FlavorMap<number>;
  revenueByFlavor?: FlavorMap<number>;
  visits: number; buyers: number; lost: number; satisfactionTotal: number;
};
export type WasteBreakdown = { burnt: number; unsold: number; unfinished: number; poorQuality?: number };
export type BundleSales = { bundles: number; revenue: number; discount: number };
export type MixedSales = BundleSales & {
  rate: number; bundle?: Bundle; byBundle?: (BundleSales & { bundle: Bundle })[];
};
export type CustomerType = typeof balance.customer.types[number]['id'];
export type DailyMandatoryExpenses = { baseLiving: number; living: number; upkeep: number;
  employeeWages: number; otherFixedCosts: number; total: number };
export type ExpensePayment = { cashBefore: number; available: number; paid: number; unpaid: number;
  livingPaid: number; upkeepPaid: number; cashAfter: number };
import type { StallLevel } from '../config/stalls';
export type Expansion = {
  id: string; runId: string; day: number; year: number; winterDay: number;
  from: StallLevel; to: StallLevel; cost: number; cashAfter: number;
};
export type PrepSpending = { items?: number; attendance?: number; equipment?: number; ingredients?: number; investment?: number; expansion?: number };
export type BundlePromotion = {
  runId: string; sourceDay: number; targetDay: number; closed: boolean; complete: boolean;
  buyers: number; discountedBuyers: number; eligibleBuyers: number; actualDiscount: number;
  creditedDiscount: number; referenceTotal: number; multiplierBonus: number;
};
export type Result = DayStats & {
  naturalGrowth?: import('../engine/naturalGrowth').GrowthRoll[];
  newRegulars?: number;
  confirmedReturns?: CustomerType[];
  shifts?: (Employee & { hours: number; made: number; failed: number; pay: number })[];
  staff?: { made: number; failed: number };
  baseRemark?: import('../engine/ownerRemark').RemarkId;
  closingRemark?: import('../engine/ownerRemark').RemarkId;
  bundlePromotion?: BundlePromotion;
  fame?: Omit<ReturnType<typeof import('../engine/fame').scoreDay>['change'], 'qualityCarry'> & { qualityCarry?: number };
  day: number; year: number; satisfaction: number; living: number; profit: number; cash: number;
  wasteBreakdown?: WasteBreakdown;
  returnCandidates?: CustomerType[];
  mixedSales?: MixedSales;
  energy?: ReturnType<typeof import('../engine/energy').energyRecord>;
  elapsedMs?: number;
  expiredIngredientCost?: number;
  soldIngredientCost?: number;
  upkeep?: number;
  unlockedRecipes?: Flavor[];
  operatingProfit?: number;
  expenses?: DailyMandatoryExpenses;
  payment?: ExpensePayment;
  cashFlow?: { grant?: number; attendance?: number; equipment?: number; openingCash: number; ingredientPurchases: number; investment: number; expansion?: number; otherInvestment?: number; failureRefund: number; change: number };
  production?: Partial<Record<Flavor, { made: number; failed: number; best: number; discarded: number }>>;
  bankrupt?: boolean;
};
export type Employee = {
  name?: string; equipmentId: string; menu: Flavor; secondMenu?: Flavor;
  shiftOpen?: number; shiftClose?: number; off?: boolean; outsideHours?: boolean;
};
export type Worker = Employee & { startMs?: number; endMs?: number; pay?: number;
  collected?: { index: number; at: number };
  launch: number; made: number; failed: number;
  status: '제조 대기' | '제조 중' | '재료 부족' | '제조 완료' | '제조 실패' | '판매 제외';
  events: { index: number; at: number }[];
};
export type Save = {
  foodProgress?: import('../engine/foods').FoodProgress;
  energy?: { remaining: number; anchor: number };
  support?: import('../engine/items').Support;
  attendance?: import('../engine/items').Attendance;
  news?: import('../engine/news').News[];
  eventDay?: number;
  event?: import('../config/events').DailyEvent;
  positiveStreak?: number;
  employees?: Employee[];
  fame: import('../engine/fame').Fame;
  equipment: import('../config/equipment').Equipment[]; stallLevel: StallLevel; runId?: string; expansions: Expansion[];
  development?: import('../engine/selfDevelopment').Development;
  initialLimits?: Stats;
  initialLimitAwards?: Partial<Record<Stat, number>>;
  initialLimitBeforeAward?: Partial<Record<Stat, number>>;
  growthLimits?: Stats; growthCounts?: Stats;
  version: 1; character: Character; currentStats: Stats; product: '붕어빵' | '국화빵' | '군고구마';
  productId?: import('../config/foods').FoodId;
  day: number; year: number; cash: number; ingredients: Ingredients; schedule: Schedule;
  totalRevenue: number; totalSold: number; history: Result[]; phase: 'prep' | 'settlement' | 'yearComplete' | 'runComplete';
  endReason?: 'survived' | 'bankrupt';
  bankruptcyDay?: number;
  survivedDays?: number;
  prepSpending?: PrepSpending;
  growth?: { since: number; recipes: Partial<Record<Flavor, number>>; titles: Partial<Record<TitleId, number>> };
  runTitles?: TitleId[];
  weather?: Weather;
  marketPrices?: Partial<Record<Ingredient, number>>;
  previousMarketPrices?: Partial<Record<Ingredient, number>>;
  ingredientValues?: Partial<Record<Ingredient, number>>;
  ingredientLots?: IngredientLots;
  expiredIngredients?: ExpiredIngredients;
  recipes?: RecipeProgress;
  hasRelocated?: boolean; // Sticky for the entire run, including a return to the first market.
  career?: Career;
  equippedTitle?: TitleId;
  finishedReserve?: FlavorMap<number[]>;
};
export type RecipeMetrics = { made: number; sold: number; best: number; failed: number; revenue: number; ingredientCost: number };
export type RecipeProgress = { pending?: { id: Flavor; ad?: boolean }[]; unlocked: Flavor[]; active: Flavor[]; metrics: Partial<Record<Flavor, RecipeMetrics>>;
  events: Extract<Unlock, { kind: 'event' }>['event'][]; menuConfigured?: boolean };
export type Career = { initialStats: Stats; bestMade: number; failures: number; maxDays: number; hadLowCash: boolean };
export type TitleCollection = Partial<Record<TitleId, { unread?: boolean; date: string; year: number; day: number }>>;
export type Slot = (
  | { phase: 'empty' | 'batter' | 'burnt' }
  | { phase: 'filled'; flavor: Flavor }
  | { phase: 'cook' | 'flipped'; flavor: Flavor; since: number; quality: number }
) & { drawer?: boolean; batch?: { flavor: Flavor; cost: number }[]; flower?: boolean; ownerOnly?: boolean; equipmentId?: string; slotId?: string; startedAt?: number; feedback?: { kind: 'early' | 'poorQuality'; until: number }; cost?: number };
export type Customer = {
  influencer?: boolean;
  id: number; type: CustomerType; quantity: number; items: FlavorMap<number>;
  name: string; arrival: number; deadline: number; satisfaction: number; returning: boolean;
  bundleOrder?: boolean;
};
export type Shift = {
  energy?: import('../engine/energy').Energy;
  influencerSatisfied?: boolean;
  workers?: Worker[]; openingWages?: number;
  runId?: string;
  openingUpkeep?: number;
  influx: ReturnType<typeof import('../engine/fame').influx>;
  elapsed: number; duration: number; cash: number; ingredients: Ingredients; slots: Slot[];
  ingredientLots: IngredientLots;
  food: FlavorMap<number[]>;
  foodCosts?: FlavorMap<number[]>;
  roastOrders?: boolean; flowerOrders?: boolean;
  soldIngredientCost?: number; orderOffers: { items: FlavorMap<number>; chance: number; fixed: boolean }[];
  orderOffersByType: Record<CustomerType, Shift['orderOffers'][]>;
  completed?: (Customer & { paid: number; referenceTotal?: number; bundleDiscount?: number; at: number; outcome: 'sold' | 'timeout' })[];
  customers: Customer[]; arrivals: number[]; nextArrivalIndex: number;
  repeatCandidateIndices?: number[];
  returnVisits: Partial<Record<number, CustomerType>>; returnCandidates: CustomerType[];
  mixedSales?: MixedSales;
  recipeMetrics?: RecipeProgress['metrics'];
  finishedReserve?: FlavorMap<number[]>;
  stats: Omit<DayStats, 'waste'> & { burnt: number; poorQuality: number };
};
