import { stalls } from './stalls';
export const statLabels = {
  looks: '외모', capital: '자본', luck: '운',
  personality: '성격', cooking: '제조 실력', stamina: '체력',
} as const;

export type Stat = keyof typeof statLabels;
export type Stats = Record<Stat, number>;
export const statKeys = Object.keys(statLabels) as Stat[];
import { rawFor, isRoast, batterFor, recipeIds, recipes, type RecipeId } from './progression';

const recipeRecord = <T>(value: (id: RecipeId) => T) =>
  Object.fromEntries(recipeIds.map(id => [id, value(id)])) as Record<RecipeId, T>;
const batterCost = 100;
const flowerBatterCost = 40;

export const balance = {
  character: { points: 30, min: 1, initialMax: 10, initialLimitMax: 20, effectMax: 20, base: 5, nameLimit: 16 },
  finance: { baseCash: 100_000, capitalStep: 20_000, machine: 50_000, living: 5_000, laterLiving: [8_000, 12_000, 18_000, 25_000],
    upkeep: [stalls[0].upkeep, ...stalls.slice(1).map(s => s.upkeep)] },
  ingredientMarket: { daysPerWeek: 7, pricePercents: [80, 85, 90, 95, 100, 105, 110, 115, 120] },
  weather: {
    clear: { label: '맑음', chance: 0.55, demand: 1 },
    lightSnow: { label: '약한 눈', chance: 0.3, demand: 0.92 },
    blizzard: { label: '폭설', chance: 0.15, demand: 0.62 },
  },
  run: { years: 5, daysPerYear: 60, autosaveMs: 10_000 },
  clock: { defaultOpen: 10, defaultClose: 21, gameMinutes: 660, realMs: 330_000 },
  fish: {
    ingredients: { batter: batterCost, flowerBatter: flowerBatterCost,
      ...recipeRecord(id => isRoast(id) ? recipes[id].cost - (rawFor(id) === id ? 0 : recipes[rawFor(id)].cost) : recipes[id].cost - (batterFor(id) === 'batter' ? batterCost : flowerBatterCost)) },
    slotCount: 6, initialStock: 24, purchaseLot: 50,
    shelfLifeDays: { flowerBatter: 3, batter: 3, ...recipeRecord(id => recipes[id].shelfLife) },
    flavors: recipeRecord(id => recipes[id].short), creamOrderChance: 0.4,
    mixedBundle: {
      baseChance: 0.35, maxDiscount: 30, discountSensitivity: 4, minPieces: 3, maxPieces: 6,
      wordOfMouth: { strength: 2, scaleDivisor: 3, cap: 0.10 },
      registeredBaseWeight: 0.32, discountEffect: 10, minRegisteredDiscount: 0, maxRegisteredDiscount: 50,
      defaultRegisteredDiscount: 0, discountStep: 1, maxOrderProbability: 0.85,
      discountSensitivityByType: {
        student: 1.5, university: 1.3, family: 1.3, resident: 1,
        senior: 0.9, couple: 0.8, office: 0.7, tourist: 0.5, foodie: 0.3,
      },
      preferenceWeight: { normal: 1, preferred: 1.3, disliked: 0.6 },
      quantityWeight: { suitable: 1, excess: 0.5 },
      synergyWeight: { normal: 1, matched: 1.2 },
      trendWeight: { normal: 1, popular: [1.2, 1.5] },
    },
    orderUnit: 3, unitPrices: recipeRecord(id => recipes[id].price), minUnitPrice: 30, maxUnitPrice: 33_300, unitPriceStep: 100,
    sideMs: 3_600, minimumSideMs: 1_200, speedPerStat: 140,
    graceMs: 1_700, gracePerStat: 225, burnAfterGraceMs: 4_000,
    initialQuality: 85, qualityPerStat: 1, maximumQuality: 100, delayPenaltyPerSecond: 12,
    earlyTapQualityPenalty: 8, minimumSaleQuality: 80, feedbackMs: 900,
  },
  flower: { batterKg: 2.5, sideMs: 2800, minimumSideMs: 1000, speedPerStat: 100, graceMs: 1200, gracePerStat: 150, burnAfterGraceMs: 3000, staffPeriod: 8433, failure: 0.08, hiddenFailureLimit: 0.05 },
  roast: { ready: 30000, speedPerStat: 500, graceMs: 4000, gracePerStat: 200, burnAfterGraceMs: 6000,
    staffPeriod: 16867, failure: .08, capacity: 3, pack: 10, maxUnsold: 2, bruleeSales: 500 },
  roastOrders: {
    student: { chances: [.60,.40,0], fish: 30, gukhwappang: 45, roastedSweetPotato: 25 },
    resident: { chances: [.30,.55,.15], fish: 35, gukhwappang: 35, roastedSweetPotato: 30 },
    office: { chances: [.45,.45,.10], fish: 39, gukhwappang: 26, roastedSweetPotato: 35 },
  },
  flowerOrders: {
    student: { quantities: [3, 4, 5], chances: [0.3, 0.5, 0.2], flowerShare: 0.6 },
    resident: { quantities: [4, 5, 6], chances: [0.2, 0.5, 0.3], flowerShare: 0.5 },
    office: { quantities: [5, 6, 8], chances: [0.3, 0.5, 0.2], flowerShare: 0.4 },
  },
  customer: {
    forecastPeakRatio: 1.5,
    visitWindowMinutes: 12, luckDemand: 0.025, luckDemandAboveBase: 0.015,
    arrivalBase: 0.25, looksTraffic: 0.036, looksAboveBase: 0.018,
    location: { defaultLevel: 5, trafficPerLevel: 0.04 },
    timeBands: [
      { label: '오전', from: 8, to: 11, perHour: 0.85 },
      { label: '점심', from: 11, to: 14, perHour: 1.9 },
      { label: '오후', from: 14, to: 17, perHour: 1 },
      { label: '퇴근길', from: 17, to: 20, perHour: 2.6 },
      { label: '밤', from: 20, to: 24, perHour: 0.85 },
    ],
    priceSensitivity: 1.25, forecastServiceShare: 0.55,
    patienceMs: 32_000, personalityPatienceMs: 1_100, orderUnits: [1, 1, 1, 2],
    minimumSatisfaction: 0, maximumSatisfaction: 100, personalityBonus: 2, bonusAboveBase: 1, waitPenalty: 30,
    returnVisit: { minimumSatisfaction: 80, chance: 0.55, perPersonality: 0.01, dailyLimit: 2, fromProgress: 0.2, untilProgress: 0.8 },
    types: [
      { id: 'office', name: '퇴근길 손님', patience: 0 },
      { id: 'resident', name: '동네 주민', patience: 3_000 },
      { id: 'student', name: '하교길 학생', patience: -2_000 },
    ],
  },
} as const;

