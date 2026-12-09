import { balance, ingredientKeys, unitCost, type Flavor, type Ingredient } from '../config/balance';
import { hours, validCharacter } from './character';
import type { Bundle, Character, CustomerType, IngredientLots, IngredientOrder, Save, Schedule, Shift, Slot } from '../types/game';

const { fish, finance, clock, customer, weather } = balance;
const empty = (): Slot => ({ phase: 'empty' });

export function newGame(character: Character): Save | null {
  if (!validCharacter(character)) return null;
  const { initialStock } = fish;
  const { owner, shop, stats } = character;
  return {
    version: 1, character: { owner: owner.trim(), shop: shop.trim(), stats: { ...stats } },
    currentStats: { ...stats }, product: '붕어빵', day: 1, year: 1, phase: 'prep', weather: 'clear',
    cash: finance.baseCash + (stats.capital - 1) * finance.capitalStep - finance.machine - initialStock * unitCost,
    ingredients: { batter: initialStock, beans: initialStock, cream: 0 },
    schedule: { ...hours(stats.diligence), unitPrices: { ...fish.unitPrices } },
    totalRevenue: 0, totalSold: 0, history: [],
  };
}

export function buyIngredients(save: Save, ingredient: Ingredient): Save {
  return buyIngredientOrder(save, { batter: 0, beans: 0, cream: 0, [ingredient]: 1 });
}

export function ingredientOrderCost(save: Save, order: IngredientOrder) {
  const prices = ingredientPrices(save);
  return ingredientKeys.reduce((total, ingredient) => total + order[ingredient] * fish.purchaseLot * prices[ingredient], 0);
}

export function buyIngredientOrder(save: Save, order: IngredientOrder): Save {
  if (save.phase !== 'prep' || !ingredientKeys.every(ingredient =>
    Number.isSafeInteger(order[ingredient]) && order[ingredient] >= 0)) return save;
  const cost = ingredientOrderCost(save, order);
  if (!Number.isSafeInteger(cost) || cost === 0 || save.cash < cost) return save;
  const prices = ingredientPrices(save);
  const lots = stockLots(save);
  const ingredients = { ...save.ingredients };
  const ingredientLots = { ...lots };
  for (const ingredient of ingredientKeys) {
    const quantity = order[ingredient] * fish.purchaseLot;
    if (quantity === 0) continue;
    const usableThrough = save.day + fish.shelfLifeDays[ingredient] - 1;
    const batch = { quantity, value: quantity * prices[ingredient], usableThrough };
    const existing = lots[ingredient].at(-1);
    ingredientLots[ingredient] = existing?.usableThrough === usableThrough
      ? [...lots[ingredient].slice(0, -1), { ...batch, quantity: existing.quantity + quantity, value: existing.value + batch.value }]
      : [...lots[ingredient], batch];
    ingredients[ingredient] = (ingredients[ingredient] ?? 0) + quantity;
  }
  return {
    ...save, cash: save.cash - cost, ingredients, ingredientLots, ingredientValues: undefined,
  };
}

export const ingredientWeek = (day: number) => Math.floor((day - 1) / balance.ingredientMarket.daysPerWeek) + 1;
export const ingredientPrices = (save: Save) => save.marketPrices ?? fish.ingredients;

function stockLots(save: Save): IngredientLots {
  if (save.ingredientLots) return save.ingredientLots;
  const lots: IngredientLots = { batter: [], beans: [], cream: [] };
  for (const ingredient of ingredientKeys) {
    const quantity = save.ingredients[ingredient] ?? 0;
    if (quantity > 0) lots[ingredient].push({
      quantity, value: save.ingredientValues?.[ingredient] ?? quantity * fish.ingredients[ingredient],
      usableThrough: save.day + fish.shelfLifeDays[ingredient] - 1,
    });
  }
  return lots;
}

export function nearestExpiration(save: Save, ingredient: Ingredient) {
  return stockLots(save)[ingredient][0]?.usableThrough;
}

