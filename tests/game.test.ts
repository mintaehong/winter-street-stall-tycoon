import { movedBeyondTap, orderAction, canSell, saleTarget, serviceLayout, shelfLayout, stockFor } from '../src/features/serviceLayout';
import { annualDisplay } from '../src/features/annualDisplay';
import { settingsLayout, sliderGeometry } from '../src/features/settingsLayout';
import { actionBounds } from '../src/components/forecastLayout';
import { forecastShortages, gaugeRatio, tone as forecastTone } from '../src/features/forecastDisplay';
import { flavorLayout, silhouettes } from '../src/components/flavorLayout';
import { statChanges } from '../src/engine/statChanges';
import { foodIds } from '../src/config/foods';
import { canSelectFood, checkFoodProgress } from '../src/engine/foods';
import { allocationDisplay, capitalBands, staminaBands } from '../src/features/statDisplay';
import { abilityMetrics, detailMetrics, detailSeconds, percentChange, primaryEffectPreview } from '../src/features/abilityEffects';
import { growthFactors, growthProbability, rollGrowth } from '../src/engine/naturalGrowth';
import { preservationTargets, itemDaysLeft, buyItem, claimAttendance, crisisReward, finish, offer, prepareSupport, purchase, shortages, useItem } from '../src/engine/items';
import { readNews, restoreNews } from '../src/engine/news';
import { cardEffect, inbox, occurrence, postText, shortcut, tone } from '../src/features/phoneNews';
import { newsText } from '../src/features/newsText';
import { events } from '../src/config/events';
import { prepareEvents } from '../src/engine/events';
import { staffStatus } from '../src/features/staffStatus';
import { assignStaff, staffLimit, wage } from '../src/engine/staff';
import { prepStatus, shortageMessage } from '../src/features/prepStatus';
import { forecastPeak, forecastRemark } from '../src/engine/forecastRemark';
import { baseRemark, currentRemark, remarkText } from '../src/engine/ownerRemark';
import type { Result } from '../src/types/game';

import { initialFame, influx, qualityCredit, scoreDay, stageAt } from '../src/engine/fame';
import { stalls } from '../src/config/stalls';

import { report, comparison } from '../src/engine/report';
import { completedDays, totalOperatingDays, winterDate } from '../src/engine/calendar';
import { decodeGame, encodeGame } from '../src/stores/checkpoint';
import { expansionPreview, dailyExpenses, equipmentQuote, installGrill, expandStall } from '../src/engine/economy';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { balance, defaultInitialLimits, defaultStats, growthCaps, statKeys, unitCost, type Flavor } from '../src/config/balance';
import { awardInitialLimits, hours, initialQuality, locationTraffic, newVisitorMultiplier, returnChance, satisfactionBonus, startingCapital, randomStats, remaining } from '../src/engine/character';
import { collectionIds, isHiddenRecipe, plannedTitles, productRecipes, titleTargets } from '../src/config/progression';
import { recordRecipe, careerState, collectTitles, completeRecipeEvent, equipTitle, defaultMetrics, pendingMastery, masteryProgress, operatingHours,
  purchaseRecipe, recipeState, selectRecipes, sellingLimit, menuIssue, editMenuSlot } from '../src/engine/progression';
import { closePromotion, canPromoteBundle, todayPromotion } from '../src/engine/bundlePromotion';
import { bundlePauseReason, bundleChoicePreview, missingBundleIngredients, bundleCapacity, storage, bundleOrderWeight, buyIngredientOrder, buyIngredients, cookTiming, currentWeather, estimateBundleCost, forecastShift, ingredientPrices, ingredientWeek, newGame, nextDay, nextYear, operateSlot, orderPrice, sell, setSchedule, settle, shiftDuration, slotStatus, startShift, tick } from '../src/engine/game';
import type { Save, Shift } from '../src/types/game';

const recipeIds = productRecipes('fish');
const character = { owner: '하늘', shop: '눈꽃 골목', stats: defaultStats };
const makeSave = (): Save => {
  const save = newGame(character)!;
  return { ...save, schedule: { open: save.schedule.open, close: save.schedule.close, price: 2000 } };
};
test('stall approvals are sequential and independent of winter, including the last prep', () => {
  for (const day of [1, 61, 121, 181, 300]) {
    const year = Math.ceil(day / 60);
    let save: Save = { ...makeSave(), cash: 1_550_000, day, year };
    assert.equal(save.stallLevel, 1);
    assert.equal(expandStall(save, 1, 3), save);
    for (const phase of ['settlement', 'yearComplete', 'runComplete'] as const) {
      const closed = { ...save, phase };
      assert.equal(expandStall(closed, 1, 2), closed);
    }
    for (const [from, to, upkeep, cost] of [[1,2,7000,150000], [2,3,9000,250000],
      [3,4,12000,450000], [4,5,16000,700000]] as const) {
      save = expandStall(save, from, to);
      assert.equal(expandStall(save, from, to), save);
      assert.equal(save.stallLevel, to);
      assert.equal(save.expansions.at(-1)?.cost, cost);
      assert.equal(save.expansions.at(-1)?.runId, save.runId);
      assert.equal(dailyExpenses(save).total, upkeep + [5000,8000,12000,18000,25000][year - 1]!);
      assert.equal(dailyExpenses({ ...save, equippedTitle: 'recovery' }).upkeep, upkeep);
      assert.deepEqual(forecastShift(save).expenses, dailyExpenses(save));
    }
    assert.equal(expandStall(save, 5, 5), save);
    assert.equal(save.cash, 0);
    assert.equal(new Set(save.expansions.map(e => e.id)).size, 4);
  }
  const short = { ...makeSave(), cash: 149999 };
  assert.equal(expandStall(short, 1, 2), short);
  const exact = expandStall({ ...short, cash: 150000 }, 1, 2);
  assert.equal(exact.cash, 0);
  const failed = settle(exact, startShift(exact));
  assert.equal(failed.endReason, 'bankrupt');
  assert.equal(failed.history[0]?.payment?.unpaid, 12000);
  assert.equal(report(failed).totalInvestment, 150000);
  assert.equal(expandStall(failed, 2, 3), failed);
});

test('closed ledgers separate same-day investments and preserve actual expenses across winters', () => {
  let save: Save = { ...makeSave(), cash: 20_000_000 };
  for (let day = 1; day <= 300; day++) {
    if (day === 60) save = expandStall(purchaseRecipe(expandStall(save, 1, 2), 'chocolate'), 2, 3);
    if (day === 61) save = expandStall(save, 3, 4);
    save = settle(save, startShift(save));
    if (day === 60) {
      const row = save.history.at(-1)!;
      assert.equal(row.cashFlow?.change, -444000);
      assert.equal(row.profit, -14000);
      assert.equal(report(save, 1).investment, 30000);
      assert.equal(report(save, 1).totalInvestment, 430000);
    }
    if (day < 300) save = day % 60 ? nextDay(save) : nextYear(save);
  }
  assert.equal(save.endReason, 'survived');
  assert.equal(report(save, 1).endLevel, 3);
  assert.equal(report(save, 2).startLevel, 3);
  assert.equal(report(save, 2).expansion, 450000);
  assert.equal(report(save, 5).endLevel, 4);
  assert.equal(report(save).expansion, 850000);
  assert.equal(report(save).totalInvestment, 880000);
  assert.equal(expandStall(save, 4, 5), save);
});

test('schema 3 legacy shift keeps inventory and does not invent expansion records', () => {
  const save = makeSave();
  const payload = JSON.parse(encodeGame(save, {}, startShift(save)));
  delete payload.save.stallLevel;
  delete payload.save.expansions;
  const restored = decodeGame(JSON.stringify(payload));
  assert.deepEqual(restored.shift, payload.shift);
  assert.deepEqual(restored.save, JSON.parse(JSON.stringify(save)));
});

const random = () => 0;
function cook(save: Save, shift: Shift, count: number, flavor: Flavor = 'beans') {
  for (let i = 0; i < count; i++) {
    for (const ingredient of ['batter', flavor, 'batter'] as const) shift = operateSlot(save, shift, i, ingredient);
  }
  for (let side = 0; side < 2; side++) {
    shift = tick(save, shift, cookTiming(save.currentStats.cooking).ready, random);
    for (let i = 0; i < count; i++) shift = operateSlot(save, shift, i);
  }
  return shift;
}

test('nine recipes share purchase, mastery and event rules without unlocking the active menu', () => {
  const initial = { ...makeSave(), cash: 250000 };
  assert.equal(recipeIds.length, 9);
  assert.deepEqual(recipeState(initial).unlocked, ['beans', 'cream']);
  const { recipes: oldRecipes, career: oldCareer, productId: oldProductId, ...legacy } = initial;
  assert.deepEqual(recipeState(legacy).active, ['beans', 'cream']);
  assert.deepEqual(careerState(legacy).initialStats, legacy.character.stats);
  assert.equal(buyIngredients(initial, 'chocolate'), initial);
  assert.equal(purchaseRecipe({ ...initial, cash: 29999 }, 'chocolate').recipes?.unlocked.includes('chocolate'), false);
  let save = initial;
  for (const [id, cost] of [['chocolate', 30000], ['cheese', 60000], ['pizza', 100000]] as const) {
    const bought = purchaseRecipe(save, id);
    assert.equal(save.cash - bought.cash, cost);
    assert.equal(purchaseRecipe(bought, id), bought);
    assert.equal(buyIngredients(bought, id).ingredients[id], 50);
    save = bought;
  }
  assert.deepEqual(recipeState(save).active, ['beans', 'cream']);
  assert.deepEqual(selectRecipes(save, ['beans', 'chocolate', 'cheese']).recipes?.active, ['beans', 'chocolate', 'cheese']);
  assert.equal(selectRecipes(save, ['beans', 'chocolate', 'cheese', 'pizza']), save);
  assert.equal(selectRecipes(save, ['dubai']), save);
  assert.equal(completeRecipeEvent(save, { id: 'grandmotherRecipe', affinity: 79 }), save);
  assert.equal(completeRecipeEvent(save, { id: 'chocolateTrend', qualified: false }), save);
  for (const event of [{ id: 'grandmotherRecipe', affinity: 80 }, { id: 'chocolateTrend', qualified: true }] as const) {
    save = completeRecipeEvent(save, event);
    assert.equal(completeRecipeEvent(save, event), save);
  }
  assert.ok(recipeState(save).unlocked.includes('injeolmi'));
  assert.ok(recipeState(save).unlocked.includes('dubai'));
  const near = { ...save, totalSold: 299, career: { ...careerState(save), bestMade: 199 } };
  const shift = cook(near, startShift(near, random), 1);
  assert.equal(masteryProgress(near, 'best', shift), 200);
  const closed = settle(near, { ...shift, stats: { ...shift.stats, sold: 1 } });
  assert.equal(closed.totalSold, 300);
  assert.deepEqual(closed.history.at(-1)?.unlockedRecipes, ['sweetPotato', 'creamCheese']);
  const restored: Save = JSON.parse(JSON.stringify(nextDay(closed, random)));
  assert.equal(recipeState(restored).unlocked.length, 9);
  assert.equal(masteryProgress(restored, 'best'), 200);
});

test('every new recipe can be stocked, cooked, ordered and sold through the shared shift', () => {
  let unlocked = { ...makeSave(), cash: 999999, totalSold: 300, career: { ...careerState(makeSave()), bestMade: 200 } };
  for (const id of ['chocolate', 'cheese', 'pizza'] as const) unlocked = { ...unlocked, ...purchaseRecipe(unlocked, id) };
  unlocked = { ...unlocked, ...completeRecipeEvent(unlocked, { id: 'grandmotherRecipe', affinity: 80 }) };
  unlocked = { ...unlocked, ...completeRecipeEvent(unlocked, { id: 'chocolateTrend', qualified: true }) };
  unlocked = { ...unlocked, ...nextDay(settle(unlocked, startShift(unlocked, random)), random) };
  for (const id of recipeIds.filter(id => id !== 'beans' && id !== 'cream')) {
    const save = buyIngredients(selectRecipes(unlocked, [id]), id);
    const inactive = selectRecipes(save, ['beans']);
    assert.equal(inactive.ingredients[id], save.ingredients[id]);
    const batter = operateSlot(inactive, startShift(inactive, random), 0, 'batter');
    assert.equal(operateSlot(inactive, batter, 0, id), batter);
    const raw = startShift(save, random);
    const ordered = tick(save, raw, raw.arrivals[0]!, random);
    const order = ordered.customers[0]!;
    assert.equal(order.items[id], 3);
    assert.equal(sell(save, ordered, order.id), ordered);
    const done = cook(save, ordered, 3, id);
    const paid = sell(save, done, order.id);
    assert.equal(paid.stats.soldByFlavor?.[id], 3);
    assert.equal(paid.stats.revenueByFlavor?.[id], orderPrice(save.schedule, order));
    assert.equal(paid.ingredients[id], 47);
    assert.equal(paid.food[id]?.length, 0);
    assert.equal(sell(save, paid, order.id), paid);
    assert.equal(settle(save, paid).recipes?.metrics[id]?.made, 3);
  }
  const bundle = { beans: 1, cream: 0, chocolate: 2, pricePercent: 90 };
  let paired = selectRecipes(unlocked, ['beans', 'chocolate']);
  paired = setSchedule(paired, { ...paired.schedule, bundles: [bundle], unitPrices: { beans: 1000, cream: 800, chocolate: 1500 } });
  assert.equal(orderPrice(paired.schedule, { items: bundle }), 3600);
  const offered = startShift(paired, random);
  assert.ok(offered.orderOffers.some(row => row.fixed && row.items.chocolate === 2));
  const arrival = tick(paired, offered, offered.arrivals[0]!, random);
  const order = arrival.customers[0]!;
  const paid = sell(paired, { ...arrival, food: { beans: [90], cream: [], chocolate: [90, 90] } }, order.id);
  assert.equal(paid.mixedSales?.discount, 400);
  assert.deepEqual(paid.stats.revenueByFlavor, { beans: 900, cream: 0, chocolate: 2700 });
  assert.ok(!startShift(selectRecipes(paired, ['cream']), random).orderOffers.some(row => row.fixed));
  assert.deepEqual(selectRecipes(paired, ['cream']).schedule.bundles, [bundle]);
});

test('ART-002.15 includes the basic and hidden titles and omits planned entries', () => {
  assert.ok(collectionIds.includes('firstSale'));
  assert.ok(collectionIds.includes('wordOfMouth'));
  assert.ok(plannedTitles.every(id => !collectionIds.includes(id)));
  assert.equal(new Set(collectionIds).size, collectionIds.length);
});

test('title collection survives a fresh character and one equipped effect is applied without stacking', () => {
  const base = makeSave();
  const winter = { ...base, weather: 'blizzard' as const, cash: titleTargets.recoveredCash + balance.finance.living + balance.finance.upkeep[0],
    currentStats: { ...base.currentStats, cooking: 10 },
    career: { ...careerState(base), initialStats: { ...base.character.stats, cooking: 1, capital: 1 },
      maxDays: 29, failures: 99, hadLowCash: true } };
  const shift = startShift(winter, random);
  const completed = settle(winter, { ...shift, elapsed: shift.duration,
    stats: { ...shift.stats, burnt: 1, sold: 3, revenue: titleTargets.snowRevenue } });
  const award = collectTitles({}, completed, '2026-12-10T00:00:00.000Z');
  assert.equal(award.collection.noSleep, undefined);
  award.collection.noSleep = { date: 'legacy', year: 1, day: 1 };
  for (const id of ['firstSale', 'goldenHands', 'failure', 'snowSeller', 'recovery'] as const) assert.ok(award.collection[id], id);
  assert.deepEqual(collectTitles(award.collection, completed, '2026-12-11').found, []);
  const fresh = makeSave();
  assert.deepEqual(recipeState(fresh).unlocked, ['beans', 'cream']);
  const recovery = equipTitle(fresh, award.collection, 'recovery');
  assert.equal(settle(recovery, startShift(recovery, random)).history.at(-1)?.living, 4500);
  const guarded = equipTitle(recovery, award.collection, 'noSleep');
  assert.equal(operatingHours(guarded).open, operatingHours(base).open);
  assert.equal(settle(guarded, startShift(guarded, random)).history.at(-1)?.living, 5000);
  assert.equal(equipTitle(guarded, award.collection, 'noSleep'), guarded);
  const rich = { ...winter, cash: titleTargets.assets };
  const richAwards = collectTitles(award.collection, rich, '2026-12-10');
  const discount = equipTitle(fresh, richAwards.collection, 'comebackCapital');
  assert.equal(discount.cash - buyIngredients(discount, 'batter').cash, 4750);
  assert.equal(fresh.cash - buyIngredients(fresh, 'batter').cash, 5000);
  assert.ok(Math.abs((cookTiming(5, 0.15).ideal - cookTiming(5, 0.15).ready) /
    (cookTiming(5).ideal - cookTiming(5).ready) - 1.15) < 1e-12);
  const storm = { ...fresh, weather: 'blizzard' as const };
  assert.ok(forecastShift(equipTitle(storm, award.collection, 'snowSeller')).visitors >= forecastShift(storm).visitors);
  const failure = equipTitle(fresh, award.collection, 'failure');
  let working = startShift(failure, random);
  working = operateSlot(failure, working, 0, 'batter');
  working = operateSlot(failure, working, 0, 'beans');
  working = operateSlot(failure, working, 0, 'batter');
  working = { ...working, elapsed: cookTiming(failure.currentStats.cooking).burn };
  const refunded = operateSlot(failure, working, 0, 'batter');
  assert.equal(refunded.cash - working.cash, 40);
  assert.equal(settle(failure, refunded).cash, refunded.cash - 10000);
});

test('ability allocation, names, opening hours and initial purchase', () => {
  for (let i = 0; i < 30; i++) {
    const stats = randomStats();
    assert.equal(remaining(stats), 0);
    assert.ok(statKeys.every(key => stats[key] >= 1 && stats[key] <= 10));
  }
  assert.equal(newGame({ ...character, owner: '   ' }), null);
  assert.equal(newGame({ ...character, stats: { ...defaultStats, looks: 4 } }), null);
  assert.deepEqual(hours(1), hours(5));
  assert.deepEqual(hours(5), { open: 10, close: 21 });
  assert.deepEqual(hours(10), hours(5));
  const save = makeSave();
  assert.equal(save.cash, 125_200);
  assert.equal(startShift(save).duration, 330_000);
  const longer = newGame({ ...character, stats: { ...defaultStats, stamina: 10, capital: 1, looks: 4 } })!;
  assert.equal(startShift(longer).duration, 330_000);
});

test('stock purchase and schedule changes respect independent limits', () => {
  const save = makeSave();
  const batter = buyIngredients(save, 'batter');
  assert.equal(batter.ingredients.beans, save.ingredients.beans);
  const bought = buyIngredients(batter, 'beans');
  assert.equal(bought.cash, save.cash - unitCost * balance.fish.purchaseLot);
  assert.equal(bought.ingredients.beans, save.ingredients.beans + balance.fish.purchaseLot);
  assert.equal(bought.ingredients.batter, save.ingredients.batter + balance.fish.purchaseLot);
  const broke = { ...save, cash: -1 };
  assert.equal(buyIngredients(broke, 'beans'), broke);
  assert.equal(setSchedule(save, { open: 7, close: 21, price: 2000 }), save);
  assert.equal(setSchedule(save, { open: 10, close: 10, price: 2000 }), save);
  assert.equal(setSchedule(save, { open: 10, close: 21, price: -1 }), save);
  assert.equal(setSchedule(save, { open: 11, close: 20, price: 2500 }).schedule.price, 2500);
});

test('price affects real visits and the forecast respects time and ingredients', () => {
  const save = makeSave();
  const cheap = setSchedule(save, { ...save.schedule, price: 1_700 });
  const expensive = setSchedule(save, { ...save.schedule, price: 3_000 });
  const shift = startShift(save, () => 0.2);
  const first = shift.arrivals[0]!;
  const earliest = startShift(save, random).arrivals[0]!;
  assert.ok(earliest > 0 && earliest < 3_000);
  assert.equal(tick(save, shift, first - 1, random).stats.visits, 0);
  assert.equal(tick(save, shift, first, () => 0.99).stats.visits, 1);
  const forecast = forecastShift(save);
  assert.notDeepEqual(shift.arrivals, startShift(save, () => 0.35).arrivals);
  assert.notEqual(shift.arrivals[0], startShift(save, () => 0.35).arrivals[0]);
  assert.ok(startShift(cheap, () => 0.35).arrivals.length > startShift(expensive, () => 0.35).arrivals.length);
  let state = 42;
  const seeded = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const samples = Array.from({ length: 250 }, () => startShift(save, seeded).arrivals.length);
  const average = samples.reduce((sum, count) => sum + count, 0) / samples.length;
  assert.ok(new Set(samples).size > 4);
  assert.ok(Math.abs(average - forecast.visitors) < 1);
  const early = forecastShift(setSchedule(save, { ...save.schedule, open: 14, close: 17 }));
  const late = forecastShift(setSchedule(save, { ...save.schedule, open: 17, close: 20 }));
  assert.ok(late.visitors > early.visitors);
  assert.ok(forecastShift(cheap).visitors > forecastShift(save).visitors);
  assert.ok(forecastShift(save).visitors > forecastShift(expensive).visitors);
  assert.ok(forecastShift({ ...save, schedule: { ...save.schedule, close: 15 } }).visitors < forecastShift(save).visitors);
  assert.deepEqual(forecastShift({ ...save, ingredients: { batter: 5, beans: 4 } }), {
    periods: forecast.periods, visitors: forecast.visitors, sold: 3, revenue: 2_000, profit: -8_600,
    operatingProfit: 1400, expenses: dailyExpenses(save), closingCash: save.cash - 8000, expectedUnpaid: 0,
    demandByFlavor: forecast.demandByFlavor, soldByFlavor: { beans: 3, cream: 0 }, mixedChance: 0,
    bundleChance: 0, individualChance: 1, discount: 0, ingredientCost: 600,
  });
  assert.equal(forecastShift({ ...save, ingredients: { batter: 24, beans: 0 } }).revenue, 0);
});

test('six slots, early taps, ingredient depletion, delay and burning', () => {
  const save = makeSave();
  let shift = startShift(save);
  assert.equal(shift.slots.length, 6);
  assert.ok(cookTiming(10).ready < cookTiming(1).ready);
  assert.ok(cookTiming(10).ideal - cookTiming(10).ready > cookTiming(1).ideal - cookTiming(1).ready);
  for (const ingredient of ['batter', 'beans', 'batter'] as const) shift = operateSlot(save, shift, 0, ingredient);
  const timing = cookTiming(save.currentStats.cooking);
  assert.deepEqual(timing, { ready: 3040, ideal: 5640, burn: 9640 });
  assert.equal(slotStatus(shift.slots[0]!, timing.ready - 1, save.currentStats.cooking), 'cook');
  assert.equal(slotStatus(shift.slots[0]!, timing.ready, save.currentStats.cooking), 'turn');
  const early = operateSlot(save, shift, 0);
  assert.equal(early.slots[0]!.phase, 'flipped');
  assert.equal(slotStatus(early.slots[0]!, timing.ready, save.currentStats.cooking), 'ready');
  const earlyPickup = operateSlot(save, early, 0);
  assert.equal(earlyPickup.slots[0]!.phase, 'empty');
  assert.equal(earlyPickup.food.beans.length, 0);
  assert.equal(earlyPickup.stats.poorQuality, 1);
  assert.equal(earlyPickup.slots[0]!.feedback?.kind, 'poorQuality');
  const threshold: Shift = { ...early, elapsed: timing.ready, slots: [{ phase: 'flipped', flavor: 'beans', since: 0, quality: 80 }] };
  assert.equal(operateSlot(save, threshold, 0).food.beans[0], 80);
  const late = tick(save, shift, timing.ideal + 500, random);
  const flipped = operateSlot(save, late, 0);
  const finished = tick(save, flipped, timing.ready, random);
  assert.equal(slotStatus(finished.slots[0]!, finished.elapsed, save.currentStats.cooking), 'ready');
  const collected = operateSlot(save, finished, 0);
  assert.ok(collected.food.beans[0]! < 90);
  const burnt = tick(save, shift, timing.burn, random);
  assert.equal(slotStatus(burnt.slots[0]!, burnt.elapsed, save.currentStats.cooking), 'burnt');
  assert.equal(operateSlot(save, burnt, 0).stats.burnt, 1);
  const depleted = { ...startShift(save), ingredients: { batter: 0, beans: 0 } };
  assert.equal(operateSlot(save, depleted, 0), depleted);
  const noBeans = { ...startShift(save), ingredients: { batter: 1, beans: 0 } };
  const batter = operateSlot(save, noBeans, 0);
  assert.equal(operateSlot(save, batter, 0), batter);
  assert.equal(batter.stats.ingredientCost, 100);
});

test('one portion of batter supplies both layers and the top layer is mandatory', () => {
  const save = makeSave();
  const shift = { ...startShift(save), ingredients: { batter: 1, beans: 1, cream: 1 } };
  assert.equal(operateSlot(save, shift, 0, 'beans'), shift);
  const base = operateSlot(save, shift, 0, 'batter');
  assert.equal(base.ingredients.batter, 0);
  assert.equal(operateSlot(save, base, 0, 'batter'), base);
  const filled = operateSlot(save, base, 0, 'cream');
  assert.equal(operateSlot(save, filled, 0, 'cream'), filled);
  const cooking = operateSlot(save, filled, 0, 'batter');
  assert.equal(cooking.slots[0]?.phase, 'cook');
  assert.equal(cooking.ingredients.batter, 0);
  assert.equal(cooking.stats.ingredientCost, 220);
});

test('orders require complete quantities and cannot be sold twice or after expiry', () => {
  const save = makeSave();
  const start = startShift(save, random);
  const arrived = tick(save, start, start.arrivals[1]!, random);
  const entry = arrived.customers[0]!;
  assert.equal(arrived.customers.length, 2);
  assert.equal(arrived.stats.visits, 2);
  assert.deepEqual(arrived.customers.map(customer => customer.id), [1, 2]);
  const crowd = { ...start, arrivals: Array.from({ length: 6 }, (_, index) => 20_000 + index * 100) };
  assert.equal(tick(save, crowd, 21_000, random).customers.length, 3);
  assert.equal(entry.quantity, 3);
  assert.equal(sell(save, arrived, entry.id), arrived);
  const cooked = cook(save, arrived, 3);
  const sold = sell(save, cooked, entry.id);
  assert.equal(sold.food.beans.length, 0);
  assert.equal(sold.cash - cooked.cash, 2000);
  assert.equal(sold.stats.buyers, 1);
  assert.ok(sold.customers.some(customer => customer.id === 2));
  assert.equal(sell(save, sold, entry.id), sold);
  const expired = tick(save, cooked, entry.deadline - cooked.elapsed, random);
  assert.equal(expired.stats.lost, 1);
  assert.equal(sell(save, expired, entry.id), expired);
  assert.equal(tick(save, expired, expired.duration, random).elapsed, expired.duration);
});

test('three days with sales, early and timed close, and checkpoint reload', () => {
  let save = makeSave();
  for (let day = 1; day <= 3; day++) {
    save = buyIngredients(buyIngredients(save, 'batter'), 'beans');
    const checkpoint = JSON.stringify(save);
    let shift = cook(save, startShift(save, random), 3);
    assert.ok(shift.customers.length > 0);
    const entry = shift.customers[0]!;
    shift = sell(save, shift, entry.id);
    assert.equal(JSON.stringify(save), checkpoint);
    assert.deepEqual(startShift(JSON.parse(checkpoint), random), startShift(save, random));
    if (day === 2) shift = tick(save, shift, shift.duration, random);
    const result = settle(save, shift);
    const last = result.history.at(-1)!;
    assert.equal(last.day, day);
    assert.equal(last.ingredientCost, 600);
    assert.equal(last.living, 5_000);
    assert.equal(last.upkeep, 5_000);
    assert.equal(last.soldIngredientCost, 600);
    assert.equal(last.profit, 2_000 - 600 - 10_000);
    assert.equal(last.cash, save.cash + 2_000 - 10_000);
    assert.equal(last.visits, last.buyers + last.lost);
    assert.equal(result.ingredients.beans, save.ingredients.beans - 3);
    assert.equal(settle(result, shift), result);
    save = nextDay(JSON.parse(JSON.stringify(result)));
  }
  assert.deepEqual([save.day, save.totalRevenue, save.totalSold], [4, 6000, 9]);
});

test('settlement separates burnt, finished and unfinished items including slots', () => {
  const save = makeSave();
  const shift = startShift(save);
  const result = settle(save, {
    ...shift, elapsed: 10_000, food: { beans: [90], cream: [] },
    stats: { ...shift.stats, burnt: 1, poorQuality: 1, ingredientCost: 900 },
    slots: [
      { phase: 'cook', flavor: 'beans', since: 0, quality: 90 },
      { phase: 'flipped', flavor: 'cream', since: 6_000, quality: 90 },
      { phase: 'flipped', flavor: 'beans', since: 6_000, quality: 79 },
      { phase: 'batter' },
      { phase: 'empty' },
    ],
  }).history.at(-1)!;
  assert.deepEqual(result.wasteBreakdown, { burnt: 2, poorQuality: 2, unsold: 2, unfinished: 1 });
  assert.equal(result.waste, 7);
  assert.equal(result.profit, -10_900);
  assert.equal(result.cash, save.cash - 10_000);
});

test('satisfied buyers can return the next day without changing the public forecast', () => {
  const save = makeSave();
  const shift = startShift(save, random);
  const arrived = tick(save, shift, shift.arrivals[0]!, random);
  const entry = arrived.customers[0]!;
  const happy = sell(save, { ...arrived, food: { beans: [90, 90, 90], cream: [] } }, entry.id);
  const unhappy = sell(save, { ...arrived, elapsed: entry.deadline - 1, food: { beans: [80, 80, 80], cream: [] } }, entry.id);
  assert.deepEqual(happy.returnCandidates, [entry.type]);
  assert.deepEqual(unhappy.returnCandidates, []);

  const withVisitors = { ...happy, returnCandidates: ['office', 'resident', 'student'] as const };
  const tomorrow = nextDay(JSON.parse(JSON.stringify(settle(save, { ...withVisitors, returnCandidates: [...withVisitors.returnCandidates] }, undefined, 0, () => 0.5))));
  const missed = startShift(tomorrow, () => 0.99);
  assert.equal(Object.keys(missed.returnVisits).length, 2);
  const returns = startShift(tomorrow, () => 0.5);
  const booked = Object.keys(returns.returnVisits).map(Number);
  assert.equal(booked.length, 2);
  const service = tick(tomorrow, returns, booked[0]!, random);
  assert.equal(service.customers.find(customer => customer.returning)?.type, 'office');
  const previous = tomorrow.history.at(-1)!;
  const legacy = { ...tomorrow, history: [{ ...previous, confirmedReturns: undefined, returnCandidates: undefined }] };
  assert.deepEqual(startShift(legacy, random).returnVisits, {});
  assert.deepEqual(forecastShift(tomorrow), forecastShift(legacy));
});

test('daily weather survives save reload and affects both forecast and arrivals', () => {
  const save = makeSave();
  assert.equal(currentWeather(save).label, '맑음');
  assert.deepEqual(forecastShift({ ...save, weather: undefined }), forecastShift(save));
  const settled = settle(save, startShift(save, random));
  const clear = nextDay(settled, () => 0.25);
  const light = nextDay(settled, () => 0.7);
  const blizzard: Save = JSON.parse(JSON.stringify(nextDay(settled, () => 0.95)));
  assert.equal(currentWeather(light).label, '약한 눈');
  assert.equal(currentWeather(blizzard).label, '폭설');
  assert.ok(forecastShift(clear).visitors > forecastShift(light).visitors);
  assert.ok(forecastShift(light).visitors > forecastShift(blizzard).visitors);
  assert.ok(startShift(clear, () => 0.35).arrivals.length > startShift(blizzard, () => 0.35).arrivals.length);
  assert.equal(nextDay(blizzard, () => 0), blizzard);
});

test('mixed orders use both stocks and never accept only one flavor', () => {
  const save = makeSave();
  const legacy = { ...save, ingredients: { batter: 24, beans: 24 } };
  const creamOnly = buyIngredients(legacy, 'cream');
  assert.equal(creamOnly.ingredients.batter, legacy.ingredients.batter);
  assert.equal(creamOnly.cash, save.cash - 6000);
  const stocked = buyIngredients(creamOnly, 'batter');
  assert.deepEqual(stocked.ingredients, { batter: 74, beans: 24, cream: 50 });
  assert.equal(stocked.cash, save.cash - 11000);
  const shift = startShift(stocked, random);
  const arrived = tick(stocked, shift, shift.arrivals[0]!, random);
  const order = arrived.customers[0]!;
  assert.deepEqual(order.items, { beans: 2, cream: 1 });
  const beans = cook(stocked, arrived, 3);
  assert.equal(sell(stocked, beans, order.id), beans);
  const cream = cook(stocked, beans, 3, 'cream');
  assert.equal(cream.ingredients.batter, 68);
  assert.equal(cream.ingredients.beans, 21);
  assert.equal(cream.ingredients.cream, 47);
  assert.equal(cream.stats.ingredientCost, 1260);
  const sold = sell(stocked, cream, order.id);
  assert.equal(sold.food.beans.length, 1);
  assert.equal(sold.food.cream.length, 2);
  assert.equal(sold.stats.revenue, 2000);
  assert.equal(settle(stocked, sold).ingredients.cream, 47);
  const rolls = [0.6, 0.25, 0.6];
  const reverse = tick(stocked, shift, shift.arrivals[0]!, () => rolls.shift()!);
  assert.deepEqual(reverse.customers[0]!.items, { beans: 1, cream: 2 });
  const onlyCream = { ...stocked, ingredients: { ...stocked.ingredients, beans: 0 } };
  const creamShift = startShift(onlyCream, random);
  assert.deepEqual(tick(onlyCream, creamShift, creamShift.arrivals[0]!, random).customers[0]!.items, { beans: 0, cream: 3 });
  assert.ok(Math.abs(forecastShift(stocked).mixedChance - 0.35) < 0.01);
  const discount = setSchedule(stocked, { ...stocked.schedule, mixedDiscount: 20 });
  const prediction = forecastShift(discount);
  assert.ok(prediction.mixedChance > forecastShift(stocked).mixedChance);
  assert.equal(prediction.visitors, forecastShift(stocked).visitors);
  assert.deepEqual(startShift(discount, () => 0.45).arrivals, startShift(stocked, () => 0.45).arrivals);
  assert.equal(orderPrice(discount.schedule, order), 1600);
  assert.equal(orderPrice(discount.schedule, { items: { beans: 0, cream: 6 } }), 4000);
  assert.equal(sell(discount, cream, order.id).stats.revenue, 1600);
  assert.equal(setSchedule(stocked, { ...stocked.schedule, mixedDiscount: 31 }), stocked);
});

