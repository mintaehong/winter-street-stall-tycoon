import { syncDevelopment } from './selfDevelopment';
import { growthFactors, rollGrowth } from './naturalGrowth';
import { hourlyCost, beginEnergy, energyRecord, hourMs, preview, rates, spend } from './energy';
import { energyRules as rule } from '../config/balance';
import { items, discounted } from '../config/items';
import { closeNews } from './news';
import { events } from '../config/events';
import { afterEvent, delayed, eventTraffic, visiting } from './events';
import { shiftDuration, openStaff, assignedMenus, staffDemand, storedShift, attendance, ownsSlot } from './staff';
import { h1, staffPeriod, staffEnabled } from '../config/staff';
import { baseRemark, currentRemark } from './ownerRemark';
import type { Customer, Result, Traffic } from '../types/game';
import { closePromotion, referenceSubtotal, todayPromotion } from './bundlePromotion';
import { initialFame, influx, scoreDay, qualityCredit } from './fame';
import { fameEnabled } from '../config/fame';
import { stallAt, baseStorageKg } from '../config/stalls';
import { packSize, rawPotato, balance, growthCaps, zeroGrowthCounts, ingredientKeys, type Flavor, type Ingredient, type Stats } from '../config/balance';
import { isRoast, rawFor, toppingFor, basicRecipes, batterFor, fillingFor, productRecipes, recipeIds, recipes, defaultRecipes, progression, recipeDefinition, recipeMaterials, titleTargets } from '../config/progression';
import { freePortions, materialsFor, careerState, ingredientAllowed, menuIssue, operatingHours, pendingMastery, pieceCount, recipeCounts,
  grantRecipes, recipeState, recordRecipe, titleEffect } from './progression';
import { awardInitialLimits, hours, initialQuality, newVisitorMultiplier, normalizeInitialLimits, returnChance,
  satisfactionBonus, sideTime, validCharacter } from './character';
import { operatingYear, settlementPhase, totalOperatingDays } from './calendar';
import type { Bundle, Character, CustomerType, FlavorMap, IngredientLots, IngredientOrder, Save, Schedule, Shift, Slot } from '../types/game';
import { dailyExpenses, payExpenses, profitAndLoss } from './economy';

export { dailyExpenses } from './economy';

import { defaultFood, foods, type FoodId } from '../config/foods';
import { canSelectFood, checkFoodProgress, initialFoodProgress, recordFoodSettlement, startingBudget, type FoodProgress } from './foods';
import { slotLayout } from '../config/equipment';

const { fish, clock, customer, weather } = balance;
const createRunId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
const empty = (): Slot => ({ phase: 'empty' });
export function newGame(character: Character, storedLimits?: Stats, productId: FoodId = defaultFood,
  foodProgress: FoodProgress = initialFoodProgress()): Save | null {
  const initialLimits = normalizeInitialLimits(storedLimits);
  if (!canSelectFood(productId, foodProgress) || !validCharacter(character, initialLimits)) return null;
  const { initialStock } = fish;
  const flower = productId === 'gukhwappang';
  const { equipment, cash } = startingBudget(productId, character.stats.capital);
  if (cash < 0) return null;
  const basic = basicRecipes(productId);
  const { owner, shop, stats } = character;
  return checkFoodProgress({
    foodProgress,
    energy: { remaining: rates(stats.stamina).max, anchor: 0 },
    employees: [], runId: createRunId(), fame: initialFame(1), equipment: [equipment], stallLevel: 1, expansions: [],
    version: 1, character: { ...character, owner: owner.trim(), shop: shop.trim(), stats: { ...stats } },
    development: { granted: 0, available: 0, used: 0, lastDay: 0, records: [] },
    initialLimits, initialLimitAwards: {},
    growthLimits: { ...growthCaps }, growthCounts: { ...zeroGrowthCounts },
    currentStats: { ...stats }, product: foods[productId].name, productId, day: 1, year: 1, phase: 'prep', weather: 'clear',
    cash,
    ingredients: productId === 'roastedSweetPotato' ? { batter: 0, beans: 0, cream: 0, roastChestnut: initialStock }
      : { batter: flower ? 0 : initialStock, ...(flower ? { flowerBatter: initialStock } : {}), beans: initialStock, cream: 0 },
    schedule: { ...hours(stats.stamina), unitPrices: { beans: fish.unitPrices.beans, cream: fish.unitPrices.cream } },
    totalRevenue: 0, totalSold: 0, history: [], survivedDays: 0, runTitles: [], growth: { since: 1, recipes: {}, titles: {} },
    recipes: { unlocked: basic, active: [...basic], metrics: {}, events: [] },
    career: { initialStats: { ...stats }, bestMade: 0, failures: 0, maxDays: 0, hadLowCash: false },
  });
}

export function buyIngredients(save: Save, ingredient: Ingredient): Save {
  return buyIngredientOrder(save, { batter: 0, beans: 0, cream: 0, [ingredient]: 1 });
}

export function ingredientOrderCost(save: Save, order: IngredientOrder) {
  const prices = ingredientPrices(save);
  return Math.round(ingredientKeys.reduce((total, ingredient) =>
    total + (order[ingredient] ?? 0) * packSize(ingredient) * prices[ingredient], 0) * (1 - titleEffect(save, 'comebackCapital')));
}

export const packageKg = (id: Ingredient) =>
  rawPotato(id) || id === 'roastIce' ? 2 : id === 'roastBrulee' ? .5 :
  id === 'flowerBatter' ? balance.flower.batterKg : id === 'batter' ? 5 : id === 'beans' ? 3 : 1;

export function storage(save: Save, order: IngredientOrder = {}) {
  // Use a common scale for 10- and 50-portion packages to avoid fractional boundary errors.
  const used = ingredientKeys.reduce((sum, id) => sum + packageKg(id) * (save.ingredients[id] ?? 0) * (fish.purchaseLot / packSize(id)), 0);
  const ordered = ingredientKeys.reduce((sum, id) => sum + packageKg(id) * (order[id] ?? 0), 0);
  const max = baseStorageKg * stallAt(save.stallLevel).storageMultiplier;
  const remaining = (max - ordered) * fish.purchaseLot - used;
  return { max, used: used / fish.purchaseLot, ordered, remaining: remaining / fish.purchaseLot };
}

export function buyIngredientOrder(save: Save, order: IngredientOrder, ad = false): Save {
  if (save.phase !== 'prep' || !Object.entries(order).every(([key, quantity]) =>
    ingredientKeys.includes(key as Ingredient) && Number.isSafeInteger(quantity) && quantity >= 0 &&
    (quantity === 0 || (ingredientAllowed(save, key as Ingredient) && !delayed(save, key as Ingredient))))) return save;
  if (storage(save, order).remaining < 0) return save;
  const normal = ingredientOrderCost(save, order);
  const cost = ad ? discounted(normal, 'ingredients') : normal;
  if (!Number.isSafeInteger(cost) || cost === 0 || save.cash < cost) return save;
  const prices = ingredientPrices(save);
  const lots = stockLots(save);
  const ingredients = { ...save.ingredients };
  const ingredientLots = { ...lots };
  let cumulative = 0;
  let paid = 0;
  for (const ingredient of ingredientKeys) {
    const quantity = (order[ingredient] ?? 0) * packSize(ingredient);
    if (quantity === 0) continue;
    const usableThrough = save.day + fish.shelfLifeDays[ingredient] - 1;
    cumulative += quantity * prices[ingredient];
    const subtotal = Math.round(cumulative * (1 - titleEffect(save, 'comebackCapital')));
    const charge = ad ? discounted(subtotal, 'ingredients') : subtotal;
    const batch = { quantity, value: charge - paid, usableThrough };
    paid = charge;
    const batches = lots[ingredient] ?? [];
    const existing = batches.at(-1);
    ingredientLots[ingredient] = existing?.usableThrough === usableThrough && existing.value * quantity === batch.value * existing.quantity
      ? [...batches.slice(0, -1), { ...batch, quantity: existing.quantity + quantity, value: existing.value + batch.value }]
      : [...batches, batch].sort((a, b) => a.usableThrough - b.usableThrough);
    ingredients[ingredient] = (ingredients[ingredient] ?? 0) + quantity;
  }
  return {
    ...save, cash: save.cash - cost, ingredients, ingredientLots, ingredientValues: undefined,
    prepSpending: { ...save.prepSpending, ingredients: (save.prepSpending?.ingredients ?? 0) + cost },
  };
}

export const ingredientWeek = (day: number) => Math.floor((day - 1) / balance.ingredientMarket.daysPerWeek) + 1;
const basePrices = (save: Save) => ({ ...fish.ingredients, ...save.marketPrices });
export function ingredientPrices(save: Save) {
  const prices = basePrices(save);
  const e = save.event;
  if (e?.kind === 'sale' || e?.kind === 'surge')
    prices[e.ingredient] *= 1 + events[e.kind].price / 100;
  return prices;
}

export function stockLots(save: Save): IngredientLots {
  if (save.ingredientLots) return save.ingredientLots;
  const lots: IngredientLots = { batter: [], beans: [], cream: [] };
  for (const ingredient of ingredientKeys) {
    const quantity = save.ingredients[ingredient] ?? 0;
    if (quantity > 0) lots[ingredient] = [{
      quantity, value: save.ingredientValues?.[ingredient] ?? quantity * fish.ingredients[ingredient],
      usableThrough: save.day + fish.shelfLifeDays[ingredient] - 1,
    }];
  }
  return lots;
}

export function nearestExpiration(save: Save, ingredient: Ingredient) {
  return stockLots(save)[ingredient]?.[0]?.usableThrough;
}

function forecastIngredientCost(lots: IngredientLots, ingredient: Ingredient, quantity: number) {
  let cost = 0;
  for (const lot of lots[ingredient] ?? []) {
    const used = Math.min(quantity, lot.quantity);
    cost += used / lot.quantity * lot.value;
    quantity -= used;
    if (quantity === 0) break;
  }
  return cost;
}

