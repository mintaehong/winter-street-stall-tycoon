import { writeFileSync } from 'node:fs';
import { balance } from '../../src/config/balance';
import { dailyExpenses, newGame, nextDay, settle } from '../../src/engine/game';
import { mandatoryExpenses } from '../../src/engine/economy';
import { play, randomStream, restock } from './engine-play';
import { header, periods, summarize, type Metrics } from './results';
import { scenarios, type Scenario } from './scenarios';

const runs = Number(process.argv[3] ?? 100);
const seed = 100001;
const output = process.argv[2] ?? '.test-build/dev0011-engine.csv';
const clock = balance.clock;
const currentMs = clock.realMs;

function simulate(policy: Scenario, mode: string, seed: number) {
  let save = newGame({ owner: 'Analysis', shop: 'Analysis', stats: policy.stats })!;
  const totals: Record<string, number> = {};
  const snapshots: Metrics[] = [];
  let firstExpansion: number | undefined;
  let shortage = false;
  let cash = save.cash;
  for (let day = 1; day <= 60; day++) {
    const stocked = restock(save, policy);
    save = stocked.save;
    const { shift, dropped } = play(save, policy, 1, randomStream(seed + day * 104729),
      randomStream((seed + day * 104729) ^ 0xfbca8266));
    const expenses = (mode === 'v02' || mode === 'prior-v02') ? dailyExpenses(save) : mandatoryExpenses(12000, 12000, 0);
    save = settle(save, shift, expenses);
    const result = save.history.at(-1)!;
    cash = save.cash;
    shortage ||= cash < 30000 || stocked.rejected;
    if (cash >= 230000) firstExpansion ??= day;
    if (result.visits + dropped !== shift.arrivals.length ||
      result.profit !== result.revenue - result.ingredientCost - (result.expiredIngredientCost ?? 0) - expenses.living - expenses.upkeep ||
      cash !== Math.max(0, shift.cash - expenses.total)) throw new Error('Engine ledger does not reconcile');
    const waste = result.wasteBreakdown!;
    const made = result.sold + waste.unsold;
    const values = { seconds: shift.duration / 1000, visits: shift.arrivals.length, sold: result.sold,
      buyers: result.buyers, revenue: result.revenue, profit: result.profit, made,
      attempts: made + waste.burnt + (waste.poorQuality ?? 0) + waste.unfinished };
    for (const [key, value] of Object.entries(values)) totals[key] = (totals[key] ?? 0) + value;
    if (periods.includes(day)) snapshots.push({
      ...Object.fromEntries(Object.entries(totals).map(([key, value]) => [key, value / day])),
      cash, success: totals.made! / Math.max(1, totals.attempts!), buyerRate: totals.buyers! / Math.max(1, totals.visits!),
      profitPerMinute: totals.profit! * 60 / totals.seconds!, shortage: +shortage, firstExpansion,
    });
    if (save.endReason === 'bankrupt') break;
    save = nextDay({ ...save, history: save.history.slice(-1) }, randomStream((seed + day * 104729) ^ 0x81d2630a));
  }
  return snapshots;
}

if (!Number.isSafeInteger(runs) || runs < 1) throw new Error('Expected positive integer run count');
const rows = [header];
const selected = process.env.ECONOMY_ENGINE_MODE;
try {
  for (const mode of ['legacy', '30s', 'v02', 'prior-v02'].filter(mode => selected ? mode === selected : mode !== 'prior-v02')) {
    Object.assign(clock, { realMs: (mode === 'legacy' || mode === 'prior-v02') ? clock.gameMinutes * 150_000 / 660 : currentMs });
    for (const policy of scenarios.filter(profile => ['normal', 'beginner', 'expert'].includes(profile.name))) {
      rows.push(...summarize('engine-' + mode, policy.name,
        Array.from({ length: runs }, (_, index) => simulate(policy, mode, seed + index * 9973)), seed));
    }
  }
} finally {
  Object.assign(clock, { realMs: currentMs });
}
writeFileSync(output, rows.join('\n') + '\n');