test('mixed promotion records paid revenue, discount, and bundle count once', () => {
  const save = buyIngredients(makeSave(), 'cream');
  const promo = setSchedule(save, { ...save.schedule, price: 2100, mixedDiscount: 5 });
  const shift = startShift(promo, random);
  const arrived = tick(promo, shift, shift.arrivals[0]!, random);
  const order = { ...arrived.customers[0]!, quantity: 6, items: { beans: 4, cream: 2 } };
  const sold = sell(promo, { ...arrived, customers: [order], food: { beans: [90, 90, 90, 90], cream: [90, 90] } }, order.id);
  assert.equal(sold.stats.revenue, 3990);
  assert.equal(sold.cash - arrived.cash, 3990);
  assert.deepEqual(sold.mixedSales, { bundles: 2, revenue: 3990, discount: 210, rate: 5 });
  assert.equal(sell(promo, sold, order.id), sold);
  const closed = settle(promo, sold);
  const annual = report(closed, 1);
  assert.equal(annual.revenue, 3990);
  assert.equal(annual.products.reduce((sum, p) => sum + p.revenue!, 0), 3990);
  assert.deepEqual(JSON.parse(JSON.stringify(closed)).history[0].mixedSales, sold.mixedSales);
  assert.equal(closed.history[0]!.profit, 3990 - 10000);
});

test('individual prices add by flavor, with discounts restricted to mixed orders', () => {
  const save = newGame(character)!;
  assert.deepEqual(save.schedule.unitPrices, { beans: 700, cream: 800 });
  const promo = setSchedule(save, { ...save.schedule, unitPrices: { beans: 600, cream: 850 }, mixedDiscount: 20 });
  assert.equal(orderPrice(promo.schedule, { items: { beans: 3, cream: 0 } }), 1800);
  assert.equal(orderPrice(promo.schedule, { items: { beans: 0, cream: 3 } }), 2550);
  assert.equal(orderPrice(promo.schedule, { items: { beans: 2, cream: 1 } }), 1640);
  assert.equal(orderPrice(promo.schedule, { items: { beans: 1, cream: 2 } }), 1840);
  assert.equal(orderPrice(makeSave().schedule, { items: { beans: 2, cream: 1 } }), 2000);
});

test('a custom bundle discounts its exact composition and appears as an order', () => {
  const stocked = buyIngredients(makeSave(), 'cream');
  const schedule = { ...stocked.schedule, unitPrices: { beans: 600, cream: 800 } };
  const bundle = { beans: 1, cream: 3, pricePercent: 75 };
  const promo = setSchedule(stocked, { ...schedule, bundle });
  assert.equal(orderPrice(promo.schedule, { items: bundle }), 2250);
  assert.equal(orderPrice(promo.schedule, { items: { beans: 2, cream: 1 } }), 2000);
  assert.equal(orderPrice(promo.schedule, { items: { beans: 2, cream: 6 } }), 6000);
  assert.equal(setSchedule(stocked, { ...schedule, bundle: { ...bundle, cream: 6 } }), stocked);
  const shift = startShift(promo, random);
  const arrived = tick(promo, shift, shift.arrivals[0]!, random);
  const order = arrived.customers[0]!;
  assert.deepEqual(order.items, { beans: 1, cream: 3 });
  const sold = sell(promo, { ...arrived, food: { beans: [90], cream: [90, 90, 90] } }, order.id);
  assert.deepEqual(sold.mixedSales, { bundles: 1, revenue: 2250, discount: 750, rate: 25, bundle });
  const reloaded: Save = JSON.parse(JSON.stringify(settle(promo, sold)));
  assert.deepEqual(reloaded.history[0]?.mixedSales?.bundle, bundle);
});

test('BAL-001 discount curve, sensitivity, quantity and maximum offer weighting', () => {
  const stocked = buyIngredients(makeSave(), 'cream');
  const schedule = { ...stocked.schedule, unitPrices: { ...balance.fish.unitPrices } };
  const first = { beans: 2, cream: 1, pricePercent: 100 };
  const second = { beans: 1, cream: 2, pricePercent: 95 };
  const probabilities = [24.2, 32.4, 39.0, 44.4, 49.0, 52.8, 56.1, 59.0, 61.5, 63.8, 65.8];
  let previousChance = 0;
  let previousGain = 1;
  for (let discount = 0; discount <= 50; discount += 5) {
    const bundle = { ...first, pricePercent: 100 - discount };
    const save = setSchedule(stocked, { ...schedule, bundles: [bundle] });
    const shift = startShift(save, random);
    const chance = shift.orderOffersByType.resident[0]!.find(offer => offer.fixed)!.chance;
    assert.equal(Number((chance * 100).toFixed(1)), probabilities[discount / 5]);
    const gain = chance - previousChance;
    assert.ok(gain > 0 && gain < previousGain);
    previousGain = gain;
    previousChance = chance;
    assert.deepEqual(shift.arrivals, startShift(stocked, random).arrivals);
  }
  assert.equal(bundleOrderWeight(first, 'student', 3), bundleOrderWeight(first, 'office', 3));
  const discounted = { ...first, pricePercent: 80 };
  assert.ok(bundleOrderWeight(discounted, 'student', 3) > bundleOrderWeight(discounted, 'resident', 3));
  assert.ok(bundleOrderWeight(discounted, 'resident', 3) > bundleOrderWeight(discounted, 'office', 3));
  assert.equal(bundleOrderWeight({ ...discounted, cream: 3 }, 'resident', 3), bundleOrderWeight(discounted, 'resident', 3) / 2);
  const single = setSchedule(stocked, { ...schedule, bundles: [discounted] });
  const multiple = setSchedule(stocked, { ...schedule, bundles: [discounted, second] });
  const forecast = forecastShift(multiple);
  assert.ok(Math.abs(forecast.bundleChance - forecastShift(single).bundleChance) < 1e-12);
  assert.ok(Math.abs(forecast.individualChance + forecast.bundleChance - 1) < 1e-12);
  assert.ok(forecast.discount > 0 && forecast.ingredientCost > 0);
  assert.deepEqual(forecast, forecastShift(multiple));
  const fixed = startShift(multiple, random).orderOffers.filter(offer => offer.fixed);
  assert.ok(fixed[0]!.chance > fixed[1]!.chance);

  const existingSave = { ...stocked, schedule: { ...schedule, bundles: [{ ...first, pricePercent: 25 }] } };
  assert.notEqual(setSchedule(existingSave, { ...existingSave.schedule, unitPrices: { beans: 900, cream: 800 } }), existingSave);
  assert.equal(setSchedule(stocked, existingSave.schedule), stocked);
  assert.equal(setSchedule(stocked, { ...schedule, bundles: [{ ...first, pricePercent: 49 }] }), stocked);
  assert.equal(orderPrice(multiple.schedule, { items: first, bundleOrder: false }), 2200);
  assert.equal(orderPrice(multiple.schedule, { items: first, bundleOrder: true }), 1760);
  const repriced = setSchedule(multiple, { ...multiple.schedule, unitPrices: { beans: 1000, cream: 1500 } });
  assert.equal(orderPrice(repriced.schedule, { items: first, bundleOrder: true }), 2800);
  const loss = setSchedule(multiple, { ...multiple.schedule, unitPrices: { beans: 30, cream: 30 } });
  assert.notEqual(loss, multiple);
  assert.ok(orderPrice(loss.schedule, { items: first, bundleOrder: true }) < estimateBundleCost(loss, first));
  const lowStock = { ...multiple, ingredients: { ...multiple.ingredients, cream: 1 } };
  assert.ok(startShift(lowStock, random).orderOffers.some(offer => offer.fixed && offer.items.cream === 2));
  assert.equal(startShift({ ...lowStock, ingredients: { ...lowStock.ingredients, cream: 0 } }, random).orderOffers.some(offer => offer.fixed), true);
});

test('multiple bundles keep separate prices and sales and reject duplicate compositions', () => {
  const stocked = buyIngredients(makeSave(), 'cream');
  const first = { beans: 1, cream: 3, pricePercent: 75 };
  const second = { beans: 2, cream: 1, pricePercent: 90 };
  const schedule = { ...stocked.schedule, unitPrices: { beans: 600, cream: 800 } };
  assert.equal(setSchedule(stocked, { ...schedule, bundles: [first, { ...first, pricePercent: 80 }] }), stocked);
  const promo = setSchedule(stocked, { ...schedule, bundles: [first, second] });
  assert.equal(orderPrice(promo.schedule, { items: first }), 2250);
  assert.equal(orderPrice(promo.schedule, { items: second }), 1800);
  assert.equal(orderPrice(promo.schedule, { items: { beans: 1, cream: 2 } }), 2200);
  const shift = startShift(promo, random);
  assert.deepEqual(shift.orderOffers.filter(offer => offer.fixed).map(offer => offer.items), [
    { beans: 1, cream: 3 }, { beans: 2, cream: 1 },
  ]);
  const arrived = tick(promo, shift, shift.arrivals[0]!, random);
  const order = arrived.customers[0]!;
  const soldFirst = sell(promo, { ...arrived, food: { beans: [90, 90, 90], cream: [90, 90, 90, 90] } }, order.id);
  const soldBoth = sell(promo, { ...soldFirst, customers: [{ ...order, id: order.id + 1, quantity: 3,
    items: { beans: 2, cream: 1 } }] }, order.id + 1);
  const result = settle(promo, soldBoth).history.at(-1)!;
  assert.equal(result.revenue, 4050);
  assert.deepEqual(result.soldByFlavor, { beans: 3, cream: 4 });
  assert.equal(result.mixedSales?.discount, 950);
  assert.deepEqual(result.mixedSales?.byBundle, [
    { bundle: first, bundles: 1, revenue: 2250, discount: 750 },
    { bundle: second, bundles: 1, revenue: 1800, discount: 200 },
  ]);
});

test('ingredient prices change each week and previously purchased stock keeps its cost', () => {
  const save = makeSave();
  const before = nextDay({ ...save, day: 6, phase: 'settlement' }, () => 0.99);
  assert.equal(ingredientWeek(before.day), 1);
  assert.deepEqual(ingredientPrices(before), balance.fish.ingredients);
  const rolls = [0.3, 0.99, 0.01, 0.99];
  const after = nextDay({ ...before, phase: 'settlement' }, () => rolls.shift()!);
  assert.equal(ingredientWeek(after.day), 2);
  assert.deepEqual(ingredientPrices(after), { ...balance.fish.ingredients, batter: 120, beans: 80, cream: 144 });
  const yesterdayStock = operateSlot(after, startShift(after, random), 0, 'batter');
  assert.equal(yesterdayStock.stats.ingredientCost, 100);
  const bought = buyIngredients(after, 'batter');
  assert.equal(after.cash - bought.cash, 6000);
  assert.deepEqual(bought.ingredientLots?.batter.map(lot => lot.value), [2400, 6000]);
  const restored: Save = JSON.parse(JSON.stringify(bought));
  const used = operateSlot(restored, startShift(restored, random), 0, 'batter');
  const closed = settle(restored, used);
  assert.equal(used.stats.ingredientCost, 100);
  assert.equal(closed.ingredientLots?.batter[0]?.value, 2300);
  assert.equal(closed.cash, restored.cash - balance.finance.living - balance.finance.upkeep[0]);
  const expired = nextDay(closed, random);
  assert.deepEqual(ingredientPrices(expired), ingredientPrices(after));
  assert.equal(expired.ingredients.batter, 50);
  assert.deepEqual(expired.expiredIngredients, { quantities: { batter: 23, beans: 0, cream: 0 }, cost: 2300 });
  const expiredClosed = settle(expired, startShift(expired, random));
  assert.equal(expiredClosed.history.at(-1)?.profit, -12300);
  assert.equal(expiredClosed.cash, closed.cash - balance.finance.living - balance.finance.upkeep[0]);
  const weekThree = nextDay({ ...closed, day: 14 }, () => 0.99);
  assert.equal(ingredientWeek(weekThree.day), 3);
  assert.notEqual(ingredientPrices(weekThree).batter, ingredientPrices(after).batter);
});

test('the ingredient order commits all tins together or leaves inventory and cash intact', () => {
  const save = makeSave();
  const order = { batter: 2, beans: 0, cream: 1 };
  const bought = buyIngredientOrder(save, order);
  assert.equal(save.cash - bought.cash, 16000);
  assert.deepEqual(bought.ingredients, { batter: 124, beans: 24, cream: 50 });
  const expensive = { ...save, cash: 15999 };
  assert.equal(buyIngredientOrder(expensive, order), expensive);
  assert.equal(buyIngredientOrder(save, { ...order, beans: -1 }), save);
});

test('annual living changes at day 61 while stall upkeep and historic settlements stay separate', () => {
  const base = { ...makeSave(), day: 60 };
  const closed = settle(base, startShift(base, random));
  assert.equal(closed.history.at(-1)?.living, 5000);
  assert.equal(closed.phase, 'yearComplete');
  assert.equal(nextDay(closed, random), closed);
  const next = nextYear(closed, random);
  assert.deepEqual([next.day, next.year], [61, 2]);
  assert.equal(next.cash, closed.cash);
  const later = settle({ ...next, year: 1 }, startShift(next, random));
  assert.equal(later.history.at(-1)?.living, 8000);
  assert.equal(later.history.at(-1)?.upkeep, 5000);
  assert.equal(later.year, 2);
  assert.equal(later.cash, closed.cash - 13000);
  assert.equal(later.history[0]?.living, 5000);
});

test('all 300 days settle once and four seasonal transitions preserve the career', () => {
  const base = { ...makeSave(), cash: 6_000_000 };
  let save = { ...base, equippedTitle: 'noSleep' as const, finishedReserve: { beans: [], cream: [], chocolate: [92] } } as Save;
  let seasons = 0;
  assert.equal(completedDays(save), 0);
  for (let day = 1; day <= totalOperatingDays; day++) {
    assert.equal(save.day, day);
    assert.equal(save.phase, 'prep');
    assert.equal(completedDays(save), day - 1);
    const shift = startShift(save, random);
    const ended = tick(save, shift, shift.duration, random);
    assert.equal(tick(save, ended, 60_000, random), ended);
    const settled = settle(save, ended);
    assert.equal(settled.day, day);
    assert.equal(settled.history.length, day);
    assert.equal(settled.history.at(-1)?.elapsedMs, shift.duration);
    assert.equal(completedDays(settled), day);
    assert.equal(settle(settled, ended), settled);
    const restored = decodeGame(encodeGame(settled, {})).save!;
    if (day % 60 === 0) {
      const annual = report(restored, restored.year);
      assert.equal(annual.days, 60);
      assert.equal(annual.change, -60 * dailyExpenses(restored).total);
      assert.equal(annual.expired, restored.year === 1 ? balance.fish.initialStock * unitCost : 0);
      assert.equal(annual.profit, annual.change! - annual.expired!);
      assert.equal(report(restored).change, restored.cash - base.cash);
      assert.equal(report(restored).survived, day);
    }
    if (day === totalOperatingDays) {
      assert.equal(restored.phase, 'runComplete');
      assert.equal(restored.endReason, 'survived');
      assert.equal(nextDay(restored, random), restored);
      assert.equal(nextYear(restored, random), restored);
      assert.equal(winterDate(restored.day), '5년 차 · 겨울 60일');
      assert.equal(restored.cash, base.cash - restored.history.reduce((sum, result) => sum + result.living + result.upkeep!, 0));
      break;
    }
    if (day % balance.run.daysPerYear === 0) {
      seasons++;
      assert.equal(restored.phase, 'yearComplete');
      assert.equal(nextDay(restored, random), restored);
      save = nextYear(restored, random);
      assert.deepEqual(report(save, restored.year), report(restored, restored.year));
      assert.deepEqual(dailyExpenses(restored, day + 1), dailyExpenses(save));
      assert.equal(nextYear(save, random), save);
      assert.deepEqual(save.finishedReserve, restored.finishedReserve);
      assert.deepEqual(save.character, base.character);
      assert.deepEqual(save.recipes, restored.recipes);
      assert.deepEqual(save.schedule, restored.schedule);
      assert.deepEqual(save.career, restored.career);
      assert.equal(save.equippedTitle, 'noSleep');
      assert.equal(save.cash, restored.cash);
    } else {
      save = nextDay(restored, random);
      assert.equal(nextDay(save, random), save);
    }
  }
  assert.equal(seasons, 4);
});

test('mandatory costs match each winter and discount only living expenses', () => {
  [5000, 8000, 12000, 18000, 25000].forEach((living, index) => {
    for (const day of [index * 60 + 1, (index + 1) * 60]) {
      const save = { ...makeSave(), day };
      assert.equal(dailyExpenses(save).total, living + 5000);
      const discounted = { ...save, equippedTitle: 'recovery' as const };
      const result = settle(discounted, startShift(discounted, random)).history.at(-1)!;
      assert.equal(result.living, living * 0.9);
      assert.equal(result.upkeep, 5000);
      assert.deepEqual(result.expenses, forecastShift(discounted).expenses);
      assert.equal(result.payment?.paid, living * 0.9 + 5000);
    }
  });
});

test('cash decides survival at equality and one won short, including day 300', () => {
  for (const [day, cash, unpaid] of [[1, 50000, 0], [1, 10000, 0], [1, 9999, 1], [1, 0, 10000],
    [60, 4000, 6000], [300, 30000, 0], [300, 29999, 1]] as const) {
    const save = { ...makeSave(), day, cash };
    const shift = startShift(save, random);
    const settled = settle(save, shift);
    const result = settled.history.at(-1)!;
    assert.equal(result.profit, -dailyExpenses(save).total);
    assert.equal(result.payment?.unpaid, unpaid);
    assert.equal(result.payment?.livingPaid, Math.min(cash, result.living));
    assert.equal(result.payment?.upkeepPaid, Math.min(5000, Math.max(0, cash - result.living)));
    assert.equal(settled.cash, Math.max(0, cash - dailyExpenses(save).total));
    assert.equal(settled.survivedDays, day - Number(unpaid > 0));
    assert.equal(settled.endReason, unpaid ? 'bankrupt' : day === 300 ? 'survived' : undefined);
    if (unpaid) {
      const restored = decodeGame(JSON.stringify({ schema: 3, save: settled, shift, titles: {} }));
      assert.equal(restored.shift, undefined);
      assert.equal(restored.save?.bankruptcyDay, day);
      assert.equal(nextDay(restored.save!), restored.save);
      assert.equal(nextYear(restored.save!), restored.save);
      assert.equal(settle(restored.save!, shift), restored.save);
    }
  }
});

test('investment can leave a day short of cash and is kept out of operating profit', () => {
  const base = { ...makeSave(), cash: 36_000 };
  const stocked = buyIngredients(base, 'beans');
  const prepared = purchaseRecipe(stocked, 'chocolate');
  assert.equal(prepared.prepSpending?.investment, 30_000);
  const shift = startShift(prepared, random);
  const settled = settle(prepared, shift).history.at(-1)!;
  const final = report(settle(prepared, shift));
  assert.equal(final.totalInvestment, 30000);
  assert.equal(final.purchases, base.cash - stocked.cash);
  assert.equal(final.change, -base.cash);
  assert.equal(final.paid, prepared.cash);
  assert.equal(final.survived, 0);
  assert.deepEqual(report(settle(prepared, shift), 1).recipes, ['chocolate']);
  assert.equal(settled.cashFlow?.openingCash, base.cash);
  assert.equal(settled.cashFlow?.ingredientPurchases, base.cash - stocked.cash);
  assert.equal(settled.cashFlow?.change, -base.cash);
  assert.equal(settled.operatingProfit, 0);
  assert.equal(settled.profit, -10000);
  assert.equal(settled.bankrupt, true);
  assert.equal(forecastShift({ ...prepared, ingredients: { batter: 0, beans: 0 } }).expectedUnpaid, 10000 - prepared.cash);
});

test('an accrued profit still cannot replace missing cash in the settlement ledger', () => {
  const save = { ...makeSave(), cash: 0 };
  const shift = startShift(save, random);
  // A receivable is a synthetic ledger case. Current sales are all paid immediately.
  const end = settle(save, { ...shift, stats: { ...shift.stats, revenue: 11_000 } });
  assert.equal(end.history.at(-1)?.profit, 1000);
  assert.equal(end.endReason, 'bankrupt');
});

test('recovery carries across winters and belongs to the current non-bankrupt run', () => {
  const base = makeSave();
  const last = { ...base, day: 60, cash: 15000 };
  const next = nextYear(settle(last, startShift(last, random)), random);
  assert.equal(next.career?.hadLowCash, true);
  const recovered = { ...next, cash: titleTargets.recoveredCash };
  assert.ok(collectTitles({}, recovered, '2026-12-12').found.includes('recovery'));
  assert.ok(!collectTitles({}, { ...recovered, phase: 'runComplete', endReason: 'bankrupt' }, '2026-12-12').found.includes('recovery'));
  assert.ok(!collectTitles({}, { ...makeSave(), cash: titleTargets.recoveredCash }, '2026-12-12').found.includes('recovery'));
});

test('clock scale follows the schedule and title extension without changing cooking time', () => {
  assert.equal(shiftDuration({ open: 10, close: 20 }), 300000);
  assert.equal(shiftDuration({ open: 10, close: 22 }), 360000);
  const save = makeSave();
  const extended = operatingHours({ ...save, equippedTitle: 'noSleep' });
  assert.deepEqual(extended, operatingHours(save));
  assert.equal(cookTiming(5).ready, 3040);
});

test('legacy absolute dates migrate with titles and in-progress checkpoints round-trip', () => {
  const save = makeSave();
  const titles = { firstSale: { date: '2026-12-12', day: 1, year: 1 } };
  const legacy = decodeGame(JSON.stringify({ schema: 2, save: { ...save, day: 90, year: 1 }, titles }));
  assert.equal(legacy.save?.year, 2);
  assert.equal(winterDate(legacy.save!.day), '2년 차 · 겨울 30일');
  assert.deepEqual(legacy.titles, titles);
  const oldYearEnd = decodeGame(JSON.stringify({ ...save, day: 60, phase: 'settlement' }));
  assert.equal(oldYearEnd.save?.phase, 'yearComplete');
  const overrun = decodeGame(JSON.stringify({ ...save, day: 305, cash: 1234 }));
  assert.deepEqual([overrun.save?.day, overrun.save?.phase, overrun.save?.cash], [300, 'runComplete', 1234]);
  let shift = tick(save, startShift(save, random), 4500, random);
  shift = operateSlot(save, shift, 0);
  const restored = decodeGame(encodeGame(save, titles, shift));
  assert.deepEqual(restored.shift, JSON.parse(JSON.stringify(shift)));
  assert.equal(restored.save?.cash, save.cash);
  assert.equal(JSON.stringify(settle(restored.save!, restored.shift!)), JSON.stringify(settle(save, shift)));
});

test('annual ledger includes each day once, keeps missing data unknown and includes the closing day', () => {
  let save: Save = { ...makeSave(), cash: 3_000_000, ingredients: { batter: 0, beans: 0 } };
  for (let day = 1; day <= 61; day++) {
    const shift = startShift(save, random);
    shift.stats.revenue = day * 100;
    shift.cash = day === 61 ? 0 : shift.cash + shift.stats.revenue;
    shift.stats.ingredientCost = day;
    const end = settle(save, shift);
    save = day === 60 ? nextYear(end, random) : nextDay(end, random);
  }
  assert.equal(save.endReason, 'bankrupt');
  const restored = decodeGame(encodeGame(save, {})).save!;
  restored.history.push(restored.history[60]!);
  const snapshot = encodeGame(restored, {});
  const annual = report(restored, 1);
  assert.equal(annual.revenue, 183000);
  assert.equal(annual.operating, 1830 * 99);
  assert.equal(annual.profit, 1830 * 99 - 600000);
  assert.equal(report(restored).revenue, 189100);
  assert.equal(report(restored).survived, 60);
  assert.equal(report(restored, 2).days, 1);
  assert.deepEqual(report(restored, 1), annual);
  assert.equal(encodeGame(restored, {}), snapshot);
  delete restored.history[0]!.production;
  delete restored.history[0]!.cashFlow;
  assert.equal(report(restored, 1).made, undefined);
  assert.equal(report(restored, 1).change, undefined);
  assert.equal(report(restored, 1).revenue, 183000);
  restored.history.shift();
  assert.equal(report(restored, 1).revenue, undefined);
  assert.equal(report(restored).revenue, save.totalRevenue);
  assert.deepEqual(comparison(20, -10), { delta: 30, percent: undefined });
  assert.equal(comparison(1, 0)?.percent, undefined);
  assert.equal(comparison(1, undefined), undefined);
  assert.deepEqual(comparison(-50, -100), { delta: 50, percent: 50 });
});

test('production records include unsold food and count each closing failure only once', () => {
  const save = makeSave();
  const shift = cook(save, startShift(save, random), 2);
  shift.slots[0] = { phase: 'cook', flavor: 'beans', since: -100000, quality: 95 };
  shift.slots[1] = { phase: 'batter' };
  const annual = report(settle(save, shift), 1);
  assert.equal(annual.made, 2);
  assert.equal(annual.failed, 1);
  assert.equal(annual.waste, 4);
  assert.equal(annual.products.find(p => p.id === 'beans')?.discarded, 3);
});

test('QA-001: completed runs cannot resume a stale prep checkpoint', () => {
  for (const cash of [29999, 30000]) {
    const prep = { ...makeSave(), day: 300, cash };
    const shift = startShift(prep, random);
    const closed = settle(prep, shift);
    for (const save of [closed, { ...closed, phase: 'prep' }, { ...closed, phase: 'prep', endReason: undefined }]) {
      const recovered = decodeGame(JSON.stringify({ schema: 3, save, shift, titles: {} }));
      assert.equal(recovered.save?.phase, 'runComplete');
      assert.equal(recovered.shift, undefined);
      assert.equal(recovered.save?.endReason, closed.endReason);
      assert.equal(report(recovered.save!).survived, cash === 30000 ? 300 : 299);
    }
  }
});

test('QA-001: shift snapshots preserve orders, inventory, timers, receipts and automatic close', () => {
  for (const [index, equippedTitle] of ([undefined, 'recovery', 'failure'] as const).entries()) {
    const stats = { ...defaultStats, cooking: 5 + index, capital: 5 - index };
    const fresh = newGame({ ...character, stats })!;
    assert.equal(shiftDuration(fresh.schedule), 330000);
    assert.equal(fresh.cash, 125200 - 20000 * index);
    assert.deepEqual(fresh.recipes?.active, ['beans', 'cream']);
    const save = buyIngredients({ ...fresh, equippedTitle }, 'batter');
    const reload = (shift: Shift) => {
      const copy = decodeGame(encodeGame(save, {}, shift));
      assert.deepEqual(copy.shift, JSON.parse(JSON.stringify(shift)));
      return copy.shift!;
    };
    let shift = reload(startShift(save, random));
    for (const ingredient of ['batter', 'beans', 'batter'] as const) shift = operateSlot(save, shift, 5, ingredient);
    shift = reload(tick(save, shift, 1000, random));
    assert.equal(shift.slots[5]?.phase, 'cook');
    shift = reload(cook(save, shift, 3));
    const customer = shift.customers[0]!;
    shift = reload(sell(save, shift, customer.id));
    assert.equal(shift.stats.sold, 3);
    assert.equal(shift.food.beans.length, 0);
    assert.equal(sell(save, shift, customer.id), shift);
    const before = reload(tick(save, shift, shift.duration - shift.elapsed - 1, random));
    const end = tick(save, before, 1, random);
    const closed = settle(save, end);
    const day = closed.history[0]!;
    const refund = index === 2 ? 40 : 0;
    assert.deepEqual(day.expenses, forecastShift(save).expenses);
    assert.equal(day.cashFlow?.failureRefund, refund);
    assert.equal(day.ingredientCost, 800 - refund);
    assert.equal(day.operatingProfit, day.revenue - 800 + refund);
    assert.equal(closed.cash, save.cash + day.revenue + refund - day.expenses!.total);
    const next = nextDay(closed, random);
    assert.equal(next.day, 2);
    assert.equal(nextDay(next, random), next);
  }
});

test('QA-001: 300 trading days reconcile all five ledgers and preserve read-only growth history', () => {
  let save: Save = { ...makeSave(), cash: 7000000 };
  for (let day = 1; day <= 300; day++) {
    if (day === 61) save = purchaseRecipe(save, 'chocolate');
    if (save.ingredients.beans < 3) save = buyIngredients(save, 'beans');
    if (save.ingredients.batter < 3) save = buyIngredients(save, 'batter');
    const shift = cook(save, startShift(save, random), 3);
    const paid = sell(save, shift, shift.customers[0]!.id);
    assert.equal(paid.stats.sold, 3);
    save = settle(save, paid);
    if (day < 300) save = day % 60 ? nextDay(save, random) : nextYear(save, random);
  }
  assert.equal(save.endReason, 'survived');
  const raw = encodeGame(save, {});
  const years = [1, 2, 3, 4, 5].map(year => report(save, year));
  const final = report(save);
  assert.equal(final.revenue, 600000);
  assert.equal(final.sold, 900);
  assert.equal(final.totalInvestment, 30000);
  assert.ok(years[1]!.recipes?.includes('chocolate'));
  assert.equal(final.mandatory, 5580000);
  for (const key of ['revenue', 'operating', 'profit', 'paid', 'change', 'purchases', 'sold', 'made'] as const) {
    assert.equal(years.reduce((sum, y) => sum + y[key]!, 0), final[key], key);
  }
  for (const [index, y] of years.entries()) {
    const days = save.history.slice(index * 60, index * 60 + 60);
    assert.equal(y.opening, index ? years[index - 1]!.cash : 7000000);
    assert.equal(y.cash, days[59]!.cash);
    assert.equal(y.change, y.revenue! - y.purchases! - y.totalInvestment! - y.paid!);
    assert.equal(y.profit, days.reduce((sum, d) => sum + d.profit, 0));
    assert.equal(y.operating, days.reduce((sum, d) => sum + d.operatingProfit!, 0));
    assert.equal(y.revenue, days.reduce((sum, d) => sum + d.revenue, 0));
    assert.deepEqual(report(save, index + 1), y);
  }
  assert.equal(encodeGame(save, {}), raw);
});