export function setSchedule(save: Save, schedule: Schedule): Save {
  const { open, close, unitPrices, price } = schedule;
  const discount = schedule.mixedDiscount ?? 0;
  const allowed = operatingHours(save);
  if (save.phase !== 'prep' || ![open, close].every(Number.isInteger)
    || open > rule.latest || close - open > rule.day || open < allowed.open || close > allowed.close || open >= close
    || !Number.isInteger(discount) || discount < 0 || discount > fish.mixedBundle.maxDiscount) return save;
  if (unitPrices ? !Object.entries(unitPrices).every(([key, value]) => recipeIds.includes(key as Flavor) &&
    (value !== undefined) &&
    Number.isInteger(value) && value >= fish.minUnitPrice && value <= fish.maxUnitPrice)
    : price === undefined || !Number.isInteger(price) || price < 100 || price > fish.maxUnitPrice * fish.orderUnit) return save;
  const bundles = getBundles(schedule);
  const previousBundles = getBundles(save.schedule);
  if (!bundles.every(bundle => (validBundle(bundle) &&
    recipeIds.every(id => !(bundle[id] ?? 0) || recipeState(save).unlocked.includes(id))) || previousBundles.some(previous =>
    bundleKey(previous) === bundleKey(bundle) && previous.pricePercent === bundle.pricePercent)) || new Set(bundles.map(bundleKey)).size !== bundles.length) return save;
  const nextSchedule = { ...schedule };
  if (!nextSchedule.restToday) delete nextSchedule.restToday;
  return { ...save, schedule: nextSchedule, employees: save.employees?.map(e => storedShift(schedule, storedShift(save.schedule, e))) };
}

export function validBundle(bundle: Bundle) {
  const { pricePercent, ...items } = bundle;
  return Object.entries(items).every(([id, count]) => recipeIds.includes(id as Flavor) && Number.isInteger(count) && count >= 0)
    && recipeIds.filter(id => (items[id] ?? 0) > 0).length >= 2
    && pieceCount(items) >= fish.mixedBundle.minPieces && pieceCount(items) <= fish.mixedBundle.maxPieces
    && Number.isInteger(pricePercent) && pricePercent >= 100 - fish.mixedBundle.maxRegisteredDiscount
    && pricePercent <= 100 - fish.mixedBundle.minRegisteredDiscount;
}

export function bundlePauseReason(save: Save, bundle: Bundle) {
  if (pieceCount(bundle) < fish.mixedBundle.minPieces) return '3개 이상으로 수정하면 판매할 수 있어요';
  if (!validBundle(bundle)) return '묶음 구성이나 할인율을 확인해 주세요.';
  const { active } = recipeState(save);
  const missing = recipeIds.filter(id => bundle[id] && !active.includes(id));
  return missing.length ? '판매 메뉴에 추가할 맛 · ' + missing.map(id => recipes[id].product === 'fish' ? recipes[id].short : recipes[id].name).join(', ') : null;
}

export function getBundles(schedule: Schedule) {
  return schedule.bundles ?? (schedule.bundle ? [schedule.bundle] : []);
}

export function bundleKey(items: FlavorMap<number>) {
  return [items.beans, items.cream, ...recipeIds.filter(id => id !== 'beans' && id !== 'cream' && (items[id] ?? 0) > 0)
    .map(id => id + '=' + items[id])].join(':');
}

export { shiftDuration };

export function currentWeather(save: Save) {
  return weather[save.weather ?? 'clear'];
}

function planVisits(save: Save, growth = influx(save)) {
  const { looks, luck } = save.currentStats;
  // Expected visitors can exceed one per window. Only the fractional part is a probability.
  const demand = newVisitorMultiplier(looks, luck) * regularMarket(save, false).lift
    * (1 + titleEffect(save, 'marketing') + titleEffect(save, 'wordOfMouth'))
    * (1 - (1 - currentWeather(save).demand) * (1 - titleEffect(save, 'snowSeller')));
  const promotion = 1 + (todayPromotion(save)?.multiplierBonus ?? 0);
  const msPerHour = 60 * clock.realMs / clock.gameMinutes;
  const { open, close } = save.schedule;
  return [0, rule.day].flatMap(offset => customer.timeBands.map(b => ({ ...b, from: b.from + offset, to: b.to + offset }))).filter(band => band.from < close && band.to > open).map(band => {
    const from = Math.max(open, band.from);
    const to = Math.min(close, band.to);
    const hours = to - from;
    return { label: band.label, from, to, expected: hours * band.perHour * demand * growth.multiplier * promotion * eventTraffic(save.event)
      * ((save.support?.until?.sns ?? 0) >= save.day ? 1 + items.sns.bonus / 100 : 1),
      startMs: (from - open) * msPerHour, spanMs: hours * msPerHour };
  });
}

export function getUnitPrices(schedule: Schedule) {
  if (schedule.unitPrices) return { ...fish.unitPrices, ...schedule.unitPrices };
  if (schedule.price === undefined) return fish.unitPrices;
  const unit = schedule.price / fish.orderUnit;
  return { ...fish.unitPrices, beans: unit, cream: unit };
}

export function orderSubtotal(schedule: Schedule, items: FlavorMap<number>) {
  const prices = getUnitPrices(schedule);
  return recipeIds.reduce((sum, id) => sum + (items[id] ?? 0) * prices[id], 0);
}

export function orderPrice(schedule: Schedule, order: { items: FlavorMap<number>; bundleOrder?: boolean }) {
  const { items } = order;
  const bundles = getBundles(schedule);
  const orderBundle = order.bundleOrder === false ? undefined : bundles.find(bundle => bundleKey(bundle) === bundleKey(items));
  const rate = orderBundle?.pricePercent ??
    (bundles.length === 0 && !recipeIds.some(id => isRoast(id) && items[id]) && items.beans > 0 && items.cream > 0 ? 100 - (schedule.mixedDiscount ?? 0) : 100);
  return Math.round(orderSubtotal(schedule, items) * rate / 100);
}

// Legacy saves may have a single selected basic flavor without the newer menuConfigured flag.
function usesSelectedMenu(save: Save, active: Flavor[]) {
  return save.recipes?.menuConfigured || active.length !== defaultRecipes.length || !defaultRecipes.every(id => active.includes(id));
}

function regularMarket(save: Save, includeLegacyPromotion: boolean, type?: CustomerType) {
  const active = recipeState(save).active;
  if (pieceOrders(save)) {
    const prices = getUnitPrices(save.schedule);
    const share = balance.flowerOrders[type ?? 'resident'].flowerShare;
    const weightsByFood = active.some(isRoast) ? balance.roastOrders[type ?? 'resident']
      : { fish: 1 - share, gukhwappang: share, roastedSweetPotato: 0 };
    const products = [...new Set(active.map(id => recipes[id].product))];
    const total = products.reduce((n, product) => n + weightsByFood[product], 0);
    const offers: Shift['orderOffers'] = [];
    let lift = 0;
    for (const product of products) {
      const ids = active.filter(id => recipes[id].product === product);
      if (!ids.length) continue;
      const portion = weightsByFood[product] / total;
      const weights = ids.map(id => recipes[id].demand * (type ? recipeDefinition(id).preferences?.[type] ?? 1 : 1));
      const base = weights.reduce((sum, value) => sum + value, 0);
      ids.forEach((id, index) => {
        const chance = portion * weights[index]! / base *
          Math.exp(-customer.priceSensitivity * (prices[id] / recipes[id].price - 1));
        lift += chance;
        offers.push({ items: recipeCounts([id], () => 1, 0), chance, fixed: false });
      });
    }
    return { lift, offers: offers.map(o => ({ ...o, chance: o.chance / lift })) };
  }
  if (usesSelectedMenu(save, active)) {
    const prices = getUnitPrices(save.schedule);
    const demand = active.map(id => ({ id, weight: recipes[id].demand * (type ? recipeDefinition(id).preferences?.[type] ?? 1 : 1) *
      Math.exp(-customer.priceSensitivity * (prices[id] / recipes[id].price - 1)) }));
    const total = demand.reduce((sum, row) => sum + row.weight, 0);
    return { lift: total / active.reduce((sum, id) => sum + recipes[id].demand, 0),
      offers: demand.map(({ id, weight }) => ({
        items: recipeCounts([id], () => fish.orderUnit, 0), chance: weight / total, fixed: false,
      })) };
  }
  const creamOffered = (save.ingredients.cream ?? 0) >= fish.orderUnit;
  const beansOffered = !creamOffered || save.ingredients.beans >= fish.orderUnit;
  const mixedBase = beansOffered && creamOffered ? fish.mixedBundle.baseChance : 0;
  const pureCream = !creamOffered ? 0 : beansOffered ? fish.creamOrderChance : 1;
  const reference = { ...save.schedule, price: undefined, unitPrices: fish.unitPrices };
  const legacyDiscount = includeLegacyPromotion && !getBundles(save.schedule).length ? save.schedule.mixedDiscount ?? 0 : 0;
  const mixWeight = mixedBase / 2 * Math.exp(fish.mixedBundle.discountSensitivity * legacyDiscount / 100);
  const weighted = [
    { items: { beans: 2, cream: 1 }, weight: mixWeight },
    { items: { beans: 1, cream: 2 }, weight: mixWeight },
    { items: { beans: 3, cream: 0 }, weight: (1 - mixedBase) * (1 - pureCream) },
    { items: { beans: 0, cream: 3 }, weight: (1 - mixedBase) * pureCream },
  ].map(offer => {
    const ratio = orderSubtotal(save.schedule, offer.items) / orderSubtotal(reference, offer.items);
    return { ...offer, weight: offer.weight * Math.exp(-customer.priceSensitivity * (ratio - 1)) };
  }).filter(offer => offer.weight > 0);
  const lift = weighted.reduce((sum, offer) => sum + offer.weight, 0);
  return { lift, offers: weighted.map(({ items, weight }) => ({ items, fixed: false, chance: weight / lift })) };
}

