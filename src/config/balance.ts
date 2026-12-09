export const statLabels = {
  looks: '외모', capital: '자본', location: '위치', luck: '운',
  personality: '성격', cooking: '제조 실력', diligence: '성실함',
} as const;

export type Stat = keyof typeof statLabels;
export type Stats = Record<Stat, number>;
export const statKeys = Object.keys(statLabels) as Stat[];
export const products = ['붕어빵', '타코야끼', '국화빵', '오뎅', '호떡', '군고구마'] as const;
export const balance = {
  character: { points: 35, min: 1, max: 10, base: 5, nameLimit: 16 },
  finance: { baseCash: 100_000, capitalStep: 20_000, machine: 50_000, living: 12_000 },
  ingredientMarket: { daysPerWeek: 7, pricePercents: [80, 85, 90, 95, 100, 105, 110, 115, 120] },
  weather: {
    clear: { label: '맑음', chance: 0.55, demand: 1 },
    lightSnow: { label: '약한 눈', chance: 0.3, demand: 0.92 },
    blizzard: { label: '폭설', chance: 0.15, demand: 0.62 },
  },
  clock: { earliestBase: 12, latestBase: 19, diligenceStep: 2, gameMinutes: 660, realMs: 150_000 },
  fish: {
    ingredients: { batter: 100, beans: 100, cream: 120 }, slotCount: 6, initialStock: 24, purchaseLot: 50,
    shelfLifeDays: { batter: 3, beans: 7, cream: 4 },
    flavors: { beans: '팥', cream: '슈크림' }, creamOrderChance: 0.4,
    mixedBundle: { baseChance: 0.35, maxDiscount: 30, discountSensitivity: 4, maxPieces: 6 },
    orderUnit: 3, unitPrices: { beans: 700, cream: 800 }, minUnitPrice: 30, maxUnitPrice: 33_300, unitPriceStep: 100,
    sideMs: 3_600, minimumSideMs: 1_200, speedPerStat: 140,
    graceMs: 1_700, gracePerStat: 225, burnAfterGraceMs: 4_000,
    initialQuality: 85, qualityPerStat: 1, delayPenaltyPerSecond: 12,
    earlyTapQualityPenalty: 8, minimumSaleQuality: 80, feedbackMs: 900,
  },
  customer: {
    visitWindowMinutes: 12, luckDemand: 0.025,
    arrivalBase: 0.25, looksChance: 0.036, locationChance: 0.04, maxChance: 0.96,
    timeBands: [
      { label: '오전', from: 8, to: 11, perHour: 0.85 },
      { label: '점심', from: 11, to: 14, perHour: 1.9 },
      { label: '오후', from: 14, to: 17, perHour: 1 },
      { label: '퇴근길', from: 17, to: 20, perHour: 2.6 },
      { label: '밤', from: 20, to: 24, perHour: 0.85 },
    ],
    priceSensitivity: 1.25, forecastServiceShare: 0.55,
    queueLimit: 5, patienceMs: 32_000, personalityPatienceMs: 1_100, orderUnits: [1, 1, 1, 2],
    minimumSatisfaction: 0, maximumSatisfaction: 100, personalityBonus: 2, waitPenalty: 30,
    returnVisit: { minimumSatisfaction: 80, chance: 0.55, dailyLimit: 2, fromProgress: 0.2, untilProgress: 0.8 },
    types: [
      { id: 'office', name: '퇴근길 손님', patience: 0 },
      { id: 'resident', name: '동네 주민', patience: 3_000 },
      { id: 'student', name: '하교길 학생', patience: -2_000 },
    ],
  },
} as const;

export type Flavor = keyof typeof balance.fish.flavors;
export type Ingredient = 'batter' | Flavor;
export const ingredientKeys = ['batter', 'beans', 'cream'] as const;
export const ingredientLabels = { batter: '반죽', ...balance.fish.flavors } as const;
export const recipeCost = (flavor: Flavor) => balance.fish.ingredients.batter + balance.fish.ingredients[flavor];
export const unitCost = recipeCost('beans');
export type Weather = keyof typeof balance.weather;
export const defaultStats = Object.fromEntries(statKeys.map(key => [key, balance.character.base])) as Stats;