test('QA-001 and DEV-018: checkpoints, write failure, double taps and fresh runs use the real Zustand actions', async t => {
  let seed = 0;
  t.mock.method(Math, 'random', () => 0.5 + (++seed % 10000) / 20000);
  const path = require.resolve('@react-native-async-storage/async-storage');
  const original = require.cache[path];
  let disk: string | null = null;
  let fail = false;
  let hold: Promise<void> | undefined;
  const storage = {
    getItem: async () => disk,
    setItem: async (_key: string, value: string) => {
      await hold;
      if (fail) throw new Error('injected storage failure');
      disk = value;
    },
  };
  require.cache[path] = { exports: storage, loaded: true } as NodeModule;
  try {
    const { useGame } = require('../src/stores/game') as typeof import('../src/stores/game');
    const state = useGame.getState;
    await state().load();
    assert.ok(await state().create(character));
    const freshDevelopment = state().save!;
    const { syncDevelopment } = require('../src/engine/selfDevelopment') as typeof import('../src/engine/selfDevelopment');
    useGame.setState({ save: syncDevelopment({ ...freshDevelopment, day: 29, survivedDays: 28 }) });
    const expectedDevelopment = state().save!;
    const results = await Promise.all([state().develop(expectedDevelopment, 'capital'), state().develop(expectedDevelopment, 'capital')]);
    assert.deepEqual(results, [true, false]);
    assert.equal(state().save!.development!.used, 1);
    assert.equal(await state().develop(expectedDevelopment, 'capital'), false);
    const beforeFailure = state().save!;
    fail = true;
    assert.equal(await state().develop(beforeFailure, 'looks'), false);
    assert.equal(state().save, beforeFailure);
    fail = false;
    assert.ok(await state().develop(beforeFailure, 'looks'));
    assert.equal(decodeGame(disk).save!.development!.used, 2);
    assert.ok(await state().create(character));
    const opening = state().save!;
    const sale = cook(opening, startShift(opening, random), 3);
    useGame.setState({ shift: sale });
    state().serve(sale.customers[0]!.id);
    await new Promise(resolve => setImmediate(resolve));
    const receipt = decodeGame(disk);
    assert.equal(receipt.shift?.stats.sold, 3);
    assert.deepEqual(state().newTitles, []);
    assert.equal(receipt.shift?.food.beans.length, 0);
    assert.ok(await state().close());
    const awarded = decodeGame(disk);
    assert.deepEqual(report(awarded.save!, 1).titles, ['firstSale']);
    assert.equal(awarded.titles.firstSale?.unread, true);
    assert.deepEqual(state().newTitles, ['firstSale']);
    state().dismissTitle('firstSale');
    assert.equal(state().titles.firstSale?.unread, true);
    assert.equal(state().save?.equippedTitle, undefined);
    assert.ok(await state().next());
    assert.deepEqual(report(state().save!, 1).titles, ['firstSale']);
    assert.ok(await state().create(character));
    assert.deepEqual(state().titles, awarded.titles);
    fail = true;
    await state().readTitle('firstSale');
    assert.equal(state().titles.firstSale?.unread, true);
    fail = false;
    await state().readTitle('firstSale');
    assert.equal(decodeGame(disk).titles.firstSale?.unread, false);
    assert.deepEqual(state().newTitles, []);

    const orderSave = state().save!;
    const order = { batter: 1, beans: 1 };
    const ordered = buyIngredientOrder(orderSave,order);
    assert.notEqual(ordered,orderSave);
    assert.deepEqual(await Promise.all([state().orderIngredients(order),state().orderIngredients(order)]),[true,false]);
    assert.deepEqual(decodeGame(disk).save?.ingredients,ordered.ingredients);
    assert.equal(decodeGame(disk).save?.cash,ordered.cash);
    const beforeEquipment: string | null = disk;
    const rich = { ...makeSave(), stallLevel: 5 as const, cash: 500000 };
    useGame.setState({ save: rich });
    const quote = equipmentQuote(rich);
    fail = true;
    assert.equal(await state().purchaseEquipment(quote), false);
    assert.equal(state().save, rich);
    assert.equal(disk, beforeEquipment);
    fail = false;
    assert.deepEqual(await Promise.all([state().purchaseEquipment(quote), state().purchaseEquipment(quote)]), [true, false]);
    assert.equal(decodeGame(disk).save?.equipment.length, 2);
    for (let n = 2; n < 6; n++) assert.ok(await state().purchaseEquipment(equipmentQuote(state().save!)));
    useGame.setState({ loaded: false, save: null });
    await state().load();
    state().start();
    assert.equal(await state().purchaseEquipment(equipmentQuote(state().save!)), false);
    state().slot(35, 'batter');
    state().slot(35, 'beans');
    state().slot(35, 'batter');
    state().step(10000);
    state().suspend();
    const snapshot = JSON.parse(JSON.stringify(state().shift));
    state().step(20000);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(decodeGame(disk).shift, snapshot);
    useGame.setState({ loaded: false, save: null, shift: null });
    await state().load();
    assert.ok(state().paused);
    assert.deepEqual(state().shift, snapshot);
    state().pause();
    state().step(999999);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(state().save?.history[0]?.wasteBreakdown?.burnt, 1);
    assert.ok(await state().create(character));
    assert.equal(state().save?.equipment.length, 1);
    assert.ok(state().titles.firstSale);
    const good = disk;
    const funded = { ...makeSave(), cash: 400000 };
    useGame.setState({ save: funded, shift: startShift(funded) });
    assert.equal(await state().expand(1, 2), false);
    useGame.setState({ shift: null });
    fail = true;
    assert.equal(await state().expand(1, 2), false);
    assert.equal(state().save, funded);
    assert.equal(await state().orderIngredients({ batter: 1 }), false);
    assert.equal(disk, good);
    fail = false;
    assert.deepEqual(await Promise.all([state().expand(1, 2), state().expand(1, 2)]), [true, false]);
    useGame.setState({ loaded: false, save: null });
    await state().load();
    assert.equal(state().save?.cash, 250000);
    assert.equal(await state().expand(1, 2), false);
    assert.ok(await state().expand(2, 3));
    assert.equal(decodeGame(disk).save?.cash, 0);
    assert.equal(decodeGame(disk).save?.expansions.length, 2);
    assert.ok(await state().create(character));
    assert.equal(state().save?.stallLevel, 1);
    assert.deepEqual(state().save?.expansions, []);
    assert.ok(state().titles.firstSale);
    for (const [day, cash] of [[1, 100000], [60, 100000], [300, 29999], [300, 30000]] as const) {
      const prep = { ...makeSave(), day, cash, year: Math.ceil(day / 60) };
      useGame.setState({ save: prep, shift: null, paused: false });
      state().start();
      state().slot(0, 'batter');
      Object.assign(state().shift!.stats, { visits: 5, buyers: 5, sold: 15, qualityCount: 15, qualitySum: 15 });
      state().suspend();
      const frozen = state().shift;
      state().slot(0, 'beans');
      assert.equal(state().shift,frozen);
      assert.deepEqual(frozen!.slots.slice(0,2).map(slot=>slot.phase),['batter','empty']);
      state().step(600000);
      assert.equal(state().shift, frozen);
      await new Promise(resolve => setImmediate(resolve));
      assert.deepEqual(decodeGame(disk).shift, JSON.parse(JSON.stringify(frozen)));
      const before: string | null = disk;
      fail = true;
      assert.equal(await state().close(), false);
      assert.equal(disk, before);
      assert.equal(state().paused, true);
      fail = false;
      let release!: () => void;
      hold = new Promise<void>(resolve => { release = resolve; });
      state().suspend();
      await new Promise(resolve => setImmediate(resolve));
      if (cash === 29999) assert.equal(state().rescue?.unpaid, 1);
      const pending = state().close(state().rescue ? 'decline' : undefined);
      assert.equal(await state().close(), false);
      assert.equal(disk, before);
      release();
      assert.ok(await pending);
      hold = undefined;
      const closed = decodeGame(disk);
      assert.equal(closed.shift, undefined);
      assert.equal(closed.save!.history[0]!.fame!.quality, 1);
      assert.equal(closed.save!.fame.score, 2);
      assert.equal(closed.save?.history.length, 1);
      assert.equal(closed.save?.cash, Math.max(0, cash - dailyExpenses(prep).total));
      if (day < 300) {
        const advance = day === 1 ? state().next : state().nextSeason;
        assert.deepEqual(await Promise.all([advance(), advance()]), [true, false]);
        assert.equal(decodeGame(disk).save?.day, day + 1);
      } else {
        state().start();
        assert.equal(state().shift, null);
        assert.equal(closed.save?.endReason, cash === 30000 ? 'survived' : 'bankrupt');
        const stamp = { date: '2026-12-13', year: 1, day: 1 };
        const titles = { firstSale: stamp, snowSeller: stamp, failure: stamp };
        useGame.setState({ titles, newTitles: ['snowSeller'] });
        assert.ok(await state().create(character));
        assert.deepEqual(state().newTitles, []);
        assert.deepEqual(decodeGame(disk).titles, titles);
        const fresh: Save = decodeGame(disk).save!;
        assert.ok(fresh.runId && fresh.runId !== closed.save?.runId);
        const expected = newGame(character, undefined, 'fish', closed.save!.foodProgress)!;
        assert.deepEqual(fresh, JSON.parse(JSON.stringify(prepareSupport({ ...expected, eventDay: 1, runId: fresh.runId }))));
      }
    }
    const fixture = promotionFixture(4);
    useGame.setState({ ...fixture, paused: true, busy: false });
    const prior = disk;
    fail = true;
    assert.equal(await state().close(), false);
    assert.equal(disk, prior);
    fail = false;
    assert.ok(await state().close());
    assert.equal(decodeGame(disk).save?.history[0]?.bundlePromotion?.multiplierBonus, .1);
    assert.equal(await state().close(), false);
    assert.ok(await state().next());
    assert.equal(todayPromotion(decodeGame(disk).save!)?.multiplierBonus, .1);

    // DEV-014: the async write lock covers both the reward and its receipt.
    await state().create(character);
    fail = true;
    assert.equal(await state().claim(), false);
    assert.equal(state().save!.attendance, undefined);
    fail = false;
    assert.deepEqual(await Promise.all([state().claim(), state().claim()]), [true, false]);
    const claimed = decodeGame(disk).save!.attendance!;
    assert.equal(claimed.step, 1);
    const richBag = { ...claimed, grants: 1, bag: { fame: 2 } };
    useGame.setState({ save: { ...state().save!, attendance: richBag, support: { purchased: { fame: 4 } } } });
    await state().create(character);
    assert.deepEqual(decodeGame(disk).save!.attendance, richBag);
    assert.equal(state().save!.support?.purchased, undefined);
    assert.equal(await state().claim(), false);
    const ready = { ...state().save!, cash: 4500 };
    useGame.setState({ save: ready });
    const adOrder = { target: 'ingredients', order: { batter: 1 } } as const;
    assert.ok(await state().checkout(ready, adOrder, 'completed'));
    assert.equal(await state().checkout(ready, adOrder, 'completed'), false);
    assert.equal(state().save!.cash, 500);
    state().start();
    state().suspend();
    assert.ok(await state().crisis('supply', 'cream', 'completed'));
    assert.equal(decodeGame(disk).shift?.ingredients.cream, 50);
    assert.equal(await state().crisis('supply', 'cream', 'completed'), false);
    assert.equal(await state().close(), false);
    assert.equal(state().rescue?.waiver, 0);
    fail = true;
    assert.equal(await state().close('grant'), false);
    assert.equal(state().save?.attendance?.grants, 1);
    fail = false;
    assert.ok(await state().close('grant'));
    assert.equal(decodeGame(disk).save?.attendance?.grants, 0);
    assert.equal(decodeGame(disk).save?.phase, 'settlement');
    assert.equal(await state().close('grant'), false);

    const low = { ...makeSave(), energy: { remaining: 4, anchor: 10 } };
    useGame.setState({ save: low, shift: null, paused: false });
    state().start();
    state().pause();
    state().step(60000);
    assert.equal(state().shift?.energy?.remaining, 4);
    state().pause();
    state().step(29999);
    state().slot(0, 'batter');
    assert.ok(state().shift!.energy!.remaining > 0);
    state().step(2);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(decodeGame(disk).save?.history[0]?.energy?.status, '체력 소진 강제 마감');
    assert.ok(await state().next());
    state().rest();
    state().rest();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(decodeGame(disk).save?.history.length, 2);

    const legacy = syncDevelopment({ ...makeSave(), day: 29, survivedDays: 28, cash: 100000,
      initialLimits: undefined, initialLimitAwards: undefined, currentStats: { ...defaultStats, cooking: 20, looks: 19 } });
    disk = encodeGame(legacy, {});
    useGame.setState({ loaded: false, save: null, shift: null });
    await state().load();
    const restored = state().save!;
    assert.deepEqual(JSON.parse(disk!).save.initialLimitAwards, { cooking: 29 });
    fail = true;
    assert.equal(await state().develop(restored, 'looks'), false);
    assert.equal(state().save, restored);
    assert.equal(decodeGame(disk).save!.initialLimits!.looks, 10);
    fail = false;
    assert.ok(await state().develop(restored, 'looks'));
    assert.equal(decodeGame(disk).save!.initialLimits!.looks, 11);
    useGame.setState({ shift: startShift({ ...state().save!, cash: 0 }) });
    assert.ok(await state().close());
    assert.equal(state().save!.endReason, 'bankrupt');
    const expanded = { ...character, stats: { ...defaultStats, looks: 11, capital: 1, luck: 3 } };
    assert.ok(await state().create(expanded));
    const fresh = decodeGame(disk).save!;
    assert.deepEqual(fresh.initialLimits, { ...defaultInitialLimits, cooking: 11, looks: 11 });
    assert.deepEqual(fresh.initialLimitAwards, {});
    assert.deepEqual(fresh.currentStats, expanded.stats);

    // DEV-019: a live sale saves the unlock with its checkpoint and a new run carries both forward.
    const saleFixture = promotionFixture(0);
    const progress = saleFixture.save.foodProgress!;
    const salePrep = { ...saleFixture.save, foodProgress: { ...progress,
      achievements: { ...progress.achievements, fishSold: 995 } } };
    const live = tick(salePrep, { ...saleFixture.shift, arrivals: [1] }, 2, random);
    useGame.setState({ save: salePrep, shift: live, paused: false });
    state().serve(live.customers[0]!.id);
    assert.deepEqual(state().save?.foodProgress?.pending, ['gukhwappang']);
    assert.equal(canSelectFood('gukhwappang', state().save?.foodProgress), true);
    assert.deepEqual(state().save?.equipment, salePrep.equipment);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(decodeGame(disk).save?.foodProgress?.pending, ['gukhwappang']);
    assert.equal(await state().create(character, 'takoyaki'), false);
    fail = true;
    await state().dismissFoodUnlocks();
    assert.deepEqual(state().save?.foodProgress?.pending, ['gukhwappang']);
    fail = false;
    await state().dismissFoodUnlocks();
    assert.deepEqual(decodeGame(disk).save?.foodProgress?.pending, []);
    assert.deepEqual(decodeGame(disk).save?.foodProgress?.unread, ['gukhwappang']);
    assert.ok(await state().create(character, 'fish'));
    const replacement = decodeGame(disk);
    assert.equal(replacement.shift, undefined);
    assert.equal(replacement.save?.foodProgress?.achievements.fishSold, 1000);
    assert.deepEqual(replacement.save?.foodProgress?.unlocked, ['fish', 'gukhwappang']);
  } finally {
    if (original) require.cache[path] = original;
    else delete require.cache[path];
  }
});

const install = (s: Save) => installGrill(s, equipmentQuote(s));

test('equipment approvals, boundaries and annual ledger', () => {
  const base = { ...makeSave(), cash: 50000 };
  assert.equal(install(base), base);
  const two = { ...base, stallLevel: 2 as const };
  const short = { ...two, cash: 49999 };
  assert.equal(install(short), short);
  const broke = install(two);
  assert.equal(broke.cash, 0);
  assert.equal(install({ ...broke, cash: 50000 }).equipment.length, 2);
  const closed = settle(broke, startShift(broke));
  assert.equal(closed.endReason, 'bankrupt');
  assert.equal(install(closed), closed);
  assert.equal(closed.history[0]?.profit, -dailyExpenses(two).total);
  for (const [stallLevel, count] of [[1,1],[2,2],[3,3],[4,4],[5,6]] as const) {
    let save: Save = { ...base, day: 60, stallLevel, cash: 900000 };
    for (let i = 1; i < count; i++) {
      const quote = equipmentQuote(save);
      save = installGrill(save, quote);
      assert.equal(installGrill(save, quote), save);
    }
    assert.equal(install(save), save);
    assert.equal(save.cash, 900000 - (count - 1) * 50000);
    const shift = startShift(save);
    assert.equal(new Set(shift.slots.map(s => s.slotId)).size, count * 6);
    const end = settle(save, shift);
    assert.equal(end.history[0]?.cashFlow?.equipment, (count - 1) * 50000);
    assert.equal(report(end, 1).equipmentCost, (count - 1) * 50000);
    assert.equal(report(end).equipmentPurchases.length, count - 1);
    assert.deepEqual(nextYear(end).equipment, save.equipment);
  }
});

test('six grills share stock, preserve independent slots, reject replay and close once', () => {
  let save: Save = { ...makeSave(), stallLevel: 5, cash: 900000, ingredients: { batter: 36, beans: 30, cream: 6 } };
  for (let i = 1; i < 6; i++) save = install(save);
  let shift = startShift(save, random);
  for (let i = 0; i < 36; i++) {
    const target = shift.slots[i]!;
    shift = operateSlot(save, shift, target);
    assert.equal(operateSlot(save, shift, target), shift);
    shift = operateSlot(save, shift, i, i < 6 ? 'cream' : 'beans');
    shift = operateSlot(save, shift, i);
  }
  assert.equal(shift.ingredients.batter, 0);
  const timing = cookTiming(save.currentStats.cooking);
  shift = tick(save, shift, timing.ready, random);
  shift = operateSlot(save, shift, 0);
  assert.equal(shift.slots[6]?.phase, 'cook');
  assert.ok(shift.customers.length);
  const restored = decodeGame(encodeGame(save, {}, shift));
  assert.deepEqual(restored.shift, JSON.parse(JSON.stringify(shift)));
  shift = restored.shift!;
  for (let i = 1; i < 36; i++) shift = operateSlot(save, shift, i);
  shift = tick(save, shift, timing.ready, random);
  for (const target of shift.slots) {
    shift = operateSlot(save, shift, target);
    assert.equal(operateSlot(save, shift, target), shift);
  }
  assert.equal(shift.food.beans.length, 30);
  assert.equal(shift.food.cream.length, 6);
  assert.equal(operateSlot(save, shift, 35), shift);
  const result = settle(save, shift).history[0]!;
  assert.equal(result.wasteBreakdown?.unsold, 36);
  assert.equal(result.upkeep, 16000);
  const failure: Save = { ...save, equippedTitle: 'failure' };
  let burnt = tick(failure, restored.shift!, timing.burn, random);
  const target = burnt.slots[35]!;
  burnt = operateSlot(failure, burnt, target);
  assert.equal(operateSlot(failure, burnt, target), burnt);
  const loss = settle(failure, burnt).history[0]!;
  assert.equal(loss.wasteBreakdown?.burnt, 36);
  assert.equal(loss.cashFlow?.failureRefund, 30 * 40 + 6 * 44);
  assert.equal(loss.cashFlow?.failureRefund, settle(failure, tick(failure, restored.shift!, timing.burn)).history[0]?.cashFlow?.failureRefund);
});

test('legacy expanded stall restores a single active grill without new costs', () => {
  const save = expandStall(expandStall({ ...makeSave(), cash: 900000 }, 1, 2), 2, 3);
  let shift = startShift(save, random);
  for (const id of ['batter','beans','batter'] as const) shift = operateSlot(save, shift, 4, id);
  shift = tick(save, shift, 3000, random);
  const old = JSON.parse(encodeGame(save, {}, shift));
  delete old.save.equipment;
  for (const slot of old.shift.slots) { delete slot.equipmentId; delete slot.slotId; delete slot.startedAt; }
  const restored = decodeGame(JSON.stringify(old));
  assert.deepEqual(restored.save, JSON.parse(JSON.stringify(save)));
  assert.deepEqual(restored.shift, JSON.parse(JSON.stringify(shift, (k,v) => k === 'startedAt' ? undefined : v)));
});

test('each active flavor uses the same single golden-hands window on both grills', () => {
  for (const flavor of recipeIds) {
    const base = makeSave();
    const save = install({ ...base, cash: 150000, stallLevel: 2, equippedTitle: 'goldenHands',
      ingredients: { ...base.ingredients, [flavor]: 2 },
      recipes: { ...recipeState(base), unlocked: [...recipeIds], active: [flavor] } });
    let shift = startShift(save, random);
    for (const i of [0, 6]) {
      for (const id of ['batter', flavor, 'batter'] as const) shift = operateSlot(save, shift, i, id);
    }
    const ideal = cookTiming(save.currentStats.cooking, 0.15).ideal;
    for (let side = 0; side < 2; side++) {
      shift = tick(save, shift, ideal, random);
      for (const i of [0, 6]) shift = operateSlot(save, shift, i);
    }
    assert.deepEqual(shift.food[flavor], [90, 90]);
    assert.equal(settle(save, shift).history[0]?.production?.[flavor]?.best, 2);
  }
});

test('last day separates all investments and honors the last shared portion', () => {
  const save = install(purchaseRecipe(expandStall({ ...makeSave(), day: 300, year: 5, cash: 500000,
    ingredients: { batter: 1, beans: 1, cream: 0 } }, 1, 2), 'chocolate'));
  const shift = operateSlot(save, startShift(save), 6);
  assert.equal(operateSlot(save, shift, 0), shift);
  const final = settle(save, shift);
  assert.equal(final.endReason, 'survived');
  assert.equal(final.cash, 270000 - dailyExpenses(save).total);
  assert.equal(install(final), final);
  assert.equal(report(final).equipmentCost, 50000);
  assert.equal(final.history[0]?.cashFlow?.investment, 230000);
  assert.equal(final.history[0]?.wasteBreakdown?.unfinished, 1);
});

test('capacity by level, atomic mixed orders and immediate expansion', () => {
  for (const stallLevel of [1, 2, 3, 4, 5] as const) {
    const save = { ...makeSave(), cash: 5000000, stallLevel, ingredients: { batter: 0, beans: 0, cream: 0 } };
    const max = [24, 36, 54, 72, 108][stallLevel - 1]!;
    const order = { batter: 1, beans: 1, cream: max - 8 };
    assert.equal(storage(save, order).remaining, 0);
    assert.equal(buyIngredientOrder(save, { ...order, beans: 2 }), save);
    const full = buyIngredientOrder(save, order);
    assert.equal(storage(full).used, max);
    assert.equal(buyIngredients(full, 'cream'), full);
    if (stallLevel === 1) {
      const larger = expandStall(full, 1, 2);
      assert.deepEqual(larger.ingredients, full.ingredients);
      assert.equal(storage(larger).remaining, 12);
      assert.notEqual(buyIngredients(larger, 'beans'), larger);
    }
  }
});

test('customer identity, independent deadlines, admission and checkpoint accounting', () => {
  for (const stallLevel of [1, 2, 3, 4, 5] as const) {
    const save = { ...makeSave(), stallLevel };
    const n = [3, 5, 7, 10, 15][stallLevel - 1]!;
    const arrivals = Array.from({ length: n + 2 }, (_, i) => i + 1);
    let s = tick(save, { ...startShift(save), arrivals, returnVisits: {} }, n + 1, () => 0);
    assert.equal(s.customers.length, n);
    assert.equal(s.stats.traffic!.overflow, 1);
    assert.ok(s.stats.traffic!.missedEstimate > 0);
    s.food.beans = Array(12).fill(90);
    const target = s.customers[1]!;
    s = sell(save, s, target.id);
    assert.equal(s.completed![0]!.paid, s.stats.revenue);
    assert.equal(sell(save, s, target.id), s);
    s = tick(save, s, 1, () => 0);
    assert.equal(s.customers.length, n);
    const restored = decodeGame(encodeGame(save, {}, s)).shift!;
    assert.deepEqual(restored.customers, s.customers);
    assert.equal(sell(save, restored, target.id), restored);
    const deadline = s.customers[0]!.deadline;
    s = tick(save, { ...restored, arrivals: [...arrivals, deadline] }, deadline - s.elapsed, () => 0);
    assert.equal(s.customers.length, n);
    assert.equal(s.stats.traffic!.timedOut, 1);
    const closed = settle(save, s);
    const r = report(closed);
    assert.equal(r.attempts, n + 3);
    assert.equal(r.closing, n);
    assert.equal(r.buyers, 1);
    assert.equal(r.timedOut, 1);
    assert.equal(r.overflow, 1);
    delete closed.history[0]!.traffic;
    assert.equal(report(closed).attempts, undefined);
  }
});

test('fame thresholds, sample minimums, daily bounds and first crossing', () => {
  assert.deepEqual([0,99,100,299,300,599,600,999,1000].map(n => stageAt(n).multiplier),
    [1,1,1.25,1.25,1.6,1.6,2.1,2.1,2.8]);
  const zero = initialFame(1);
  const calc = (visits: number, buyers: number, sold = 15, made = 10, failed = 0) =>
    scoreDay(zero,1,{ visits,buyers,sold,made,failed }).change;
  assert.deepEqual([3,4,16,20].map(n => calc(n,n).sales),[0,1,4,4]);
  assert.deepEqual([calc(9,9),calc(10,10),...[7,8,16,18,19].map(n => calc(20,n))].map(x=>x.service),[0,2,-2,0,1,1,2]);
  assert.equal(calc(10,10,0).gain,0);
  assert.deepEqual([calc(0,0,0,6,3),calc(0,0,0,8,3),calc(0,0,0,7,3)].map(x=>x.failure),[0,0,-1]);
  const bad = { visits:10,buyers:0,sold:0,made:0,failed:10 };
  assert.equal(scoreDay(zero,1,bad).state.score,0);
  const good = { visits:20,buyers:20,sold:60,made:60,failed:0,qualityCount:60,qualitySum:60 };
  const high = scoreDay({ ...zero, score:998,peak:998,qualityCarry:.25 },150,good);
  assert.equal(high.change.gain,6);
  assert.equal(high.state.qualityCarry,.25);
  assert.equal(high.change.delta,2);
  const down = scoreDay(high.state,151,bad);
  assert.equal(down.change.loss,3);
  assert.equal(down.state.score,997);
  assert.equal(down.state.peak,1000);
  assert.equal(scoreDay(down.state,152,good).state.reached[1000],150);
});

test('Q1 uses individual FIFO sale credits once and carries fractional points', () => {
  assert.deepEqual([60,80,85,90,95,99].map(qualityCredit),[0,0,1/3,2/3,1,1]);
  const save = makeSave();
  const shift = tick(save,{...startShift(save), arrivals:[1]},10,()=>.1);
  const order = {...shift.customers[0]!,items:{beans:2,cream:1},quantity:3,bundleOrder:true};
  const sold = sell(save,{...shift,customers:[order],food:{beans:[60,85,100],cream:[95]}},order.id);
  assert.deepEqual(sold.food.beans,[100]);
  assert.equal(sold.stats.qualityCount,3);
  assert.equal(sold.stats.qualitySum,1+1/3);
  const resumed = decodeGame(encodeGame(save,{},sold)).shift!;
  assert.deepEqual(resumed.food,sold.food);
  assert.equal(resumed.stats.qualitySum,sold.stats.qualitySum);
  assert.equal(resumed.cash,sold.cash);
  assert.equal(sell(save,resumed,order.id),resumed);
  assert.equal(sell(save,sold,order.id),sold);
  let state = initialFame(1);
  for (const [n,c,q,left] of [[14,1,0,0],[15,.6,0,.6],[14,1,0,.6],[15,.7,1,.3],[15,.8,1,.1]] as const) {
    const result = scoreDay(state,1,{visits:5,buyers:5,made:30,failed:0,sold:n,qualityCount:n,qualitySum:n*c});
    assert.equal(result.change.quality,q);
    assert.ok(Math.abs(result.state.qualityCarry-left)<1e-12);
    state = result.state;
  }
});

test('manual inputs affect only the selected slot through collection', () => {
  const save = makeSave();
  const start = startShift(save);
  const { ready } = cookTiming(save.currentStats.cooking);
  let shift = start;
  for (const ingredient of ['batter', 'beans', 'batter', 'batter', 'batter'] as const) {
    const slot = shift.slots[0]!;
    if (slot.phase === 'cook' || slot.phase === 'flipped') shift = tick(save, shift, ready);
    shift = operateSlot(save, shift, slot, ingredient);
    assert.equal(operateSlot(save, shift, slot, ingredient), shift);
    assert.deepEqual(shift.slots.slice(1), start.slots.slice(1));
  }
  assert.equal(shift.ingredients.batter, start.ingredients.batter - 1);
  assert.equal(shift.ingredients.beans, start.ingredients.beans - 1);
  assert.equal(shift.food.beans.length, 1);
});

test('growth scales forecast and opening once, supports several visitors per window', () => {
  const base = { ...newGame(character)!, schedule: { open: 17, close: 20 } };
  assert.deepEqual(stalls.map(s => influx({ ...base, stallLevel: s.level }).multiplier),[1,1.1,1.2,1.35,1.5]);
  assert.equal(forecastShift(base).visitors,8);
  assert.equal(startShift(base, () => .5).arrivals.length,15);
  const high: Save = { ...base, stallLevel: 5, fame: { score: 1000, peak: 1000, reached: {} } };
  const shift = startShift(high, () => .5);
  assert.equal(forecastShift(high).visitors,33);
  assert.equal(shift.arrivals.length,30);
  assert.equal(new Set(shift.arrivals).size,30);
  const burst = tick(high,{ ...shift, arrivals: shift.arrivals.map(() => 1) },2,() => .1);
  assert.equal(burst.customers.length,15);
  assert.equal(burst.stats.traffic!.overflow,15);
  assert.equal(tick(high,burst,1).stats.visits,15);
  assert.equal(burst.cash,high.cash);
  assert.equal(burst.stats.sold,0);
});

test('snapshot, ledger, title and new winter preserve exactly one award', () => {
  const save = { ...makeSave(), day: 60, fame: { ...initialFame(1), score: 99, peak: 99 } };
  Object.assign(save.career!.initialStats, { location: 1 });
  const shift = startShift(save);
  Object.assign(shift.stats,{ visits: 10, buyers: 9, sold: 15, qualityCount: 15, qualitySum: 9 });
  shift.stats.traffic!.overflow = 50;
  const restored = decodeGame(encodeGame(save,{},shift));
  assert.deepEqual(restored.shift!.arrivals,shift.arrivals);
  assert.deepEqual(restored.shift!.influx,shift.influx);
  const end = settle(restored.save!,restored.shift!);
  assert.equal(end.fame.score,102);
  assert.equal(end.fame.reached[100],60);
  assert.equal(settle(end,shift),end);
  assert.equal(report(end,1).famePeak,undefined);
  const awards = collectTitles({},end,'today').collection;
  assert.ok(awards.wordOfMouth);
  assert.equal(awards.marketing,undefined);
  const next = nextYear(decodeGame(encodeGame(end,awards)).save!);
  assert.equal(next.fame.score,102);
  assert.equal(next.fame.qualityCarry,.6);
  assert.equal(startShift(next).influx.fame,1.25);
  assert.equal(settle(next,shift),next);
  const fresh = decodeGame(encodeGame(makeSave(),awards));
  assert.equal(fresh.save!.fame.score,0);
  assert.ok(fresh.titles.wordOfMouth);
});

test('legacy checkpoint keeps visits without retroactive growth', () => {
  const save = { ...makeSave(), totalSold: 900, stallLevel: 2 as const };
  const shift = startShift(save);
  const old = JSON.parse(encodeGame(save,{},shift));
  delete old.save.fame;
  delete old.shift.influx;
  delete old.shift.stats.qualityCount;
  delete old.shift.stats.qualitySum;
  Object.assign(old.shift.stats,{visits:5,buyers:5,sold:15});
  const loaded = decodeGame(JSON.stringify(old));
  assert.equal(loaded.save!.fame.score,0);
  assert.equal(loaded.save!.fame.qualityCarry,0);
  assert.equal(loaded.shift!.stats.qualityCount,0);
  assert.equal(settle(loaded.save!,loaded.shift!).history.at(-1)!.fame!.quality,0);
  assert.equal(loaded.shift!.influx.multiplier,1);
  assert.deepEqual(loaded.shift!.arrivals,shift.arrivals);
});

test('final and bankrupt closes retain fame with no further growth', () => {
  for (const cash of [0,100000]) {
    const save = { ...makeSave(), day: 300, year: 5, cash };
    const shift = startShift(save);
    Object.assign(shift.stats,{ visits: 4, buyers: 4, sold: 12 });
    const end = settle(save,shift);
    assert.equal(end.endReason,cash ? 'survived' : 'bankrupt');
    assert.equal(end.fame.score,1);
    assert.equal(nextYear(end),end);
    assert.equal(settle(end,shift),end);
  }
});

test('annual fame includes opening peak, score drops and no award for missing history', () => {
  let save: Save = { ...makeSave(), cash: 10000000, fame: { score: 300, peak: 300, reached: { 300: 1 } } };
  for (let d = 1; d <= 60; d++) {
    const shift = startShift(save);
    if (d === 1) Object.assign(shift.stats, { visits: 10, buyers: 0, burnt: 10 });
    save = settle(save, shift);
    if (d < 60) save = nextDay(save);
  }
  const r = report(save,1);
  assert.deepEqual([r.fameStart,r.fameEnd,r.famePeak,r.fameChange,r.runPeak],[300,297,300,-3,300]);
  const legacy = { ...save, history: save.history.map(row => row.day === 8 ? { ...row, fame: undefined } : row) };
  assert.equal(report(legacy,1).famePeak,undefined);
  assert.equal(report(legacy).fameChange,undefined);
  assert.equal(report(legacy).runPeak,undefined);
});

test('opening score and arrivals survive mid-shift resume, inconsistent checkpoints fail closed', () => {
  const save = makeSave();
  const shift = tick(save,startShift(save,random),10000,random);
  const raw = encodeGame(save,{},shift);
  const restored = decodeGame(raw).shift!;
  assert.deepEqual(tick(save,restored,10000,random).customers,tick(save,shift,10000,random).customers);
  const invalid = JSON.parse(raw);
  invalid.shift.influx.day++;
  assert.throws(() => decodeGame(JSON.stringify(invalid)), /opening demand/);
  invalid.save.fame.score = -1;
  assert.throws(() => decodeGame(JSON.stringify(invalid)), /Invalid fame/);
});