export function bundleOrderWeight(bundle: Bundle, type: keyof typeof fish.mixedBundle.discountSensitivityByType,
  requestedPieces: number) {
  const rules = fish.mixedBundle;
  const discount = Math.min(rules.maxRegisteredDiscount, Math.max(rules.minRegisteredDiscount, 100 - bundle.pricePercent)) / 100;
  const discountWeight = 1 + discount * rules.discountEffect * rules.discountSensitivityByType[type];
  const count = pieceCount(bundle);
  if (count < rules.minPieces || count < requestedPieces) return 0;
  const quantityWeight = count > requestedPieces ? rules.quantityWeight.excess : rules.quantityWeight.suitable;
  // BAL-007 weights are relative to other potatoes, not multipliers for a registered bundle.
  const preferences = recipeIds.filter(id => (bundle[id] ?? 0) > 0)
    .map(id => isRoast(id) ? rules.preferenceWeight.normal : recipeDefinition(id).preferences?.[type] ?? 1);
  const preference = preferences.length ? preferences.reduce((sum, value) => sum + value, 0) / preferences.length
    : rules.preferenceWeight.normal;
  return rules.registeredBaseWeight * discountWeight * quantityWeight * preference * rules.synergyWeight.normal * rules.trendWeight.normal;
}

function availableBundles(save: Save) {
  // Preserve the legacy stock gate for saves predating recipe ownership.
  if (!save.recipes && ((save.ingredients.cream ?? 0) <= 0 || save.ingredients.beans <= 0)) return [];
  return getBundles(save.schedule).filter(bundle => !bundlePauseReason(save, bundle));
}

function orderMarket(available: Bundle[], offers: Shift['orderOffers'], type: CustomerType, pieces: number): Shift['orderOffers'] {
  const bundles = available.map(bundle => {
    const { pricePercent, ...items } = bundle;
    return { items, fixed: true, weight: bundleOrderWeight(bundle, type, pieces) };
  }).filter(offer => offer.weight > 0);
  const total = bundles.reduce((sum, bundle) => sum + bundle.weight, 0);
  if (!total) return offers;
  const maximum = Math.max(...bundles.map(bundle => bundle.weight));
  const chance = Math.min(fish.mixedBundle.maxOrderProbability, maximum / (1 + maximum));
  return [
    ...bundles.map(({ items, fixed, weight }) => ({ items, fixed, chance: chance * weight / total })),
    ...offers.map(offer => ({ ...offer, chance: offer.chance * (1 - chance) })),
  ];
}

// Compare the same draft in both markets. Only its own discount changes.
export function bundleChoicePreview(save: Save, bundles: Bundle[], draft: Bundle) {
  const key = bundleKey(draft);
  const market = (pricePercent: number) => ({
    ...save, schedule: { ...save.schedule, bundles: bundles.map(b =>
      bundleKey(b) === key ? { ...draft, pricePercent } : b) },
  });
  const base = orderMarkets(market(100));
  const current = orderMarkets(market(draft.pricePercent));
  return customer.types.flatMap(({ id, name }) => {
    const sizes = orderSizes(id, pieceOrders(save), recipeState(save).active.some(isRoast));
    return [...new Set(sizes.map(size => size.pieces))].map(pieces => {
      const select = (source: Shift['orderOffersByType']) => source[id][sizes.findIndex(size => size.pieces === pieces)]!
        .find(offer => offer.fixed && bundleKey(offer.items) === key)?.chance ?? 0;
      return { id, name, pieces, base: select(base), current: select(current) };
    });
  });
}

function pieceOrders(save: Save) {
  return recipeState(save).active.some(id => recipes[id].product !== 'fish');
}

function orderSizes(type: CustomerType, perPiece: boolean, roast = false) {
  if (roast) return balance.roastOrders[type].chances.map((chance, i) => ({ pieces: i + 1, chance }));
  const rule = balance.flowerOrders[type];
  return perPiece ? rule.quantities.map((pieces, i) => ({ pieces, chance: rule.chances[i]! }))
    : customer.orderUnits.map(units => ({ pieces: units * fish.orderUnit, chance: 1 / customer.orderUnits.length }));
}

function orderMarkets(save: Save, bundles = availableBundles(save)) {
  const markets = {} as Shift['orderOffersByType'];
  for (const type of customer.types) {
    const { offers } = regularMarket(save, true, type.id);
    const trend = save.event;
    const sizes = orderSizes(type.id, pieceOrders(save), recipeState(save).active.some(isRoast));
    markets[type.id] = sizes.map(({ pieces }) => {
      const market = orderMarket(bundles, offers, type.id, pieces);
      if (trend?.kind !== 'trend' || !recipeState(save).active.includes(trend.flavor)) return market;
      const weighted = market.map(o => o.chance * ((o.items[trend.flavor] ?? 0) > 0 ? events.trend.weight : 1));
      const total = weighted.reduce((a, b) => a + b, 0);
      return market.map((o, i) => ({ ...o, chance: weighted[i]! / total }));
    });
  }
  return markets;
}

export function bundleMaterials(items: FlavorMap<number>) {
  const needed: IngredientOrder = {};
  for (const id of recipeIds) {
    const count = items[id] ?? 0;
    if (!count) continue;
    const materials = recipeMaterials(id);
    for (const key of ingredientKeys) needed[key] = (needed[key] ?? 0) + (materials[key] ?? 0) * count;
  }
  return needed;
}

export function missingBundleIngredients(save: Save, items: FlavorMap<number>) {
  const needed = bundleMaterials(items);
  return ingredientKeys.filter(key => (save.ingredients[key] ?? 0) < (needed[key] ?? 0))
    .map(key => key === 'batter' ? '반죽' : key === 'flowerBatter' ? '국화빵 반죽' : recipes[key].ingredient);
}

export function bundleCapacity(save: Save, items: FlavorMap<number>) {
  const needed = bundleMaterials(items);
  const limits = ingredientKeys.flatMap(key => needed[key]
    ? [Math.floor((save.ingredients[key] ?? 0) / needed[key]!)] : []);
  return limits.length ? Math.min(...limits) : 0;
}

export function estimateBundleCost(save: Save, items: FlavorMap<number>) {
  const lots = stockLots(save);
  const needed = bundleMaterials(items);
  const prices = ingredientPrices(save);
  return Math.round(ingredientKeys.reduce((cost, key) => {
    const available = (lots[key] ?? []).reduce((sum, lot) => sum + lot.quantity, 0);
    return cost + forecastIngredientCost(lots, key, needed[key] ?? 0) + Math.max(0, (needed[key] ?? 0) - available) * prices[key];
  }, 0));
}