export type Flavor = RecipeId;
export type Ingredient = 'flowerBatter' | 'batter' | Flavor;
export const rawPotato = (id: Ingredient) => id !== 'batter' && id !== 'flowerBatter' && isRoast(id) && rawFor(id) === id;
export const packSize = (id: Ingredient) => rawPotato(id) ? balance.roast.pack : balance.fish.purchaseLot;
export const ingredientKeys: readonly Ingredient[] = ['batter', 'flowerBatter', ...recipeIds.filter(id => id !== 'flowerBeans' && id !== 'flowerCream' && id !== 'roastCheese')];
export const ingredientLabels = { batter: '반죽', flowerBatter: '국화빵 반죽', ...recipeRecord(id => ['beans', 'cream'].includes(id) ? recipes[id].short : recipes[id].ingredient) };
export const recipeCost = (flavor: Flavor) => recipes[flavor].cost;
export const unitCost = recipeCost('beans');
export type Weather = keyof typeof balance.weather;
export const defaultStats = Object.fromEntries(statKeys.map(key => [key, balance.character.base])) as Stats;
export const defaultInitialLimits = Object.fromEntries(statKeys.map(key => [key, balance.character.initialMax])) as Stats;

export const growthCaps = Object.fromEntries(statKeys.map(key => [key, balance.character.effectMax])) as Stats;

export const energyRules = {
  earliest: 8, latest: 23, day: 24, minimumHours: 1,
  capacity: 100, capacityStep: 3, hourly: 4, hourlyStep: .05,
  recovery: 5, recoveryStep: .1,
};

export const zeroGrowthCounts = Object.fromEntries(statKeys.map(key => [key, 0])) as Stats;