test('C2 review limits and expansion preview use seven completed days including zero orders', () => {
  assert.deepEqual(stalls.map(s => s.maxEmployees), [0, 0, 1, 2, 3]);
  assert.deepEqual(stalls.map(s => s.maxCookingEquipment), [1, 2, 3, 4, 6]);
  const base = { ...makeSave(), stallLevel: 2 as const, cash: 600000 };
  const row = settle(base, startShift(base)).history[0]!;
  const history = [999999, 0, 0, 0, 0, 0, 0, 105000].map((amount, i) =>
    ({ ...row, day: i + 1, profit: i === 0 ? 90000 : -1000, cashFlow: { ...row.cashFlow!, ingredientPurchases: amount } }));
  const save = { ...base, day: 9, history };
  const plan = expansionPreview(save, 1)!;
  assert.deepEqual(plan.recent, { days: 7, spending: 15000, profit: -1000, visits: 0, sold: 0, completion: undefined });
  assert.equal(plan.afterExpansion, 350000);
  assert.equal(plan.equipment, 50000);
  assert.equal(plan.balanceAfter, 300000);
  assert.equal(plan.expenses.total, 14000);
  assert.equal(plan.reserve, 143000);
  assert.equal(plan.surplus, 157000);
  assert.equal(plan.shortfall, 0);
  assert.equal(expansionPreview(save, 99)!.count, 2);
  assert.equal(expansionPreview({ ...save, equippedTitle: 'recovery' })!.reserve, 139500);
  const risky = { ...save, cash: 250000 };
  assert.equal(expansionPreview(risky, 1)!.shortfall, 193000);
  const expanded = expandStall(risky, 2, 3);
  assert.equal(expanded.cash, 0);
  assert.equal(expanded.equipment.length, 1);
  assert.equal(expandStall(expanded, 2, 3), expanded);
  assert.equal(expansionPreview({ ...save, stallLevel: 5 }), undefined);
  assert.equal(expansionPreview(base)!.recent.days, 0);
  assert.equal(expansionPreview(base)!.recent.spending, undefined);
  assert.equal(expansionPreview(base)!.reserve, 98000);
  const partial = expansionPreview({ ...base, day: 3, history: history.slice(0, 2) })!;
  assert.equal(partial.recent.days, 2);
  assert.equal(partial.reserve, 1597999);
  assert.equal(expansionPreview({ ...base, day: 2, history: [{ ...row, cashFlow: undefined }] })!.recent.spending, undefined);
});

test('pre-C2 in-flight upkeep is grandfathered once; ledgers, equipment and excess stock survive reload', () => {
  const base = { ...makeSave(), cash: 2000000 };
  const old = install(expandStall(base, 1, 2));
  const migrated = { ...old, cash: old.cash - 100000, expansions: old.expansions.map(e =>
    ({ ...e, cost: 250000, cashAfter: e.cashAfter - 100000 })),
    prepSpending: { ...old.prepSpending, investment: 300000, expansion: 250000 } };
  const shift = startShift(migrated);
  delete shift.openingUpkeep;
  const raw = decodeGame(encodeGame(migrated, {}, shift));
  assert.equal(raw.shift!.openingUpkeep, 9000);
  assert.equal(raw.save!.cash, 1700000);
  assert.deepEqual(raw.save!.equipment, migrated.equipment);
  const closed = settle(raw.save!, raw.shift!);
  assert.equal(closed.history[0]!.upkeep, 9000);
  assert.equal(closed.cash, 1686000);
  assert.equal(settle(closed, raw.shift!), closed);
  const next = nextDay(decodeGame(encodeGame(closed, {})).save!);
  const newShift = decodeGame(encodeGame(next, {}, startShift(next))).shift!;
  assert.equal(newShift.openingUpkeep, 7000);
  const again = settle(next, newShift);
  assert.equal(again.history[0]!.upkeep, 9000);
  assert.equal(again.history[1]!.upkeep, 7000);
  assert.equal(report(again).expansion, 250000);
  assert.equal(report(again).totalInvestment, 300000);
  const over = { ...base, stallLevel: 3 as const, ingredients: { batter: 600, beans: 0, cream: 0 } };
  const restored = decodeGame(encodeGame(over, {})).save!;
  assert.equal(storage(restored).remaining, -6);
  assert.equal(restored.ingredients.batter, 600);
  assert.equal(buyIngredients(restored, 'cream'), restored);
  const used = { ...restored, ingredients: { ...restored.ingredients, batter: 530 } };
  assert.equal(storage(buyIngredients(used, 'cream')).remaining, 0);
});

test('cream cheese alternative counts successful manufacture once across both mastery paths', () => {
  for (let skill = 1; skill <= 10; skill++) {
    const base = makeSave();
    const save = { ...base, currentStats: { ...defaultStats, cooking: skill },
      recipes: { ...recipeState(base), metrics: { beans: { ...defaultMetrics(), made: 499, failed: 600 } } } };
    const start = startShift(save, random);
    const unfinished = operateSlot(save, start, 0);
    assert.deepEqual(pendingMastery(save, unfinished), []);
    assert.deepEqual(pendingMastery(settle(save, unfinished)), []);
    const cooked = cook(save, start, 1);
    assert.equal(masteryProgress(save, 'made', cooked), 500);
    assert.equal(masteryProgress(save, 'best', cooked), Number(skill >= 5));
    assert.deepEqual(pendingMastery(save, cooked), ['creamCheese']);
    const closed = settle(save, cooked);
    assert.equal(masteryProgress(closed, 'made'), 500);
    assert.deepEqual(closed.history[0]!.unlockedRecipes, ['creamCheese']);
    const restored = decodeGame(encodeGame(closed, { firstSale: { date: '2026-12-15', year: 1, day: 1 } }));
    assert.ok(restored.titles.firstSale);
    assert.equal(recipeState(restored.save!).unlocked.filter(id => id === 'creamCheese').length, 1);
    assert.deepEqual(pendingMastery(restored.save!), []);
  }
});

test('an existing 500-made ledger grants the alternative on restore without replaying settlement', () => {
  const base = makeSave();
  const saved = { ...base, recipes: { ...recipeState(base), metrics: {
    beans: { ...defaultMetrics(), made: 350 }, cream: { ...defaultMetrics(), made: 150 },
  } } };
  const loaded = decodeGame(encodeGame(saved, {})).save!;
  assert.deepEqual(recipeState(loaded).unlocked, ['beans','cream','creamCheese']);
  assert.deepEqual(loaded.history, []);
  assert.equal(loaded.cash, saved.cash);
  assert.deepEqual(decodeGame(encodeGame(loaded, {})).save, loaded);
});

test('burns and low quality cannot finish mastery; meeting both thresholds unlocks once', () => {
  const base = makeSave();
  const save = { ...base, career: { ...careerState(base), bestMade: 199 },
    recipes: { ...recipeState(base), metrics: { beans: { ...defaultMetrics(), made: 499, best: 199 } } } };
  let shift = startShift(save, random);
  for (const ingredient of ['batter', 'beans', 'batter'] as const)
    shift = operateSlot(save, shift, 0, ingredient);
  const poor = operateSlot(save, operateSlot(save, shift, 0), 0);
  const burnt = tick(save, shift, cookTiming(5).burn, random);
  for (const bad of [poor, burnt]) {
    const closed = settle(save, bad);
    assert.equal(masteryProgress(closed, 'made'), 499);
    assert.ok(!recipeState(closed).unlocked.includes('creamCheese'));
  }
  const good = settle(save, cook(save, startShift(save, random), 1));
  assert.equal(masteryProgress(good, 'best'), 200);
  assert.equal(masteryProgress(good, 'made'), 500);
  assert.deepEqual(good.history[0]!.unlockedRecipes, ['creamCheese']);
});

test('QA-002: six grills, 36 independent slots and 15 customers trade while cooking', () => {
  let save: Save = {...makeSave(),cash:3000000,ingredients:{batter:60,beans:60,cream:0}};
  for (const target of [2,3,4,5] as const) save = expandStall(save,save.stallLevel,target);
  while (save.equipment.length < 6) {
    const next = install(save);
    assert.notEqual(next,save);
    save = next;
  }
  let s = cook(save,{...startShift(save,random),arrivals:[]},6);
  const resume = () => {
    const restored = decodeGame(encodeGame(save,{},s)).shift!;
    assert.deepEqual(restored,JSON.parse(JSON.stringify(s)));
    s = restored;
  };
  for (let i = 0; i < s.slots.length; i++) {
    for (const id of ['batter','beans','batter'] as const) {
      s = operateSlot(save, s, i, id);
      resume();
    }
  }
  assert.ok(s.slots.every(slot=>slot.phase==='cook'));
  assert.equal(new Set(s.slots.map(slot=>slot.slotId)).size,36);
  assert.equal(s.ingredients.batter,18);
  s = tick(save,{...s,arrivals:Array.from({length:16},(_,i)=>s.elapsed+i+1)},20,random);
  resume();
  assert.equal(s.customers.length,15);
  assert.equal(s.stats.traffic!.overflow,1);
  s = sell(save,s,15);
  resume();
  assert.equal(s.stats.qualityCount,3);
  assert.equal(s.stats.buyers,1);
  assert.equal(sell(save,s,15),s);
  s = tick(save,s,cookTiming(save.currentStats.cooking).burn,random);
  const r = settle(save,s).history[0]!;
  assert.equal(r.wasteBreakdown!.burnt,36);
  assert.equal(r.visits,r.buyers+r.traffic!.timedOut+r.traffic!.closing);
  assert.equal(r.cashFlow!.investment,1800000);
});

test('QA-002: 300 days of real sales, replenishment, expansion, recovery and cash reconciliation', () => {
  for (const expand of [false,true]) {
    const initial = 20000000;
    let save: Save = {...makeSave(),schedule:{open:17,close:20},cash:initial};
    let investment = 0, purchases = 0, mandatory = 0, revenue = 0, points = 0;
    for (let d=1;d<=300;d++) {
      const opening = save.cash;
      if (expand && [10,61,121,181].includes(d)) {
        const next = stalls.at(save.stallLevel)!;
        save = expandStall(save,save.stallLevel,next.level);
        assert.equal(save.stallLevel,next.level);
        while (save.equipment.length < next.maxCookingEquipment) {
          const larger = install(save);
          assert.notEqual(larger,save);
          save = larger;
        }
      }
      if (save.ingredients.batter<36) save = buyIngredientOrder(save,{batter:1,beans:1});
      assert.ok(save.ingredients.batter>=36);
      let s = startShift(save,random);
      const serve = () => {
        for (const c of s.customers) s = sell(save,s,c.id);
      };
      for(let batch=0;batch<6;batch++) {
        s = cook(save,s,6);
        serve();
      }
      while (s.nextArrivalIndex<s.arrivals.length && s.food.beans.length>=3 && s.elapsed<s.duration) {
        s = tick(save,s,Math.max(1,s.arrivals[s.nextArrivalIndex]!-s.elapsed+1),random);
        serve();
      }
      s = tick(save,s,s.duration,random);
      const closed = settle(save,s);
      const r = closed.history.at(-1)!;
      const f = r.cashFlow!;
      assert.equal(f.openingCash,opening);
      assert.equal(r.visits+r.traffic!.overflow,s.arrivals.length);
      assert.equal(r.visits,r.buyers+r.traffic!.timedOut+r.traffic!.closing);
      assert.equal(r.qualityCount,r.sold);
      assert.equal(r.profit,r.revenue-r.ingredientCost-r.expiredIngredientCost!-r.living-r.upkeep!);
      investment+=f.investment;
      purchases+=f.ingredientPurchases;
      mandatory+=r.living+r.upkeep!;
      revenue+=r.revenue;
      points+=r.fame!.quality;
      assert.equal(closed.cash,initial+revenue-investment-purchases-mandatory);
      assert.equal(closed.history.length,d);
      save=decodeGame(encodeGame(closed,{})).save!;
      assert.equal(settle(save,s),save);
      if (d<300) {
        const next=d%60===0 ? nextYear(save,random) : nextDay(save,random);
        assert.equal(next.day,d+1);
        assert.deepEqual(next.fame,save.fame);
        assert.deepEqual(next.equipment,save.equipment);
        save=d%60===0 ? decodeGame(encodeGame(next,{})).save! : next;
      }
    }
    assert.equal(save.endReason,'survived');
    assert.equal(save.stallLevel,expand?5:1);
    assert.equal(investment,expand?1800000:0);
    assert.ok(points>0 && save.fame.peak>0);
    console.log('QA-002', {expand,investment,purchases,mandatory,revenue,points,peak:save.fame.peak,cash:save.cash});
  }
});

function promotionFixture(n: number, rate = 10, day = 1, unitPrices = { beans: 700, cream: 800 }) {
  const base = buyIngredients(newGame(character)!, 'cream');
  const bundle = { beans: 3, cream: 2, pricePercent: 100 - rate };
  const save = setSchedule({ ...base, day, year: Math.ceil(day / 60) },
    { ...base.schedule, unitPrices, bundles: [bundle] });
  let shift: Shift = { ...startShift(save, () => .01), arrivals: Array.from({ length: n }, (_, i) => i * 2 + 1),
    food: { beans: Array(20).fill(95), cream: Array(20).fill(95) } };
  for (let i = 0; i < n; i++) {
    shift = tick(save, shift, 2, random);
    const buyer = shift.customers[0]!;
    assert.ok(buyer.bundleOrder);
    shift = sell(save, shift, buyer.id);
  }
  return { save, shift };
}

test('B1 preserves inactive pairs, filters smaller offers and distributes only the maximum-based chance', () => {
  const { save } = promotionFixture(0);
  const pair = { beans: 1, cream: 1, pricePercent: 85 };
  const legacy = { ...save.schedule, bundles: [pair] };
  assert.equal(setSchedule(save, legacy), save);
  const old = decodeGame(encodeGame({ ...save, schedule: legacy }, {})).save!;
  assert.deepEqual(old.schedule.bundles, [pair]);
  assert.equal(forecastShift(old, true).bundleChance, 0);
  assert.equal(setSchedule(old, { ...legacy, bundles: [] }).schedule.bundles?.length, 0);
  const bundles = [3,4,5,6].map(n => ({ beans: n - 1, cream: 1, pricePercent: n === 3 ? 100 : 50 }));
  const active = setSchedule(old, { ...legacy, bundles });
  const markets = startShift(active, random).orderOffersByType.resident;
  const offers = markets[0]!.filter(x => x.fixed);
  assert.equal(offers.length, 4);
  const weights = [.32, .96, .96, .96];
  offers.forEach((offer, i) => assert.ok(Math.abs(offer.chance - .96 / 1.96 * weights[i]! / 3.2) < 1e-10));
  assert.deepEqual(markets[3]!.filter(x => x.fixed).map(x => x.items.beans), [5]);
  assert.ok(forecastShift(active, true).discount > 0);
  for (const [batter, beans, cream, count] of [[9,10,10,1],[30,5,20,1],[30,20,3,1],[30,20,0,0]] as const) {
    assert.equal(bundleCapacity({ ...active, ingredients: { batter, beans, cream } }, { beans: 3, cream: 2 }), count);
  }
});

test('W1 credits actual benefit once per buyer, scales from 0 to 4 and caps at ten percent', () => {
  for (let n = 0; n <= 4; n++) {
    const { shift } = promotionFixture(n, 2);
    const promo = closePromotion({ ...shift, completed: [...shift.completed!, ...shift.completed!] }, 'run', false);
    assert.equal(promo.eligibleBuyers, n);
    assert.equal(promo.referenceTotal, 3700 * n);
    assert.equal(promo.creditedDiscount, 74 * n);
    assert.ok(Math.abs(promo.multiplierBonus - .04 * Math.max(0,n-1)/3) < 1e-10);
  }
  const check = (rate: number, beans: number, cream: number) =>
    closePromotion(promotionFixture(4, rate, 1, { beans, cream }).shift, 'run', false);
  assert.equal(check(0,700,800).discountedBuyers, 0);
  assert.equal(check(50,700,800).multiplierBonus, .1);
  const inflated = check(50,1400,1600);
  assert.equal(inflated.actualDiscount, 14800);
  assert.equal(inflated.eligibleBuyers, 0);
  assert.equal(check(20,800,900).creditedDiscount, 340 * 4);
});

test('W1 excludes unpaid and expired orders and combines different paid sets with regular sales', () => {
  const { save: base } = promotionFixture(0,10,1,{beans:600,cream:700});
  const save = setSchedule(base, { ...base.schedule, bundles: [...base.schedule.bundles!, { beans: 2, cream: 1, pricePercent: 80 }] });
  let shift = tick(save, { ...startShift(save, random), arrivals: [1,2,3,4], food: { beans: Array(20).fill(95), cream: Array(20).fill(95) } }, 5, random);
  shift.customers[1] = { ...shift.customers[1]!, items: { beans: 2, cream: 1 }, quantity: 3 };
  shift.customers[2] = { ...shift.customers[2]!, items: { beans: 3, cream: 0 }, quantity: 3, bundleOrder: false };
  for (const c of shift.customers.slice(0,3)) shift = sell(save, shift, c.id);
  const promo = closePromotion(shift, 'run', false);
  assert.equal(promo.buyers, 3);
  assert.equal(promo.referenceTotal, 8000);
  assert.equal(promo.eligibleBuyers, 2);
  assert.equal(promo.creditedDiscount, 700);
  assert.deepEqual(closePromotion(tick(save, shift, 90000, random), 'run', false), promo);
});

test('W1 survives a checkpoint and year boundary once, never crosses runs or terminal settlements', () => {
  for (const day of [1,60,300]) {
    const { save, shift } = promotionFixture(4,10,day);
    const closed = settle(save, shift);
    assert.equal(settle(closed, shift), closed);
    assert.equal(settle(save, { ...shift, runId: 'other' }), save);
    assert.equal(settle(save, { ...shift, cash: 0 }).history[0]?.bundlePromotion?.multiplierBonus, 0);
    assert.equal(closed.history[0]?.bundlePromotion?.multiplierBonus, day === 300 ? 0 : .1);
    if (day === 300) continue;
    const restored = decodeGame(encodeGame(closed, {})).save!;
    const next = (day === 60 ? nextYear : nextDay)(restored, random);
    const today = setSchedule(next, { ...next.schedule, bundles: [], unitPrices: { beans: 900, cream: 900 } });
    assert.equal(todayPromotion(today)?.multiplierBonus, .1);
    assert.equal(todayPromotion({ ...today, runId: 'new' }), undefined);
    const legacy = { ...today, history: today.history.map(r => ({ ...r, bundlePromotion: undefined })) };
    assert.ok(forecastShift(today).visitors > forecastShift(legacy).visitors);
    const opened = startShift(today, () => .18);
    const baseline = startShift(legacy, () => .18);
    assert.deepEqual(opened.returnVisits, baseline.returnVisits);
    // Integrate across visit-window thresholds. One draw need not produce an extra visitor.
    const attempts = (s: Save) => Array.from({ length: 100 }, (_, i) => {
      const h = startShift(s, () => (i + .5) / 100);
      return h.arrivals.length - Object.keys(h.returnVisits).length;
    }).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(attempts(today) / attempts(legacy) - 1.1) < .02);
    assert.deepEqual(decodeGame(encodeGame(today, {}, opened)).shift?.arrivals, opened.arrivals);
    assert.equal(todayPromotion(nextDay(settle(today, opened), random))?.multiplierBonus, 0);
  }
});

test('draft preview matches each actual market with competing bundles held fixed', () => {
  const { save } = promotionFixture(0);
  const draft = { beans: 2, cream: 2, pricePercent: 90 };
  const other = { beans: 3, cream: 3, pricePercent: 85 };
  const rows = bundleChoicePreview(save, [other, draft], draft);
  assert.equal(rows.length, 6);
  for (const field of ['base', 'current'] as const) {
    const bundles = [other, { ...draft, pricePercent: field === 'base' ? 100 : 90 }];
    const markets = startShift(setSchedule(save, { ...save.schedule, bundles }), random).orderOffersByType;
    for (const row of rows) {
      const offers = markets[row.id][row.pieces === 3 ? 0 : 3]!;
      assert.equal(row[field], offers.find(o => o.fixed && o.items.beans === 2)?.chance ?? 0);
      assert.ok(row[field] < offers.filter(o => o.fixed).reduce((sum, o) => sum + o.chance, 0));
    }
  }
  const alone = bundleChoicePreview(save, [draft], draft).find(r => r.id === 'resident' && r.pieces === 3)!;
  assert.equal((alone.base * 100).toFixed(1), '13.8');
  assert.equal((alone.current * 100).toFixed(1), '24.2');
  const empty = { ...save, ingredients: { beans: 1, cream: 0, batter: 3 } };
  assert.deepEqual(missingBundleIngredients(empty, draft), ['반죽','팥앙금','슈크림']);
  assert.deepEqual(setSchedule(empty, { ...save.schedule, bundles: [draft] }).schedule.bundles, [draft]);
});

test('only bundles with a real discount below the reference price can earn word of mouth', () => {
  const items = { beans: 2, cream: 1 };
  assert.equal(canPromoteBundle(items, 2100, 2100), false);
  assert.equal(canPromoteBundle(items, 4400, 2200), false);
  assert.equal(canPromoteBundle(items, 2500, 2000), true);
  assert.equal(canPromoteBundle(items, 2200, 1980), true);
});

test('UI-007-6.1 menu capacity uses current cooking alone across all skill levels', () => {
  const base = makeSave();
  const limits = [2, 2, 2, 3, 3, 4, 4, 6, 6, 8];
  for (const [i, limit] of limits.entries()) {
    const save: Save = { ...base, currentStats: { ...base.currentStats, cooking: i + 1 },
      recipes: { ...recipeState(base), unlocked: [...recipeIds] } };
    assert.equal(sellingLimit(save), limit);
    assert.equal(sellingLimit({ ...save, stallLevel: 5, equippedTitle: 'goldenHands' }), limit);
    const menu = recipeIds.slice(0, limit);
    const selected = selectRecipes(save, menu);
    assert.deepEqual(recipeState(selected).active, menu);
    assert.equal(selectRecipes(save, recipeIds.slice(0, limit + 1)), save);
    assert.equal(menuIssue(selected), null);
    const shift = startShift(selected, random);
    const forecast = forecastShift(selected);
    assert.deepEqual(shift.orderOffers.map(offer => recipeIds.find(id => offer.items[id])), menu);
    for (const id of menu) assert.ok((forecast.demandByFlavor[id] ?? 0) > 0);
    assert.equal(shift.influx.multiplier, startShift(base, random).influx.multiplier);
  }
});

test('UI-007-6.1 owned recipes allow atomic draft swaps, removal and addition only in prep', () => {
  const base = makeSave();
  const save = purchaseRecipe({ ...base, cash: 65200, currentStats: { ...base.currentStats, cooking: 3 } }, 'chocolate');
  assert.equal(save.cash, 35200);
  const original = recipeState(save).active;
  assert.deepEqual(original, ['beans', 'cream']);
  assert.ok(recipeState(save).unlocked.includes('chocolate'));
  for (const invalid of [[], ['cream', 'cream'], ['pizza'], ['cream', 'beans', 'chocolate']] as Flavor[][]) {
    assert.equal(selectRecipes(save, invalid), save);
  }
  assert.equal(editMenuSlot(save, original, 1, 'beans'), original);
  assert.equal(editMenuSlot(save, original, 2, 'chocolate'), original);
  assert.equal(editMenuSlot(save, original, 0, 'pizza'), original);
  const swap = editMenuSlot(save, original, 1, 'chocolate');
  assert.deepEqual(swap, ['beans', 'chocolate']);
  assert.deepEqual(recipeState(save).active, ['beans', 'cream']);
  const single = editMenuSlot(save, swap, 0, null);
  assert.deepEqual(single, ['chocolate']);
  assert.equal(editMenuSlot(save, single, 0, null), single);
  const added = editMenuSlot(save, single, 1, 'cream');
  assert.deepEqual(recipeState(selectRecipes(save, added)).active, ['chocolate', 'cream']);
  for (const phase of ['settlement', 'yearComplete', 'runComplete'] as const) {
    const closed = { ...save, phase };
    assert.equal(selectRecipes(closed, added), closed);
    assert.equal(editMenuSlot(closed, original, 0, null), original);
  }
  const grown = { ...save, currentStats: { ...save.currentStats, cooking: 4 } };
  assert.deepEqual(editMenuSlot(grown, original, 2, 'chocolate'), ['beans', 'cream', 'chocolate']);
});

test('UI-007-6.1 old saves keep over-limit selections and in-progress shifts until manually corrected', () => {
  const full = selectRecipes(purchaseRecipe({ ...makeSave(), cash: 100000 }, 'chocolate'), ['beans', 'cream', 'chocolate']);
  const shift = startShift(full, random);
  const over = { ...full, currentStats: { ...full.currentStats, cooking: 1 } };
  const resumed = decodeGame(encodeGame(over, {}, shift));
  assert.deepEqual(resumed.shift?.orderOffers, shift.orderOffers);
  for (const raw of [JSON.stringify(over), JSON.stringify({ schema: 2, save: over, titles: {} }), encodeGame(over, {})]) {
    const restored = decodeGame(raw).save!;
    const ids = recipeState(restored).active;
    assert.deepEqual(ids, ['beans', 'cream', 'chocolate']);
    assert.match(menuIssue(restored)!, /2종/);
    assert.throws(() => startShift(restored, random), /2종/);
    const adjusted = selectRecipes(restored, editMenuSlot(restored, ids, 0, null));
    assert.deepEqual(recipeState(adjusted).active, ['cream', 'chocolate']);
    assert.doesNotThrow(() => startShift(adjusted, random));
  }
  const single = { ...over, recipes: { ...recipeState(over), active: ['cream'] as Flavor[], menuConfigured: undefined } };
  const old = decodeGame(JSON.stringify(single)).save!;
  assert.equal(forecastShift(old).demandByFlavor.beans, 0);
  assert.ok(startShift(old, random).orderOffers.every(row => row.items.cream && !row.items.beans));
});

test('UI-007-6.1 menu changes pause bundles in both markets without rewriting W1, history or prices', () => {
  const { save, shift } = promotionFixture(4);
  const next = nextDay(settle(save, shift), random);
  const promo = todayPromotion(next);
  assert.ok(promo && promo.multiplierBonus > 0);
  const bundle = next.schedule.bundles![0]!;
  const inactive = selectRecipes(next, ['beans']);
  assert.match(bundlePauseReason(inactive, bundle)!, /슈크림/);
  assert.equal(forecastShift(inactive).bundleChance, 0);
  assert.equal(forecastShift(inactive).demandByFlavor.cream, 0);
  const markets = startShift(inactive, random).orderOffersByType;
  for (const offers of Object.values(markets).flat()) assert.ok(offers.every(row => !row.fixed && !row.items.cream));
  const restored = decodeGame(encodeGame(inactive, {})).save!;
  assert.deepEqual(restored.schedule, next.schedule);
  assert.deepEqual(restored.history, next.history);
  assert.deepEqual(restored.ingredientLots, next.ingredientLots);
  assert.deepEqual(restored.ingredients, next.ingredients);
  assert.deepEqual(todayPromotion(restored), promo);
  const resumed = selectRecipes(restored, ['beans', 'cream']);
  assert.equal(bundlePauseReason(resumed, bundle), null);
  assert.ok(forecastShift(resumed).bundleChance > 0);
  assert.ok(startShift(resumed, random).orderOffers.some(row => row.fixed));
  assert.deepEqual(todayPromotion(resumed), promo);
  const invalid = { ...bundle, pricePercent: 25 };
  const legacy = { ...resumed, schedule: { ...resumed.schedule, bundles: [invalid] } };
  assert.ok(bundlePauseReason(legacy, invalid));
  assert.equal(forecastShift(legacy).bundleChance, 0);
  assert.ok(!startShift(legacy, random).orderOffers.some(row => row.fixed));
  assert.deepEqual(legacy.schedule.bundles, [invalid]);
});

test('UI-007-6.1 unused ingredients still expire while prices and unlocks persist', () => {
  const stocked = buyIngredients(purchaseRecipe({ ...makeSave(), cash: 200000 }, 'chocolate'), 'chocolate');
  const priced = setSchedule(stocked, { ...stocked.schedule, unitPrices: { beans: 800, cream: 900, chocolate: 1700 } });
  const unused = selectRecipes(selectRecipes(priced, ['chocolate']), ['beans']);
  const lots = unused.ingredientLots!.chocolate!;
  assert.equal(unused.ingredients.chocolate, 50);
  const last = { ...unused, day: lots[0]!.usableThrough };
  const tomorrow = nextDay(settle(last, startShift(last, random)), random);
  assert.equal(tomorrow.expiredIngredients?.quantities.chocolate, 50);
  assert.equal(tomorrow.ingredients.chocolate ?? 0, 0);
  assert.equal(tomorrow.schedule.unitPrices?.chocolate, 1700);
  assert.ok(recipeState(tomorrow).unlocked.includes('chocolate'));
});

function remarkFixture() {
  const save = { ...makeSave(), cash: 100000 };
  const closed = settle(save, startShift(save));
  const result: Result = { ...closed.history[0]!, profit: 0, fame: undefined, baseRemark: undefined, closingRemark: undefined };
  return { save, result, traffic: result.traffic!, closed };
}

test('사장님의 한마디 — 비율 경계, 최소 표본 및 동률 순서', () => {
  const { result, traffic } = remarkFixture();
  const choose = (changes: Partial<Result>) => baseRemark({ ...result, ...changes }, []);
  const production = (made: number, failed: number) => ({ beans: { made, failed, best: 0, discarded: 0 } });
  assert.equal(choose({}), 'ADV-018');
  assert.equal(choose({ production: production(5, 4) }), 'ADV-018');
  assert.equal(choose({ production: production(9, 0), wasteBreakdown: { ...result.wasteBreakdown!, unsold: 5 } }), 'ADV-018');
  assert.equal(choose({ visits: 9, traffic: { ...traffic, timedOut: 5 } }), 'ADV-018');
  for (const n of [29, 30, 31]) {
    const hit = n >= 30;
    assert.equal(choose({ production: production(100 - n, n) }), hit ? 'ADV-002' : 'ADV-018');
    assert.equal(choose({ visits: 100, traffic: { ...traffic, productionMisses: n, timedOut: n } }), hit ? 'ADV-003' : 'ADV-018');
    assert.equal(choose({ visits: 100, traffic: { ...traffic, timedOut: n } }), hit ? 'ADV-005' : 'ADV-018');
    assert.equal(choose({ production: production(100, 0), wasteBreakdown: { ...result.wasteBreakdown!, unsold: n } }), hit ? 'ADV-004' : 'ADV-018');
    assert.equal(choose({ visits: 110 - n, traffic: { ...traffic, overflow: n - 10 } }), hit ? 'ADV-006' : 'ADV-018');
  }
  const busy = { visits: 10, traffic: { ...traffic, productionMisses: 3, timedOut: 3, overflow: 5 } };
  assert.equal(choose({ ...busy, production: production(7, 3) }), 'ADV-002');
  assert.equal(choose({ ...busy, traffic: { ...busy.traffic, productionMisses: 0 },
    production: production(10, 0), wasteBreakdown: { ...result.wasteBreakdown!, unsold: 3 } }), 'ADV-005');
  assert.equal(choose({ visits: 1, traffic: { ...traffic, level: 5, overflow: 4 } }), 'ADV-018');
  assert.equal(choose({ traffic: undefined, production: undefined, lost: 10, visits: 10 }), 'ADV-018');
  assert.equal(choose({ production: production(50, 0), visits: 1 }), 'ADV-018'); // ADV-007 보류
});

test('사장님의 한마디 — 입소문, 최고 기록, 유명세, 손익과 종료 예외', () => {
  const { result, closed } = remarkFixture();
  const pick = (changes: Partial<Result>, history: Result[] = []) => baseRemark({ ...result, ...changes }, history);
  const promo = (multiplierBonus: number) => ({ ...result.bundlePromotion!, complete: true, multiplierBonus });
  const fame = (delta: number) => ({ ...closed.history[0]!.fame!, delta });
  assert.equal(pick({ expiredIngredientCost: 1, profit: -1 }), 'ADV-010');
  assert.equal(pick({ fame: fame(-1), profit: -1 }), 'ADV-017');
  assert.equal(pick({ profit: -1 }), 'ADV-013');
  assert.equal(pick({ profit: 1 }), 'ADV-014');
  assert.equal(pick({ profit: 1 }, [{ ...result, profit: 1 }]), 'ADV-014');
  assert.equal(pick({ profit: 1, bundlePromotion: promo(.1) }, [result]), 'ADV-015');
  assert.equal(pick({ profit: 1, fame: fame(1) }), 'ADV-016');
  assert.equal(pick({ bundlePromotion: promo(.0999), fame: fame(1) }), 'ADV-011');
  assert.equal(pick({ bundlePromotion: promo(.1) }), 'ADV-012');
  assert.equal(pick({ bundlePromotion: { ...promo(.1), complete: false } }), 'ADV-018');
  for (const end of [{ day: totalOperatingDays }, { bankrupt: true }]) {
    const final = { ...result, ...end, expiredIngredientCost: 100, bundlePromotion: promo(.1) };
    assert.equal(currentRemark({ ...closed, cash: 0 }, final), 'ADV-018');
    assert.doesNotMatch(remarkText(closed, final), /내일|다음/);
  }
});

test('사장님의 한마디 — 다음 연차 필수비, 재고 경고 해제 및 시점별 문구', () => {
  const { save, result, traffic } = remarkFixture();
  const r = { ...result, day: 60, profit: 100, baseRemark: 'ADV-014' as const };
  const cost = dailyExpenses(save, 61).total;
  const prep = { ...save, day: 61, cash: cost, ingredientLots: { beans: [], cream: [], batter: [{ quantity: 1, value: 1, usableThrough: 61 }] } };
  assert.equal(currentRemark({ ...prep, cash: cost - 1 }, r), 'ADV-001');
  assert.equal(currentRemark(prep, r), 'ADV-009');
  assert.equal(currentRemark(prep, { ...r, baseRemark: 'ADV-002' }), 'ADV-002');
  assert.equal(currentRemark({ ...prep, ingredientLots: undefined }, r), 'ADV-014');
  assert.match(remarkText({ ...save, phase: 'settlement', ingredientLots: undefined }, r), /오늘도/);
  assert.match(remarkText({ ...prep, ingredientLots: undefined }, r), /어제도/);
  assert.equal(currentRemark({ ...prep, cash: 100000, stallLevel: 5 }, { ...r, traffic, baseRemark: 'ADV-006' }), 'ADV-009');
});