export function forecastShift(save: Save, compareBundles = false) {
  const expenses = dailyExpenses(save, save.day, undefined, save.schedule.restToday ? 0 : undefined);
  function finances(revenue: number, ingredientCost: number) {
    const { operatingProfit, profit } = profitAndLoss(revenue, ingredientCost, save.expiredIngredients?.cost ?? 0, expenses);
    const payment = payExpenses(save.cash + revenue, expenses);
    return { operatingProfit, profit, expenses, closingCash: payment.cashAfter, expectedUnpaid: payment.unpaid };
  }
  const plan = save.schedule.restToday ? [] : planVisits(save);
  if (visiting(save.event) && plan[0]) plan[0].expected++;
  const periods = plan.map(({ label, from, to, expected }) => ({ label, from, to, expected, count: Math.round(expected) }));
  const visitors = plan.reduce((total, period) => total + period.expected, 0);
  const batterUnits = Math.floor(save.ingredients.batter / fish.orderUnit);
  const markets = orderMarkets(save);
  const active = recipeState(save).active;
  const expected = { quantity: 0, counts: recipeCounts(active, () => 0, 0), revenue: 0, discount: 0, bundleChance: 0, mixedChance: 0 };
  const feasible = { counts: recipeCounts(active, () => 0, 0), revenue: 0, discount: 0 };
  const perPiece = pieceOrders(save);
  for (const { id } of customer.types) {
    markets[id].forEach((offers, index) => {
      const size = orderSizes(id, perPiece, active.some(isRoast))[index]!;
      const units = perPiece ? size.pieces : size.pieces / fish.orderUnit;
      if (perPiece) {
        const regular = offers.filter(o => !o.fixed);
        const regularChance = regular.reduce((sum, o) => sum + o.chance, 0);
        const single = regular.reduce((sum, o) => sum + (o.chance / regularChance) ** units, 0);
        expected.mixedChance += (1 - single) * regularChance * size.chance / customer.types.length;
      }
      for (const offer of offers) {
        const multiplier = offer.fixed ? 1 : units;
        const items = recipeCounts(active, id => (offer.items[id] ?? 0) * multiplier, 0);
        const probability = offer.chance * size.chance / customer.types.length;
        const price = orderPrice(save.schedule, { items, bundleOrder: offer.fixed });
        const pieces = pieceCount(items);
        const inStock = bundleCapacity(save, items) > 0;
        expected.quantity += probability * pieces;
        for (const id of active) {
          const count = probability * (items[id] ?? 0);
          expected.counts[id] = (expected.counts[id] ?? 0) + count;
          if (inStock) feasible.counts[id] = (feasible.counts[id] ?? 0) + count;
        }
        expected.revenue += probability * price;
        const discount = Math.round(orderSubtotal(save.schedule, items)) - price;
        expected.discount += probability * discount;
        if (inStock) {
          feasible.revenue += probability * price;
          feasible.discount += probability * discount;
        }
        if (offer.fixed) expected.bundleChance += probability;
        if (active.filter(id => (items[id] ?? 0) > 0).length > 1) expected.mixedChance += probability;
      }
    });
  }
  const averageQuantity = expected.quantity;
  const creamShare = expected.counts.cream / averageQuantity;
  const demandUnits = Math.round(visitors * averageQuantity * customer.forecastServiceShare / fish.orderUnit);
  const byFlavor = (quantity: number): FlavorMap<number> => {
    const cream = Math.round(quantity * creamShare);
    return { beans: quantity - cream, cream };
  };
  const lots = stockLots(save);
  if (compareBundles || expected.bundleChance > 0 || usesSelectedMenu(save, active)) {
    const needed = bundleMaterials(feasible.counts);
    const expectedOrders = visitors * customer.forecastServiceShare;
    const orders = Math.min(expectedOrders, ...ingredientKeys.map(id =>
      (needed[id] ?? 0) > 0 ? (save.ingredients[id] ?? 0) / needed[id]! : Infinity));
    const wholePortions = (counts: FlavorMap<number>, scale: number, max: number) => {
      const shares = active.map(id => ({ id, raw: (counts[id] ?? 0) * scale }));
      const available = Math.min(max, Math.round(shares.reduce((sum, row) => sum + row.raw, 0)));
      const result = recipeCounts(active, id => Math.floor((counts[id] ?? 0) * scale), 0);
      let remaining = available - pieceCount(result);
      for (const row of shares.sort((a, b) => (b.raw % 1) - (a.raw % 1))) {
        if (remaining <= 0) break;
        result[row.id] = (result[row.id] ?? 0) + 1;
        remaining--;
      }
      return result;
    };
    const soldByFlavor = wholePortions(feasible.counts, orders, save.ingredients.batter + (save.ingredients.flowerBatter ?? 0) +
      ingredientKeys.filter(rawPotato).reduce((sum, key) => sum + (save.ingredients[key] ?? 0), 0));
    const quantity = pieceCount(soldByFlavor);
    const materials = bundleMaterials(soldByFlavor);
    const ingredientCost = Math.round(ingredientKeys.reduce((sum, id) =>
      sum + forecastIngredientCost(lots, id, materials[id] ?? 0), 0));
    const revenue = Math.round(feasible.revenue * orders);
    return { periods, visitors: Math.round(visitors), sold: quantity, revenue,
      ...finances(revenue, ingredientCost),
      demandByFlavor: wholePortions(expected.counts, expectedOrders, Infinity), soldByFlavor, mixedChance: expected.mixedChance,
      bundleChance: expected.bundleChance, individualChance: 1 - expected.bundleChance,
      discount: Math.round(feasible.discount * orders), ingredientCost };
  }
  let salesUnits = Math.min(demandUnits, batterUnits);
  let soldByFlavor = byFlavor(salesUnits * fish.orderUnit);
  while (soldByFlavor.beans > save.ingredients.beans || soldByFlavor.cream > (save.ingredients.cream ?? 0)) {
    salesUnits--;
    soldByFlavor = byFlavor(salesUnits * fish.orderUnit);
  }
  const sold = salesUnits * fish.orderUnit;
  const revenue = Math.round(sold * expected.revenue / averageQuantity);
  const discount = Math.round(sold * expected.discount / averageQuantity);
  const ingredients = Math.round(forecastIngredientCost(lots, 'batter', sold)
    + forecastIngredientCost(lots, 'beans', soldByFlavor.beans)
    + forecastIngredientCost(lots, 'cream', soldByFlavor.cream));
  return { periods, visitors: Math.round(visitors), sold, revenue,
    ...finances(revenue, ingredients),
    demandByFlavor: byFlavor(demandUnits * fish.orderUnit), soldByFlavor, mixedChance: expected.mixedChance,
    bundleChance: expected.bundleChance, individualChance: 1 - expected.bundleChance, discount, ingredientCost: ingredients };
}

export function startShift(save: Save, random = Math.random): Shift {
  if (preview(save).blocked || save.schedule.open < rule.earliest || save.schedule.close > rule.day || save.schedule.close <= save.schedule.open) throw new Error('개점 시간을 조정하거나 휴무하세요.');
  return buildShift(save, random);
}

export function restShift(save: Save): Shift {
  const base = buildShift({ ...save, employees: [], finishedReserve: undefined,
    recipes: { ...recipeState(save), active: [...defaultRecipes] } }, Math.random, true);
  return { ...base, arrivals: [], workers: [], openingWages: 0, energy: beginEnergy(save, true) };
}

function buildShift(save: Save, random: () => number, rest = false): Shift {
  const issue = !rest && menuIssue(save);
  if (issue) throw new Error(issue);
  const arrivals: number[] = !rest && visiting(save.event) ? [0] : [];
  const duration = shiftDuration(save.schedule);
  const bundles = availableBundles(save);
  const orderOffersByType = orderMarkets(save, bundles);
  const offers = orderOffersByType.resident[0]!;
  const hasMixed = customer.types.some(({ id }) => orderOffersByType[id].some(market =>
    market.some(offer => recipeIds.filter(id => (offer.items[id] ?? 0) > 0).length > 1)));
  const singleBundle = bundles.length === 1 ? bundles[0] : undefined;
  const visitWindowMs = customer.visitWindowMinutes * clock.realMs / clock.gameMinutes;
  const growth = influx(save);
  for (const period of rest ? [] : planVisits(save, growth)) {
    if (period.spanMs <= 0) continue;
    const windows = Math.ceil(period.spanMs / visitWindowMs);
    const windowMs = period.spanMs / windows;
    // Preserve the original Bernoulli draw below one visitor per window.
    const expected = period.expected / windows;
    const guaranteed = Math.floor(expected);
    for (let index = 0; index < windows; index++) {
      const count = guaranteed + Number(random() < expected - guaranteed);
      for (let n = 0; n < count; n++) {
        const offset = (n + 0.25 + random() * 0.5) / count;
        arrivals.push(period.startMs + (index + offset) * windowMs);
      }
    }
  }
  const returnVisits: Shift['returnVisits'] = {};
  const previous = save.history.at(-1);
  if (!rest && previous?.day === save.day - 1) {
    const { dailyLimit, fromProgress, untilProgress } = customer.returnVisit;
    const chance = returnChance(save.currentStats.personality, titleEffect(save, 'angel'));
    const candidates = previous.confirmedReturns ?? (previous.returnCandidates ?? []).filter(() => random() < chance).slice(0, dailyLimit);
    candidates.forEach((type, index) => {
      const spread = (untilProgress - fromProgress) / candidates.length;
      let arrival = (fromProgress + spread * (index + 0.25 + random() * 0.5)) * duration;
      while (arrivals.includes(arrival)) arrival += 0.01;
      arrivals.push(arrival);
      returnVisits[arrival] = type;
    });
    arrivals.sort((left, right) => left - right);
  }
  return {
    energy: beginEnergy(save), workers: openStaff(save), openingWages: dailyExpenses(save).employeeWages,
    elapsed: 0, duration, openingUpkeep: stallAt(save.stallLevel).upkeep,
    cash: save.cash, ingredients: { ...save.ingredients }, ingredientLots: stockLots(save),
    slots: slotLayout(save.equipment).map(ids => ({ ...empty(), ...ids })),
    food: recipeCounts(recipeState(save).active, id => save.finishedReserve?.[id] ?? [], []),
    foodCosts: recipeCounts(recipeState(save).active, id => (save.finishedReserve?.[id] ?? []).map(() => 0), []),
    ...(recipeState(save).active.some(isRoast) ? { roastOrders: true } : {}),
    ...(recipeState(save).active.some(id => recipes[id].product === 'gukhwappang') ? { flowerOrders: true } : {}),
    finishedReserve: save.finishedReserve, orderOffers: offers, orderOffersByType,
    ...(hasMixed ? { mixedSales: { bundles: 0, revenue: 0, discount: 0,
      rate: singleBundle ? 100 - singleBundle.pricePercent : save.schedule.mixedDiscount ?? 0,
      ...(singleBundle ? { bundle: singleBundle } : {}),
      ...(bundles.length > 1 ? { byBundle: bundles.map(bundle => ({ bundle, bundles: 0, revenue: 0, discount: 0 })) } : {}) } } : {}),
    runId: save.runId ?? createRunId(), influx: growth, completed: [], customers: [], arrivals, nextArrivalIndex: 0, returnVisits, returnCandidates: [],
    stats: { ...(fameEnabled ? { qualitySum: 0, qualityCount: 0 } : {}), revenue: 0, sold: 0, ingredientCost: 0, burnt: 0, poorQuality: 0,
      traffic: { productionMisses: 0, level: save.stallLevel, overflow: 0, timedOut: 0, closing: 0, peak: 0,
        personMs: 0, fullMs: 0, serviceMs: 0, missedEstimate: 0 },
      visits: 0, buyers: 0, lost: 0, satisfactionTotal: 0, soldByFlavor: { beans: 0, cream: 0 } },
  };
}

export function cookTiming(skill: number, graceBonus = 0, flower = false) {
  const ready = flower
    ? Math.max(balance.flower.minimumSideMs, balance.flower.sideMs - (skill - 1) * balance.flower.speedPerStat)
    : sideTime(skill);
  const rule = flower ? balance.flower : fish;
  const ideal = ready + (rule.graceMs + (skill - 1) * rule.gracePerStat) * (1 + graceBonus);
  return { ready, ideal, burn: ideal + rule.burnAfterGraceMs };
}

export function roastTiming(skill: number, graceBonus = 0) {
  const rule = balance.roast;
  const ready = rule.ready - (skill - 1) * rule.speedPerStat;
  const ideal = ready + (rule.graceMs + (skill - 1) * rule.gracePerStat) * (1 + graceBonus);
  return { ready, ideal, burn: ideal + rule.burnAfterGraceMs };
}

