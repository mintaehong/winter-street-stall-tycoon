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

function simulate(level, stress) {
  let seed = 6;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const save = fixture(level);
  let s = startShift(save, random);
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
    let pending = stress ? s.slots.length : need - s.slots.filter(slot => slot.phase !== 'empty').length;
    for (const [i, slot] of s.slots.entries()) {
      if (pending <= 0 || t + 2 * side > s.duration) break;
      if (slot.phase !== 'empty') continue;
      for (const id of ['batter','beans','batter']) s = operateSlot(save, s, i, id);
      usage[save.equipment.findIndex(item => item.id === slot.equipmentId)]++;
      pending--;
    }
    s = tick(save, s, 100, random);
    if (s.elapsed % 10000 === 0) { decodeGame(encodeGame(save, {}, s)); writes++; }
  }
  const r = settle(save, s).history[0];
  const made = r.production.beans?.made ?? 0;
  assert.equal(s.ingredients.beans, s.ingredients.batter);
  if (stress) assert.equal(made, Math.floor(s.duration / (2 * Math.ceil(side / 100) * 100)) * s.slots.length);
  console.log(stress ? 'B' : 'A', level, s.duration, side, cycles * s.slots.length, made,
    r.wasteBreakdown.burnt + r.wasteBreakdown.poorQuality, r.sold, usage.map(x => (100*x/(6*cycles)).toFixed(1)).join('/'),
    5000 - s.ingredients.beans, r.buyers, r.lost, r.revenue, r.operatingProfit, r.profit, writes,
    (performance.now() - start).toFixed(1));
}
if (require.main === module) for (const stress of [false, true]) for (let level = 1; level <= 5; level++) simulate(level, stress);
