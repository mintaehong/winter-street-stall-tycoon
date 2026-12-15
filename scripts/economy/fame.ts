import { writeFileSync } from 'node:fs';
import { stalls } from '../../src/config/stalls';
import { grill } from '../../src/config/equipment';
import { equipmentQuote, installGrill, expandStall } from '../../src/engine/economy';
import { newGame, nextDay, nextYear, settle } from '../../src/engine/game';
import type { Save } from '../../src/types/game';
import { play, restock, randomStream } from './engine-play';
import { scenarios, type Scenario } from './scenarios';

const profiles = scenarios.filter(p => ['beginner','normal','expert','traffic','cooking','long'].includes(p.name));
const retry = process.argv[3] === 'retry';
const fixedRuns = 100;
const longRuns = Number(process.argv[2] ?? 100);
const rows: object[] = [];
function experiment(profile: Scenario, mode: string, runs: number, level?: typeof stalls[number]) {
  const totals: Record<string, number> = {};
  function add(key: string, value: number) { totals[key] = (totals[key] ?? 0) + value; }
  const checkpoints: Record<number, Record<string, number>> = {};
  for (let i = 0; i < runs; i++) {
    let save: Save = newGame({ owner: '분석', shop: '분석', stats: profile.stats })!;
    if (level) {
      const score = mode === 'both' || mode === 'fame' ? 600 : 0;
      save = { ...save, cash: 5000000, stallLevel: level.level, fame: { score, peak: score, reached: {} } };
    }
    for (let day = 1; day <= (level ? 1 : 300); day++) {
      const seed = 100001 + i + day * 104729;
      const next = stalls.at(save.stallLevel);
      const reserve = mode === 'stable' ? 200000 : 50000;
      if (!level && mode !== 'hold') {
        const full = save.equipment.length === stalls[save.stallLevel - 1]!.maxCookingEquipment;
        if (next && save.cash >= next.cost + reserve && (mode !== 'equipment' || full))
          save = expandStall(save, save.stallLevel, next.level);
        if (mode !== 'aggressive' || save.stallLevel === 5)
          if (save.cash >= grill.price + reserve) save = installGrill(save, equipmentQuote(save));
      }
      let stocked = restock(save, profile);
      if (retry && stocked.rejected) {
        add('retryDays', 1);
        for (let target = 100; target >= 10 && stocked.rejected; target -= 10)
          stocked = restock(save, profile, target);
      }
      save = stocked.save;
      const { shift, utilization, stockout } = play(save, profile, save.equipment.length,
        randomStream(seed), randomStream(seed ^ 0xfbca8266));
      save = settle(save, shift);
      const r = save.history.at(-1)!;
      if (r.visits + r.traffic!.overflow !== shift.arrivals.length) throw Error('traffic mismatch');
      for (const [key, value] of Object.entries({
        days: 1, attempts: shift.arrivals.length, admitted: r.visits, buyers: r.buyers,
        overflow: r.traffic!.overflow, timeout: r.traffic!.timedOut, sold: r.sold,
        made: Object.values(r.production!).reduce((n,p) => n + p.made, 0),
        failed: r.wasteBreakdown!.burnt + r.wasteBreakdown!.poorQuality!, utilization,
        expired: Object.values(save.expiredIngredients?.quantities ?? {}).reduce((a,b) => a+b,0),
        rejected: Number(stocked.rejected), revenue: r.revenue, operating: r.operatingProfit!,
        profit: r.profit, delta: r.fame!.delta, investment: r.cashFlow!.investment,
      })) add(key,value);
      if (stockout !== undefined) { add('stockouts',1); add('stockoutMs',stockout); }
      if (!level && (day === 60 || day === 300)) {
        const c = checkpoints[day] ??= { reached: 0, solvent: 0, cash: 0, fame: 0, level: 0 };
        for (const [key,v] of Object.entries({ reached: 1, solvent: Number(!r.bankrupt), cash: save.cash,
          fame: save.fame.score, level: save.stallLevel })) c[key] = (c[key] ?? 0) + v;
      }
      if (level || save.endReason) break;
      save = (save.phase === 'yearComplete' ? nextYear : nextDay)(save, randomStream(seed ^ 0x81d2630a));
    }
    add('survived', Number(save.endReason === 'survived'));
    add('endLevel', save.stallLevel);
    for (const [min,day] of Object.entries(save.fame.reached)) if (+min) {
      add('reached'+min,1); add('daySum'+min,day);
    }
  }
  rows.push({ profile: profile.name, mode, level: level?.level, runs, totals, checkpoints,
    completion: totals.buyers! / totals.admitted!, meanStockoutMs: totals.stockouts ? totals.stockoutMs! / totals.stockouts : null });
}

for (const profile of profiles) {
  if (retry) {
    if (profile.name === 'normal')
      for (const mode of ['hold','stable']) experiment(profile, mode, longRuns);
    continue;
  }
  // Suppress only the visibility effect. Capacity, upkeep and storage stay unchanged.
  for (const level of stalls) {
    const original = level.influx;
    try {
      for (const mode of ['base','size','fame','both']) {
        level.influx = mode === 'base' || mode === 'fame' ? 1 : original;
        experiment(profile, mode, fixedRuns, level);
      }
    } finally { level.influx = original; }
  }
  for (const mode of ['hold','stable','aggressive','equipment']) experiment(profile, mode, longRuns);
  console.log(profile.name);
}
writeFileSync(retry ? 'docs/development/DEV-008-retry.json' : 'docs/development/DEV-008-simulation.json', JSON.stringify({ profiles, rows }, null, 2) + '\n');