export function slotStatus(slot: Slot, elapsed: number, skill: number, graceBonus = 0) {
  if (slot.phase !== 'cook' && slot.phase !== 'flipped') return slot.phase;
  const { ready, burn } = slot.drawer ? roastTiming(skill, graceBonus) : cookTiming(skill, graceBonus, slot.flower);
  if (elapsed >= slot.since + burn) return 'burnt';
  if (elapsed < slot.since + ready) return slot.phase;
  return slot.phase === 'cook' ? 'turn' : 'ready';
}

function productQuality(slot: { since: number; quality: number; drawer?: boolean; flower?: boolean }, elapsed: number, skill: number, early = false, graceBonus = 0) {
  const late = Math.max(0, elapsed - slot.since - (slot.drawer ? roastTiming(skill, graceBonus) : cookTiming(skill, graceBonus, slot.flower)).ideal);
  const penalty = early ? fish.earlyTapQualityPenalty : late / 1000 * fish.delayPenaltyPerSecond;
  return Math.max(0, Math.min(fish.maximumQuality, slot.quality) - penalty);
}

export type SlotInput = Ingredient | 'roast' | 'collect' | 'discard';
export function operateSlot(save: Save, shift: Shift, target: number | Slot, ingredient: SlotInput = 'batter'): Shift {
  if (shift.energy?.rest) return shift;
  const slot = typeof target === 'number' ? shift.slots[target] : target;
  if (shift.workers?.some(w => w.equipmentId === slot?.equipmentId && ownsSlot(w, shift.elapsed, typeof target === 'number' ? target : shift.slots.indexOf(target), slot?.phase === 'empty'))) return shift;
  const next = operate(save, shift, target, ingredient);
  return next === shift ? shift : spend(next, 'manufacture');
}

function operate(save: Save, shift: Shift, target: number | Slot, ingredient: SlotInput = 'batter'): Shift {
  // UI passes the rendered slot. A repeated event cannot operate on its replacement.
  const index = typeof target === 'number' ? target : shift.slots.indexOf(target);
  const slot = shift.slots[index];
  if (!slot || shift.elapsed >= shift.duration) return shift;
  const skill = save.currentStats.cooking;
  const grace = titleEffect(save, 'goldenHands');
  const status = slotStatus(slot, shift.elapsed, skill, grace);
  const replace = (next: Slot, change: Partial<Shift> = {}): Shift => ({
    ...shift, ...change, slots: shift.slots.map((value, i) => i === index
      ? { ...next, ownerOnly: next.phase !== 'empty' && (slot.phase === 'empty' || slot.ownerOnly === true), slotId: slot.slotId, equipmentId: slot.equipmentId, flower: slot.flower, drawer: slot.drawer }
      : value),
  });
  const consume = (ingredient: Ingredient) => {
    const [oldest, ...remaining] = shift.ingredientLots[ingredient] ?? [];
    const cost = oldest ? Math.round(oldest.value / oldest.quantity) : fish.ingredients[ingredient];
    const lots = oldest && oldest.quantity > 1
      ? [{ ...oldest, quantity: oldest.quantity - 1, value: oldest.value - cost }, ...remaining] : remaining;
    return { cost, change: {
      stats: { ...shift.stats, ingredientCost: shift.stats.ingredientCost + cost },
      ingredients: { ...shift.ingredients, [ingredient]: (shift.ingredients[ingredient] ?? 0) - 1 },
      ingredientLots: { ...shift.ingredientLots, [ingredient]: lots },
    } };
  };
  const useIngredient = (ingredient: Ingredient, next: Slot): Shift => {
    const { cost, change } = consume(ingredient);
    return replace({ ...next, cost: (slot.cost ?? 0) + cost }, change);
  };
  if (slot.drawer) {
    const batch = slot.batch ?? [];
    if (ingredient === 'roast') {
      if (slot.phase !== 'filled' || !batch.length) return shift;
      return replace({ ...slot, phase: 'flipped', since: shift.elapsed, startedAt: shift.elapsed, quality: initialQuality(skill) });
    }
    if (ingredient === 'discard' || ingredient === 'collect') {
      if (status !== (ingredient === 'discard' ? 'burnt' : 'ready')) return shift;
    } else {
      if ((slot.phase !== 'empty' && slot.phase !== 'filled') || batch.length >= balance.roast.capacity ||
          ingredient === 'batter' || ingredient === 'flowerBatter' || !isRoast(ingredient) ||
          !recipeState(save).active.includes(ingredient)) return shift;
      const raw = rawFor(ingredient), topping = toppingFor(ingredient);
      if (!shift.ingredients[raw]) return shift;
      if (topping && !freePortions(shift, topping)) return shift;
      const { cost, change } = consume(raw);
      const units = [...batch, { flavor: ingredient, cost }];
      return replace({ phase: 'filled', ...units[0]!, batch: units }, change);
    }
  } else if (ingredient === 'roast' || ingredient === 'collect' || ingredient === 'discard') return shift;
  const batter = slot.flower ? 'flowerBatter' : 'batter';
  if (slot.phase === 'empty' && ingredient === batter && (shift.ingredients[batter] ?? 0) > 0) {
    return useIngredient(batter, { phase: 'batter' });
  }
  if (slot.phase === 'batter' && ingredient !== 'collect' && ingredient !== 'discard' && ingredient !== 'batter' && ingredient !== 'flowerBatter') {
    if (isRoast(ingredient) || batterFor(ingredient) !== batter || !recipeState(save).active.includes(ingredient)) return shift;
    const filling = fillingFor(ingredient);
    if (!freePortions(shift, filling)) return shift;
    return useIngredient(filling, { phase: 'filled', flavor: ingredient });
  }
  if (slot.phase === 'filled' && ingredient === batter) return replace({ phase: 'cook', flavor: slot.flavor, cost: slot.cost,
    startedAt: shift.elapsed, since: shift.elapsed, quality: initialQuality(skill) });
  const remaining = slot.batch?.slice(1);
  const afterOne: Slot = remaining?.length ? { ...slot, ...remaining[0]!, batch: remaining } : empty();
  const fail = (kind: 'burnt' | 'poorQuality', next: Slot) => {
    const refund = Math.floor((slot.cost ?? 0) * titleEffect(save, 'failure'));
    return replace(next, { cash: shift.cash + refund, stats: { ...shift.stats,
      ...(slot.flower && slot.ownerOnly ? { flowerFailed: (shift.stats.flowerFailed ?? 0) + 1 } : {}),
      ownerFailed: (shift.stats.ownerFailed ?? 0) + Number(!!slot.ownerOnly), [kind]: shift.stats[kind] + 1, ingredientCost: shift.stats.ingredientCost - refund },
      recipeMetrics: 'flavor' in slot ? recordRecipe(shift.recipeMetrics, slot.flavor,
        { failed: 1, ingredientCost: (slot.cost ?? 0) - refund }) : shift.recipeMetrics });
  };
  if (status === 'burnt') {
    const next = fail('burnt', afterOne);
    return remaining?.length ? operate(save, next, index, 'discard') : next;
  }
  if (slot.phase === 'cook' || slot.phase === 'flipped') {
    const early = status === slot.phase;
    const quality = productQuality(slot, shift.elapsed, skill, early, grace);
    const until = shift.elapsed + fish.feedbackMs;
    const feedback = early ? { kind: 'early' as const, until } : undefined;
    if (slot.phase === 'cook') return replace({ ...slot, phase: 'flipped', since: shift.elapsed, quality, feedback });
    if (quality < fish.minimumSaleQuality) {
      return fail('poorQuality', { ...afterOne, feedback: { kind: 'poorQuality', until } });
    }
    const topping = slot.drawer ? toppingFor(slot.flavor) : undefined;
    if (topping && !shift.ingredients[topping]) return shift;
    const extra = topping && consume(topping);
    const cost = (slot.cost ?? 0) + (extra?.cost ?? 0);
    return replace({ ...afterOne, feedback }, {
      ...extra?.change,
      stats: { ...(extra?.change.stats ?? shift.stats), ...(slot.flower && slot.ownerOnly ? { flowerMade: (shift.stats.flowerMade ?? 0) + 1 } : {}),
        ownerMade: (shift.stats.ownerMade ?? 0) + Number(!!slot.ownerOnly) },
      recipeMetrics: recordRecipe(shift.recipeMetrics, slot.flavor, { made: 1, best: Number(quality >= progression.bestQuality), ingredientCost: cost }),
      food: { ...shift.food, [slot.flavor]: [...(shift.food[slot.flavor] ?? []), quality] },
      foodCosts: { ...(shift.foodCosts ?? recipeCounts([], () => [], [])),
        [slot.flavor]: [...(shift.foodCosts?.[slot.flavor] ?? []), cost] },
    });
  }
  return shift;
}

// Price the rejected opportunity without consuming gameplay random draws.
function expectedPayment(shift: Shift, schedule: Schedule, returning?: CustomerType) {
  const types = customer.types.filter(type => !returning || type.id === returning);
  let total = 0;
  for (const type of types) {
    const markets = shift.orderOffersByType[type.id];
    const perPiece = !!(shift.flowerOrders || shift.roastOrders);
    const sizes = orderSizes(type.id, perPiece, shift.roastOrders);
    markets.forEach((offers, i) => {
      for (const offer of offers) {
        const units = offer.fixed ? 1 : sizes[i]!.pieces / (perPiece ? 1 : fish.orderUnit);
        const items = recipeCounts(recipeIds, id => (offer.items[id] ?? 0) * units, 0);
        total += sizes[i]!.chance * offer.chance * orderPrice(schedule, { items, bundleOrder: offer.fixed });
      }
    });
  }
  return total / types.length;
}

