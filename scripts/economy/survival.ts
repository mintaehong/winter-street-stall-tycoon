import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { balance } from '../../src/config/balance';
import { operatingYear, totalOperatingDays } from '../../src/engine/calendar';
import { dailyExpenses, mandatoryExpenses } from '../../src/engine/economy';
import { newGame, nextDay, nextYear, settle } from '../../src/engine/game';
import { titleEffect } from '../../src/engine/progression';
import { play, randomStream, restock } from './engine-play';
import { scenarios, type Scenario } from './scenarios';

const runs = Number(process.argv[3] ?? 100);
if (!Number.isSafeInteger(runs) || runs < 1) throw new Error('Expected positive integer run count');
const checkpoints = [10, 30, 60, 120, 180, 240, 300];
const years = balance.run.years;
const previousLiving = [5000, 7000, 10000, 14000, 18000];
const startingSeed = 100001;
const mean = (values: number[]) => values.length
  ? Math.round(values.reduce((sum, value) => sum + value, 0) * 100 / values.length) / 100 : null;

function simulate(policy: Scenario, previous: boolean, recovery: boolean, seed: number) {
  let save = newGame({ owner: 'Analysis', shop: 'Analysis', stats: policy.stats })!;
  if (recovery) save = { ...save, equippedTitle: 'recovery' };
  const annual = Array.from({ length: years }, () => ({ days: 0, revenue: 0, operatingProfit: 0, profit: 0,
    closingCash: 0, reachedYearEnd: false }));
  let firstShortage: number | undefined;
  let deficitDays = 0;
  for (let day = 1; day <= totalOperatingDays; day++) {
    const stocked = restock(save, policy);
    save = stocked.save;
    if (stocked.rejected) firstShortage ??= day;
    const daySeed = seed + day * 104729;
    const { shift } = play(save, policy, 1, randomStream(daySeed), randomStream(daySeed ^ 0xfbca8266));
    const yearIndex = operatingYear(day) - 1;
    const base = previousLiving[yearIndex]!;
    const current = dailyExpenses(save);
    const expenses = previous ? mandatoryExpenses(base, Math.round(base * (1 - titleEffect(save, 'recovery'))), current.upkeep) : current;
    save = settle(save, shift, expenses);
    const result = save.history.at(-1)!;
    const row = annual[yearIndex]!;
    row.days++;
    row.revenue += result.revenue;
    row.operatingProfit += result.operatingProfit!;
    row.profit += result.profit;
    row.closingCash = save.cash;
    row.reachedYearEnd = day % balance.run.daysPerYear === 0;
    if (result.profit < 0) deficitDays++;
    if (result.bankrupt) firstShortage ??= day;
    if (save.phase === 'runComplete') break;
    save = { ...save, history: [result] };
    const random = randomStream(daySeed ^ 0x81d2630a);
    save = save.phase === 'yearComplete' ? nextYear(save, random) : nextDay(save, random);
  }
  return { annual, firstShortage, deficitDays, cash: save.cash, survivedDays: save.survivedDays!,
    bankruptcyDay: save.bankruptcyDay, survived: save.endReason === 'survived' };
}

function summarize(policy: Scenario, previous: boolean, recovery: boolean) {
  const trials = Array.from({ length: runs }, (_, index) => simulate(policy, previous, recovery, startingSeed + index * 9973));
  return {
    mode: previous ? 'previous-costs' : 'DEV-003', profile: recovery ? 'normal-recovery' : policy.name, runs,
    survivalPercent: Object.fromEntries(checkpoints.map(day => [day, trials.filter(row => row.survivedDays >= day).length * 100 / runs])),
    bankruptcyCount: trials.filter(row => row.bankruptcyDay !== undefined).length,
    meanBankruptcyDay: mean(trials.flatMap(row => row.bankruptcyDay ?? [])),
    shortageCount: trials.filter(row => row.firstShortage !== undefined).length,
    meanFirstShortageDay: mean(trials.flatMap(row => row.firstShortage ?? [])),
    meanDeficitDays: mean(trials.map(row => row.deficitDays)),
    meanFinalCashAll: mean(trials.map(row => row.cash)),
    meanFinalCashSurvivors: mean(trials.filter(row => row.survived).map(row => row.cash)),
    annual: Array.from({ length: years }, (_, index) => {
      const rows = trials.map(trial => trial.annual[index]!);
      const playedDays = rows.reduce((sum, row) => sum + row.days, 0);
      const daily = (key: 'revenue' | 'operatingProfit' | 'profit') => playedDays
        ? Math.round(rows.reduce((sum, row) => sum + row[key], 0) / playedDays) : null;
      return { year: index + 1, playedDays, meanDailyRevenue: daily('revenue'), meanDailyOperatingProfit: daily('operatingProfit'),
        meanDailyProfit: daily('profit'), meanYearEndCashAll: mean(rows.map(row => row.reachedYearEnd ? row.closingCash : 0)),
        meanYearEndCashSurvivors: mean(rows.filter((_, trialIndex) =>
          trials[trialIndex]!.survivedDays >= (index + 1) * balance.run.daysPerYear).map(row => row.closingCash)) };
    }),
  };
}

type Job = { policy: Scenario; previous: boolean; recovery: boolean };
type Summary = ReturnType<typeof summarize>;

function runJob(job: Job) {
  return new Promise<Summary>((resolve, reject) => {
    const worker = new Worker(__filename, { workerData: job, argv: process.argv.slice(2) });
    worker.once('message', (result: Summary) => {
      console.log(result.mode, result.profile, result.survivalPercent[300]);
      resolve(result);
    });
    worker.once('error', reject);
    worker.once('exit', code => { if (code !== 0) reject(new Error('Simulation worker exited with code ' + code)); });
  });
}

async function main() {
  const selected = scenarios.filter(row => ['beginner', 'normal', 'expert', 'cooking', 'traffic', 'long'].includes(row.name));
  const profiles = [...selected.map(policy => ({ policy, recovery: false })),
    { policy: selected.find(policy => policy.name === 'normal')!, recovery: true }];
  const jobs = profiles.flatMap(profile => [true, false].map(previous => ({ ...profile, previous })));
  const results: Summary[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), jobs.length) }, async () => {
    while (next < jobs.length) {
      const index = next++;
      results[index] = await runJob(jobs[index]!);
    }
  }));
  writeFileSync(process.argv[2] ?? 'docs/development/DEV-003-simulation.json',
    JSON.stringify({ startingSeed, seedStep: 9973, results }, null, 2) + '\n');
}

if (isMainThread) {
  void main().catch(error => { console.error(error); process.exitCode = 1; });
} else {
  const { policy, previous, recovery } = workerData as Job;
  parentPort!.postMessage(summarize(policy, previous, recovery));
}