function forecastIngredientCost(lots: IngredientLots, ingredient: Ingredient, quantity: number) {
  let cost = 0;
  for (const lot of lots[ingredient]) {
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
  const allowed = hours(save.currentStats.diligence);
  if (save.phase !== 'prep' || ![open, close].every(Number.isInteger)
    || open < allowed.open || close > allowed.close || open >= close
    || !Number.isInteger(discount) || discount < 0 || discount > fish.mixedBundle.maxDiscount) return save;
  if (unitPrices ? ![unitPrices.beans, unitPrices.cream].every(value =>
    Number.isInteger(value) && value >= fish.minUnitPrice && value <= fish.maxUnitPrice)
    : price === undefined || !Number.isInteger(price) || price < 100 || price > fish.maxUnitPrice * fish.orderUnit) return save;
  const bundles = getBundles(schedule);
  if (!bundles.every(validBundle) || new Set(bundles.map(bundleKey)).size !== bundles.length) return save;
  return { ...save, schedule: { ...schedule } };
}

export function validBundle(bundle: Bundle) {
  const { beans, cream, pricePercent } = bundle;
  return [beans, cream, pricePercent].every(Number.isInteger) && beans > 0 && cream > 0
    && beans + cream <= fish.mixedBundle.maxPieces && pricePercent >= 1 && pricePercent <= 100;
}

export function getBundles(schedule: Schedule) {
  return schedule.bundles ?? (schedule.bundle ? [schedule.bundle] : []);
}

export function bundleKey(items: Record<Flavor, number>) {
  return `${items.beans}:${items.cream}`;
}

function shiftDuration({ open, close }: Schedule) {
  return (close - open) * 60 * clock.realMs / clock.gameMinutes;
}

export function currentWeather(save: Save) {
  return weather[save.weather ?? 'clear'];
}

function planVisits(save: Save) {
  const { looks, location, luck } = save.currentStats;
  const baseline = balance.character.base;
  const traffic = customer.arrivalBase + looks * customer.looksChance + location * customer.locationChance;
  const standardTraffic = customer.arrivalBase + baseline * (customer.looksChance + customer.locationChance);
  const demand = Math.min(customer.maxChance,
    traffic * bundleMarket(save).lift * (1 + (luck - baseline) * customer.luckDemand))
    / standardTraffic * currentWeather(save).demand;
  const msPerHour = 60 * clock.realMs / clock.gameMinutes;
  const { open, close } = save.schedule;
  return customer.timeBands.filter(band => band.from < close && band.to > open).map(band => {
    const from = Math.max(open, band.from);
    const to = Math.min(close, band.to);
    const hours = to - from;
    return { label: band.label, from, to, expected: hours * band.perHour * demand,
      startMs: (from - open) * msPerHour, spanMs: hours * msPerHour };
  });
}

export function getUnitPrices(schedule: Schedule) {
  if (schedule.unitPrices) return schedule.unitPrices;
  if (schedule.price === undefined) return fish.unitPrices;
  const unit = schedule.price / fish.orderUnit;
  return { beans: unit, cream: unit };
}

function orderSubtotal(schedule: Schedule, items: Record<Flavor, number>) {
  const prices = getUnitPrices(schedule);
  return items.beans * prices.beans + items.cream * prices.cream;
}

export function orderPrice(schedule: Schedule, order: { items: Record<Flavor, number> }) {
  const { items } = order;
  const bundles = getBundles(schedule);
  const orderBundle = bundles.find(bundle => bundleKey(bundle) === bundleKey(items));
  const rate = orderBundle?.pricePercent ??
    (bundles.length === 0 && items.beans > 0 && items.cream > 0 ? 100 - (schedule.mixedDiscount ?? 0) : 100);
  return Math.round(orderSubtotal(schedule, items) * rate / 100);
}

function bundleMarket(save: Save) {
  const creamOffered = (save.ingredients.cream ?? 0) >= fish.orderUnit;
  const beansOffered = !creamOffered || save.ingredients.beans >= fish.orderUnit;
  const { baseChance, discountSensitivity } = fish.mixedBundle;
  const mixedBase = beansOffered && creamOffered ? baseChance : 0;
  const pureCream = !creamOffered ? 0 : beansOffered ? fish.creamOrderChance : 1;
  const reference = { ...save.schedule, price: undefined, unitPrices: fish.unitPrices };
  const bundles = getBundles(save.schedule);
  const configured = bundles.filter(bundle => save.ingredients.beans >= bundle.beans && (save.ingredients.cream ?? 0) >= bundle.cream);
  const hasConfigured = configured.length > 0;
  const promotion = (discount: number) => Math.exp(discountSensitivity * discount / 100);
  const standardPromotion = bundles.length ? 1 : promotion(save.schedule.mixedDiscount ?? 0);
  const regularMixWeight = hasConfigured ? mixedBase / 4 : mixedBase / 2;
  const bundleWeight = hasConfigured ? (mixedBase || baseChance) / 2 / configured.length : 0;
  const pureWeight = 1 - (mixedBase || (hasConfigured ? baseChance / 2 : 0));
  const offers = [
    ...configured.map(bundle => ({ items: { beans: bundle.beans, cream: bundle.cream }, fixed: true,
      weight: bundleWeight * promotion(100 - bundle.pricePercent) })),
    { items: { beans: 2, cream: 1 }, fixed: false, weight: regularMixWeight * standardPromotion },
    { items: { beans: 1, cream: 2 }, fixed: false, weight: regularMixWeight * standardPromotion },
    { items: { beans: 3, cream: 0 }, fixed: false, weight: pureWeight * (1 - pureCream) },
    { items: { beans: 0, cream: 3 }, fixed: false, weight: pureWeight * pureCream },
  ].map(offer => {
    const priceRatio = orderSubtotal(save.schedule, offer.items) / orderSubtotal(reference, offer.items);
    return { ...offer, weight: offer.weight * Math.exp(-customer.priceSensitivity * (priceRatio - 1)) };
  }).filter(offer => offer.weight > 0);
  const lift = offers.reduce((sum, offer) => sum + offer.weight, 0);
  const averageUnits = customer.orderUnits.reduce((sum, units) => sum + units, 0) / customer.orderUnits.length;
  const average = (value: (offer: typeof offers[number]) => number) => offers.reduce(
    (sum, offer) => sum + value(offer) * (offer.fixed ? 1 : averageUnits) * offer.weight, 0) / lift;
  const averageQuantity = average(offer => offer.items.beans + offer.items.cream);
  return {
    lift, averageQuantity, creamShare: average(offer => offer.items.cream) / averageQuantity,
    meanBundlePrice: average(offer => orderPrice(save.schedule, offer)) * fish.orderUnit / averageQuantity,
    mixedChance: offers.reduce((sum, offer) => sum + (offer.items.beans && offer.items.cream ? offer.weight : 0), 0) / lift,
    offers: offers.map(({ items, fixed, weight }) => ({ items, fixed, chance: weight / lift })),
  };
}

export function forecastShift(save: Save) {
  const plan = planVisits(save);
  const periods = plan.map(({ label, from, to, expected }) => ({ label, from, to, count: Math.round(expected) }));
  const visitors = plan.reduce((total, period) => total + period.expected, 0);
  const batterUnits = Math.floor(save.ingredients.batter / fish.orderUnit);
  const { averageQuantity, creamShare, mixedChance, meanBundlePrice } = bundleMarket(save);
  const demandUnits = Math.round(visitors * averageQuantity * customer.forecastServiceShare / fish.orderUnit);
  const byFlavor = (quantity: number) => {
    const cream = Math.round(quantity * creamShare);
    return { beans: quantity - cream, cream };
  };
  let salesUnits = Math.min(demandUnits, batterUnits);
  let soldByFlavor = byFlavor(salesUnits * fish.orderUnit);
  while (soldByFlavor.beans > save.ingredients.beans || soldByFlavor.cream > (save.ingredients.cream ?? 0)) {
    salesUnits--;
    soldByFlavor = byFlavor(salesUnits * fish.orderUnit);
  }
  const revenue = Math.round(salesUnits * meanBundlePrice);
  const sold = salesUnits * fish.orderUnit;
  const lots = stockLots(save);
  const ingredients = Math.round(forecastIngredientCost(lots, 'batter', sold)
    + forecastIngredientCost(lots, 'beans', soldByFlavor.beans)
    + forecastIngredientCost(lots, 'cream', soldByFlavor.cream));
  return { periods, visitors: Math.round(visitors), sold, revenue,
    profit: revenue - ingredients - (save.expiredIngredients?.cost ?? 0) - finance.living,
    demandByFlavor: byFlavor(demandUnits * fish.orderUnit), soldByFlavor, mixedChance };
}

export function startShift(save: Save, random = Math.random): Shift {
  const arrivals: number[] = [];
  const duration = shiftDuration(save.schedule);
  const { offers, mixedChance } = bundleMarket(save);
  const bundles = getBundles(save.schedule);
  const singleBundle = bundles.length === 1 ? bundles[0] : undefined;
  const visitWindowMs = customer.visitWindowMinutes * clock.realMs / clock.gameMinutes;
  for (const period of planVisits(save)) {
    if (period.spanMs <= 0) continue;
    const windows = Math.ceil(period.spanMs / visitWindowMs);
    const windowMs = period.spanMs / windows;
    const chance = period.expected / windows;
    for (let index = 0; index < windows; index++) {
      if (random() < chance) {
        const offset = 0.25 + random() * 0.5;
        arrivals.push(period.startMs + (index + offset) * windowMs);
      }
    }
  }
  const returnVisits: Shift['returnVisits'] = {};
  const previous = save.history.at(-1);
  if (previous?.day === save.day - 1 && previous.year === save.year) {
    const { chance, dailyLimit, fromProgress, untilProgress } = customer.returnVisit;
    const candidates = (previous.returnCandidates ?? []).filter(() => random() < chance).slice(0, dailyLimit);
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
    elapsed: 0, duration,
    cash: save.cash, ingredients: { ...save.ingredients }, ingredientLots: stockLots(save),
    slots: Array.from({ length: fish.slotCount }, empty),
    food: { beans: [], cream: [] }, orderOffers: offers,
    ...(mixedChance > 0 ? { mixedSales: { bundles: 0, revenue: 0, discount: 0,
      rate: singleBundle ? 100 - singleBundle.pricePercent : save.schedule.mixedDiscount ?? 0,
      ...(singleBundle ? { bundle: singleBundle } : {}),
      ...(bundles.length > 1 ? { byBundle: bundles.map(bundle => ({ bundle, bundles: 0, revenue: 0, discount: 0 })) } : {}) } } : {}),
    customers: [], arrivals, nextArrivalIndex: 0, returnVisits, returnCandidates: [],
    stats: { revenue: 0, sold: 0, ingredientCost: 0, burnt: 0, poorQuality: 0,
      visits: 0, buyers: 0, lost: 0, satisfactionTotal: 0 },
  };
}

export function cookTiming(skill: number) {
  const ready = Math.max(fish.minimumSideMs, fish.sideMs - (skill - 1) * fish.speedPerStat);
  const ideal = ready + fish.graceMs + (skill - 1) * fish.gracePerStat;
  return { ready, ideal, burn: ideal + fish.burnAfterGraceMs };
}

export function slotStatus(slot: Slot, elapsed: number, skill: number) {
  if (slot.phase !== 'cook' && slot.phase !== 'flipped') return slot.phase;
  const { ready, burn } = cookTiming(skill);
  if (elapsed >= slot.since + burn) return 'burnt';
  if (elapsed < slot.since + ready) return slot.phase;
  return slot.phase === 'cook' ? 'turn' : 'ready';
}

function productQuality(slot: { since: number; quality: number }, elapsed: number, skill: number, early = false) {
  const late = Math.max(0, elapsed - slot.since - cookTiming(skill).ideal);
  const penalty = early ? fish.earlyTapQualityPenalty : late / 1000 * fish.delayPenaltyPerSecond;
  return Math.max(0, slot.quality - penalty);
}

export function operateSlot(save: Save, shift: Shift, index: number, ingredient: Ingredient = 'batter'): Shift {
  const slot = shift.slots[index];
  if (!slot || shift.elapsed >= shift.duration) return shift;
  const skill = save.currentStats.cooking;
  const status = slotStatus(slot, shift.elapsed, skill);
  const replace = (next: Slot, change: Partial<Shift> = {}): Shift => ({
    ...shift, ...change, slots: shift.slots.map((value, i) => i === index ? next : value),
  });
  const useIngredient = (ingredient: Ingredient): Partial<Shift> => {
    const [oldest, ...remaining] = shift.ingredientLots[ingredient];
    const cost = oldest ? Math.round(oldest.value / oldest.quantity) : fish.ingredients[ingredient];
    const lots = oldest && oldest.quantity > 1
      ? [{ ...oldest, quantity: oldest.quantity - 1, value: oldest.value - cost }, ...remaining] : remaining;
    return {
      stats: { ...shift.stats, ingredientCost: shift.stats.ingredientCost + cost },
      ingredients: { ...shift.ingredients, [ingredient]: (shift.ingredients[ingredient] ?? 0) - 1 },
      ingredientLots: { ...shift.ingredientLots, [ingredient]: lots },
    };
  };
  if (slot.phase === 'empty' && ingredient === 'batter' && shift.ingredients.batter > 0) {
    return replace({ phase: 'batter' }, useIngredient('batter'));
  }
  if (slot.phase === 'batter' && ingredient !== 'batter') {
    const filling = shift.ingredients[ingredient] ?? 0;
    if (filling <= 0) return shift;
    return replace({ phase: 'filled', flavor: ingredient }, useIngredient(ingredient));
  }
  if (slot.phase === 'filled' && ingredient === 'batter') return replace({ phase: 'cook', flavor: slot.flavor,
    since: shift.elapsed, quality: fish.initialQuality + skill * fish.qualityPerStat });
  if (status === 'burnt') return replace(empty(), { stats: { ...shift.stats, burnt: shift.stats.burnt + 1 } });
  if (slot.phase === 'cook' || slot.phase === 'flipped') {
    const early = status === slot.phase;
    const quality = productQuality(slot, shift.elapsed, skill, early);
    const until = shift.elapsed + fish.feedbackMs;
    const feedback = early ? { kind: 'early' as const, until } : undefined;
    if (slot.phase === 'cook') return replace({ ...slot, phase: 'flipped', since: shift.elapsed, quality, feedback });
    if (quality < fish.minimumSaleQuality) {
      return replace({ phase: 'empty', feedback: { kind: 'poorQuality', until } },
        { stats: { ...shift.stats, poorQuality: shift.stats.poorQuality + 1 } });
    }
    return replace({ phase: 'empty', feedback }, { food: { ...shift.food,
      [slot.flavor]: [...shift.food[slot.flavor], quality] } });
  }
  return shift;
}

export function tick(save: Save, shift: Shift, delta: number, random = Math.random): Shift {
  if (!Number.isFinite(delta) || delta <= 0 || shift.elapsed >= shift.duration) return shift;
  const elapsed = Math.min(shift.duration, shift.elapsed + delta);
  const stats = { ...shift.stats };
  let customers = [...shift.customers];
  let nextArrivalIndex = shift.nextArrivalIndex;
  const { personality } = save.currentStats;
  const expire = (time: number) => {
    const active = customers.filter(entry => entry.deadline > time);
    stats.lost += customers.length - active.length;
    customers = active;
  };
  for (const arrival of shift.arrivals.slice(nextArrivalIndex)) {
    if (arrival > elapsed) break;
    expire(arrival);
    if (customers.length < customer.queueLimit) {
      const returnType = shift.returnVisits[arrival];
      const type = returnType === undefined
        ? customer.types[Math.floor(random() * customer.types.length)]!
        : customer.types.find(entry => entry.id === returnType)!;
      let draw = shift.orderOffers.length > 1 ? random() : 0;
      const offer = shift.orderOffers.find(option => (draw -= option.chance) < 0) ?? shift.orderOffers.at(-1)!;
      const units = offer.fixed ? 1 : customer.orderUnits[Math.floor(random() * customer.orderUnits.length)]!;
      const items = { beans: offer.items.beans * units, cream: offer.items.cream * units };
      const quantity = items.beans + items.cream;
      customers.push({
        id: ++stats.visits, type: type.id, arrival, name: type.name, quantity, items,
        deadline: arrival + customer.patienceMs + personality * customer.personalityPatienceMs + type.patience,
        satisfaction: customer.maximumSatisfaction, returning: returnType !== undefined,
      });
    }
    nextArrivalIndex++;
  }
  expire(elapsed);
  return { ...shift, elapsed, nextArrivalIndex, customers, stats };
}

export function sell(save: Save, shift: Shift, id: number): Shift {
  const entry = shift.customers.find(item => item.id === id);
  if (!entry || shift.elapsed >= entry.deadline || shift.elapsed >= shift.duration) return shift;
  const { beans, cream } = entry.items;
  if (shift.food.beans.length < beans || shift.food.cream.length < cream) return shift;
  const payment = orderPrice(save.schedule, entry);
  let mixedSales = shift.mixedSales;
  const configured = getBundles(save.schedule);
  const key = bundleKey(entry.items);
  const isDeal = configured.some(bundle => bundleKey(bundle) === key);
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
  const soldFood = [...shift.food.beans.slice(0, beans), ...shift.food.cream.slice(0, cream)];
  const quality = soldFood.reduce((sum, value) => sum + value, 0) / entry.quantity;
  const waitRatio = (shift.elapsed - entry.arrival) / (entry.deadline - entry.arrival);
  const satisfaction = Math.round(Math.max(customer.minimumSatisfaction, Math.min(entry.satisfaction,
    quality + (save.currentStats.personality - balance.character.base) * customer.personalityBonus - waitRatio * customer.waitPenalty)));
  return {
    ...shift, mixedSales, cash: shift.cash + payment, food: { beans: shift.food.beans.slice(beans), cream: shift.food.cream.slice(cream) },
    returnCandidates: satisfaction >= customer.returnVisit.minimumSatisfaction
      ? [...shift.returnCandidates, entry.type] : shift.returnCandidates,
    customers: shift.customers.filter(item => item.id !== id), stats: {
      ...shift.stats, buyers: shift.stats.buyers + 1, sold: shift.stats.sold + entry.quantity,
      revenue: shift.stats.revenue + payment, satisfactionTotal: shift.stats.satisfactionTotal + satisfaction,
    },
  };
}

export function settle(save: Save, shift: Shift): Save {
  if (save.phase !== 'prep') return save;
  const { burnt, poorQuality, ...shiftStats } = shift.stats;
  const wasteBreakdown = { burnt, poorQuality, unsold: shift.food.beans.length + shift.food.cream.length, unfinished: 0 };
  for (const slot of shift.slots) {
    const status = slotStatus(slot, shift.elapsed, save.currentStats.cooking);
    if (status === 'burnt') wasteBreakdown.burnt++;
    else if (status === 'ready' && 'quality' in slot) {
      if (productQuality(slot, shift.elapsed, save.currentStats.cooking) < fish.minimumSaleQuality) wasteBreakdown.poorQuality++;
      else wasteBreakdown.unsold++;
    }
    else if (status !== 'empty') wasteBreakdown.unfinished++;
  }
  const stats = {
    ...shiftStats, lost: shiftStats.lost + shift.customers.length,
    waste: wasteBreakdown.burnt + wasteBreakdown.poorQuality + wasteBreakdown.unsold + wasteBreakdown.unfinished,
  };
  const cash = shift.cash - finance.living;
  const expiredIngredientCost = save.expiredIngredients?.cost ?? 0;
  const result = {
    ...stats, day: save.day, year: save.year, living: finance.living, cash, wasteBreakdown,
    returnCandidates: shift.returnCandidates,
    mixedSales: shift.mixedSales,
    expiredIngredientCost,
    satisfaction: stats.buyers ? Math.round(stats.satisfactionTotal / stats.buyers) : 0,
    profit: stats.revenue - stats.ingredientCost - expiredIngredientCost - finance.living,
  };
  return { ...save, cash, ingredients: shift.ingredients, ingredientLots: shift.ingredientLots, ingredientValues: undefined, phase: 'settlement',
    history: [...save.history, result], totalRevenue: save.totalRevenue + stats.revenue,
    totalSold: save.totalSold + stats.sold };
}

export function nextDay(save: Save, random = Math.random): Save {
  if (save.phase !== 'settlement') return save;
  const roll = random();
  const nextWeather = roll < weather.clear.chance ? 'clear'
    : roll < weather.clear.chance + weather.lightSnow.chance ? 'lightSnow' : 'blizzard';
  const day = save.day + 1;
  const inventory = stockLots(save);
  const ingredientLots: IngredientLots = { batter: [], beans: [], cream: [] };
  const expiredIngredients = { quantities: { batter: 0, beans: 0, cream: 0 }, cost: 0 };
  const ingredients = { ...expiredIngredients.quantities };
  for (const ingredient of ingredientKeys) {
    for (const lot of inventory[ingredient]) {
      if (lot.usableThrough >= day) {
        ingredientLots[ingredient].push(lot);
        ingredients[ingredient] += lot.quantity;
      } else {
        expiredIngredients.quantities[ingredient] += lot.quantity;
        expiredIngredients.cost += lot.value;
      }
    }
  }
  const next: Save = {
    ...save, day, phase: 'prep', weather: nextWeather, ingredients, ingredientLots, ingredientValues: undefined,
    expiredIngredients: expiredIngredients.cost > 0 ? expiredIngredients : undefined,
  };
  if (ingredientWeek(day) === ingredientWeek(save.day)) return next;
  const prices = ingredientPrices(save);
  const marketPrices = Object.fromEntries(ingredientKeys.map(ingredient => {
    const options = balance.ingredientMarket.pricePercents
      .map(percent => Math.round(fish.ingredients[ingredient] * percent / 100))
      .filter(price => price !== prices[ingredient]);
    return [ingredient, options[Math.floor(random() * options.length)]!];
  })) as Record<Ingredient, number>;
  return { ...next, marketPrices, previousMarketPrices: prices };
}