// 시간 초과 순간에만 확인한다. 만석 거절과 마감 미처리는 원인을 추정하지 않는다.
function recordMiss(save: Save, shift: Shift, order: Customer, traffic: Traffic) {
  if (traffic.productionMisses === undefined) return;
  const grace = titleEffect(save, 'goldenHands');
  const skill = save.currentStats.cooking;
  const needs = { ...traffic.materialNeeds };
  const requiredMaterials: IngredientOrder = {};
  let missing = false;
  let short = false;
  for (const id of recipeIds) {
    let count = (order.items[id] ?? 0) - (shift.food[id]?.length ?? 0);
    if (count <= 0) continue;
    let cooking = 0;
    for (const slot of individualSlots(shift.slots)) {
      if (!('flavor' in slot) || slot.flavor !== id) continue;
      const status = slotStatus(slot, order.deadline, skill, grace);
      if (status === 'ready' && 'quality' in slot) {
        if (productQuality(slot, order.deadline, skill, false, grace) >= fish.minimumSaleQuality) count--;
      } else if (status !== 'burnt') cooking++;
    }
    if (count <= 0) continue;
    missing = true;
    const required = Math.max(0, count - cooking);
    for (const key of materialsFor([id]))
      requiredMaterials[key] = (requiredMaterials[key] ?? 0) + required;
  }
  for (const slot of shift.slots) {
    if (slot.phase !== 'batter') continue;
    const key = slot.flower ? 'flowerBatter' : 'batter';
    requiredMaterials[key] = (requiredMaterials[key] ?? 0) - 1;
  }
  for (const key of ingredientKeys) {
    const required = requiredMaterials[key] ?? 0;
    if (required > (shift.ingredients[key] ?? 0)) {
      needs[key] = Math.max(needs[key] ?? 0, required);
      short = true;
    }
  }
  if (short) traffic.materialNeeds = needs;
  else if (missing) traffic.productionMisses++;
}

export function tick(save: Save, shift: Shift, delta: number, random = Math.random): Shift {
  if (!Number.isFinite(delta) || delta <= 0 || shift.elapsed >= shift.duration) return shift;
  if (shift.energy?.rest) return shift;
  const rate = hourlyCost(save) / hourMs;
  const limit = shift.elapsed + (shift.energy?.remaining ?? Infinity) / rate;
  const elapsed = Math.min(shift.duration, shift.elapsed + delta, limit);
  const draining = elapsed === limit ? { ...shift, duration: limit } : shift;
  return spend(advanceClock(save, draining, elapsed, random), (elapsed - shift.elapsed) * rate);
}

function advanceClock(save: Save, shift: Shift, elapsed: number, random: () => number): Shift {
  if (!staffEnabled || !shift.workers?.length) return advanceCustomers(save, shift, elapsed, random);
  // Resolve events on the simulation clock, including every boundary crossed by a long frame.
  let current = shift;
  if (shift.workers.every(w => w.launch > elapsed && (!w.events.length || elapsed < (w.endMs ?? Infinity)) && w.events.every(e => e.at > elapsed)))
    return advanceCustomers(save, shift, elapsed, random);
  const workers = shift.workers.map(w => ({ ...w, events: [...w.events] }));
  const timing = (id: Flavor) => isRoast(id) ? roastTiming(save.currentStats.cooking, titleEffect(save, 'goldenHands')) : cookTiming(save.currentStats.cooking, titleEffect(save, 'goldenHands'), batterFor(id) === 'flowerBatter');
  const active = recipeState(save).active;
  while (true) {
    const at = Math.min(...workers.flatMap(w => [w.launch, ...w.events.map(e => e.at)]));
    if (at > elapsed || at >= shift.duration) break;
    current = advanceCustomers(save, current, at, random);
    for (const w of workers) {
      const { ready } = timing(w.menu);
      for (const event of w.events.filter(e => e.at === at)) {
        const { index } = event;
        w.events = w.events.filter(e => e !== event);
        if (attendance(w, at) !== '근무 중') continue;
        const failed = slotStatus(current.slots[index]!, at, save.currentStats.cooking, titleEffect(save, 'goldenHands')) === 'burnt';
        const roast = current.slots[index]?.drawer;
        const before = current;
        current = operate(save, current, index, roast ? failed ? 'discard' : 'collect' : 'batter');
        if (current === before) { w.status = '재료 부족'; continue; }
        if (current.slots[index]?.phase === 'flipped') w.events.push({ index, at: at + ready });
        else if (failed) { w.failed++; w.status = '제조 실패'; }
        else { w.made++; w.status = '제조 완료'; w.collected = { index, at }; }
      }
    }
    for (const w of workers) {
      if (w.launch !== at) continue;
      const flower = recipes[w.menu].product === 'gukhwappang';
      const { ready, burn } = timing(w.menu);
      w.launch += isRoast(w.menu) ? balance.roast.staffPeriod : flower ? balance.flower.staffPeriod : staffPeriod;
      if (attendance(w, at) !== '근무 중') continue;
      const menus = assignedMenus(w).filter(id => active.includes(id));
      w.status = w.events.length ? '제조 중' : '제조 대기';
      if (!menus.length) { w.status = '판매 제외'; continue; }
      if (at + (isRoast(w.menu) ? ready : burn) >= shift.duration) continue;
      const { menu: f, missing } = staffDemand(current, menus);
      if (missing) w.status = '재료 부족';
      if (!f) continue;
      const index = current.slots.findIndex(s => s.equipmentId === w.equipmentId && s.phase === 'empty');
      if (index < 0) continue;
      if (isRoast(f)) {
        const loaded = operate(save, current, index, f);
        if (loaded === current) { w.status = '재료 부족'; continue; }
        current = operate(save, loaded, index, 'roast');
        current.slots[index] = { ...current.slots[index]!, ownerOnly: false };
        w.events.push({ index, at: at + (random() < balance.roast.failure ? burn : ready) });
        w.status = '제조 중';
        continue;
      }
      // Commit the three inputs together so a missing filling never consumes batter.
      const filled = operate(save, operate(save, current, index, batterFor(f)), index, f);
      if (filled.slots[index]?.phase !== 'filled') { w.status = '재료 부족'; continue; }
      current = operate(save, filled, index, batterFor(f));
      current.slots[index] = { ...current.slots[index]!, ownerOnly: false };
      w.events.push({ index, at: at + (random() < (flower ? balance.flower.failure : h1.failure) ? burn : ready) });
      w.status = '제조 중';
    }
  }
  for (const w of workers) if (elapsed >= (w.endMs ?? Infinity)) w.events = [];
  return { ...advanceCustomers(save, current, elapsed, random), workers };
}

function advanceCustomers(save: Save, shift: Shift, elapsed: number, random: () => number): Shift {
  const stats = { ...shift.stats };
  let customers = [...shift.customers];
  let nextArrivalIndex = shift.nextArrivalIndex;
  const { personality } = save.currentStats;
  const limit = stallAt(save.stallLevel).maxQueueSize;
  const traffic = stats.traffic && { ...stats.traffic };
  if (traffic) stats.traffic = traffic;
  let completed = shift.completed;
  let cursor = shift.elapsed;
  const expire = (time: number) => {
    if (traffic) {
      for (const c of customers) traffic.personMs += Math.min(time, c.deadline) - cursor;
      if (customers.length >= limit) traffic.fullMs += Math.min(time, ...customers.map(c => c.deadline)) - cursor;
      cursor = time;
      for (const c of customers) if (c.deadline <= time) {
        traffic.timedOut++;
        recordMiss(save, shift, c, traffic);
        completed = [...(completed ?? []), { ...c, paid: 0, at: c.deadline, outcome: 'timeout' }];
      }
    }
    const active = customers.filter(entry => entry.deadline > time);
    stats.lost += customers.length - active.length;
    customers = active;
  };
  while (nextArrivalIndex < shift.arrivals.length) {
    const arrival = shift.arrivals[nextArrivalIndex]!;
    if (arrival >= shift.duration || arrival > elapsed) break;
    expire(arrival);
    if (customers.length < limit) {
      const returnType = shift.returnVisits[arrival];
      const type = returnType === undefined
        ? customer.types[Math.floor(random() * customer.types.length)]!
        : customer.types.find(entry => entry.id === returnType)!;
      const markets = shift.orderOffersByType[type.id];
      let draw = markets[0]!.length > 1 ? random() : 0;
      const perPiece = !!(shift.flowerOrders || shift.roastOrders);
      const sizes = orderSizes(type.id, perPiece, shift.roastOrders);
      let roll = random();
      const size = perPiece ? sizes.findIndex(s => (roll -= s.chance) < 0) : Math.floor(roll * sizes.length);
      const offers = markets[size] ?? markets.at(-1)!;
      const offer = offers.find(option => (draw -= option.chance) < 0) ?? offers.at(-1)!;
      const pieces = (sizes[size] ?? sizes.at(-1)!).pieces;
      const units = offer.fixed || perPiece ? 1 : pieces / fish.orderUnit;
      const items = recipeCounts(recipeIds.filter(id => (offer.items[id] ?? 0) > 0), id => (offer.items[id] ?? 0) * units, 0);
      if (perPiece && !offer.fixed) {
        const regular = offers.filter(o => !o.fixed);
        const total = regular.reduce((sum, o) => sum + o.chance, 0);
        for (let n = 1; n < pieces; n++) {
          let choice = random() * total;
          const next = regular.find(o => (choice -= o.chance) < 0) ?? regular.at(-1)!;
          const id = recipeIds.find(id => next.items[id])!;
          items[id] = (items[id] ?? 0) + 1;
        }
      }
      const quantity = pieceCount(items);
      customers.push({
        influencer: arrival === 0 && visiting(save.event),
        id: ++stats.visits, type: type.id, arrival, name: type.name, quantity, items, bundleOrder: offer.fixed,
        deadline: arrival + customer.patienceMs + personality * customer.personalityPatienceMs + type.patience,
        satisfaction: customer.maximumSatisfaction, returning: returnType !== undefined,
      });
      if (traffic) traffic.peak = Math.max(traffic.peak, customers.length);
    } else if (traffic) {
      traffic.overflow++;
      traffic.missedEstimate += expectedPayment(shift, save.schedule, shift.returnVisits[arrival]);
    }
    nextArrivalIndex++;
  }
  expire(elapsed);
  return { ...shift, elapsed, nextArrivalIndex, customers, completed, stats };
}