test('사장님의 한마디 — 시간 초과 시점의 재료와 완성품, 저장 복원 및 보충', () => {
  const { save } = remarkFixture();
  const shift = startShift(save);
  const order = tick(save, { ...shift, arrivals: [1] }, 1).customers[0]!;
  const waiting = { ...shift, arrivals: [], customers: [{ ...order, items: { beans: 2, cream: 0 }, quantity: 2, deadline: 5 }],
    stats: { ...shift.stats, visits: 1 }, ingredients: { ...shift.ingredients, beans: 0, batter: 5 } };
  const missed = tick(save, waiting, 5);
  assert.deepEqual(missed.stats.traffic?.materialNeeds, { beans: 2 });
  assert.equal(waiting.stats.traffic?.materialNeeds, undefined);
  assert.equal(tick(save, { ...waiting, food: { beans: [80, 80], cream: [] } }, 5).stats.traffic?.productionMisses, 0);
  assert.equal(tick(save, { ...waiting, ingredients: { ...waiting.ingredients, beans: 2 } }, 5).stats.traffic?.productionMisses, 1);
  const restored = decodeGame(encodeGame(save, {}, missed)).shift!;
  const closed = settle(save, restored);
  const reload = decodeGame(encodeGame(closed, {})).save!;
  const r = reload.history[0]!;
  assert.equal(r.closingRemark, 'ADV-008');
  assert.equal(r.baseRemark, closed.history[0]!.baseRemark);
  const prep = nextDay(reload);
  const low = { ...prep, ingredients: { ...prep.ingredients, beans: 0 }, ingredientLots: undefined };
  assert.equal(currentRemark(low, r), 'ADV-008');
  assert.equal(currentRemark({ ...low, cash: 0 }, r), 'ADV-001');
  assert.equal(currentRemark({ ...low, ingredients: { ...low.ingredients, beans: 2 } }, r), r.baseRemark);
  assert.equal(r.closingRemark, 'ADV-008');
});

test('오늘의 예상 영업 독백은 겹치는 조건에서 PM 순서대로 한 문장만 선택한다', () => {
  const schedule = { open: 10, close: 14 };
  const periods: ReturnType<typeof forecastShift>['periods'] = [
    { label: '오전', from: 10, to: 11, count: 3, expected: 3 },
    { label: '점심', from: 11, to: 14, count: 3, expected: 3 },
  ];
  const say = (expectedUnpaid: number, missing: string | undefined, profit: number, bonus: number, peak = true) =>
    forecastRemark({ expectedUnpaid, profit, periods: peak ? periods : [] }, schedule, missing, bonus);
  assert.equal(say(1, '반죽', -1, .1), '이대로라면 장사를 버티기 어렵겠는데… 자금부터 확인해야겠다.');
  assert.equal(say(0, '반죽', -1, .1), '반죽이 부족하네. 장사 시작 전에 더 준비해야겠다.');
  assert.match(say(0, '치즈', 1, 0), /^치즈가 부족/);
  assert.equal(say(0, undefined, -1, .1), '이대로라면 오늘은 적자가 날 것 같아.');
  assert.equal(say(0, undefined, 1, .001), '어제 할인 행사가 효과가 있었나 봐! 손님맞이 준비를 해야겠다.');
  assert.equal(say(0, undefined, 1, 0), '오전에 손님이 많이 오겠네. 미리 준비해 둬야지!');
  assert.equal(say(0, undefined, 1, 0, false), '오늘은 제법 벌 수 있겠는데? 열심히 해 보자!');
  assert.equal(say(0, undefined, 0, 0, false), '자, 오늘도 장사를 시작해 볼까?');
});

test('방문 집중은 시간 가중 평균의 150% 이상에서 발동하며 반올림과 0명에 영향받지 않는다', () => {
  const schedule = { open: 10.5, close: 14 };
  const peak = (first: number, second: number) => forecastPeak([
    { label: '오전', from: 10.5, to: 11, expected: first, count: Math.round(first) },
    { label: '점심', from: 11, to: 14, expected: second, count: Math.round(second) },
  ], schedule);
  assert.equal(peak(0, 0), undefined);
  assert.equal(peak(1.5, 5.5), '오전');
  assert.equal(peak(1.5, 5.501), undefined);
  assert.equal(peak(1.4, 4), '오전');
  const save = makeSave();
  const hours = (open: number, close: number) => forecastPeak(
    forecastShift({ ...save, schedule: { ...save.schedule, open, close } }).periods, { open, close });
  assert.equal(hours(8, 24), '퇴근길');
  assert.equal(hours(17, 20), undefined);
});

test('영업 준비 알림은 미납, 적자, 재료 부족, 흑자, 손익분기 순으로 표시한다', () => {
  assert.equal(prepStatus(1, -1, true), 'bankruptcy');
  assert.equal(prepStatus(0, -1, true), 'deficit');
  assert.equal(prepStatus(0, 0, true), 'shortage');
  assert.equal(prepStatus(0, 1, true), 'shortage');
  assert.equal(prepStatus(0, 1, false), 'profit');
  assert.equal(prepStatus(0, 0, false), 'breakeven');
});

test('재료 부족 알림은 받침에 따라 조사를 붙이고 긴 목록을 줄인다', () => {
  assert.equal(shortageMessage(['반죽', '팥앙금'], true), '반죽이랑 팥앙금이 부족하네.');
  assert.equal(shortageMessage(['치즈', '피자 속재료'], false), '치즈랑 피자 속재료가 부족하네.');
  assert.equal(shortageMessage(['치즈'], true), '치즈가 부족하네.');
  assert.equal(shortageMessage(['두바이 초콜릿 속재료', '인절미 속재료'], true), '두바이 초콜릿 속재료 외 1종이 부족하네.');
  assert.equal(shortageMessage(['반죽', '슈크림', '팥앙금'], true), '반죽 외 2종이 부족하네.');
  assert.equal(shortageMessage([], false), '재료가 부족하네.');
});


function staffed(level: Save['stallLevel'] = 3) {
  let save: Save = { ...makeSave(), stallLevel: level, cash: 100_000_000,
    ingredients: { batter: 100, beans: 100, cream: 0 } };
  while (save.equipment.length < stalls[level - 1]!.maxCookingEquipment)
    save = installGrill(save, equipmentQuote(save));
  return assignStaff(save, save.equipment.slice(1, 2).map(item => ({ equipmentId: item.id, menu: 'beans' })));
}

function demandShift(save: Save, quantity = 1) {
  const shift = startShift(save);
  shift.arrivals = [];
  shift.customers = [{ id: 1, type: 'resident', name: '검수', arrival: 0, deadline: shift.duration,
    satisfaction: 100, returning: false, quantity, items: { beans: quantity, cream: 0 } }];
  return shift;
}

test('staff limits, installed unique grills and prep only', () => {
  for (const level of [1,2,3,4,5] as const) {
    const s = staffed(level);
    const team = s.equipment.map(e => ({ equipmentId: e.id, menu: 'beans' as const }));
    const max = Math.max(0, level - 2);
    assert.equal(staffLimit(s), max);
    assert.equal(assignStaff(s, team.slice(0, max)).employees?.length, max);
    assert.equal(assignStaff(s, team.slice(0, max + 1)), s);
  }
  const s = staffed(5);
  const w = s.employees![0]!;
  assert.equal(assignStaff(s, [w, w]), s);
  assert.equal(assignStaff(s, [{ ...w, equipmentId: 'missing' }]), s);
  assert.equal(staffLimit({ ...s, equipment: s.equipment.slice(0, 1) }), 0);
  const closed = settle(s, startShift(s));
  assert.equal(assignStaff(closed, []), closed);
  assert.equal(assignStaff(s, []).employees?.length, 0);
  assert.deepEqual(decodeGame(encodeGame({ ...s, employees: undefined }, {})).save?.employees, []);
});

test('employee slot lock, shared stock, saved flip, direct sale and failed batch', () => {
  const s = staffed();
  const start = demandShift(s);
  assert.equal(operateSlot(s, start, 6), start);
  const midway = tick(s, operateSlot(s, start, 0), 4000, () => .5);
  assert.equal(midway.ingredients.batter, 98);
  assert.equal(midway.ingredients.beans, 99);
  const restored = decodeGame(encodeGame(s, {}, midway)).shift!;
  const done = tick(s, restored, 20000);
  assert.equal(done.workers![0]!.made, 1);
  assert.equal(done.food.beans.length, 1);
  assert.equal(done.stats.sold, 0);
  assert.equal(done.energy?.madeActions, 1);
  const sale = sell(s, done, 1);
  assert.equal(sale.stats.sold, 1);
  assert.equal(sale.energy?.orders, 1);
  assert.equal(sale.energy?.remaining, done.energy?.remaining);
  assert.equal(sell(s, sale, 1), sale);
  const holiday = decodeGame(encodeGame(s, {}, restShift(s))).shift!;
  assert.equal(settle(s, holiday).history[0]?.expenses?.employeeWages, 0);
  const failed = tick(s, start, 10000, () => 0);
  assert.equal(failed.workers![0]!.failed, 1);
  assert.equal(failed.stats.burnt, 1);
  assert.equal(failed.food.beans.length, 0);
  const shortage = tick(s, { ...start, ingredients: { ...start.ingredients, beans: 0 } }, 100);
  assert.equal(shortage.ingredients.batter, 100);
  assert.equal(shortage.workers![0]!.status, '재료 부족');
  const inactive = selectRecipes(s, ['cream']);
  assert.equal(tick(inactive, demandShift(inactive), 20000).ingredients.batter, 100);
});

test('H1 capacity and opening wage survive early close, nonpayment and 300 days', () => {
  let s = staffed();
  assert.equal(wage(s), 4000);
  const full = tick(s, demandShift(s, 100), 330000, () => .5);
  assert.equal(full.workers![0]!.made, 32);
  assert.equal(forecastShift(s).expenses.employeeWages, 4000);
  const expenses = dailyExpenses(s);
  const poor = { ...s, cash: expenses.total - 1 };
  const closed = settle(poor, startShift(poor));
  assert.equal(closed.endReason, 'bankrupt');
  assert.equal(closed.history[0]?.payment?.unpaid, 1);
  for (let day = 1; day <= 300; day++) {
    const shift = startShift(s);
    s = settle(s, day === 1 ? full : shift);
    assert.equal(s.history.at(-1)?.expenses?.employeeWages, 4000);
    if (day < 300) s = s.phase === 'yearComplete' ? nextYear(s) : nextDay(s);
  }
  assert.equal(s.endReason, 'survived');
  assert.equal(report(s).wages, 1200000);
  assert.equal(report(s, 1).staffMade, 32);
  assert.deepEqual(makeSave().employees, []);
});

test('workers share demand with each other and manual cooking across checkpoint boundaries', () => {
  const base = staffed(5);
  const s = assignStaff(base, base.equipment.slice(1, 4).map(e => ({ equipmentId: e.id, menu: 'beans' })));
  const one = demandShift(s);
  const manual = operateSlot(s, operateSlot(s, one, 0), 0, 'beans');
  assert.equal(tick(s, manual, 9000).ingredients.beans, 99);
  const done = tick(s, one, 20000, () => .5);
  assert.equal(done.ingredients.beans, 99);
  assert.equal(done.food.beans.length, 1);
  const many = demandShift(s, 30);
  const split = tick(s, many, 5800, () => .5);
  const restored = decodeGame(encodeGame(s, {}, split)).shift!;
  const resumed = tick(s, restored, 24200, () => .5);
  const continuous = tick(s, many, 30000, () => .5);
  assert.deepEqual(resumed.workers, continuous.workers);
  assert.deepEqual(resumed.food, continuous.food);
  assert.deepEqual(resumed.ingredients, continuous.ingredients);
  const shorter = { ...s, schedule: { ...s.schedule, close: s.schedule.open + 12 } };
  assert.equal(dailyExpenses(shorter).employeeWages, 3 * 4000);
  assert.equal(settle(shorter, split).history[0]?.expenses?.employeeWages, 12000);
  assert.equal(expansionPreview(staffed(3))?.expenses.employeeWages, 4000);
});

test('worker display follows active orders, shared food, stock and the pause-safe collection clock', () => {
  const save = staffed();
  const shift = demandShift(save);
  const worker = shift.workers![0]!;
  const status = (state: Shift) => staffStatus(state.workers![0]!, state, ['beans']);
  assert.equal(status({ ...shift, customers: [] }), '주문 대기 중');
  assert.equal(status({ ...shift, food: { beans: [90], cream: [] } }), '제조 대기 중');
  assert.equal(status({ ...shift, ingredients: { batter: 0, beans: 1 } }), '재료 부족');
  assert.equal(staffStatus(worker, shift, ['cream']), '판매 메뉴 제외');
  const baking = tick(save, shift, 500, () => .5);
  assert.equal(status(baking), '제조 중');
  const done = tick(save, baking, cookTiming(save.currentStats.cooking).ready * 2 - 500);
  assert.equal(status(done), '제조 완료');
  const restored = decodeGame(encodeGame(save, {}, done)).shift!;
  assert.equal(status(restored), '제조 완료');
  assert.equal(status(tick(save, restored, 1200)), '제조 대기 중');
});

function drawEvent(save: Save, choice: number, target = 0) {
  const rolls = [0, choice, target];
  return prepareEvents(save, () => rolls.shift()!);
}

test('DEV-013: legacy prep, empty draws, streaks and equipped positive weight', () => {
  const old = decodeGame(JSON.stringify(makeSave())).save!;
  const empty = prepareEvents(old, () => 0.25);
  assert.equal(empty.event, undefined);
  for (const save of [empty, drawEvent(old, 0)]) {
    const restored = decodeGame(encodeGame(save, {})).save!;
    assert.equal(prepareEvents(restored, () => assert.fail()), restored);
  }
  assert.equal(drawEvent(old, 0.51).event?.kind, 'review');
  assert.equal(drawEvent({ ...old, equippedTitle: 'goodLuck' }, 0.51).event?.kind, 'viral');
  assert.equal(drawEvent({ ...old, currentStats: { ...defaultStats, luck: 10 } }, 0.51).event?.kind, 'viral');
  const boom = drawEvent({ ...old, positiveStreak: 4, career: { ...careerState(old),
    initialStats: { ...defaultStats, looks: 10 } } }, 0);
  const awards = collectTitles({}, boom, '2026-12-20').collection;
  assert.ok(awards.goodLuck && awards.marketing);
  assert.equal(drawEvent({ ...old, positiveStreak: 4 }, 0.51).positiveStreak, 0);
});

test('DEV-013: traffic forecast matches sampled arrivals, trend reweights only listed flavors', () => {
  const base = makeSave();
  base.ingredients.cream = 50;
  const expected = (s: Save) => forecastShift(s).periods.reduce((sum, p) => sum + p.expected, 0);
  for (const [choice, factor] of [[0, 1.15], [0.4, 1.3], [0.51, 0.85]] as const) {
    const save = drawEvent(base, choice);
    assert.ok(Math.abs(expected(save) - expected(base) * factor) < 1e-8);
    let count = 0;
    for (let i = 0; i < 300; i++) count += startShift(save, () => (i + 0.5) / 300).arrivals.length;
    assert.ok(Math.abs(count / 300 - expected(save)) < 0.2);
  }
  const trend = drawEvent(base, 0.15, 0.99);
  const odds = (s: Save) => {
    const p = startShift(s).orderOffers.reduce((sum, o) => sum + (o.items.cream ? o.chance : 0), 0);
    return p / (1 - p);
  };
  assert.ok(Math.abs(odds(trend) / odds(base) - 1.6) < 1e-8);
  assert.ok(forecastShift(trend).demandByFlavor.cream > forecastShift(base).demandByFlavor.cream);
  const beans = selectRecipes(base, ['beans']);
  const inactive = drawEvent(beans, 0.15, 0.99);
  assert.deepEqual(inactive.recipes, beans.recipes);
  assert.deepEqual(forecastShift(inactive), forecastShift(beans));
});

test('DEV-013: influencer satisfaction survives checkpoints and reward spans winter boundary', () => {
  const save = drawEvent({ ...makeSave(), day: 60, cash: 500000 }, 0.3);
  const shift = tick(save, startShift(save, () => 0), 1, () => 0);
  assert.ok(shift.customers[0]?.influencer);
  const serve = (quality: number) => sell(save, { ...shift,
    food: { beans: Array(12).fill(quality), cream: Array(12).fill(quality) } }, 1);
  assert.equal(settle(save, shift).event, undefined);
  assert.equal(settle(save, serve(70)).event, undefined);
  const restored = decodeGame(encodeGame(save, {}, serve(100)));
  const day61 = prepareEvents(nextYear(settle(restored.save!, restored.shift!)), () => assert.fail());
  assert.deepEqual(day61.event, { kind: 'influencer', remaining: 2, reward: true });
  const day62 = nextDay(settle(day61, startShift(day61)));
  assert.equal(day62.event?.remaining, 1);
  assert.equal(settle(day62, startShift(day62)).event, undefined);
  const last = { ...day61, day: 300, year: 5 };
  assert.equal(settle(last, startShift(last)).event, undefined);
});

test('DEV-013: ingredient pricing, original lots and delivery block', () => {
  const base = { ...makeSave(), cash: 500000 };
  for (const [choice, factor] of [[0.65, 0.8], [0.8, 1.2]] as const) {
    const s = drawEvent(base, choice);
    const bought = buyIngredients(s, 'batter');
    assert.equal(s.cash - bought.cash, Math.round(ingredientPrices(base).batter * 50 * factor));
    assert.deepEqual(startShift(s).ingredientLots, startShift(base).ingredientLots);
    assert.deepEqual(bought.ingredientLots?.batter[0], startShift(base).ingredientLots?.batter[0]);
    let next = s;
    for (let day = 0; day < (s.event?.remaining ?? 0); day++) next = nextDay(settle(next, startShift(next)));
    assert.equal(ingredientPrices(next).batter, ingredientPrices(base).batter);
    assert.equal(ingredientPrices(s).beans, ingredientPrices(base).beans);
  }
  const delay = drawEvent(base, 0.99);
  assert.equal(buyIngredients(delay, 'batter'), delay);
  assert.notEqual(buyIngredients(delay, 'beans'), delay);
  const next = nextDay(settle(delay, startShift(delay)));
  assert.notEqual(buyIngredients(next, 'batter'), next);
});

test('DEV-013.1: all eight messages snapshot the target and reading never changes the economy', () => {
  const base = makeSave();
  assert.equal(prepareEvents(base, () => 0.99).news, undefined);
  Object.entries(events).forEach(([kind, rule], i) => {
    const save = drawEvent(base, (i + 0.5) / 8, 0.99);
    const n = save.news![0]!;
    assert.deepEqual(n.event, save.event);
    assert.equal(n.event.kind, kind);
    assert.equal(n.channel, 'ingredient' in n.event ? 'supplier' : 'sns');
    assert.equal(n.end, rule.days);
    const text = newsText(n);
    assert.equal(text.title, rule.name);
    if (n.event.kind === 'trend') {
      assert.equal(text.label, '슈크림 주문 선호도');
      assert.equal(newsText({ ...n, event: { ...n.event, flavor: 'beans' } }).label, '팥 주문 선호도');
    }
    assert.ok(text.description && text.label && text.value);
    assert.equal(n.read, false);
    const read = readNews(save, n.id);
    assert.equal(readNews(read, n.id), read);
    assert.deepEqual(forecastShift(read), forecastShift(save));
    assert.deepEqual(startShift(read, () => 0.5), startShift(save, () => 0.5));
    assert.deepEqual(buyIngredients(read, 'cream').cash, buyIngredients(save, 'cream').cash);
    const loaded = decodeGame(encodeGame(read, {})).save!;
    assert.equal(loaded.news?.[0]?.read, true);
    assert.equal(prepareEvents(loaded, () => assert.fail()).news?.length, 1);
  });
});

test('DEV-013.1: unread archive, repeat occurrence, year change, old saves and fresh run', () => {
  const day60 = drawEvent({ ...makeSave(), cash: 500000, day: 60 }, 0);
  const closed = settle(day60, startShift(day60));
  const legacy = decodeGame(encodeGame({ ...closed, news: undefined }, {})).save!;
  assert.deepEqual(legacy.news, closed.news);
  const day61 = prepareEvents(nextYear(legacy), () => assert.fail());
  assert.equal(day61.news?.[0]?.event.remaining, 1);
  const day62 = drawEvent(nextDay(settle(day61, startShift(day61))), 0);
  const [latest, past] = day62.news!;
  assert.notEqual(latest!.id, past!.id);
  assert.equal(past!.end, 61);
  assert.equal(past!.event.remaining, 0);
  assert.equal(latest!.start, 62);
  const loaded = decodeGame(encodeGame(readNews(day62, past!.id), {})).save!;
  assert.deepEqual(loaded.news?.map(n => n.read), [false, true]);
  assert.equal(decodeGame(encodeGame({ ...loaded, news: undefined }, {})).save?.news?.length, 1);
  assert.equal(decodeGame(encodeGame({ ...loaded, news: undefined, event: undefined }, {})).save?.news, undefined);
  assert.equal(newGame(character)?.news, undefined);
  const final = drawEvent({ ...makeSave(), day: 300, year: 5 }, 0);
  const ended = settle(final, startShift(final));
  assert.equal(ended.news?.[0]?.end, 300);
  assert.equal(ended.news?.[0]?.event.remaining, 0);
});

test('DEV-013.1: influencer outcome updates the same item, notifies once and preserves final result', () => {
  const visit = drawEvent({ ...makeSave(), cash: 500000 }, 0.3);
  const pending = visit.news![0]!;
  assert.equal(pending.result, 'pending');
  assert.match(newsText(pending).label, /^인플루언서 만족도 80점 이상 달성 시\n/);
  const seen = readNews(visit, pending.id);
  const shift = startShift(seen);
  const missed = settle(seen, shift).news![0]!;
  assert.equal(missed.result, 'missed');
  assert.equal(missed.event.remaining, 0);
  assert.equal(missed.read, false);
  assert.equal(newsText(missed).value, '없음');
  const rewarded = nextDay(settle(seen, { ...shift, influencerSatisfied: true }));
  const item = rewarded.news![0]!;
  assert.equal(item.id, pending.id);
  assert.equal(item.result, 'earned');
  assert.equal(item.read, false);
  assert.equal(item.end, 3);
  assert.equal(item.event.remaining, 2);
  assert.equal(newsText(item).value, '+20%');
  const last = nextDay(settle(readNews(rewarded, item.id), startShift(rewarded)));
  assert.equal(last.news![0]!.read, true);
  const legacy = decodeGame(encodeGame({ ...last, news: undefined }, {})).save!;
  assert.equal(legacy.news![0]!.start, 1);
  const history = settle(last, startShift(last)).news!;
  assert.equal(history.length, 1);
  assert.equal(history[0]?.result, 'earned');
  assert.equal(history[0]?.event.remaining, 0);
});

test('DEV-014: shop and general ad decisions persist, refresh once per period and day', () => {
  let save = prepareSupport(makeSave(), () => 0.1);
  for (let day = 1; day <= 300; day++) {
    const old = save.support!.shop!;
    save = prepareSupport({ ...save, day, year: Math.ceil(day / 60) }, () => 0.1);
    const shop = save.support!.shop!;
    assert.equal(new Set(shop.goods).size, 2);
    assert.equal(shop.refresh, 1 + 30 * Math.ceil(day / 30));
    if (day > 1 && (day - 1) % 30 === 0) assert.notDeepEqual(shop.goods, old.goods);
    else assert.deepEqual(shop.goods, old.goods);
    const reload = decodeGame(encodeGame(save, {})).save!;
    assert.equal(prepareSupport(reload, () => assert.fail()), reload);
    assert.equal(reload.support?.offers?.day, day);
    assert.equal(offer(reload, 'ingredients', 5000), undefined);
  }
  const risky = { ...save, cash: 14999, day: 1 };
  assert.equal(offer(risky, 'ingredients', 5000), 4000);
  assert.equal(offer({ ...risky, cash: 15000 }, 'ingredients', 5000), undefined);
  assert.equal(offer({ ...risky, cash: 3999 }, 'ingredients', 5000), undefined);
  assert.equal(offer({ ...risky, cash: 4000 }, 'ingredients', 5000), 4000);
  const normal = prepareSupport(makeSave(), () => 0.0999);
  assert.equal(offer(normal, 'ingredients', 5000), 4000);
});

test('DEV-014: ads discount actual orders, equipment, expansion and recipe, no transferable coupon', () => {
  const s = prepareSupport({ ...makeSave(), cash: 600000 }, () => 0);
  const sale = drawEvent(s, 0.65);
  const cart = { target: 'ingredients', order: { batter: 1, beans: 1 } } as const;
  assert.equal(purchase(sale, cart, 'failed'), sale);
  assert.equal(purchase(sale, cart, 'declined'), sale);
  const regular = purchase(sale, cart, 'normal');
  const bought = purchase(sale, cart, 'completed');
  assert.equal(regular.cash, s.cash - 9000);
  assert.equal(bought.cash, s.cash - 7200);
  assert.equal(bought.ingredientLots!.batter.at(-1)!.value, 3200);
  assert.equal(bought.ingredientLots!.beans.at(-1)!.value, 4000);
  assert.equal(purchase(bought, cart, 'completed').cash, bought.cash - 7200);
  assert.equal(purchase(bought, cart, 'normal').cash, bought.cash - 9000);
  assert.equal(purchase(drawEvent(s, 0.99), cart, 'completed').cash, s.cash);
  const expanded = purchase(s, { target: 'expansion', from: 1, to: 2 }, 'completed');
  assert.equal(expanded.cash, s.cash - 135000);
  assert.equal(expanded.expansions[0]?.cost, 135000);
  const equip = { target: 'equipment', quote: equipmentQuote(expanded) } as const;
  const installed = purchase(expanded, equip, 'completed');
  assert.equal(installed.equipment[1]?.price, 40000);
  assert.equal(purchase(installed, equip, 'completed'), installed);
  const recipe = { target: 'recipe', id: 'chocolate' } as const;
  const unlocked = purchase(installed, recipe, 'completed');
  assert.equal(unlocked.cash, installed.cash - 21000);
  assert.equal(unlocked.prepSpending?.investment, 196000);
  assert.equal(purchase(unlocked, recipe, 'completed'), unlocked);
  assert.equal(unlocked.support?.log?.length, 3);
  assert.equal(unlocked.support?.purchased, undefined);
  const noOffer = prepareSupport({ ...s, support: undefined }, () => 0.9);
  assert.equal(purchase(noOffer, recipe, 'completed'), noOffer);
  assert.equal(offer({ ...noOffer, cash: 161000 }, 'expansion', 150000), 135000);
});

test('DEV-014: attendance uses real dates, skips days, loops and spends paid stock first', () => {
  let save = prepareSupport(makeSave(), () => 0.99);
  const start = save.cash;
  for (const day of [1, 2, 8, 9, 10, 12, 30]) {
    const date = '2026-01-' + String(day).padStart(2, '0');
    save = claimAttendance(save, date, () => 0);
    save = decodeGame(encodeGame(save, {})).save!;
    assert.equal(claimAttendance(save, date, () => assert.fail()), save);
  }
  assert.equal(save.cash, start + 12000);
  assert.equal(save.attendance?.step, 7);
  assert.equal(save.attendance?.grants, 1);
  assert.equal(save.attendance?.bag.sns, 2);
  assert.equal(claimAttendance(save, '2026-01-01'), save);
  assert.equal(claimAttendance(save, '2026-02-01').attendance?.step, 1);
  assert.equal(buyItem(save, 'fame'), save);
  const first = buyItem(save, 'sns');
  const refreshed = prepareSupport({ ...first, day: 31 }, () => 0.99);
  const stocked = buyItem(refreshed, 'sns');
  assert.equal(stocked.cash, save.cash - 20000);
  const active = useItem(stocked, 'sns');
  assert.equal(active.attendance?.bag.sns, 2);
  assert.equal(active.support?.purchased?.sns, 1);
  assert.equal(useItem(active, 'sns'), active);
  assert.equal(useItem({ ...active, day: 34 }, 'sns').support?.purchased?.sns, 0);
  const last = { ...active, day: 300, year: 5 };
  const ended = settle(last, startShift(last));
  assert.deepEqual(ended.support?.purchased, {});
  assert.equal(ended.attendance?.bag.sns, 2);
  assert.equal(claimAttendance(ended, '2026-02-01'), ended);
});

test('DEV-014: boosters stack with events, respect 3 days and leave fame penalties untouched', () => {
  const base = drawEvent({ ...makeSave(), day: 60, support: { purchased: { sns: 1, fame: 2 } } }, 0);
  const boosted = useItem(useItem(base, 'sns'), 'fame');
  assert.equal(boosted.support?.until?.fame, 62);
  for (const id of ['sns', 'fame'] as const) {
    assert.equal(itemDaysLeft(base, id), 0);
    assert.equal(itemDaysLeft(boosted, id), 3);
    assert.equal(itemDaysLeft({ ...boosted, day: 62 }, id), 1);
    assert.equal(itemDaysLeft({ ...boosted, day: 63 }, id), 0);
  }
  assert.equal(useItem(boosted, 'fame'), boosted);
  const visits = (s: Save) => forecastShift(s).periods.reduce((sum, p) => sum + p.expected, 0);
  for (const day of [60, 61, 62, 63]) {
    const s = { ...boosted, day, year: Math.ceil(day / 60) };
    assert.ok(Math.abs(visits(s) / visits({ ...s, support: undefined }) - (day < 63 ? 1.3 : 1)) < 1e-8);
    const shift = startShift(s);
    Object.assign(shift.stats, { visits: 50, buyers: 8, sold: 24 });
    const fame = settle(s, shift).history.at(-1)!.fame!;
    assert.equal(fame.gain, day < 63 ? 3 : 2);
    assert.equal(fame.loss, 2);
  }
});

test('DEV-014: preservation reorders lots without restoring expired stock, supply capped and persisted', () => {
  const save: Save = { ...makeSave(), day: 30, cash: 200000, support: { purchased: { preserve: 2 } },
    ingredients: { batter: 3, beans: 0, cream: 0 }, ingredientLots: {
      batter: [29,30,31].map(usableThrough => ({ usableThrough, quantity: 1, value: 100 })), beans: [], cream: [],
    } };
  assert.deepEqual(preservationTargets(save), ['batter']);
  const once = useItem(save, 'preserve');
  const twice = useItem(once, 'preserve');
  assert.deepEqual(twice.ingredientLots?.batter.map(l => l.usableThrough), [29,34,35]);
  assert.deepEqual(buyIngredients(twice, 'batter').ingredientLots?.batter.map(l => l.usableThrough), [29,32,34,35]);
  const empty: Save = { ...save, ingredients: { batter: 0, beans: 0 }, ingredientLots: undefined };
  assert.deepEqual(preservationTargets(empty), []);
  assert.equal(useItem(empty, 'preserve'), empty);
  assert.equal(crisisReward(save, undefined, 'extension', undefined, 'declined'), undefined);
  const ext = crisisReward(save, undefined, 'extension', undefined, 'completed')!.save;
  assert.deepEqual(ext.ingredientLots?.batter.map(l => l.usableThrough), [29,31,32]);
  assert.equal(crisisReward({ ...save, support: ext.support }, undefined, 'extension', undefined, 'completed'), undefined);
  assert.ok(crisisReward({ ...ext, day: 31 }, undefined, 'extension', undefined, 'completed'));
  assert.deepEqual(shortages({ ...save, ingredients: { batter: 240, beans: 0 } }), []);
  assert.equal(crisisReward(save, undefined, 'supply', 'beans', 'failed'), undefined);
  const grant = crisisReward(ext, startShift(ext), 'supply', 'beans', 'completed')!;
  const restored = decodeGame(encodeGame(grant.save, {}, grant.shift));
  assert.equal(restored.shift!.ingredients.beans, 50);
  assert.equal(restored.shift!.ingredientLots.beans[0]?.value, 0);
  assert.equal(crisisReward(restored.save!, restored.shift, 'supply', 'cream', 'completed'), undefined);
  assert.ok(crisisReward({ ...restored.save!, day: 31 }, undefined, 'supply', 'cream', 'completed'));
});

test('DEV-014: upkeep rescue once a winter, exact shortfall grant and day 300 survival', () => {
  const poor = { ...makeSave(), cash: 4999 };
  assert.equal(finish(poor, startShift(poor)).closed?.endReason, 'bankrupt');
  const s = { ...poor, cash: 5000 };
  const shift = startShift(s);
  assert.equal(finish(s, shift).options?.waiver, 5000);
  const waived = finish(s, shift, 'waiver').closed!;
  assert.equal(waived.phase, 'settlement');
  assert.equal(waived.history[0]?.expenses?.upkeep, 0);
  const again = { ...s, support: waived.support, day: 31 };
  assert.equal(finish(again, startShift(again)).closed?.endReason, 'bankrupt');
  const next = { ...again, day: 61, year: 2, cash: 8000 };
  assert.equal(finish(next, startShift(next)).options?.waiver, 5000);
  const last: Save = { ...poor, day: 300, year: 5, attendance: {
    step: 7, grants: 2, bag: {}, date: '2026-10-03', reward: 'grant',
  } };
  const shortage = finish(last, startShift(last)).options!;
  assert.equal(shortage.waiver, 0);
  assert.equal(shortage.unpaid, 25001);
  const saved = finish(last, startShift(last), 'grant').closed!;
  assert.equal(saved.endReason, 'survived');
  assert.equal(saved.attendance?.grants, 1);
  assert.equal(saved.history[0]?.cashFlow?.grant, shortage.unpaid);
  assert.equal(saved.history[0]?.cashFlow?.failureRefund, 0);
  assert.equal(saved.cash, 0);
  assert.equal(saved.history[0]?.payment?.unpaid, 0);
});

