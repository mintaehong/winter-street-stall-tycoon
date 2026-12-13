// Run after npm test. Synthetic stock and arrivals exist only in this harness.
const assert = require('node:assert/strict');
const { defaultStats } = require('../.test-build/src/config/balance');
const { newGame, startShift, cookTiming, operateSlot, tick, sell, settle } = require('../.test-build/src/engine/game');
const { installGrill, equipmentQuote } = require('../.test-build/src/engine/economy');
const { encodeGame, decodeGame } = require('../.test-build/src/stores/checkpoint');

function fixture(level) {
  let save = newGame({ owner: '겨울', shop: '골목', stats: defaultStats });
  save.stallLevel = level;
  save.cash = 1000000;
  save.ingredients = { batter: 5000, beans: 5000, cream: 0 };
  for (let n = 1; n < (level === 5 ? 6 : level); n++) save = installGrill(save, equipmentQuote(save));
  return save;
}
module.exports = fixture;

function simulate(level, stress, capacity = false) {
  let seed = 6;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const save = fixture(level);
  if (capacity) {
    const { buyIngredientOrder, storage } = require('../.test-build/src/engine/game');
    const packs = Math.floor(storage(save).max / 8);
    save.ingredients = { batter: 0, beans: 0, cream: 0 };
    Object.assign(save, buyIngredientOrder(save, { batter: packs, beans: packs }));
  }
  let s = startShift(save, random);
  let busy = 0, simultaneous = false;
  if (stress) s.arrivals = Array.from({ length: Math.floor(s.duration / 400) }, (_, i) => i * 400 + 1);
  const side = cookTiming(defaultStats.cooking).ready;
  const cycles = Math.floor(s.duration / (2 * side));
  const usage = save.equipment.map(() => 0);
  const start = performance.now();
  let writes = 0;
  for (let t = 0; t < s.duration; t += 100) {
    for (const slot of s.slots) {
      if ('since' in slot && t >= slot.since + side) s = operateSlot(save, s, slot);
    }
    for (const c of s.customers) s = sell(save, s, c.id);
    const need = s.customers.reduce((sum, c) => sum + c.items.beans, 0) - s.food.beans.length;
    let pending = stress && !capacity ? s.slots.length : need - s.slots.filter(slot => slot.phase !== 'empty').length;
    for (const [i, slot] of s.slots.entries()) {
      if (pending <= 0 || t + 2 * side > s.duration) break;
      if (capacity && !s.ingredients.beans) break;
      if (slot.phase !== 'empty') continue;
      for (const id of ['batter','beans','batter']) s = operateSlot(save, s, i, id);
      usage[save.equipment.findIndex(item => item.id === slot.equipmentId)]++;
      pending--;
    }
    busy += s.slots.filter(slot => slot.phase !== 'empty').length;
    simultaneous ||= s.customers.length === 15 && s.slots.every(slot => slot.phase !== 'empty');
    s = tick(save, s, 100, random);
    if (s.elapsed % 10000 === 0) {
      const restored = decodeGame(encodeGame(save, {}, s));
      if (capacity) s = restored.shift;
      writes++;
    }
  }
  const r = settle(save, s).history[0];
  const made = r.production.beans?.made ?? 0;
  assert.equal(s.ingredients.beans, s.ingredients.batter);
  if (capacity) {
    const { peak, personMs, overflow, timedOut, closing, fullMs } = r.traffic;
    const limit = require('../.test-build/src/config/stalls').stallAt(level).maxQueueSize;
    assert.equal(r.visits, r.buyers + timedOut + closing);
    assert.equal(r.visits + overflow, s.arrivals.length);
    if (stress && level === 5 && limit === 15) assert.ok(simultaneous && s.slots.length === 36);
    const pct = ratio => (100 * ratio).toFixed(1);
    console.log([stress ? 'B' : 'A', level, limit, s.arrivals.length, r.visits, r.buyers, overflow, timedOut, closing,
      peak, pct(personMs / s.duration / limit), pct(fullMs / s.duration), pct(busy * 100 / s.duration / s.slots.length),
      made, r.sold, save.ingredients.beans - s.ingredients.beans, r.waste, r.revenue, r.operatingProfit, r.profit].join('|'));
    return;
  }
  if (stress) assert.equal(made, Math.floor(s.duration / (2 * Math.ceil(side / 100) * 100)) * s.slots.length);
  console.log(stress ? 'B' : 'A', level, s.duration, side, cycles * s.slots.length, made,
    r.wasteBreakdown.burnt + r.wasteBreakdown.poorQuality, r.sold, usage.map(x => (100*x/(6*cycles)).toFixed(1)).join('/'),
    5000 - s.ingredients.beans, r.buyers, r.lost, r.revenue, r.operatingProfit, r.profit, writes,
    (performance.now() - start).toFixed(1));
}
if (require.main === module) {
  const { stallAt } = require('../.test-build/src/config/stalls');
  const fixed = process.argv.includes('--queue-only');
  const original = stallAt(5).maxQueueSize;
  try {
    for (const stress of [false, true]) for (let level = 1; level <= 5; level++) {
      if (fixed) stallAt(5).maxQueueSize = level === 5 ? original : stallAt(level).maxQueueSize;
      simulate(fixed ? 5 : level, stress, fixed || process.argv.includes('--capacity'));
    }
  } finally {
    stallAt(5).maxQueueSize = original;
  }
}