export function sell(save: Save, shift: Shift, id: number): Shift {
  if (shift.energy?.rest) return shift;
  const next = processSale(save, shift, id);
  return next === shift ? shift : spend(next, 'service');
}

function processSale(save: Save, shift: Shift, id: number): Shift {
  const entry = shift.customers.find(item => item.id === id);
  if (!entry || shift.elapsed >= entry.deadline || shift.elapsed >= shift.duration) return shift;
  const { beans, cream } = entry.items;
  if (recipeIds.some(id => (shift.food[id]?.length ?? 0) < (entry.items[id] ?? 0))) return shift;
  const payment = orderPrice(save.schedule, entry);
  let mixedSales = shift.mixedSales;
  const configured = getBundles(save.schedule);
  const key = bundleKey(entry.items);
  const isDeal = entry.bundleOrder !== false && configured.some(bundle => bundleKey(bundle) === key);
  if (mixedSales && (configured.length ? isDeal : beans > 0 && cream > 0)) {
    const bundles = isDeal ? 1 : entry.quantity / fish.orderUnit;
    const discount = Math.round(orderSubtotal(save.schedule, entry.items)) - payment;
    mixedSales = {
      ...mixedSales, bundles: mixedSales.bundles + bundles, revenue: mixedSales.revenue + payment,
      discount: mixedSales.discount + discount,
      ...(mixedSales.byBundle ? { byBundle: mixedSales.byBundle.map(row => bundleKey(row.bundle) === key
        ? { ...row, bundles: row.bundles + bundles, revenue: row.revenue + payment, discount: row.discount + discount }
        : row) } : {}),
    };
  }
  const soldFood = recipeIds.flatMap(id => (shift.food[id] ?? []).slice(0, entry.items[id] ?? 0));
  const quality = soldFood.reduce((sum, value) => sum + value, 0) / entry.quantity;
  const waitRatio = (shift.elapsed - entry.arrival) / (entry.deadline - entry.arrival);
  const satisfaction = Math.round(Math.max(customer.minimumSatisfaction, Math.min(entry.satisfaction,
    quality + satisfactionBonus(save.currentStats.personality) - waitRatio * customer.waitPenalty)));
  const soldIds = recipeIds.filter(id => (entry.items[id] ?? 0) > 0);
  let recipeMetrics = shift.recipeMetrics;
  let allocated = 0;
  const subtotal = orderSubtotal(save.schedule, entry.items);
  soldIds.forEach((id, index) => {
    const quantity = entry.items[id] ?? 0;
    const revenue = index === soldIds.length - 1 ? payment - allocated
      : Math.min(payment - allocated, Math.round(payment * getUnitPrices(save.schedule)[id] * quantity / subtotal));
    allocated += revenue;
    recipeMetrics = recordRecipe(recipeMetrics, id, { sold: quantity, revenue });
  });
  return {
    ...shift, recipeMetrics, mixedSales,
    influencerSatisfied: entry.influencer ? satisfaction >= customer.returnVisit.minimumSatisfaction : shift.influencerSatisfied, cash: shift.cash + payment,
    soldIngredientCost: (shift.soldIngredientCost ?? 0) + soldIds.reduce((sum, id) =>
      sum + (shift.foodCosts?.[id] ?? []).slice(0, entry.items[id] ?? 0).reduce((total, cost) => total + cost, 0), 0),
    foodCosts: recipeCounts(recipeState(save).active, id => (shift.foodCosts?.[id] ?? []).slice(entry.items[id] ?? 0), []),
    food: recipeCounts(recipeState(save).active, id => (shift.food[id] ?? []).slice(entry.items[id] ?? 0), []),
    repeatCandidateIndices: entry.returning && satisfaction >= customer.returnVisit.minimumSatisfaction
      ? [...(shift.repeatCandidateIndices ?? []), shift.returnCandidates.length] : shift.repeatCandidateIndices,
    returnCandidates: satisfaction >= customer.returnVisit.minimumSatisfaction
      ? [...shift.returnCandidates, entry.type] : shift.returnCandidates,
    completed: [...(shift.completed ?? []), { ...entry, paid: payment, referenceTotal: referenceSubtotal(entry.items),
      bundleDiscount: isDeal ? Math.max(0, Math.round(subtotal) - payment) : 0, at: shift.elapsed, outcome: 'sold' }],
    customers: shift.customers.filter(item => item.id !== id), stats: {
      ...shift.stats,
      ...(fameEnabled ? {
        qualityCount: (shift.stats.qualityCount ?? 0) + soldFood.length,
        qualitySum: soldFood.reduce((sum, q) => sum + qualityCredit(q), shift.stats.qualitySum ?? 0),
      } : {}),
      traffic: shift.stats.traffic && { ...shift.stats.traffic,
        serviceMs: shift.stats.traffic.serviceMs + shift.elapsed - entry.arrival }, buyers: shift.stats.buyers + 1, sold: shift.stats.sold + entry.quantity,
      revenue: shift.stats.revenue + payment, soldByFlavor: recipeCounts(recipeIds.filter(id => soldIds.includes(id) || (shift.stats.soldByFlavor?.[id] ?? 0) > 0),
        id => (shift.stats.soldByFlavor?.[id] ?? 0) + (entry.items[id] ?? 0), 0),
      revenueByFlavor: recipeCounts(recipeIds.filter(id => recipeMetrics?.[id]?.revenue), id => recipeMetrics?.[id]?.revenue ?? 0, 0), satisfactionTotal: shift.stats.satisfactionTotal + satisfaction,
    },
  };
}

// One shared heat clock, one cost and outcome per remaining unit.
function individualSlots(slots: Slot[]): Slot[] {
  return slots.flatMap<Slot>(slot => slot.batch?.map(unit => ({ ...slot, ...unit })) ?? [slot]);
}