test('DEV-014: attendance cash, item expense and grant reconcile without changing sale revenue', () => {
  const start = prepareSupport({ ...makeSave(), cash: 5000 }, () => 0);
  const paid = buyItem(claimAttendance(start, '2026-12-21'), 'preserve');
  const save: Save = { ...paid, attendance: { ...paid.attendance!, grants: 1 } };
  const closed = finish(save, startShift(save), 'grant').closed!;
  const summary = report(closed, 1);
  assert.equal(summary.opening, 5000);
  assert.equal(summary.attendance, 1000);
  assert.equal(summary.otherInvestment, 3000);
  assert.equal(summary.investment, 0);
  assert.equal(summary.grants, 7000);
  assert.equal(summary.revenue, 0);
  assert.equal(summary.refunds, 0);
  assert.equal(summary.cash, 0);
});

test('DEV-014: rescue accounts for outstanding wages and the full upfront upkeep', () => {
  const save = { ...makeSave(), cash: 6000 };
  const shift = { ...startShift(save), openingUpkeep: 7000, openingWages: 1001 };
  assert.equal(finish(save, shift).closed?.endReason, 'bankrupt');
  const eligible = { ...shift, cash: 6001 };
  assert.equal(finish(save, eligible).options?.waiver, 7000);
  const closed = finish(save, eligible, 'waiver').closed!;
  assert.equal(closed.history[0]?.expenses?.employeeWages, 1001);
  assert.equal(closed.history[0]?.payment?.unpaid, 0);
  assert.equal(closed.support?.log?.[0]?.amount, 7000);
});

test('DEV-014: each product sells once per rotation even after consumption and reload', () => {
  const base = prepareSupport({ ...makeSave(), cash: 100000 }, () => 0.99);
  const sold = buyItem(base, 'sns');
  assert.equal(buyItem(sold, 'sns'), sold);
  const restored = decodeGame(encodeGame(useItem(sold, 'sns'), {})).save!;
  const day30 = prepareSupport({ ...restored, day: 30 });
  assert.equal(buyItem(day30, 'sns'), day30);
  const both = buyItem(day30, 'preserve');
  assert.equal(both.cash, 87000);
  assert.deepEqual(both.support?.shop?.sold, ['sns', 'preserve']);
  const day31 = prepareSupport({ ...both, day: 31 }, () => 0.99);
  assert.equal(buyItem(day31, 'sns').cash, 77000);
});

test('six allocation limits are independent of growth caps and extended shifts stay finite', () => {
  assert.deepEqual(statKeys, ['looks','capital','luck','personality','cooking','stamina']);
  assert.ok(statKeys.every(k => defaultStats[k] === 5 && growthCaps[k] === 20));
  assert.equal(balance.character.points, 30);
  const extra = { ...defaultStats, location: 5 };
  assert.equal(newGame({ ...character, stats: extra }), null);
  assert.equal(newGame({ ...character, stats: { ...defaultStats, stamina: 11, capital: 1, looks: 3 } }), null);
  for (let n = 11; n <= 20; n++) {
    const save = makeSave();
    for (const key of statKeys) save.currentStats[key] = n;
    Object.assign(save.schedule, hours(n));
    const { ready, ideal, burn } = cookTiming(n);
    assert.ok(ready >= 1200 && ready < ideal && ideal < burn);
    const forecast = forecastShift(save);
    assert.ok(forecast.visitors > 0 && Number.isFinite(forecast.revenue));
    const shift = startShift(save, () => 0.5);
    assert.equal(shift.duration, 11 * 30000);
    assert.ok(shift.arrivals.length && shift.arrivals.every(at => at >= 0 && at < shift.duration));
    const first = tick(save, shift, shift.arrivals[0]!, random).customers[0]!;
    assert.ok(first.deadline > first.arrival);
    assert.ok(prepareEvents(save, random).event);
    assert.equal(decodeGame(encodeGame(save, {})).save!.currentStats.stamina, n);
  }
});

test('legacy allocation, career, assets, equipped title and attendance survive repeated loads', () => {
  const save = claimAttendance(makeSave(), '2026-12-21', random);
  save.equippedTitle = 'wordOfMouth';
  const titles = { wordOfMouth: { day: 1, year: 1, date: '2026-12-21' } };
  const raw = JSON.parse(encodeGame(save, titles));
  for (const stats of [raw.save.character.stats, raw.save.career.initialStats, raw.save.currentStats]) {
    delete stats.stamina;
    Object.assign(stats, { location: 3, diligence: 7 });
  }
  raw.save.currentStats.diligence = 9;
  const decoded = decodeGame(JSON.stringify(raw));
  const restored = decoded.save!;
  const loaded = decodeGame(encodeGame(restored, decoded.titles));
  assert.deepEqual(loaded.titles, titles);
  assert.deepEqual(loaded.save!.character.stats, { ...defaultStats, stamina: 7 });
  assert.deepEqual(loaded.save!.career!.initialStats, loaded.save!.character.stats);
  assert.deepEqual(loaded.save!.currentStats, { ...defaultStats, stamina: 9 });
  assert.equal(loaded.save!.equippedTitle, save.equippedTitle);
  assert.deepEqual(loaded.save!.attendance, save.attendance);
  assert.equal(loaded.save!.cash, save.cash);
  assert.deepEqual(loaded.save!.ingredients, save.ingredients);
  assert.deepEqual(loaded.save!.schedule, save.schedule);
  assert.deepEqual(forecastShift(loaded.save!), forecastShift(save));
  const fresh = makeSave();
  fresh.fame.peak = titleTargets.recognition;
  assert.ok(collectTitles({}, fresh, 'today').collection.wordOfMouth);
});

test('DEV-015.1: each step improves independent effects through 20', () => {
  assert.equal(locationTraffic(), 0.2);
  assert.equal(newVisitorMultiplier(5, 5), 1);
  assert.equal(newVisitorMultiplier(20, 20), 1.75);
  assert.equal(initialQuality(5), 90);
  assert.equal(initialQuality(20), 100);
  assert.equal(cookTiming(20).ready, 1200);
  for (let n = 1; n <= 20; n++) {
    const timing = cookTiming(n);
    const save = makeSave();
    Object.assign(save.currentStats, { looks:n, luck:n, personality:n, cooking:n, capital:n });
    const shift = startShift(save, random);
    assert.equal(shift.cash, save.cash);
    const first = tick(save, shift, shift.arrivals[0]!, random);
    const buyer = first.customers[0]!;
    assert.equal(buyer.deadline - buyer.arrival, 32000 + n * 1100);
    const sold = sell(save, { ...first, food: { beans: [90,90,90], cream: [] } }, buyer.id);
    assert.equal(sold.stats.satisfactionTotal, Math.min(100, 90 + satisfactionBonus(n)));
    let baking = shift;
    for (const item of ['batter','beans','batter'] as const) baking = operateSlot(save, baking, 0, item);
    const turned = operateSlot(save, { ...baking, elapsed: timing.ready }, 0);
    const done = operateSlot(save, { ...turned, elapsed: timing.ready * 2 }, 0);
    assert.equal(done.food.beans[0], initialQuality(n));
    assert.ok(initialQuality(n) <= 100 && timing.ready > 0 && timing.burn > timing.ideal);
    assert.ok(returnChance(n) > 0 && returnChance(n, .1) <= 1);
    // Four positive events precede review. Check both sides of that boundary.
    for (const goodLuck of [false,true]) {
      const weight = (1 + (n - 5) * .025) * (goodLuck ? 1.15 : 1);
      const boundary = 4 * weight / (5 * weight + 3);
      const source: Save = { ...save, equippedTitle: goodLuck ? 'goodLuck' : undefined };
      assert.ok(boundary > 0 && boundary < 1);
      assert.equal(drawEvent(source, boundary - 1e-8).event?.kind, 'viral');
      assert.equal(drawEvent(source, boundary + 1e-8).event?.kind, 'review');
    }
    for (const level of [1,5,10]) {
      const demand = newVisitorMultiplier(n,n,level);
      assert.ok(Number.isFinite(demand) && demand > 0);
      if (n > 1) {
        assert.ok(demand > newVisitorMultiplier(n-1,n,level));
        assert.ok(demand > newVisitorMultiplier(n,n-1,level));
      }
    }
    if (n === 1) continue;
    const prev = cookTiming(n-1);
    assert.equal(startingCapital(n) - startingCapital(n-1), 20000);
    assert.ok(timing.ready < prev.ready && timing.ideal - timing.ready > prev.ideal - prev.ready);
    assert.ok(initialQuality(n) > initialQuality(n-1));
    assert.ok(satisfactionBonus(n) > satisfactionBonus(n-1) && returnChance(n) > returnChance(n-1));
  }
});

test('DEV-015.1: return roll is independent of new traffic and uses one personality and angel bonus', () => {
  const save = makeSave();
  for (const looks of [1,20]) {
    const count = (personality: number, draw: number, angel = false) => {
      const today: Save = { ...save, equippedTitle: angel ? 'angel' : undefined,
        currentStats: { ...save.currentStats, looks, personality } };
      const closed = settle(today, { ...startShift(today), returnCandidates: ['office'] }, undefined, 0, () => draw);
      return Object.keys(startShift(nextDay(closed), () => .99).returnVisits).length;
    };
    assert.equal(count(5, .6), 0);
    assert.equal(count(20, .6), 1);
    assert.equal(count(20, .72), 0);
    assert.equal(count(20, .72, true), 1);
    assert.equal(count(20, .78, true), 0);
  }
});

test('DEV-015.1: first market title uses peak and permanent move history, not appearance or legacy eligibility', () => {
  for (const looks of [1,5,10]) {
    const save = makeSave();
    save.career!.initialStats.looks = looks;
    save.fame.peak = 99;
    assert.ok(!collectTitles({}, save, 'today').collection.wordOfMouth);
    save.fame.peak = 100;
    const titles = collectTitles({}, save, 'today').collection;
    assert.ok(titles.wordOfMouth);
    const moved = equipTitle({ ...save, hasRelocated: true }, titles, 'wordOfMouth');
    Object.assign(moved, { legacyWordOfMouthEligible: true });
    const restored = decodeGame(encodeGame(moved, titles));
    assert.equal(restored.save!.equippedTitle, 'wordOfMouth');
    assert.ok(!('legacyWordOfMouthEligible' in restored.save!));
    assert.ok(!collectTitles({}, restored.save!, 'today').collection.wordOfMouth);
    assert.deepEqual(collectTitles(restored.titles, restored.save!, 'later').collection, titles);
    const visitors = (s: Save) => forecastShift(s).periods.reduce((a,p) => a + p.expected, 0);
    assert.ok(Math.abs(visitors(restored.save!) / visitors(save) - 1.15) < 1e-9);
  }
});

test('DEV-015.1: fame, viral and title bonuses scale new visits without clipping', () => {
  const save = newGame(character)!;
  Object.assign(save.currentStats, { looks:20, luck:20 });
  save.stallLevel = 5;
  save.fame.score = save.fame.peak = 1000;
  save.equippedTitle = 'wordOfMouth';
  save.event = { kind:'viral', remaining:1 };
  const expected = forecastShift(save).periods.reduce((sum,p) => sum + p.expected,0);
  assert.ok(Math.abs(expected - 18.2 * 1.75 * 4.2 * 1.15 * 1.3) < 1e-8);
  const shift = startShift(save, () => .5);
  assert.ok(shift.arrivals.length > 100 && shift.arrivals.every(t => t >= 0 && t < shift.duration));
  const burst = tick(save, { ...shift, arrivals: shift.arrivals.map(() => 1) }, 2, random);
  assert.equal(burst.customers.length, 15);
  assert.equal(burst.stats.traffic!.overflow, shift.arrivals.length - 15);
});

import { preview, rates, hourMs } from '../src/engine/energy';
import { restShift } from '../src/engine/game';

for (const stamina of Array.from({ length: 20 }, (_, i) => i + 1)) test('time-based daily energy ' + stamina, () => {
  const base = makeSave();
  const { max, hourly, recovery } = rates(stamina);
  base.currentStats.stamina = stamina;
  base.energy = { remaining: max, anchor: 0 };
  for (const length of [4, 11, 14]) {
    let save = setSchedule(base, { ...base.schedule, open: 10, close: 10 + length });
    let expected = max;
    for (let day = 0; day < 3; day++) {
      const shift = startShift(save, random);
      const worked = operateSlot(save, shift, 0);
      assert.equal(operateSlot(save, worked, shift.slots[0]!), worked);
      assert.equal(worked.energy?.madeActions, 1);
      assert.equal(worked.energy!.remaining, shift.energy!.remaining);
      const end = tick(save, shift, shift.duration, random);
      assert.ok(Math.abs(end.energy!.remaining - Math.max(0, expected - hourly * length)) < .00001);
      const closed = settle(save, end);
      assert.equal(settle(closed, end), closed);
      expected = Math.min(max, end.energy!.remaining + recovery * (24 - end.elapsed / hourMs));
      save = nextDay(closed, random);
      assert.equal(nextDay(save), save);
      assert.ok(Math.abs(preview(save).start - expected) < .00001);
    }
  }
  const low = { ...base, energy: { remaining: hourly, anchor: 10 } };
  assert.ok(preview(low, 11).start > preview(low).start);
  const exhausted = tick(low, startShift(low), 10 * hourMs);
  assert.equal(exhausted.energy?.remaining, 0);
  assert.equal(operateSlot(low, exhausted, 0), exhausted);
  const restored = decodeGame(encodeGame(low, {}, exhausted));
  assert.deepEqual(restored.shift?.energy, exhausted.energy);
  assert.equal(settle(restored.save!, restored.shift!).history[0]?.energy?.status, '체력 소진 강제 마감');
  assert.equal(setSchedule(base, { ...base.schedule, open: 23, close: 47 }), base);
  const full = setSchedule(base, { ...base.schedule, open: 8, close: 24 });
  assert.equal(startShift(full).duration, 16 * hourMs);
  const overnight = { ...base, schedule: { ...base.schedule, open: 23, close: 47 } };
  assert.equal(decodeGame(encodeGame(overnight, {})).save?.schedule.close, 24);
  const legacy = decodeGame(encodeGame({ ...base, energy: undefined }, {})).save!;
  assert.equal(legacy.energy?.remaining, max);
});

test('DEV-015.2 holiday costs, expiration, year transition and survival', () => {
  for (const day of [1, 60, 300]) {
    const base = { ...makeSave(), day, year: Math.ceil(day / 60), cash: day === 300 ? 30000 : 10000 };
    const shift = restShift(base);
    const closed = settle(base, shift);
    const r = closed.history[0]!;
    assert.equal(r.energy?.rest, 'voluntary');
    assert.equal(r.revenue, 0);
    assert.equal(r.expenses?.employeeWages, 0);
    assert.equal(closed.cash, 0);
    assert.equal(settle(base, { ...shift, cash: base.cash - 1 }).endReason, 'bankrupt');
    assert.deepEqual(decodeGame(encodeGame(closed, {})).save?.history[0]?.energy, r.energy);
    if (day === 60) assert.equal(nextYear(closed).day, 61);
    if (day === 300) assert.equal(closed.endReason, 'survived');
  }
  let save = makeSave();
  for (let d = 0; d < 3; d++) save = nextDay(settle(save, restShift(save)));
  assert.equal(save.ingredients.batter, 0);
});

test('individual shifts clip, lock payroll and hand unfinished slots back at the boundary', () => {
  const base = staffed();
  const open = base.schedule.open;
  const employee = base.employees![0]!;
  for (const duration of [1, 4, 6, 8, 11, 14, 16]) {
    const schedule = { ...base.schedule, open: 8, close: 24 };
    assert.equal(wage({ ...base, schedule }, { ...employee, shiftOpen: 8, shiftClose: 8 + duration }),
      Math.round(4000 * duration / 11));
  }
  const save = assignStaff(base, [{ ...employee, shiftOpen: open + 1, shiftClose: open + 2 }]);
  const clipped = setSchedule(save, { ...save.schedule, open: open + 2 });
  assert.equal(clipped.employees![0]!.off, true);
  assert.equal(dailyExpenses(clipped).employeeWages, 0);
  let shift = demandShift(save, 50);
  const slot = shift.slots.findIndex(s => s.equipmentId === employee.equipmentId);
  shift = operateSlot(save, shift, slot);
  shift = tick(save, shift, 29999, () => .5);
  assert.equal(shift.ingredients.beans, 100);
  shift = tick(save, shift, 1, () => .5);
  assert.equal(shift.ingredients.beans, 99);
  const owner = operateSlot(save, shift, slot, 'beans');
  assert.equal(owner.energy!.madeActions, 2);
  // Place the next scheduled launch just before clock-out.
  shift = tick(save, { ...owner, workers: owner.workers!.map(w => ({ ...w, launch: 59500 })) }, 30000, () => .5);
  assert.equal(shift.workers![0]!.events.length, 0);
  const working = shift.slots.findIndex((s, i) => i !== slot && s.equipmentId === employee.equipmentId && s.phase !== 'empty');
  assert.ok(working >= 0);
  const restored = decodeGame(encodeGame(save, {}, shift)).shift!;
  assert.equal(operateSlot(save, restored, working).energy!.madeActions, 3);
  assert.equal(settle(save, restored).history[0]?.expenses?.employeeWages, 364);
});

test('long hours title counts distinct confirmed normal days and discounts elapsed work only', () => {
  const save = staffed();
  const shift = demandShift(save);
  const history = settle(save, shift).history;
  const result = history[0]!;
  const days = Array.from({ length: 30 }, (_, i) => ({ ...result, day: i + 1,
    energy: { ...result.energy!, hours: 14, status: '정상 마감' } }));
  for (const invalid of [{ hours: 13.99 }, { status: '체력 소진 강제 마감' }, { status: '강제 휴무' }]) {
    const last = { ...days[29]!, energy: { ...days[29]!.energy, ...invalid } };
    assert.ok(!collectTitles({}, { ...save, history: [...days.slice(0, 29), days[0]!, last] }, 'today').collection.noSleep);
  }
  assert.ok(collectTitles({}, { ...save, history: days }, 'today').collection.noSleep);
  const before = shift.energy!.remaining;
  const normal = tick(save, shift, 30000, () => .5);
  const equipped = { ...save, equippedTitle: 'noSleep' as const };
  const reduced = tick(equipped, shift, 30000, () => .5);
  assert.ok(Math.abs(before - reduced.energy!.remaining - (before - normal.energy!.remaining) * .95) < 1e-8);
});

test('scheduled pay covers forced close before arrival, both rest days and off-duty service', () => {
  const base = staffed();
  const employee = base.employees![0]!;
  const save = assignStaff(base, [{ ...employee, shiftOpen: base.schedule.close - 1 }]);
  const start = demandShift(save);
  const exhausted = tick(save, { ...start, energy: { ...start.energy!, remaining: .01 } }, 30000);
  const result = settle(save, exhausted).history[0]!;
  assert.equal(result.energy?.status, '체력 소진 강제 마감');
  assert.equal(result.shifts![0]?.hours, 0);
  assert.equal(result.expenses?.employeeWages, 364);
  for (const rest of ['forced', 'voluntary'] as const) {
    const holiday = restShift(save);
    holiday.energy = { ...holiday.energy!, rest };
    assert.equal(settle(save, holiday).history[0]?.expenses?.employeeWages, 0);
  }
  const off = assignStaff(base, [{ ...employee, off: true }]);
  const holiday = tick(off, demandShift(off), 30000);
  assert.equal(holiday.workers![0]!.made, 0);
  assert.equal(holiday.openingWages, 0);
  assert.equal(holiday.ingredients.batter, 100);
});

test('hiring and scheduling alone do not reduce owner energy estimates or hourly drain', () => {
  const base = staffed(5);
  const solo = assignStaff(base, []);
  const expected = preview(solo, 10, 21).cost;
  const remaining = tick(solo, demandShift(solo), 30000, () => .5).energy!.remaining;
  for (const off of [true, false]) {
    const team = assignStaff(base, base.equipment.slice(1, 3).map(item => ({
      equipmentId: item.id, menu: 'beans', shiftOpen: 10, shiftClose: 18, off,
    })));
    assert.equal(preview(team, 10, 21).cost, expected);
    assert.equal(tick(team, demandShift(team), 30000, () => .5).energy!.remaining, remaining);
  }
});

test('forecast matches the clock for every legal duration, including title-assisted opening', () => {
  const base = staffed(5);
  const team = base.equipment.slice(1, 4).map(item => ({ equipmentId: item.id, menu: 'beans' as const }));
  for (const stamina of Array.from({ length: 20 }, (_, index) => index + 1)) {
    const stat = rates(stamina);
    for (let hours = 1; hours <= 16; hours++) {
      const save = assignStaff({ ...base, currentStats: { ...base.currentStats, stamina },
        schedule: { ...base.schedule, open: 8, close: 8 + hours }, energy: { remaining: stat.max, anchor: 8 } }, team);
      const plan = preview(save);
      const end = tick(save, demandShift(save, 40), hours * hourMs, () => .5);
      assert.ok(Math.abs(plan.cost - (plan.start - end.energy!.remaining)) < 1e-8);
      assert.ok(Math.abs(plan.end - end.energy!.remaining) < 1e-8);
    }
    const low = { ...base, currentStats: { ...base.currentStats, stamina },
      energy: { remaining: stat.hourly * .95, anchor: base.schedule.open } };
    assert.equal(preview(low).blocked, true);
    const equipped = { ...low, equippedTitle: 'noSleep' as const };
    assert.equal(preview(equipped).blocked, false);
    assert.equal(preview(equipped).possibleHours, 1);
    assert.equal(preview(equipped).max, stat.max);
  }
});

test('DEV-016 uses exact condition and probability boundaries', () => {
  const save = makeSave();
  const day = settle(save, startShift(save)).history[0]!;
  const factors = (hours: number, patch: Partial<Result> = {}) => growthFactors({
    ...day, buyers: 10, satisfactionTotal: 800, energy: { ...day.energy!, status: '정상 마감', hours }, ...patch,
  }, true);
  for (const [hours, looks, stamina] of [[0.99,0,0],[1,1.5,0],[6,1.5,0],[6.01,1,0],[9,1,0],[9.01,.5,0],
    [10,.5,.5],[12,.5,1],[12.01,0,1],[14,0,1.5]] as const) {
    assert.equal(factors(hours).looks, looks);
    assert.equal(factors(hours).stamina, stamina);
  }
  for (const [profit, capital] of [[4999,0],[5000,.5],[14999,.5],[15000,1],[29999,1],[30000,1.5]] as const)
    assert.equal(factors(6, { profit }).capital, capital);
  for (const [ownerMade, cooking] of [[9,0],[10,.5],[24,.5],[25,1],[49,1],[50,1.5]] as const)
    assert.equal(factors(6, { ownerMade, ownerFailed: 0 }).cooking, cooking);
  assert.equal(factors(6, { ownerMade: 14, ownerFailed: 6 }).cooking, .5);
  assert.equal(factors(6, { ownerMade: 14, ownerFailed: 7 }).cooking, 0);
  for (const [buyers, avg, newRegulars, expected] of [[4,100,1,0],[5,69.9,1,0],[5,70,0,.5],[9,90,1,.5],[10,79.9,1,.5],[10,80,0,1],[10,80,1,1.5]] as const)
    assert.equal(factors(6, { buyers, satisfactionTotal: buyers * avg, newRegulars }).personality, expected);
  const all = Object.fromEntries(statKeys.map(k => [k, 1])) as typeof defaultStats;
  assert.ok(rollGrowth(defaultStats, all, growthCaps, () => .119999).every(r => r.after === 6));
  assert.ok(rollGrowth(defaultStats, all, growthCaps, () => .12).every(r => !r.success));
  for (const [level, probability] of [[1, .15], [5, .12], [10, .0825], [15, .045], [19, .015], [20, 0]] as const)
    assert.equal(growthProbability(level, 1, 20), probability);
  rollGrowth(growthCaps, all, growthCaps, () => assert.fail('cap consumed RNG'));
});

test('DEV-016 commits growth once with settlement, including final survival day', () => {
  for (const day of [1, 300]) {
    const save = { ...makeSave(), day, cash: 1000000 };
    const shift = startShift(save);
    shift.elapsed = shift.duration;
    Object.assign(shift.stats, { revenue: 60000, buyers: 10, satisfactionTotal: 850, ownerMade: 25 });
    const closed = settle(save, shift, undefined, 0, () => 0);
    const failed = settle(save, shift, undefined, 0, () => .999);
    assert.equal(closed.currentStats.capital, 6);
    assert.equal(closed.currentStats.stamina, 6);
    assert.equal(closed.cash, failed.cash);
    assert.deepEqual(closed.energy, failed.energy);
    assert.deepEqual(closed.career!.initialStats, defaultStats);
    const restored = decodeGame(encodeGame(closed, {})).save!;
    assert.equal(settle(restored, shift), restored);
    assert.equal(restored.growthCounts!.capital, 1);
    for (const rest of ['voluntary','forced'] as const)
      assert.deepEqual(settle(save, { ...shift, energy: { ...shift.energy!, rest } }).currentStats, defaultStats);
    const forced = settle(save, { ...shift, energy: { ...shift.energy!, remaining: 0 } }, undefined, 0, () => 0);
    assert.equal(forced.currentStats.stamina, 5);
    assert.equal(forced.currentStats.looks, 5);
    assert.equal(forced.currentStats.capital, 6);
    assert.equal(settle(save, { ...shift, cash: 0 }).history.at(-1)!.naturalGrowth, undefined);
  }
});

test('DEV-016 reads event occurrence, customers, and owner production independently of rewards', () => {
  const save = prepareEvents(makeSave(), () => 0);
  const shift = startShift(save);
  shift.stats.sold = 100;
  shift.stats.buyers = 1;
  shift.stats.satisfactionTotal = 100;
  shift.recipeMetrics = recordRecipe(undefined, 'beans', { made: 100 });
  const today = settle(readNews(save, save.news![0]!.id), shift, undefined, 50000, () => 0);
  assert.equal(today.currentStats.luck, 6);
  assert.equal(today.currentStats.personality, 5);
  assert.equal(today.currentStats.capital, 5);
  assert.equal(today.currentStats.cooking, 5);
  const tomorrow = nextDay(today);
  assert.equal(settle(tomorrow, startShift(tomorrow), undefined, 0, () => 0).currentStats.luck, 6);
});

test('DEV-017 grants once, preserves atomic activity records and excludes operating metrics', () => {
  const { syncDevelopment, develop } = require('../src/engine/selfDevelopment') as typeof import('../src/engine/selfDevelopment');
  const { activities } = require('../src/config/selfDevelopment') as typeof import('../src/config/selfDevelopment');
  const base = newGame({ owner: '검수', shop: '검수', stats: defaultStats })!;
  for (const day of [13, 14, 28, 60, 70, 294, 300]) {
    const save = syncDevelopment({ ...base, day, survivedDays: day, phase: 'settlement' });
    assert.equal(save.development!.granted, Math.min(21, Math.floor(day / 14)));
    assert.deepEqual(syncDevelopment(save), save);
  }
  const ready = syncDevelopment({ ...base, day: 29, survivedDays: 28, cash: 100000 });
  for (const stat of statKeys) {
    const after = develop(ready, stat);
    assert.equal(after.currentStats[stat], 6);
    assert.equal(after.cash, ready.cash + activities[stat].cash);
    assert.deepEqual(after.energy, ready.energy);
    assert.deepEqual(after.growthCounts, ready.growthCounts);
    assert.deepEqual(after.history, ready.history);
    assert.equal(after.development!.available, 1);
    assert.deepEqual(decodeGame(encodeGame(after, {})).save?.development, after.development);
    const capped = { ...ready, currentStats: { ...ready.currentStats, [stat]: 20 } };
    assert.equal(develop(capped, stat), capped);
  }
  assert.equal(develop(base, 'capital'), base);
  const poor = { ...ready, cash: 0 };
  assert.equal(develop(poor, 'looks'), poor);
  assert.equal(syncDevelopment({ ...ready, phase: 'runComplete' }).development!.available, 0);
  const legacy = { ...ready, development: undefined };
  const restored = decodeGame(encodeGame(legacy, {})).save!;
  assert.equal(restored.development!.available, 2);
  assert.deepEqual(decodeGame(encodeGame(restored, {})).save, restored);
});

test('DEV-017.1 ledger separates rewards, sequential use and year boundaries', () => {
  const { syncDevelopment, develop } = require('../src/engine/selfDevelopment') as typeof import('../src/engine/selfDevelopment');
  let save = syncDevelopment({ ...newGame({ owner: '검수', shop: '검수', stats: defaultStats })!, day: 61, survivedDays: 60 });
  const initial = save.cash;
  save = develop(develop(save, 'capital'), 'stamina');
  assert.equal(save.development!.available, 2);
  assert.equal(save.cash, initial + 5000);
  assert.equal(report(save).developmentRewards, 10000);
  assert.equal(report(save).developmentCosts, 5000);
  assert.equal(report(save, 1).developmentRewards, 0);
  assert.equal(save.totalRevenue, 0);
  assert.equal(save.history.length, 0);
  assert.equal(save.growthCounts!.capital, 0);
  assert.equal(save.energy!.remaining, 100);
  const capped = { ...save, currentStats: { ...save.currentStats, cooking: 19 } };
  const grown = develop(capped, 'cooking');
  assert.ok(grown.foodProgress?.unlocked.includes('takoyaki'));
  assert.equal(grown.currentStats.cooking, 20);
  assert.equal(develop(grown, 'cooking'), grown);
  const end = syncDevelopment({ ...save, day: 300, phase: 'runComplete', endReason: 'survived' });
  assert.equal(end.development!.available, 0);
});

test('DEV-018 awards independent cap hits on the final settlement once', () => {
  const save = { ...makeSave(), day: 300, cash: 1000000,
    currentStats: { ...defaultStats, capital: 19, cooking: 19, stamina: 19 },
    initialLimits: { ...defaultInitialLimits, capital: 19, stamina: 20, cooking: 12 },
    initialLimitAwards: { cooking: 120 } };
  const shift = startShift(save);
  shift.elapsed = shift.duration;
  Object.assign(shift.stats, { revenue: 60000, buyers: 10, satisfactionTotal: 850, ownerMade: 25 });
  const closed = settle(save, shift, undefined, 0, () => 0);
  assert.equal(closed.endReason, 'survived');
  for (const key of ['capital', 'stamina', 'cooking'] as const) assert.equal(closed.currentStats[key], 20);
  assert.deepEqual(closed.initialLimits, { ...save.initialLimits, capital: 20 });
  assert.ok(closed.foodProgress?.unlocked.includes('takoyaki'));
  assert.deepEqual(closed.initialLimitAwards, { capital: 300, cooking: 120 });
  assert.equal(awardInitialLimits(closed, save.currentStats), closed);

  const ordinary = settle({ ...save, initialLimitAwards: {} }, shift, undefined, 0, () => 0);
  assert.deepEqual(ordinary.initialLimitAwards, { capital: 300, cooking: 300 });
  const restored = decodeGame(encodeGame(ordinary, {})).save!;
  assert.deepEqual(restored.initialLimits, { ...save.initialLimits, capital: 20, cooking: 13 });
  assert.equal(settle(restored, shift), restored);
});

test('DEV-018 keeps allocation at 30 and excludes stats initially allocated to 20', () => {
  const at20 = { ...character, stats: { looks: 20, capital: 2, luck: 2, personality: 2, cooking: 2, stamina: 2 } };
  const limits = { ...defaultInitialLimits, looks: 20 };
  const save = newGame(at20, limits)!;
  assert.deepEqual(save.initialLimitAwards, {});
  assert.equal(newGame(at20), null);
  assert.equal(newGame({ ...at20, stats: { ...at20.stats, stamina: 3 } }, limits), null);
  assert.equal(newGame({ ...at20, stats: { ...at20.stats, looks: 21, stamina: 1 } }, { ...limits, looks: 21 }), null);
  const randomized = randomStats(() => 0, limits);
  assert.equal(randomized.looks, 20);
  assert.equal(remaining(randomized), 0);
  assert.ok(newGame({ ...character, stats: randomized }, limits));
  assert.deepEqual(decodeGame(encodeGame(save, {})).save!.growthLimits, growthCaps);
});

test('DEV-018 migrates only active legacy runs and stores the result once', () => {
  const legacy = { ...makeSave(), day: 29, initialLimits: undefined, initialLimitAwards: undefined,
    career: undefined, character: { ...character, stats: { ...defaultStats, looks: 20 } },
    currentStats: { ...defaultStats, looks: 20, cooking: 20, luck: 19 } };
  const migrated = decodeGame(JSON.stringify(legacy)).save!;
  assert.deepEqual(migrated.initialLimits, { ...defaultInitialLimits, cooking: 11 });
  assert.deepEqual(migrated.initialLimitAwards, { cooking: 29 });
  assert.deepEqual(decodeGame(encodeGame(migrated, {})).save!.initialLimits, migrated.initialLimits);
  for (const endReason of ['bankrupt', 'survived'] as const) {
    const ended = decodeGame(encodeGame({ ...legacy, endReason }, {})).save!;
    assert.deepEqual(ended.initialLimits, defaultInitialLimits);
    assert.deepEqual(ended.initialLimitAwards, {});
  }
});