export function settle(save: Save, shift: Shift, expenses = dailyExpenses(save, save.day, shift.openingUpkeep, shift.openingWages), grant = 0, random = Math.random): Save {
  if ((shift.runId && save.runId && shift.runId !== save.runId) || shift.influx.day !== save.day || save.phase !== 'prep' || save.endReason || save.day > totalOperatingDays || save.history.some(r => r.day === save.day)) return save;
  const { burnt, poorQuality, ...shiftStats } = shift.stats;
  const active = recipeState(save).active;
  const wasteBreakdown = { burnt, poorQuality, unsold: active.reduce((sum, id) => sum + (shift.food[id]?.length ?? 0), 0), unfinished: 0 };
  const grace = titleEffect(save, 'goldenHands');
  let refund = 0;
  let shiftMetrics = shift.recipeMetrics;
  const discarded = new Map(active.map(id => [id, shift.food[id]?.length ?? 0]));
  for (const slot of individualSlots(shift.slots)) {
    const status = slotStatus(slot, shift.elapsed, save.currentStats.cooking, grace);
    const failed = status === 'burnt' || (status === 'ready' && 'quality' in slot &&
      productQuality(slot, shift.elapsed, save.currentStats.cooking, false, grace) < fish.minimumSaleQuality);
    if (!failed && 'flavor' in slot) discarded.set(slot.flavor, (discarded.get(slot.flavor) ?? 0) + 1);
    if (slot.flower && slot.ownerOnly) {
      if (!failed && status === 'ready') shiftStats.flowerMade = (shiftStats.flowerMade ?? 0) + 1;
      else if (status !== 'empty') shiftStats.flowerFailed = (shiftStats.flowerFailed ?? 0) + 1;
    }
    if (failed) {
      if (slot.ownerOnly) shiftStats.ownerFailed = (shiftStats.ownerFailed ?? 0) + 1;
      if (status === 'burnt') wasteBreakdown.burnt++;
      else wasteBreakdown.poorQuality++;
      const recovered = Math.floor((slot.cost ?? 0) * titleEffect(save, 'failure'));
      refund += recovered;
      if ('flavor' in slot) shiftMetrics = recordRecipe(shiftMetrics, slot.flavor, { failed: 1, ingredientCost: (slot.cost ?? 0) - recovered });
    } else if (status === 'ready' && 'flavor' in slot && 'quality' in slot) {
      if (slot.ownerOnly) shiftStats.ownerMade = (shiftStats.ownerMade ?? 0) + 1;
      wasteBreakdown.unsold++;
      shiftMetrics = recordRecipe(shiftMetrics, slot.flavor, { made: 1, ingredientCost: slot.cost ?? 0,
        best: Number(productQuality(slot, shift.elapsed, save.currentStats.cooking, false, grace) >= progression.bestQuality) });
    } else if (status !== 'empty') {
      if (slot.ownerOnly) shiftStats.ownerFailed = (shiftStats.ownerFailed ?? 0) + 1;
      wasteBreakdown.unfinished++;
      if ('flavor' in slot) shiftMetrics = recordRecipe(shiftMetrics, slot.flavor, { ingredientCost: slot.cost ?? 0 });
    }
  }
  const roastIds = productRecipes('roastedSweetPotato');
  if (active.some(isRoast)) {
    shiftStats.roastFailed = roastIds.reduce((n, id) => n + (shiftMetrics?.[id]?.failed ?? 0), 0);
    shiftStats.roastUnsold = roastIds.reduce((n, id) => n + (discarded.get(id) ?? 0), 0);
  }
  const stats = {
    ...shiftStats, traffic: shiftStats.traffic && { ...shiftStats.traffic, closing: shift.customers.length }, ingredientCost: shiftStats.ingredientCost - refund, lost: shiftStats.lost + shift.customers.length,
    waste: wasteBreakdown.burnt + wasteBreakdown.poorQuality + wasteBreakdown.unsold + wasteBreakdown.unfinished,
  };
  const { living, upkeep } = expenses;
  const payment = payExpenses(shift.cash + refund + grant, expenses);
  const cash = payment.cashAfter;
  const bankrupt = payment.unpaid > 0;
  const ingredientPurchases = save.prepSpending?.ingredients ?? 0;
  const investment = save.prepSpending?.investment ?? 0;
  const attendance = save.prepSpending?.attendance ?? 0;
  const openingCash = save.cash + ingredientPurchases + investment - attendance;
  const cashFlow = { ...(attendance ? { attendance } : {}), ...(grant ? { grant } : {}), openingCash, ingredientPurchases, investment, expansion: save.prepSpending?.expansion ?? 0, equipment: save.prepSpending?.equipment ?? 0, otherInvestment: save.prepSpending?.items ?? 0,
    failureRefund: payment.cashBefore - grant - save.cash - stats.revenue, change: cash - openingCash };
  const expiredIngredientCost = save.expiredIngredients?.cost ?? 0;
  const production = Object.fromEntries(recipeIds.flatMap(id => {
    const { made = 0, failed = 0, best = 0 } = shiftMetrics?.[id] ?? {};
    const waste = (discarded.get(id) ?? 0) + failed;
    return made || waste ? [[id, { made, failed, best, discarded: waste }]] : [];
  }));
  const metricsToday = Object.values(shiftMetrics ?? {});
  const fame = fameEnabled ? scoreDay({ ...save.fame, score: shift.influx.score }, save.day, {
    ...stats, made: metricsToday.reduce((n, row) => n + row.made, 0),
    failed: wasteBreakdown.burnt + wasteBreakdown.poorQuality,
  }, (save.support?.until?.fame ?? 0) >= save.day ? 1 + items.fame.bonus / 100 : 1) : undefined;
  const runId = save.runId ?? shift.runId ?? createRunId();
  const result: Result = {
    energy: energyRecord(save, shift), bundlePromotion: closePromotion(shift, runId, bankrupt || save.day === totalOperatingDays),
    shifts: shift.workers?.map(w => ({ equipmentId: w.equipmentId, menu: w.menu, secondMenu: w.secondMenu, shiftOpen: w.shiftOpen ?? save.schedule.open,
      shiftClose: w.shiftClose ?? save.schedule.close, off: w.off, pay: w.pay ?? (shift.openingWages ?? 0) / shift.workers!.length,
      hours: w.off ? 0 : Math.max(0, Math.min(shift.elapsed, w.endMs ?? shift.duration) - (w.startMs ?? 0)) / hourMs,
      made: w.made, failed: w.failed })),
    staff: shift.workers?.reduce((sum, w) => ({ made: sum.made + w.made, failed: sum.failed + w.failed }),
      { made: 0, failed: 0 }),
    fame: fame?.change, production, ...stats, day: save.day, year: operatingYear(save.day), elapsedMs: shift.elapsed, living, upkeep, cash, wasteBreakdown, soldIngredientCost: shift.soldIngredientCost ?? 0,
    returnCandidates: shift.returnCandidates,
    mixedSales: shift.mixedSales,
    expiredIngredientCost,
    satisfaction: stats.buyers ? Math.round(stats.satisfactionTotal / stats.buyers) : 0,
    ...profitAndLoss(stats.revenue, stats.ingredientCost, expiredIngredientCost, expenses),
    expenses, payment, cashFlow, bankrupt,
  };
  const previous = careerState(save);
  const energy = result.energy!;
  const career = { ...previous, hadLowCash: previous.hadLowCash || cash < titleTargets.lowCash,
    maxDays: previous.maxDays,
    failures: previous.failures + wasteBreakdown.burnt + wasteBreakdown.poorQuality
      - (shiftStats.roastFailed ?? 0) - productRecipes('gukhwappang').reduce((sum, id) => sum + (shiftMetrics?.[id]?.failed ?? 0), 0),
    bestMade: previous.bestMade + productRecipes("fish").reduce((sum, id) => sum + (shiftMetrics?.[id]?.best ?? 0), 0),
  };
  const recipeProgress = recipeState(save);
  let metrics = recipeProgress.metrics;
  for (const id of recipeIds) if (shiftMetrics?.[id]) metrics = recordRecipe(metrics, id, shiftMetrics[id]);
  const finishedReserve = recipeCounts(recipeIds.filter(id => !active.includes(id) && (save.finishedReserve?.[id]?.length ?? 0) > 0),
    id => save.finishedReserve?.[id] ?? [], []);
  const phase = bankrupt ? 'runComplete' : settlementPhase(save.day);
  const growth = save.growth ?? { since: save.day + 1, recipes: {}, titles: {} };
  const next = closeNews(save, { ...save, energy: { remaining: energy.remaining, anchor: (energy.close ?? rule.day) - rule.day }, runId, fame: fame?.state ?? save.fame, growth, year: result.year, cash, ingredients: shift.ingredients, ingredientLots: shift.ingredientLots,
    ...(phase === 'runComplete' && save.support ? { support: { ...save.support, purchased: {}, until: {} } } : {}),
    event: phase === 'runComplete' ? undefined : afterEvent(save.event, shift.influencerSatisfied),
    ingredientValues: undefined, phase, career, finishedReserve: energy.rest ? save.finishedReserve : finishedReserve, prepSpending: undefined,
    survivedDays: save.day - Number(bankrupt),
    ...(phase === 'runComplete' ? { endReason: bankrupt ? 'bankrupt' : 'survived' } : {}),
    ...(bankrupt ? { bankruptcyDay: save.day } : {}),
    history: [...save.history, result], totalRevenue: save.totalRevenue + stats.revenue, totalSold: save.totalSold + stats.sold,
    recipes: { ...recipeProgress, metrics },
  }, shift.influencerSatisfied);
  result.baseRemark = baseRemark(result, save.history);
  result.closingRemark = currentRemark(next, result);
  next.growthLimits = { ...growthCaps };
  next.growthCounts = { ...zeroGrowthCounts, ...save.growthCounts };
  if (!result.bankrupt && !energy.rest) {
    const chance = returnChance(save.currentStats.personality, titleEffect(save, 'angel'));
    const confirmed = shift.returnCandidates.map((type, index) => ({ type, index }))
      .filter(() => random() < chance).slice(0, customer.returnVisit.dailyLimit);
    result.confirmedReturns = confirmed.map(candidate => candidate.type);
    result.newRegulars = confirmed.filter(candidate => !shift.repeatCandidateIndices?.includes(candidate.index)).length;
    const factors = growthFactors(result, !!save.news?.some(item => item.start === save.day));
    result.naturalGrowth = rollGrowth(save.currentStats, factors, next.growthLimits, random);
    next.currentStats = { ...save.currentStats };
    for (const roll of result.naturalGrowth) {
      next.currentStats[roll.stat] = roll.after;
      next.growthCounts[roll.stat] += Number(roll.success);
    }
  }
  Object.assign(next, syncDevelopment(awardInitialLimits(next, save.currentStats)));
  const unlocks = pendingMastery(next);
  const withFood = recordFoodSettlement(save, next, result);
  return unlocks.length ? { ...withFood, history: [...save.history, { ...result, unlockedRecipes: unlocks }],
    recipes: grantRecipes({ ...recipeProgress, metrics }, unlocks) } : withFood;
}

export function nextDay(save: Save, random = Math.random): Save {
  if (save.phase !== 'settlement' || settlementPhase(save.day) !== 'settlement') return save;
  return advanceDay(save, random);
}

export function nextYear(save: Save, random = Math.random): Save {
  if (save.phase !== 'yearComplete' || settlementPhase(save.day) !== 'yearComplete') return save;
  return advanceDay(save, random);
}

function advanceDay(save: Save, random: () => number): Save {
  const roll = random();
  const nextWeather = roll < weather.clear.chance ? 'clear'
    : roll < weather.clear.chance + weather.lightSnow.chance ? 'lightSnow' : 'blizzard';
  const day = save.day + 1;
  const inventory = stockLots(save);
  const ingredientLots: IngredientLots = { batter: [], beans: [], cream: [] };
  const expiredIngredients: NonNullable<Save['expiredIngredients']> = { quantities: { batter: 0, beans: 0, cream: 0 }, cost: 0 };
  const ingredients = { ...expiredIngredients.quantities };
  for (const ingredient of ingredientKeys) {
    for (const lot of inventory[ingredient] ?? []) {
      if (lot.usableThrough >= day) {
        (ingredientLots[ingredient] ??= []).push(lot);
        ingredients[ingredient] = (ingredients[ingredient] ?? 0) + lot.quantity;
      } else {
        expiredIngredients.quantities[ingredient] = (expiredIngredients.quantities[ingredient] ?? 0) + lot.quantity;
        expiredIngredients.cost += lot.value;
      }
    }
  }
  const schedule = { ...save.schedule, close: Math.min(rule.day, save.schedule.close) };
  delete schedule.restToday;
  const next: Save = {
    ...save, employees: save.employees?.map(e => storedShift(schedule, { ...e, off: false })), schedule, day, year: operatingYear(day), phase: 'prep', weather: nextWeather, ingredients, ingredientLots, ingredientValues: undefined,
    expiredIngredients: expiredIngredients.cost > 0 ? expiredIngredients : undefined,
  };
  if (ingredientWeek(day) === ingredientWeek(save.day)) return next;
  const prices = basePrices(save);
  const marketPrices = { ...save.marketPrices, ...Object.fromEntries(ingredientKeys.filter(id => ingredientAllowed(save, id)).map(ingredient => {
    const options = balance.ingredientMarket.pricePercents
      .map(percent => Math.round(fish.ingredients[ingredient] * percent / 100))
      .filter(price => price !== prices[ingredient]);
    return [ingredient, options[Math.floor(random() * options.length)]!];
  })) };
  return { ...next, marketPrices, previousMarketPrices: prices };
}