test('ability previews use live effects without spending a chance or changing opening capital', () => {
  const save: Save = { ...makeSave(), cash: 0, equippedTitle: 'noSleep',
    currentStats: { ...defaultStats, capital: 12, cooking: 20 } };
  const before = structuredClone(save);
  assert.equal(abilityMetrics(save, 'capital')[0]?.value, startingCapital(defaultStats.capital).toLocaleString('ko-KR') + '원');
  assert.equal(primaryEffectPreview(save, 'capital'), undefined);
  assert.equal(primaryEffectPreview(save, 'cooking'), undefined);
  assert.equal(abilityMetrics(save, 'stamina').find(row => row.label === '소모')?.value,
    (rates(defaultStats.stamina).hourly * 0.95).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '점/시간');
  for (const stat of ['looks', 'luck', 'personality', 'stamina'] as const) {
    const current = abilityMetrics(save, stat)[0]!;
    const next = abilityMetrics(save, stat, save.currentStats[stat] + 1)[0]!;
    const label = stat === 'looks' || stat === 'luck' ? '유입' : current.label;
    assert.equal(primaryEffectPreview(save, stat), label + ' ' + current.value + ' → ' + next.value);
  }
  assert.deepEqual(save, before);
});

test('DEV-019 food thresholds, immediate sales eligibility and idempotent settlement', () => {
  const save = makeSave();
  const progress = save.foodProgress!;
  assert.deepEqual(progress.unlocked, ['fish']);
  const almost = { ...save, currentStats: { ...save.currentStats, cooking: 19 },
    foodProgress: { ...progress, achievements: { fishSold: 999, customersServed: 999,
      netProfit: 999_999, survivedFirstYear: false, peakCooking: 19 } } };
  const opened = startShift(almost);
  const waiting = { ...opened, food: { beans: [1], cream: [] },
    customers: [{ id: 1, type: 'office' as const, quantity: 1, items: { beans: 1, cream: 0 },
      name: '손님', arrival: 0, deadline: 10_000, satisfaction: 100, returning: false }] };
  assert.deepEqual(checkFoodProgress(almost, waiting).foodProgress?.unlocked, ['fish']);
  const paid = sell(almost, waiting, 1);
  assert.equal(paid.stats.sold, 1);
  const live = checkFoodProgress(almost, paid);
  assert.deepEqual(live.foodProgress?.pending, ['gukhwappang', 'eomuk']);
  assert.equal(live.foodProgress?.achievements.fishSold, 999);
  assert.equal(checkFoodProgress(live, paid), live);
  const resumed = decodeGame(encodeGame(almost, {}, paid));
  assert.deepEqual(resumed.save?.foodProgress, live.foodProgress);

  const closed = settle(resumed.save!, resumed.shift!, undefined, 0, () => .999);
  assert.equal(closed.foodProgress?.achievements.fishSold, 1000);
  assert.equal(closed.foodProgress?.achievements.customersServed, 1000);
  assert.equal(closed.foodProgress?.achievements.netProfit, 999_999 + closed.history[0]!.profit);
  assert.deepEqual(closed.foodProgress?.pending, ['gukhwappang', 'eomuk']);
  assert.equal(settle(closed, paid), closed);

  const day = { ...almost, day: 60, cash: 100_000, currentStats: { ...almost.currentStats, cooking: 20 } };
  const shift = startShift(day);
  const profitable = { ...shift, stats: { ...shift.stats, revenue: dailyExpenses(day).total + 1 } };
  assert.deepEqual(settle(day, profitable, undefined, 0, () => .999).foodProgress?.pending,
    ['takoyaki', 'hotteok', 'roastedSweetPotato']);
  assert.equal(settle(day, { ...profitable, cash: 0 }).foodProgress?.achievements.survivedFirstYear, false);
  const beforeWinterEnd = { ...day, day: 59, currentStats: { ...day.currentStats, cooking: 19 } };
  assert.deepEqual(settle(beforeWinterEnd, startShift(beforeWinterEnd), undefined, 0, () => .999).foodProgress?.pending, []);
});

test('DEV-019 legacy food records migrate once and survive completed and bankrupt runs', () => {
  const base = { ...makeSave(), day: 59, cash: 100_000 };
  const shift = startShift(base);
  const first = settle(base, { ...shift, stats: { ...shift.stats, sold: 1000, buyers: 1000,
    revenue: 1_000_000 + dailyExpenses(base).total } }, undefined, 0, () => .999);
  const rest = nextDay(first);
  const closing = settle(rest, startShift(rest), undefined, 0, () => .999);
  const legacy = JSON.parse(encodeGame(closing, {}));
  delete legacy.save.foodProgress;
  delete legacy.save.productId;
  delete legacy.save.survivedDays;
  delete legacy.save.equipment[0].foodId;
  const migrated = decodeGame(JSON.stringify(legacy)).save!;
  assert.equal(migrated.productId, 'fish');
  assert.deepEqual(migrated.equipment, base.equipment);
  assert.equal(migrated.foodProgress?.achievements.netProfit, 1_000_000 - dailyExpenses(rest).total);
  assert.deepEqual(migrated.foodProgress?.pending, ['gukhwappang', 'eomuk', 'hotteok', 'roastedSweetPotato']);
  assert.deepEqual(decodeGame(encodeGame(migrated, {})).save, migrated);

  for (const [day, cash, reason] of [[61, 0, 'bankrupt'], [300, 100_000, 'survived']] as const) {
    const prep = { ...nextYear(migrated), day, cash };
    const ended = settle(prep, startShift(prep));
    const loaded = decodeGame(encodeGame(ended, {})).save!;
    assert.equal(loaded.endReason, reason);
    assert.deepEqual(loaded.foodProgress?.unlocked, migrated.foodProgress?.unlocked);
    const fresh = newGame(character, loaded.initialLimits, 'fish', loaded.foodProgress)!;
    assert.equal(fresh.totalSold, 0);
    assert.deepEqual(fresh.foodProgress, loaded.foodProgress);
    assert.equal(fresh.equipment.length, 1);
    assert.equal(startShift(fresh).slots.length, balance.fish.slotCount);
    for (const id of foodIds.filter(id => id !== 'fish' && id !== 'gukhwappang' && id !== 'roastedSweetPotato')) {
      assert.equal(canSelectFood(id, loaded.foodProgress), false);
      assert.equal(newGame(character, loaded.initialLimits, id, loaded.foodProgress), null);
    }
  }
});

function flowerStart() {
  const base = makeSave();
  const progress = checkFoodProgress({ ...base, foodProgress: undefined, totalSold: 1000 }).foodProgress!;
  return newGame(character, undefined, 'gukhwappang', progress)!;
}

test('DEV-020 permanent food unlock, starter and shared equipment limit', () => {
  assert.equal(newGame(character, undefined, 'gukhwappang'), null);
  const flower = flowerStart();
  assert.equal(flower.equipment[0]!.price, 70000);
  assert.equal(flower.cash, startingCapital(5) - 70000 - 24 * 140);
  assert.deepEqual(recipeState(flower).active, ['flowerBeans', 'flowerCream']);
  assert.equal(startShift(flower).slots.length, 10);
  const base = { ...makeSave(), stallLevel: 2 as const, cash: 100000 };
  const quote = equipmentQuote(base, 'gukhwappang_grill');
  assert.equal(installGrill(base, quote), base);
  const unlocked = { ...base, foodProgress: flower.foodProgress };
  const installed = purchase(unlocked, { target: 'equipment', quote }, 'completed');
  assert.equal(installed.cash, 44000);
  assert.equal(installed.prepSpending?.equipment, 56000);
  assert.equal(installGrill(installed, quote), installed);
  assert.equal(installGrill(installed, equipmentQuote(installed)), installed);
  assert.equal(startShift(installed).slots.length, 16);
  assert.equal(dailyExpenses(installed).total, dailyExpenses(base).total);
  assert.deepEqual(recipeState(installed).unlocked, ['beans', 'cream', 'flowerBeans', 'flowerCream']);
  assert.equal(installGrill(unlocked, quote).cash, 30000);
  assert.equal(installGrill({ ...flower, stallLevel: 2, cash: 100000 }, equipmentQuote({ ...flower, stallLevel: 2 }, quote.type)).equipment.length, 2);
});

test('DEV-020 materials, five manual steps, timing and live restoration', () => {
  let save: Save = { ...flowerStart(), cash: 300000, stallLevel: 5 };
  for (const [id, price] of [['chestnut', 35000], ['mugwort', 25000]] as const) {
    const purchased = purchaseRecipe(save, id);
    assert.equal(save.cash - purchased.cash, price);
    save = purchased;
  }
  const stock = buyIngredientOrder(save, { flowerBatter: 1, beans: 1, cream: 1, chestnut: 1, mugwort: 1 });
  assert.equal(save.cash - stock.cash, 32000);
  assert.equal(storage(stock).used - storage(save).used, 8.5);
  assert.equal(stock.ingredientLots?.mugwort?.[0]?.usableThrough, 5);
  for (const [skill, ready, grace] of [[1,2800,1200],[5,2400,1800],[10,1900,2550],[15,1400,3300],[20,1000,4050]] as const) {
    assert.deepEqual(cookTiming(skill, 0, true), { ready, ideal: ready + grace, burn: ready + grace + 3000 });
  }
  let shift = startShift(stock);
  assert.equal(operateSlot(stock, shift, 9, 'batter'), shift);
  shift = operateSlot(stock, shift, 9, 'flowerBatter');
  assert.equal(operateSlot(stock, shift, 9, 'beans'), shift);
  shift = operateSlot(stock, shift, 9, 'flowerCream');
  shift = operateSlot(stock, shift, 9, 'flowerBatter');
  assert.equal(shift.ingredients.flowerBatter, 73);
  assert.equal(shift.ingredients.cream, 49);
  assert.equal(shift.stats.ingredientCost, 160);
  assert.equal(shift.slots.filter(s => s.phase !== 'empty').length, 1);
  const resumed = decodeGame(encodeGame(stock, {}, shift)).shift!;
  assert.equal(slotStatus(resumed.slots[9]!, 7199, 5), 'turn');
  assert.equal(slotStatus(resumed.slots[9]!, 7200, 5), 'burnt');
  const flipped = operateSlot(stock, { ...resumed, elapsed: 2400 }, 9);
  const done = operateSlot(stock, { ...flipped, elapsed: 4800 }, 9);
  assert.deepEqual(done.food.flowerCream, [90]);
  assert.equal(done.stats.flowerMade, 1);
  assert.equal(operateSlot(stock, { ...resumed, elapsed: 7200 }, 9).stats.flowerFailed, 1);
});

test('DEV-020 customer size, mixed sale and separate sales ledgers', () => {
  const base = { ...newGame(character)!, stallLevel: 3 as const, cash: 200000, foodProgress: flowerStart().foodProgress };
  const installed = installGrill(base, equipmentQuote(base, 'gukhwappang_grill'));
  const save = buyIngredients(selectRecipes(installed, ['beans', 'flowerBeans']), 'flowerBatter');
  const shift = startShift(save);
  assert.equal(forecastShift(save).visitors, forecastShift(base).visitors);
  for (const [type, rule] of Object.entries(balance.flowerOrders)) {
    const key = type as keyof typeof balance.flowerOrders;
    const offers = shift.orderOffersByType[key][0]!;
    assert.equal(offers.find(o => o.items.flowerBeans)?.chance, rule.flowerShare);
    for (const [i, roll] of [0, .4, .95].entries()) {
      const draws = [0, roll, .99, 0, .99, 0, .99, 0, .99];
      const ordered = tick(save, { ...shift, arrivals: [1], returnVisits: { 1: key } }, 2, () => draws.shift()!);
      const order = ordered.customers[0]!;
      assert.equal(order.quantity, rule.quantities[i]);
      assert.ok(order.items.beans && order.items.flowerBeans);
      assert.equal(order.items.beans + order.items.flowerBeans, order.quantity);
    }
  }
  const waiting = { ...shift, customers: [{ id: 1, type: 'student' as const, name: '학생', arrival: 0,
    deadline: 10000, quantity: 3, satisfaction: 100, returning: false, items: { beans: 1, cream: 0, flowerBeans: 2 } }] };
  assert.equal(sell(save, waiting, 1), waiting);
  const sold = sell(save, { ...waiting, food: { beans: [90], cream: [], flowerBeans: [90, 90, 90] } }, 1);
  assert.equal(sold.stats.revenue, 1700);
  assert.equal(sold.stats.buyers, 1);
  assert.equal(sold.food.flowerBeans?.length, 1);
  const closed = settle(save, sold);
  assert.equal(closed.foodProgress?.achievements.fishSold, 1001);
  assert.equal(closed.recipes?.metrics.flowerBeans?.sold, 2);
  assert.equal(closed.recipes?.metrics.beans?.sold, 1);
});

test('DEV-020 employee interval, failure and owner-only progress', () => {
  const base = { ...flowerStart(), stallLevel: 3 as const, cash: 200000 };
  const installed = installGrill(base, equipmentQuote(base, 'gukhwappang_grill'));
  const save = assignStaff(installed, [{ equipmentId: 'grill-2', menu: 'flowerBeans' }]);
  const shift = startShift(save);
  const waiting = { ...shift, arrivals: [], customers: [{ id: 1, type: 'student' as const, name: '학생', arrival: 0,
    deadline: 30000, quantity: 3, satisfaction: 100, returning: false, items: { beans: 0, cream: 0, flowerBeans: 3 } }] };
  const mid = tick(save, waiting, 4800, () => .08);
  assert.equal(mid.workers![0]!.made, 1);
  assert.equal(mid.workers![0]!.launch, 8433);
  assert.equal(mid.stats.flowerMade, undefined);
  const resumed = decodeGame(encodeGame(save, {}, mid)).shift!;
  const failed = tick(save, resumed, 8433 + 7200 - mid.elapsed, () => .079);
  assert.equal(failed.workers![0]!.failed, 1);
  assert.equal(failed.stats.flowerFailed, undefined);
  assert.equal(failed.ingredients.flowerBatter, 22);
  assert.equal(failed.stats.sold, 0);
  assert.equal(masteryProgress(settle(save, failed), 'owner'), 0);
});

test('DEV-020 mastery boundaries and hidden recipe only once per run', () => {
  const save = flowerStart();
  const shift = startShift(save);
  const withSales = (sold: number) => ({ ...shift, recipeMetrics: recordRecipe({}, 'flowerCream', { sold, made: 2000 }) });
  assert.deepEqual(pendingMastery(save, withSales(499)), []);
  assert.deepEqual(pendingMastery(save, withSales(500)), ['sesame']);
  const ready = purchaseRecipe(purchaseRecipe(save, 'chestnut'), 'mugwort');
  const live = { ...withSales(2000), stats: { ...shift.stats, flowerMade: 1000, flowerFailed: 53 } };
  assert.deepEqual(pendingMastery(ready, live), ['sesame', 'matcha', 'corn']);
  const qualifying = { ...live, stats: { ...live.stats, flowerFailed: 52 } };
  const closed = settle(ready, qualifying);
  assert.deepEqual(closed.history[0]?.unlockedRecipes, ['sesame', 'matcha', 'corn', 'yakgwa']);
  const restored = decodeGame(encodeGame(closed, {})).save!;
  assert.deepEqual(pendingMastery(restored), []);
  assert.deepEqual(restored.recipes?.pending?.map(entry => entry.id),
    ['chestnut', 'mugwort', 'sesame', 'matcha', 'corn', 'yakgwa']);
  assert.equal(masteryProgress(restored, 'owner'), 1000);
  assert.equal(settle(restored, qualifying), restored);
  assert.deepEqual(recipeState(newGame(character, undefined, 'gukhwappang', restored.foodProgress)!).unlocked,
    ['flowerBeans', 'flowerCream']);
});

test('DEV-020 standalone orders, shared filling limits and separate batter', () => {
  const save = buyIngredients(flowerStart(), 'cream');
  const shift = startShift(save);
  const offers = shift.orderOffersByType.student[0]!;
  assert.deepEqual(offers.map(o => o.chance), [.55, .45]);
  const draws = [0, 0, .99, 0];
  const ordered = tick(save, { ...shift, arrivals: [1], returnVisits: { 1: 'student' } }, 2, () => draws.shift()!);
  assert.deepEqual(ordered.customers[0]?.items, { beans: 0, cream: 0, flowerBeans: 2, flowerCream: 1 });
  assert.equal(ordered.customers[0]?.quantity, 3);
  const mixed = { beans: 1, cream: 0, flowerBeans: 2 };
  const stock = { ...save, ingredients: { ...save.ingredients, batter: 10, beans: 5, flowerBatter: 20 } };
  assert.equal(bundleCapacity(stock, mixed), 1);
  assert.equal(estimateBundleCost(save, mixed), 480);
  assert.equal(buyIngredients(save, 'flowerBeans'), save);
  assert.equal(buyIngredients(save, 'batter'), save);
  assert.equal(forecastShift(save).soldByFlavor.beans, 0);
  assert.ok(forecastShift(save).soldByFlavor.flowerBeans! > 0);
  const closed = settle(save, { ...shift, stats: { ...shift.stats, sold: 3, soldByFlavor: mixed } });
  assert.equal(masteryProgress(closed, 'sold'), 1);
  assert.equal(closed.foodProgress?.achievements.fishSold, 1001);
});

test('staff keep configured hours and both assignments across clipping, rest, reload and the next day', () => {
  const base = staffed();
  const employee = { ...base.employees![0]!, name: '겨울', shiftOpen: 11, shiftClose: 18, secondMenu: 'cream' as const };
  const save = assignStaff(base,[employee]);
  assert.equal(save.cash,base.cash);
  const clipped = setSchedule(save,{ ...save.schedule,open:14,close:19 });
  assert.equal(wage(clipped,employee),Math.round(4000*4/11));
  assert.equal(startShift(clipped).workers![0]!.shiftOpen,14);
  const restored = decodeGame(encodeGame(clipped,{})).save!;
  assert.deepEqual(restored.employees,[employee]);
  const off = assignStaff(restored,[{ ...employee,off:true }]);
  assert.equal(startShift(off).openingWages,0);
  const next = nextDay(settle(off,demandShift(off)));
  assert.deepEqual(next.employees,[{ ...employee,off:false }]);
  const outside = setSchedule(save,{ ...save.schedule,open:18 });
  assert.equal(outside.employees![0]!.off,true);
  assert.equal(outside.employees![0]!.shiftOpen,11);
  assert.equal(outside.employees![0]!.shiftClose,18);
  assert.equal(wage(outside,employee),0);
  assert.equal(setSchedule(outside,save.schedule).employees![0]!.off,false);
  assert.equal(setSchedule(off,save.schedule).employees![0]!.off,true);
});

test('second staff menu requires compatible active recipes and can cook and resume independently', () => {
  const base = staffed();
  const worker = base.employees![0]!;
  for (const secondMenu of ['beans','flowerBeans','chocolate'] as const)
    assert.equal(assignStaff(base,[{ ...worker,secondMenu }]),base);
  const pair = { ...worker,secondMenu:'cream' as const };
  const locked = { ...base,recipes:{ ...recipeState(base),unlocked:['beans' as const] } };
  assert.equal(assignStaff(locked,[pair]),locked);
  const save = assignStaff({ ...base,ingredients:{ ...base.ingredients,beans:0,cream:100 } },[pair]);
  const shift = demandShift(save,2);
  shift.customers[0]!.items = { beans:1,cream:1 };
  const cooking = tick(save,shift,100,()=>0.5);
  assert.equal(cooking.ingredients.cream,99);
  assert.equal(cooking.ingredients.batter,99);
  assert.equal(cooking.workers![0]!.events.length,1);
  const checkpoint = decodeGame(encodeGame(save,{},cooking));
  assert.equal(checkpoint.shift!.workers![0]!.secondMenu,'cream');
  const done = tick(save,checkpoint.shift!,cookTiming(save.currentStats.cooking).ready*2,()=>0.5);
  assert.equal(done.food.cream?.length,1);
  assert.equal(done.workers![0]!.made,1);
  assert.equal(done.openingWages,4000);
});

test('ART-002.14 announces only successful acquisitions and preserves the selected menu', () => {
  const save = prepareSupport({ ...makeSave(), cash: 21000, support: undefined }, () => 0);
  const order = { target: 'recipe', id: 'chocolate' } as const;
  for (const status of ['normal', 'failed', 'declined'] as const) {
    assert.equal(purchase(save, order, status), save);
  }
  const ad = purchase(save, order, 'completed');
  assert.equal(ad.cash, 0);
  assert.deepEqual(ad.recipes?.pending, [{ id: 'chocolate', ad: true }]);
  assert.equal(purchase(ad, order, 'completed'), ad);
  const regular = purchase({ ...save, cash: 30000 }, order, 'normal');
  assert.deepEqual(regular.recipes?.pending, [{ id: 'chocolate', ad: false }]);
  const event = completeRecipeEvent(regular, { id: 'chocolateTrend', qualified: true });
  assert.deepEqual(event.recipes?.pending?.map(entry => entry.id), ['chocolate', 'dubai']);
  assert.deepEqual(event.recipes?.active, save.recipes?.active);
  assert.deepEqual(event.equipment, save.equipment);
  const locked = { ...flowerStart(), foodProgress: save.foodProgress };
  assert.equal(purchaseRecipe(locked, 'chestnut'), locked);
});

test('ART-002.14 hidden recipes keep their existing grant rules and collection totals', () => {
  const fish = productRecipes('fish');
  const flower = productRecipes('gukhwappang');
  assert.deepEqual(fish.filter(isHiddenRecipe), ['injeolmi']);
  assert.deepEqual(flower.filter(isHiddenRecipe), ['yakgwa']);
  assert.deepEqual([fish.length, flower.length], [9, 8]);
  const before = makeSave();
  assert.equal(completeRecipeEvent(before, { id: 'grandmotherRecipe', affinity: 79 }), before);
  const after = completeRecipeEvent(before, { id: 'grandmotherRecipe', affinity: 80 });
  assert.deepEqual(after.recipes?.pending?.map(entry => entry.id), ['injeolmi']);
  assert.equal(completeRecipeEvent(after, { id: 'grandmotherRecipe', affinity: 80 }), after);
  assert.equal(after.cash, before.cash);
  assert.deepEqual(after.recipes?.active, before.recipes?.active);
});

import { journalState, menuSales, orderCompletion } from '../src/engine/yesterday';

test('ART-002.16 prioritizes rest and uses unrounded completion thresholds', () => {
  const save = makeSave();
  const rest = settle(save,restShift(save)).history[0]!;
  assert.equal(journalState({ ...rest,profit:-10000 }), 'rest');
  const day = { ...rest,energy:undefined,profit:0 };
  assert.equal(journalState(day), 'even');
  assert.equal(journalState({ ...day,profit:1 }), 'profit');
  assert.equal(journalState({ ...day,profit:-1 }), 'loss');
  assert.equal(orderCompletion({ ...day,visits:0 }).tone, 'gray');
  for (const [buyers,tone] of [[0,'red'],[699,'red'],[700,'orange'],[899,'orange'],[900,'green']] as const) {
    assert.deepEqual(orderCompletion({ ...day,buyers,visits:1000 }), { tone,ratio:buyers/1000 });
  }
});

test('ART-002.16 ranks settled menu allocations without recomputing prices or mutating history', () => {
  const save = makeSave();
  const r = { ...settle(save,startShift(save,random)).history[0]!, sold:11,revenue:7900,
    soldByFlavor:{beans:3,cream:3,flowerBeans:3,cheese:2,chocolate:0},
    revenueByFlavor:{beans:1800,cream:1800,flowerBeans:1900,cheese:2400} };
  const snapshot = JSON.stringify(r);
  const quantity = menuSales(r,'quantity');
  const revenue = menuSales(r,'revenue');
  assert.deepEqual(quantity.map(row => row.id), ['flowerBeans','beans','cream','cheese']);
  assert.deepEqual(revenue.map(row => row.id), ['cheese','flowerBeans','beans','cream']);
  assert.equal(quantity[0]?.share,3/11);
  assert.equal(revenue[0]?.share,2400/7900);
  assert.equal(revenue.reduce((sum,row) => sum+row.revenue!,0),r.revenue);
  assert.equal(menuSales({ ...r,revenue:0,revenueByFlavor:{beans:0,cream:0} },'revenue')[0]?.share,undefined);
  assert.equal(menuSales({ ...r,revenueByFlavor:undefined },'quantity')[0]?.revenue,undefined);
  assert.deepEqual(menuSales({ ...r,soldByFlavor:undefined },'quantity'),[]);
  assert.equal(JSON.stringify(r),snapshot);
});

test('ART-002.17 growth notices distinguish current MAX from permanent rewards', () => {
  const base = newGame(character)!;
  for (const stat of statKeys) {
    const previous = { ...base, currentStats: { ...defaultStats, [stat]: growthCaps[stat]-1 } };
    const reached = { ...previous, currentStats: { ...previous.currentStats, [stat]: growthCaps[stat] } };
    const next = awardInitialLimits(reached, previous.currentStats);
    assert.deepEqual(statChanges(previous, next), [{
      stat, before: 19, after: 20, max: true, oldLimit: 10, limit: 11,
    }]);
    assert.deepEqual(statChanges(next, next), []);
    const capped = { ...previous, initialLimits: { ...defaultInitialLimits, [stat]: 20 } };
    const repeat = awardInitialLimits({ ...capped, currentStats: reached.currentStats }, capped.currentStats);
    assert.deepEqual(statChanges(capped, repeat), [{
      stat, before: 19, after: 20, max: true, oldLimit: 20, limit: 20,
    }]);
  }
});

test('ART-002.17.1 normal settlements and training preserve the growth breakdown across saves', () => {
  const { develop } = require('../src/engine/selfDevelopment') as typeof import('../src/engine/selfDevelopment');
  let save = newGame(character, { ...defaultInitialLimits, luck: 12, capital: 20 })!;
  function verify(state: Save) {
    for (const stat of statKeys) {
      const initial = state.career!.initialStats[stat];
      const natural = state.growthCounts![stat];
      const trained = state.development!.records.reduce((sum, r) =>
        sum + (r.stat === stat ? r.after - r.before : 0), 0);
      assert.equal(state.currentStats[stat], initial + natural + trained);
      assert.equal(state.currentStats[stat] - initial, natural + trained);
    }
    const restored = decodeGame(encodeGame(state, {})).save!;
    assert.deepEqual(restored.currentStats, state.currentStats);
    assert.deepEqual(restored.growthCounts, state.growthCounts);
    assert.deepEqual(restored.development!.records, state.development!.records);
    assert.deepEqual(restored.career!.initialStats, state.career!.initialStats);
    return restored;
  }
  for (let i = 0; i < 14; i++) {
    const shift = startShift(save);
    shift.elapsed = shift.duration;
    shift.cash += 6000;
    Object.assign(shift.stats, { buyers: 1, revenue: 6000, satisfactionTotal: 65 });
    save = verify(nextDay(settle(save, shift, undefined, 0, () => 0), () => 0));
  }
  assert.equal(save.currentStats.stamina, 19);
  assert.equal(save.growthCounts!.stamina, 14);
  const shift = startShift(save);
  shift.elapsed = shift.duration;
  shift.cash += 6000;
  Object.assign(shift.stats, { buyers: 1, revenue: 6000, satisfactionTotal: 65 });
  const naturalMax = verify(settle(save, shift, undefined, 0, () => 0));
  assert.equal(naturalMax.growthCounts!.stamina, 15);
  assert.equal(naturalMax.development!.records.length, 0);
  assert.equal(allocationDisplay(naturalMax, 'stamina').from, 10);
  assert.equal(allocationDisplay(naturalMax, 'stamina').to, 11);
  const max = verify(develop(save, 'stamina'));
  assert.equal(max.currentStats.stamina, 20);
  assert.equal(max.development!.records.length, 1);
  assert.equal(max.initialLimitBeforeAward?.stamina, 10);
  assert.equal(max.initialLimits!.stamina, 11);
  assert.equal(develop(max, 'stamina'), max);
  const raised = allocationDisplay(max, 'stamina');
  assert.deepEqual([raised.badge, raised.from, raised.to], ['이번 회차 달성', 10, 11]);
  const legacy = verify({ ...max, initialLimitBeforeAward: undefined });
  assert.equal(allocationDisplay(legacy, 'stamina').from, undefined);
  assert.equal(allocationDisplay(legacy, 'stamina').label, '현재 배분 상한 유지');
  const fresh = verify(newGame(character, max.initialLimits)!);
  assert.equal(fresh.currentStats.stamina, 5);
  assert.equal(fresh.initialLimits!.stamina, 11);
  const planned = allocationDisplay(fresh, 'stamina');
  assert.deepEqual([planned.badge, planned.from, planned.to], ['이전 회차 달성', 11, 12]);
  assert.equal(allocationDisplay(fresh, 'looks').badge, '미달성');
  assert.equal(allocationDisplay(fresh, 'capital').badge, '최대 상한 달성');
  assert.equal(allocationDisplay(fresh, 'capital').from, undefined);
  assert.equal(allocationDisplay(verify({ ...fresh, initialLimitAwards: undefined }), 'luck').badge, '상한 확장');
});

test('ART-002.17.1 detail effects retain engine precision and preview units', () => {
  const save = newGame({ ...character, stats: { looks: 8, capital: 5, luck: 7, cooking: 4, stamina: 3, personality: 3 } })!;
  const raw = encodeGame(save, {});
  assert.deepEqual(detailMetrics(save, 'looks')[0], { label: '신규 손님 유입률', value: '+11.8%' });
  assert.deepEqual(detailMetrics(save, 'luck')[0], detailMetrics(save, 'looks')[0]);
  assert.deepEqual(detailMetrics(save, 'luck')[1], { label: '긍정 이벤트 가중치', value: '+5%' });
  assert.equal(abilityMetrics(save, 'luck')[1]!.value, '1.05배');
  assert.equal(detailSeconds(5975), '약 6초');
  assert.equal(detailSeconds(1200), '1.2초');
  assert.equal(percentChange(1), '0%');
  assert.equal(percentChange(0.95), '-5%');
  assert.equal(encodeGame(save, {}), raw);
});

test('ART-002.17.1 displayed stamina and profit bands agree with settlement boundaries', () => {
  const save = makeSave();
  const day = settle(save, startShift(save)).history[0]!;
  for (const [stat, bands, samples] of [
    ['stamina', staminaBands, [9.99, 10, 11.99, 12, 13.99, 14]],
    ['capital', capitalBands, [4999, 5000, 14999, 15000, 29999, 30000]],
  ] as const) {
    for (const n of samples) {
      const tier = bands.findIndex(row => n >= row.min);
      const factors = growthFactors({ ...day, buyers: 1, profit: n, energy: { ...day.energy!, status: '정상 마감', hours: n } }, false);
      assert.equal([1.5, 1, 0.5, 0][tier], factors[stat]);
    }
  }
  assert.equal(staminaBands[1]!.label, '12시간 이상 14시간 미만');
  assert.equal(capitalBands[2]!.label, '5,000원 이상 15,000원 미만');
});

test('ART-002.18 activity preview, priority, last chance and paid MAX match committed records', () => {
  const { activityEffects, activityPreview, activityResult, chanceProgress } =
    require('../src/features/developmentDisplay') as typeof import('../src/features/developmentDisplay');
  const { syncDevelopment, develop } = require('../src/engine/selfDevelopment') as typeof import('../src/engine/selfDevelopment');
  const { activities } = require('../src/config/selfDevelopment') as typeof import('../src/config/selfDevelopment');
  const base = syncDevelopment({ ...newGame(character)!, day: 26, survivedDays: 25, cash: 100000 });
  assert.deepEqual(chanceProgress(base), { complete: false, count: 1, filled: 11, days: 3 });
  const poor = { ...base, cash: 7000 };
  assert.equal(activityPreview(poor, 'cooking').missing, 8000);
  const empty = { ...poor, development: { ...poor.development!, available: 0 } };
  assert.equal(activityPreview(empty, 'cooking').missing, 0);
  assert.equal(activityPreview(empty, 'cooking').issue, '자기계발 기회 부족');
  assert.equal(activityPreview({ ...empty, currentStats: growthCaps }, 'capital').done, true);
  for (const stat of statKeys) {
    for (const level of [5, 19]) for (const limit of [10, 20]) {
      const before = { ...base, currentStats: { ...defaultStats, [stat]: level },
        initialLimits: { ...defaultInitialLimits, [stat]: limit } };
      const snapshot = JSON.stringify(before);
      const preview = activityPreview(before,stat);
      const effects = activityEffects(before,stat,level,preview.after);
      assert.equal(JSON.stringify(before),snapshot);
      assert.ok(effects.every(e => e.before !== e.after));
      assert.equal(preview.ready,level===19);
      assert.equal(!!preview.reward,level===19 && limit===10);
      const after = develop(before,stat);
      const changes = statChanges(before,after);
      assert.equal(changes.length,1);
      const change = changes[0]!;
      assert.equal(change.max,preview.ready);
      assert.equal(change.limit>change.oldLimit,!!preview.reward);
      assert.equal(after.cash,before.cash+activities[stat].cash);
      assert.equal(chanceProgress(after).count,0);
      assert.equal(develop(after,stat),after);
      const result = activityResult(after,change);
      assert.deepEqual(result.effect,effects[0]);
      assert.equal(result.paid,Math.max(0,activities[stat].cash));
      assert.equal(activityResult({...after,development:undefined},change).paid,0);
    }
  }
});

test('ART-002.19: browsing preserves both unread groups and a direct read only affects one occurrence', () => {
  const previous = drawEvent({ ...makeSave(), day: 58 }, 0.65).news![0]!;
  const past = { ...previous, event: { ...previous.event, remaining: 0 } };
  const save = drawEvent({ ...makeSave(), day: 61, news: [past] }, 0.65);
  const before = JSON.stringify(save);
  const box = inbox(save);
  assert.equal(box.unread, 2);
  assert.equal(occurrence(box.past[0]!, save.day), '1년 차 58일 발생 · 종료');
  assert.equal(tone(past), 'past');
  assert.equal(shortcut(save, past.id), undefined);
  assert.deepEqual(shortcut(save, box.active[0]!.id), { ingredient: 'batter' });
  assert.equal(JSON.stringify(save), before);
  const seen = decodeGame(encodeGame(readNews(save, past.id), {})).save!;
  assert.equal(inbox(seen).unread, 1);
  assert.equal(inbox(seen).active[0]!.read, false);
  assert.equal(inbox(seen).past[0]!.read, true);
});

test('ART-002.19: shortcuts validate live targets, ownership and expiry without editing orders or menus', () => {
  const trend = drawEvent(makeSave(), 0.15);
  const post = trend.news![0]!;
  assert.deepEqual(shortcut(trend, post.id), { flavor: 'beans' });
  assert.equal(shortcut({ ...trend, event: undefined }, post.id), undefined);
  assert.equal(shortcut({ ...trend, day: post.end + 1 }, post.id), undefined);
  const locked = restoreNews({ ...makeSave(), event: { kind: 'trend', flavor: 'dubai', remaining: 3 } });
  assert.equal(shortcut(locked, locked.news![0]!.id), undefined);
  const sale = drawEvent(makeSave(), 0.65);
  const id = sale.news![0]!.id;
  assert.equal(shortcut({ ...sale, event: { kind: 'sale', remaining: 1, ingredient: 'beans' } }, id), undefined);
  for (const chance of [0,0.3,0.45,0.55,0.8,0.99]) {
    const other = drawEvent(makeSave(), chance);
    assert.equal(shortcut(other, other.news![0]!.id), undefined);
  }
  assert.equal(postText({ ...post, effect: { weight: 2.25 } }).value, '×2.25');
  assert.equal(postText({ ...sale.news![0]!, effect: { price: -13 } }).value, '-13%');
});

test('ART-002.19F: visible food stays centered on the tray across banner sizes', () => {
  const near = (value: number, expected: number) => assert.ok(Math.abs(value - expected) < 1e-6);
  for (const [width, height] of [[410,92], [296,62], [410,104], [296,78], [240,100]] as const) {
    for (const bounds of Object.values(silhouettes)) {
      const [w,h,x,y,inkW,inkH] = bounds;
      const { image, shadow } = flavorLayout(width, height, bounds);
      const scale = image.width / w;
      near(image.height / h, scale);
      near(image.left + (x + inkW / 2) * scale, width / 2);
      near(image.top + (y + inkH) * scale, height * 0.92);
      assert.ok(image.top + y * scale >= 0);
      assert.ok(inkW * scale <= width * 0.46 + 1e-6);
      assert.ok(inkH * scale <= height * 0.89 + 1e-6);
      near(shadow.center, width / 2);
      near(shadow.y, height * 0.92 - 2);
      near(shadow.width, inkW * scale * 0.75);
      near(shadow.height, inkH * scale * 0.1);
    }
  }
  near(flavorLayout(296,62,silhouettes.flowerCream).image.height, 62 * 0.89);
  near(flavorLayout(296,62,[500,100,0,0,500,100]).image.width, 296 * 0.46);
});

test('ART-002.19: trend cards omit duplicate names and completed promotion copy uses past tense', () => {
  const trend = restoreNews({ ...makeSave(), event: { kind: 'trend', flavor: 'dubai', remaining: 3 } });
  const post = { ...trend.news![0]!, effect: { weight: 2.25 } };
  for (const remaining of [3, 0]) {
    const item = { ...post, event: { ...post.event, remaining } };
    const text = postText(item);
    assert.equal(text.label, '두바이 초콜릿 붕어빵 주문 선호도');
    for (const small of [false, true]) assert.equal(cardEffect(item, small, text), '주문 선호도 ×2.25');
  }
  const earned = restoreNews({ ...makeSave(), day: 4, event: { kind: 'influencer', reward: true, remaining: 1 } }).news![0]!;
  assert.match(postText(earned).description, /늘었어요/);
  const ended = { ...earned, event: { ...earned.event, remaining: 0 } };
  assert.equal(postText(ended).description, '인플루언서가 우리 가게를 소개해서\n많은 손님이 찾아왔어요!');
  assert.equal(postText(earned).value, postText(ended).value);
  assert.equal(tone(ended), 'past');
});

test('forecast colors and gauge limits are independent of profit and pack rounding', () => {
  assert.deepEqual([-500, 0, 4700].map(forecastTone), ['loss', 'neutral', 'profit']);
  assert.equal(gaugeRatio(-4, 100), 0);
  assert.equal(gaugeRatio(1, 0), 0);
  assert.equal(gaugeRatio(110, 100), 1);
  assert.equal(gaugeRatio(38, 39), 38 / 39);
  assert.equal(gaugeRatio(21, 39), 21 / 39);
});

test('forecast keeps ingredient IDs and recalculates missing lots after checkout', () => {
  const save = newGame(character)!;
  const f = forecastShift(save);
  const lot = balance.fish.purchaseLot;
  save.ingredients = { batter: 0, beans: 0, cream: 0 };
  f.demandByFlavor = { beans: lot, cream: 1 };
  assert.deepEqual(forecastShortages(save, f), [
    { id: 'batter', bags: 2 }, { id: 'beans', bags: 1 }, { id: 'cream', bags: 1 },
  ]);
  const before = forecastShift(save);
  const bought = buyIngredients(save, 'batter');
  assert.equal(forecastShortages(bought, f)[0]?.bags, 1);
  const stocked = buyIngredients(buyIngredients(bought, 'beans'), 'cream');
  const after = forecastShift(stocked);
  assert.ok(stocked.cash < save.cash);
  assert.ok(after.sold > before.sold);
  assert.ok(after.revenue > before.revenue);
  assert.ok(forecastShortages(stocked, after).length < forecastShortages(save, before).length);
});

test('forecast controls stay fully tappable on small, standard and tablet canvases', () => {
  for (const [width,height] of [[568,320],[844,390],[1024,768]] as const) {
    const scale = Math.min(width/2532,height/1170);
    for (const kind of ['close','order','confirm'] as const) {
      const { target: [x,y,w,h], image: [dx,dy,iw,ih] } = actionBounds(kind,scale);
      assert.ok(w >= 44 && h >= 44);
      assert.ok(x >= 0 && y >= 0 && x+w <= 2532*scale+.001 && y+h <= 1170*scale+.001);
      assert.ok(dx >= 0 && dy >= 0 && dx+iw <= w+.001 && dy+ih <= h+.001);
    }
  }
});

test('설정 8개 터치 영역은 안전 영역 안에서 최소 44pt를 확보하고 겹치지 않는다', () => {
  for (const [w, h] of [[844,390], [568,320], [750,369], [448,299], [1024,768]] as const) {
    const { targets } = settingsLayout(w, h, w === 750 ? { width: 844, height: 390 } : undefined);
    const boxes = Object.values(targets);
    assert.equal(boxes.length, 8);
    boxes.forEach((a, i) => {
      assert.ok(a.width >= 44 && a.height >= 44);
      assert.ok(a.left >= 0 && a.top >= 0 && a.left + a.width <= w && a.top + a.height <= h);
      for (const b of boxes.slice(i + 1)) {
        assert.ok(a.left + a.width <= b.left + 1e-6 || b.left + b.width <= a.left + 1e-6 ||
          a.top + a.height <= b.top + 1e-6 || b.top + b.height <= a.top + 1e-6);
      }
    });
  }
});

test('음량 트랙 탭과 손잡이 드래그는 양 끝 여백을 제외하고 잡은 위치를 보존한다', () => {
  for (const w of [844, 568]) {
    const { targets } = settingsLayout(w, 390);
    for (const { width } of [targets.bgm, targets.sfx]) {
      for (const value of [0, 37, 100]) {
        const { center, radius, grab } = sliderGeometry(width, value);
        assert.ok(center >= radius && center + radius <= width + 1e-6);
        const offset = radius * 0.75;
        const drag = grab(center + offset);
        assert.equal(drag(center + offset), value);
        assert.equal(drag(width / 2 + offset), 50);
        assert.equal(drag(-width), 0);
        assert.equal(drag(2 * width), 100);
        assert.equal(grab(width / 2)(width / 2), 50);
        assert.equal(grab(radius)(radius), 0);
        assert.equal(grab(width - radius)(width - radius), 100);
      }
    }
  }
});

test('annual records rank sold recipes across foods, keeping ties and distinguishing missing sales', () => {
  const save = makeSave();
  const display = () => annualDisplay(save, 1, report(save, 1));
  assert.equal(display().absent, false);
  assert.equal(display().cost, undefined);
  save.day = 2;
  assert.equal(display().absent, true);
  const row = {day: 1, sold: 0, visits: 0, revenue: 0, profit: 0, ingredientCost: 0,
    expiredIngredientCost: 0, expenses: {total: 0}} as Result;
  save.history = [row];
  assert.deepEqual(display(), {absent:false, partial:false, top:[], cost:0});
  row.sold = 1;
  assert.equal(display().top, undefined);
  assert.equal(display().partial, true);
  row.soldByFlavor = {beans: 0, cream: 0, dubai: 1};
  assert.deepEqual(display().top?.map(p => p.id), ['dubai']);
  row.sold = 4;
  row.soldByFlavor.corn = 3;
  assert.deepEqual(display().top?.map(p => p.id), ['corn', 'dubai']);
  row.sold = 10;
  row.soldByFlavor.beans = row.soldByFlavor.cream = 3;
  assert.deepEqual(display().top?.map(p => p.id), ['beans', 'cream', 'corn']);
  row.sold++;
  assert.equal(display().top, undefined);
  row.ingredientCost = 200;
  row.expiredIngredientCost = 30;
  row.expenses!.total = 50;
  assert.equal(display().cost, 280);
  row.expenses = undefined;
  assert.equal(display().cost, undefined);
});

test('연차 기록은 마감 전과 유실된 연도, 비용 누락 시 순이익 0과 미기록을 구분한다', () => {
  const save = {...makeSave(), year: 2, day: 61};
  const current = report(save, 2);
  assert.equal(current.days, 0);
  assert.equal(annualDisplay(save, 2, current).absent, false);
  assert.equal(annualDisplay(save, 1, report(save, 1)).absent, true);

  save.day++;
  const row = {day: 61, sold: 0, visits: 0, revenue: 0, ingredientCost: 0};
  for (const profit of [0, undefined]) {
    save.history = [{...row, profit} as Result];
    const summary = report(save, 2);
    const display = annualDisplay(save, 2, summary);
    assert.equal(display.cost, undefined);
    assert.equal(display.partial, true);
    assert.equal(summary.profit, profit);
  }
});

test('ART-002.25 compact counter keeps three visible shelf rows and independent wells', () => {
  const layout = serviceLayout(568,320);
  assert.deepEqual([layout.hud,layout.top,layout.lower,layout.side,layout.gap,layout.center,layout.shelf],
    [30,136,184,114,6,328,114]);
  assert.equal((layout.center-10)/6,53);
  assert.equal((layout.center-8)/5-4,60);
  assert.equal((layout.lower-44-12)/2-4,60);
  for (let count=1;count<=8;count++) {
    const {columns,rows,cell,step} = shelfLayout(layout,count);
    assert.equal(columns,count<=2?1:2);
    assert.equal(rows,count<=4?2:3);
    assert.ok(cell>=51 && step-3>=50);
    if(count>6) assert.equal(step,53);
  }
});

test('ART-002.25 mixed selection checks product stock and rejects stale or cancelled gestures', () => {
  const shift = startShift(makeSave());
  const order: Shift['customers'][number] = {id:15,type:'student',quantity:3,arrival:0,deadline:5000,
    returning:false,satisfaction:100,name:'검수',items:{beans:2,cream:0,flowerBeans:1}};
  shift.customers=[order];
  shift.food={beans:[90],cream:[],flowerBeans:[85,88]};
  const pressed = saleTarget(order,'beans');
  assert.deepEqual(stockFor(shift,order,'beans'),{count:1,need:2,missing:1});
  assert.deepEqual(stockFor(shift,order,'flowerBeans'),{count:2,need:1,missing:0});
  assert.equal(canSell(shift,order,'beans',pressed),false);
  shift.food.beans.push(90);
  assert.equal(canSell(shift,order,'beans',pressed),true);
  assert.equal(canSell(shift,order,'beans',undefined),false);
  assert.equal(canSell(shift,order,'flowerBeans',pressed),false);
  assert.equal(canSell({...shift,elapsed:5000},order,'beans',pressed),false);
  assert.equal(canSell({...shift,customers:[{...order,id:16}]},order,'beans',pressed),false);
  assert.equal(canSell({...shift,customers:[{...order,items:{beans:1,cream:0}}]},order,'beans',pressed),false);
});

test('ART-002.25 manual collection and shelf payment apply once', () => {
  const save=makeSave();
  const shift=cook(save,startShift(save,random),2);
  assert.equal(shift.food.beans.length,2);
  const order: Shift['customers'][number]={id:31,type:'office',quantity:2,arrival:shift.elapsed,deadline:shift.elapsed+5000,
    returning:false,satisfaction:100,name:'검수',items:{beans:2,cream:0}};
  shift.customers=[order];
  const pressed=saleTarget(order,'beans');
  assert.ok(canSell(shift,order,'beans',pressed));
  const sold=sell(save,shift,order.id);
  assert.equal(sold.food.beans.length,0);
  assert.equal(sold.stats.revenue-shift.stats.revenue,orderPrice(save.schedule,order));
  assert.equal(canSell(sold,order,'beans',pressed),false);
  assert.equal(sell(save,sold,order.id),sold);
});

test('ART-002.25I-1 order tap sells immediately, selects a shortage and discards a stale gesture', () => {
  const save = makeSave();
  const shift = startShift(save);
  const order: Shift['customers'][number] = { id: 41, type: 'student', quantity: 2, arrival: 0, deadline: 5000,
    returning: false, satisfaction: 100, name: '검수', items: { beans: 2, cream: 0 } };
  const next = { ...order, id: 42 };
  shift.customers = [order, next];
  shift.food.beans = [95];
  const touch = saleTarget(order, 'beans');
  assert.equal(orderAction(shift, order, 'beans', touch), 'select');
  shift.food.beans.push(95, 95, 95);
  assert.equal(orderAction(shift, order, 'beans', movedBeyondTap(6, 7) ? undefined : touch), 'discard');
  assert.equal(orderAction(shift, order, 'beans', touch), 'sell');
  const paid = sell(save, shift, order.id);
  assert.equal(paid.food.beans.length, 2);
  assert.equal(paid.stats.revenue, orderPrice(save.schedule, order));
  assert.equal(orderAction(paid, next, 'beans', touch), 'discard');
  assert.equal(orderAction(paid, order, 'beans', touch), 'discard');
  assert.equal(orderAction({ ...shift, elapsed: 5000 }, order, 'beans', touch), 'discard');
  assert.equal(orderAction(shift, order, 'cream', touch), 'discard');
});

import { drawerGrid, drawerHit } from '../src/features/serviceLayout';
import { roastTiming, ingredientOrderCost, packageKg } from '../src/engine/game';
import { recipeMaterials } from '../src/config/progression';

function roastStart() {
  const base = newGame(character)!;
  const food = checkFoodProgress({ ...base, foodProgress: undefined, survivedDays: 60, totalSold: 1000 });
  return newGame(character, undefined, 'roastedSweetPotato', food.foodProgress)!;
}

test('DEV-021 survival, legacy restoration, starter, normal/ad installation and new run', () => {
  const base = { ...newGame(character)!, day: 60, survivedDays: 59, cash: 300000 };
  assert.equal(newGame(character, undefined, 'roastedSweetPotato', base.foodProgress), null);
  const failed = settle({ ...base, cash: 0 }, startShift({ ...base, cash: 0 }));
  assert.equal(canSelectFood('roastedSweetPotato', failed.foodProgress), false);
  const closed = settle(base, startShift(base));
  const legacy = decodeGame(encodeGame({ ...closed, foodProgress: undefined }, {})).save!;
  for (const save of [closed, legacy]) {
    const start = newGame(character, undefined, 'roastedSweetPotato', save.foodProgress)!;
    assert.equal(start.cash, startingCapital(5) - 118000);
    assert.deepEqual(start.ingredients, { beans: 0, batter: 0, cream: 0, roastChestnut: 24 });
    assert.deepEqual(start.recipes?.active, ['roastChestnut','roastPumpkin']);
    assert.equal(startShift(start).slots.length, 4);
    assert.ok(forecastShift(start).sold > 0);
  }
  const prep = { ...nextYear(closed), stallLevel: 3 as const };
  const p = { target: 'equipment' as const, quote: equipmentQuote(prep,'sweet_potato_roaster') };
  for (const answer of ['failed','declined'] as const) assert.equal(purchase(prep,p,answer),prep);
  assert.equal(prep.cash-purchase(prep,p,'normal').cash,100000);
  const bought = purchase(prep,p,'completed');
  assert.equal(bought.cash,prep.cash-80000);
  assert.equal(purchase(bought,p,'completed'),bought);
  const second = installGrill(bought,equipmentQuote(bought,p.quote.type));
  assert.deepEqual(second.recipes?.pending?.map(e => e.id),['roastChestnut','roastPumpkin']);
  assert.equal(dailyExpenses(second).upkeep,dailyExpenses(prep).upkeep);
  assert.equal(installGrill(second,equipmentQuote(second,p.quote.type)),second);
});

test('DEV-021 pack price, kg, use-by, supply and shared cheese without granting fish', () => {
  const start = { ...roastStart(), cash: 400000 };
  assert.equal(buyIngredients(start,'cheese'),start);
  const bought = purchaseRecipe(purchaseRecipe(start,'roastHoney'),'roastPurple');
  assert.equal(start.cash-bought.cash,75000);
  const all = productRecipes('roastedSweetPotato');
  const save = { ...bought, recipes: { ...recipeState(bought), unlocked: all } };
  const prices = [7500,8500,10000,9500,10000,20000,5000,22500];
  const keys = ['roastChestnut','roastPumpkin','roastHoney','roastPurple','roastButter','cheese','roastBrulee','roastIce'] as const;
  keys.forEach((id,i) => {
    const next = buyIngredients(save,id);
    assert.equal(ingredientOrderCost(save,{ [id]: 1 }),prices[i]);
    assert.equal(save.cash-next.cash,prices[i]);
    assert.equal((next.ingredients[id] ?? 0)-(save.ingredients[id] ?? 0),i<4 ? 10 : 50);
    assert.equal(packageKg(id),[2,2,2,2,1,1,.5,2][i]);
    assert.equal(next.ingredientLots?.[id]?.at(-1)?.usableThrough,[7,7,7,7,7,4,14,4][i]);
    assert.ok(!next.recipes?.unlocked.includes('cheese'));
  });
  assert.equal(storage(start).used,4.8);
  const shift = startShift(start);
  const supply = crisisReward(start,shift,'supply','roastPumpkin','completed')!;
  assert.equal(supply.shift?.ingredients.roastPumpkin,10);
  assert.equal(supply.shift?.ingredientLots.roastPumpkin?.[0]?.value,0);
});

test('DEV-021 compact hit plane, half-open edges and independent drawer capacities', () => {
  const layout = serviceLayout(568,320), grid = drawerGrid(layout,44);
  assert.equal(layout.top,136);
  assert.equal(grid.width,144);
  assert.equal(grid.row,50);
  assert.equal((grid.left + layout.side + layout.gap)*3,414);
  assert.equal((grid.top+44)*3,199);
  assert.deepEqual(drawerHit(grid,100,49.99),{ index:0,button:true });
  assert.deepEqual(drawerHit(grid,99.99,50),{ index:2,button:false });
  assert.equal(drawerHit(grid,145,50),undefined);
  assert.equal(drawerHit(grid,147,50)?.index,3);
  assert.equal(drawerHit(grid,147,49.99)?.index,1);
  assert.equal(drawerHit(grid,0,100),undefined);
  const save = roastStart();
  let shift = startShift(save);
  assert.equal(operateSlot(save,shift,1,'roast'),shift);
  for (let j=0;j<3;j++) for (const index of [1,2,0,3]) {
    const old = shift.slots[index]!;
    shift = operateSlot(save,shift,old,'roastChestnut');
    assert.equal(operateSlot(save,shift,old,'roastChestnut'),shift);
  }
  assert.equal(shift.ingredients.roastChestnut,12);
  for (let index=0;index<4;index++) {
    assert.equal(operateSlot(save,shift,index,'roastChestnut'),shift);
    shift = operateSlot(save,shift,index,'roast');
    assert.equal(operateSlot(save,shift,index,'roast'),shift);
    assert.equal(operateSlot(save,shift,index,'roastChestnut'),shift);
  }
  assert.equal(settle(save,shift).history[0]?.wasteBreakdown?.unfinished,12);
});

test('DEV-021 exact heat boundaries, partial restore and refund only for remnants', () => {
  const save = { ...roastStart(), equippedTitle: 'failure' as const };
  assert.deepEqual(roastTiming(5),{ready:28000,ideal:32800,burn:38800});
  assert.deepEqual(roastTiming(20),{ready:20500,ideal:28300,burn:34300});
  let shift = startShift(save);
  for (let i=0;i<3;i++) shift = operateSlot(save,shift,0,'roastChestnut');
  shift = operateSlot(save,shift,0,'roast');
  const early = { ...shift, elapsed:27999 };
  assert.equal(operateSlot(save,early,0,'collect'),early);
  const take = (elapsed: number) => operateSlot(save,{...shift,elapsed},0,'collect');
  assert.deepEqual(take(28000).food.roastChestnut,[90]);
  assert.deepEqual(take(32800).food.roastChestnut,[90]);
  assert.deepEqual(take(33300).food.roastChestnut,[84]);
  assert.equal(take(33800).stats.poorQuality,1);
  assert.equal(slotStatus(shift.slots[0]!,38799,5),'ready');
  assert.equal(slotStatus(shift.slots[0]!,38800,5),'burnt');
  const restored = decodeGame(encodeGame(save,{},take(28000))).shift!;
  const late = { ...restored,elapsed:38800 };
  const cleared = operateSlot(save,late,0,'discard');
  assert.equal(operateSlot(save,cleared,0,'discard'),cleared);
  for (const current of [late,cleared]) {
    const closed = settle(save,current), day = closed.history[0]!;
    assert.deepEqual(day.wasteBreakdown,{ burnt:2,poorQuality:0,unfinished:0,unsold:1 });
    assert.equal(day.ingredientCost,1950);
    assert.equal(day.cashFlow?.failureRefund,300);
    assert.equal(closed.career?.failures,0);
    assert.equal(closed.recipes?.metrics.roastChestnut?.failed,2);
    assert.equal(settle(closed,current),closed);
  }
});

test('DEV-021 mixed raw varieties, topping consumed once only on successful collection', () => {
  const start = roastStart();
  const save = { ...start, ingredients: { ...start.ingredients, sweetPotato:5, cheese:1, roastPumpkin:2 },
    recipes: { ...recipeState(start), active:['roastCheese','roastPumpkin'] as Flavor[],
      unlocked:[...recipeState(start).unlocked,'roastCheese' as const] } };
  assert.deepEqual(recipeMaterials('roastIce'),{roastHoney:1,roastIce:1});
  let shift = operateSlot(save,startShift(save),0,'roastCheese');
  assert.equal(shift.ingredients.cheese,1);
  assert.equal(operateSlot(save,shift,0,'roastCheese'),shift);
  shift = operateSlot(save,operateSlot(save,shift,0,'roastPumpkin'),0,'roast');
  const ready = { ...shift,elapsed:28000 };
  const missing = { ...ready,ingredients:{...ready.ingredients,cheese:0} };
  assert.equal(operateSlot(save,missing,0,'collect'),missing);
  const first = operateSlot(save,ready,0,'collect');
  assert.equal(operateSlot(save,first,ready.slots[0]!,'collect'),first);
  const second = operateSlot(save,decodeGame(encodeGame(save,{},first)).shift!,0,'collect');
  assert.equal(second.ingredients.cheese,0);
  assert.equal(second.ingredients.sweetPotato,5);
  assert.equal(second.food.roastChestnut,undefined);
  assert.deepEqual(second.food.roastCheese,[90]);
  assert.deepEqual(second.food.roastPumpkin,[90]);
  assert.equal(second.stats.ingredientCost,2000);
  assert.equal(operateSlot(save,{...shift,elapsed:38800},0,'discard').ingredients.cheese,1);
});

function threeFoods() {
  const base = { ...newGame(character)!, foodProgress:roastStart().foodProgress, stallLevel: 5 as const, cash:500000 };
  const flower = installGrill(base,equipmentQuote(base,'gukhwappang_grill'));
  const all = installGrill(flower,equipmentQuote(flower,'sweet_potato_roaster'));
  return buyIngredientOrder(selectRecipes(all,['beans','flowerBeans','roastChestnut']),{ roastChestnut:1,flowerBatter:1 });
}

test('DEV-021 normalized food shares, size boundaries, one mixed payment and annual ledger', () => {
  const save = threeFoods();
  const shift = startShift(save);
  for (const type of ['student','resident','office'] as const) {
    const rules = balance.roastOrders[type];
    const offers = shift.orderOffersByType[type][0]!;
    assert.deepEqual(offers.map(o => Math.round(o.chance*100)),[rules.fish,rules.gukhwappang,rules.roastedSweetPotato]);
    for (const roll of [.01,.35,.56,.75,.92,.999]) {
      const draws = [0,roll,.99,.5];
      const next = tick(save,{...shift,arrivals:[1],returnVisits:{1:type}},2,()=>draws.shift()!);
      const order = next.customers[0]!;
      assert.equal(order.quantity,roll<rules.chances[0] ? 1 : roll<rules.chances[0]+rules.chances[1] ? 2 : 3);
      if (order.quantity>1) assert.equal(order.items.roastChestnut,1);
    }
  }
  const two = selectRecipes(save,['beans','roastChestnut']);
  const draws = [0,.7,.99];
  const next = tick(two,{...startShift(two),arrivals:[1],returnVisits:{1:'student'}},2,()=>draws.shift()!);
  const order = next.customers[0]!;
  assert.deepEqual(order.items,{beans:1,cream:0,roastChestnut:1});
  const token = saleTarget(order,'beans');
  assert.equal(orderAction(next,order,'beans',token),'select');
  const ready = { ...next,food:{beans:[90],cream:[],roastChestnut:[90]} };
  assert.equal(orderAction(ready,order,'beans',token),'sell');
  assert.equal(orderAction(ready,order,'roastChestnut',token),'discard');
  const paid = sell(two,ready,order.id);
  assert.equal(paid.stats.revenue,2200);
  assert.deepEqual(paid.food,{beans:[],cream:[],roastChestnut:[]});
  assert.equal(sell(two,paid,order.id),paid);
  const closed = settle(two,paid);
  assert.equal(closed.foodProgress?.achievements.fishSold,1001);
  assert.equal(report(closed,1).products.find(p=>p.id==='roastChestnut')?.revenue,1500);
});

test('DEV-021 run-local mastery and final hidden checks after all closing waste', () => {
  const save = threeFoods(), state = recipeState(save);
  state.unlocked.push('roastHoney','roastPurple');
  for (const id of ['roastPumpkin','roastChestnut','roastHoney'] as const)
    state.metrics[id] = { ...defaultMetrics(),sold:100 };
  state.metrics.roastPurple = { ...defaultMetrics(),sold:199 };
  assert.deepEqual(pendingMastery(save),['roastButter','roastCheese']);
  state.metrics.roastPurple.sold++;
  assert.deepEqual(pendingMastery(save),['roastButter','roastCheese','roastBrulee']);
  const shift = startShift(save);
  shift.stats.sold = 40;
  shift.stats.soldByFlavor = { beans:20,cream:0,roastChestnut:20 };
  shift.food.roastChestnut = [90,90];
  assert.ok(!pendingMastery(save,shift).includes('roastIce'));
  const last = operateSlot(save,operateSlot(save,shift,16,'roastChestnut'),16,'roast');
  for (const elapsed of [28000,38800]) {
    const closed = settle(save,{...last,elapsed});
    assert.ok(!closed.recipes?.unlocked.includes('roastIce'));
  }
  const closed = settle(save,shift);
  assert.ok(closed.recipes?.unlocked.includes('roastIce'));
  const fresh = newGame(character,undefined,'roastedSweetPotato',closed.foodProgress)!;
  assert.deepEqual(fresh.recipes?.metrics,{});
  assert.equal(fresh.recipes?.unlocked.length,2);
});

test('DEV-021 worker demand, automatic collection, handoff, failure and checkpoint', () => {
  const base = threeFoods();
  const worker = {equipmentId:'grill-3',menu:'roastChestnut' as const};
  assert.equal(assignStaff(base,[{...worker,secondMenu:'roastPumpkin'}]),base);
  const save = assignStaff(base,[worker]);
  const shift = startShift(save);
  assert.equal(shift.openingWages,4000);
  assert.equal(tick(save,{...shift,arrivals:[]},20000).ingredients.roastChestnut,10);
  const waiting = { ...shift,arrivals:[],customers:[{id:1,type:'student' as const,arrival:0,deadline:60000,
    name:'학생',quantity:1,items:{beans:0,cream:0,roastChestnut:1},satisfaction:100,returning:false}] };
  const first = tick(save,waiting,100,()=>.08);
  assert.equal(first.workers![0]!.launch,16867);
  assert.equal(first.ingredients.roastChestnut,9);
  assert.equal(operateSlot(save,first,17,'roastChestnut'),first);
  const restored = decodeGame(encodeGame(save,{},first)).shift!;
  const done = tick(save,restored,27900,()=>.08);
  assert.equal(done.ingredients.roastChestnut,9);
  assert.deepEqual(done.food.roastChestnut,[90]);
  assert.equal(done.workers![0]!.made,1);
  assert.equal(done.stats.revenue,0);
  assert.equal(done.customers.length,1);
  const failed = tick(save,waiting,38800,()=>.079);
  assert.equal(failed.workers![0]!.failed,1);
  assert.equal(failed.stats.burnt,1);
  const handoff = tick(save,{...first,workers:first.workers!.map(w=>({...w,endMs:20000}))},27900);
  assert.equal(handoff.workers![0]!.made,0);
  assert.deepEqual(operateSlot(save,handoff,16,'collect').food.roastChestnut,[90]);
});

test('DEV-021 employee topping reservation protects shared stock until collection or failure', () => {
  const base = threeFoods();
  base.recipes!.unlocked.push('cheese','roastCheese');
  const menus = selectRecipes(base,['cheese','roastCheese','roastChestnut']);
  const worker = {equipmentId:'grill-3',menu:'roastCheese' as const};
  assert.equal(assignStaff(menus,[{...worker,secondMenu:'roastChestnut'}]),menus);
  const prep = assignStaff(menus,[worker]);
  const save = { ...prep, ingredients:{...prep.ingredients,cheese:1},ingredientLots:undefined };
  const waiting = { ...startShift(save),arrivals:[],customers:[{id:1,type:'resident' as const,arrival:0,deadline:60000,
    name:'주민',quantity:2,items:{beans:0,cream:0,roastCheese:2},satisfaction:100,returning:false}] };
  const preheated = tick(save,waiting,17000,()=>.5);
  assert.equal(preheated.ingredients.cheese,1);
  assert.equal(preheated.ingredients.roastChestnut,9);
  const batter = operateSlot(save,preheated,0,'batter');
  assert.equal(operateSlot(save,batter,0,'cheese'),batter);
  const done = tick(save,decodeGame(encodeGame(save,{},batter)).shift!,11000);
  assert.deepEqual(done.food.roastCheese,[90]);
  assert.equal(done.foodCosts?.roastCheese?.[0],1150);
  assert.equal(done.ingredients.cheese,0);
  assert.equal(done.workers?.[0]?.made,1);
  const failed = tick(save,waiting,38800,()=>0);
  assert.equal(failed.ingredients.cheese,1);
  assert.equal(failed.workers?.[0]?.failed,1);
  const invalid = JSON.parse(encodeGame(save,{},preheated));
  invalid.shift.slots[16].batch = [];
  assert.throws(()=>decodeGame(JSON.stringify(invalid)),/Invalid roasting drawer/);
});

test('DEV-021 no second cash deduction at use or expiry and no automatic bundle benefit', () => {
  const base = roastStart();
  const prep = buyIngredients(base,'roastPumpkin');
  const shift = operateSlot(prep,startShift(prep),0,'roastPumpkin');
  assert.equal(shift.cash,base.cash-8500);
  const result = settle(prep,shift);
  assert.equal(result.history[0]?.ingredientCost,850);
  assert.equal(result.cash,prep.cash-dailyExpenses(prep).total);
  const expired = nextDay({ ...result,day:7 });
  assert.equal(expired.ingredients.roastPumpkin,undefined);
  assert.equal(expired.expiredIngredients?.cost,24*750+9*850);
  assert.equal(expired.cash,result.cash);
  const items = {beans:1,cream:1,roastChestnut:1};
  assert.equal(orderPrice({...prep.schedule,mixedDiscount:30},{items,bundleOrder:false}),3000);
  const schedule = {...prep.schedule,bundles:[{...items,pricePercent:90}]};
  assert.equal(orderPrice(schedule,{items,bundleOrder:true}),2700);
  assert.equal(orderPrice(schedule,{items,bundleOrder:false}),3000);
  for (const type of ['student','resident','office'] as const) {
    const offers = startShift(base).orderOffersByType[type][0]!;
    const [a,b] = type==='student' ? [30,28] : type==='office' ? [25,28] : [30,30];
    assert.ok(Math.abs(offers.find(o => o.items.roastChestnut)!.chance-a/(a+b))<1e-10);
  }
});
