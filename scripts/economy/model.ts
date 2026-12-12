import { writeFileSync } from 'node:fs';
import { balance, defaultStats, statKeys, type Stats } from '../../src/config/balance';
import { recipes, recipeIds, type RecipeId } from '../../src/config/progression';
import { hours } from '../../src/engine/character';
import { randomStream } from './engine-play';
import { header, periods, summarize, type Metrics } from './results';
import { scenarios, type Scenario } from './scenarios';

const levels = [
  { expansion: 0, machines: 1, queue: 5, traffic: 1 },
  { expansion: 150000, machines: 2, queue: 5, traffic: 26 / 19 },
  { expansion: 400000, machines: 3, queue: 7, traffic: 35 / 19 },
  { expansion: 850000, machines: 4, queue: 10, traffic: 51 / 19 },
  { expansion: 1500000, machines: 6, queue: 15, traffic: 71 / 19 },
];
const living = [balance.finance.living, ...balance.finance.laterLiving];
const preferences = {
  beans: [1.1, 1.2, 1], cream: [1, 1.1, 1.2], chocolate: [.9, .95, 1.45],
  cheese: [1.2, .85, .9], pizza: [1.4, 1, .7], sweetPotato: [.9, 1.4, 1],
  creamCheese: [1.4, 1, .65], injeolmi: [.85, 1.55, .7], dubai: [1.3, .75, 1.15],
} satisfies Record<RecipeId, number[]>;
const price = (id: RecipeId) => recipes[id].price;
const basic = ['beans', 'cream'] as const;
type Mode = {
  name: string; profile: Scenario; menu?: readonly RecipeId[]; scale?: number; legacy?: boolean;
  grace?: number; growth?: 'expand' | 'recipe' | 'equipment' | 'slots-only';
  level?: number; constantMarket?: boolean; fullMarket?: boolean; priceScale?: number; assisted?: boolean;
};
const profile = (id: string) => scenarios.find(row => row.name === id)!;
const normal = profile('normal');
const modes: Mode[] = [
  ...['legacy','30s', 'v02'].flatMap(name => scenarios.map(profile => ({
    name: name + '-' + profile.name, profile, scale: name === 'legacy' ? 150 / 11 : 30,
    legacy: name !== 'v02',
  }))),
  ...statKeys.flatMap(stat => Array.from({ length: 10 }, (_, index) => ({
    name: 'stat-' + stat + '-' + (index + 1),
    profile: { ...normal, stats: { ...defaultStats, [stat]: index + 1 } }, grace: 3,
  }))),
  ...recipeIds.map(id => ({ name: 'single-' + id, profile: normal, menu: [id], grace: 3, fullMarket: true })),
  ...(['chocolate', 'sweetPotato', 'creamCheese', 'dubai'] as const).map(id => ({
    name: 'mixed-' + id, profile: normal, menu: ['beans', id] as const, grace: 3, fullMarket: true,
  })),
  { name: 'mixed-basic', profile: normal, menu: basic, grace: 3, fullMarket: true },
  ...scenarios.flatMap(profile => [0, 1, 3, 7].map(grace => ({
    name: 'closure-' + grace + '-' + profile.name, profile, grace,
  }))),
  ...(['expand','recipe','equipment','slots-only'] as const).flatMap(growth =>
    [normal, profile('beginner'), profile('expert')].map(profile => ({
      name: 'growth-' + growth + '-' + profile.name, profile, growth, grace: 3, fullMarket: true,
    }))),
  ...levels.map((_, level) => ({ name: 'fixed-lv' + (level + 1), profile: normal, level, grace: 3, fullMarket: true })),
  { name: 'growth-assisted-normal', profile: normal, growth: 'expand', grace: 3, fullMarket: true, assisted: true },
  { name: 'premium-markup', profile: normal, menu: ['beans', 'creamCheese'], grace: 3, fullMarket: true, priceScale: 1.2 },
  { name: 'premium-discount', profile: normal, menu: ['beans', 'creamCheese'], grace: 3, fullMarket: true, priceScale: .8 },
  { name: 'weather-market-flat', profile: normal, grace: 3, constantMarket: true },
  { name: 'full-market-basic', profile: normal, grace: 3, fullMarket: true },
];

type Ingredient = 'batter' | RecipeId;
type Lot = { quantity: number; unit: number; expires: number };
const ingredients: Ingredient[] = ['batter', ...recipeIds];
const count = (lots: Lot[]) => lots.reduce((sum, lot) => sum + lot.quantity, 0);
function consume(lots: Lot[], amount: number) {
  let cost = 0;
  while (amount > 0) {
    const first = lots[0];
    if (!first) throw new Error('Inventory underflow');
    const used = Math.min(amount, first.quantity);
    first.quantity -= used;
    amount -= used;
    cost += used * first.unit;
    if (!first.quantity) lots.shift();
  }
  return cost;
}
const initialCash = (stats: Stats) => balance.finance.baseCash + (stats.capital - 1) * balance.finance.capitalStep
  - balance.finance.machine - 24 * recipes.beans.cost;

function simulate(mode: Mode, seed: number, baseline?: { cash: number }[]) {
  const { profile: policy } = mode;
  const stats = policy.stats;
  const { open, close } = hours(stats.diligence);
  const seconds = (close - open) * (mode.scale ?? 30);
  const stock = Object.fromEntries(ingredients.map(id => [id, []])) as unknown as Record<Ingredient, Lot[]>;
  for (const id of ['batter', 'beans'] as const) stock[id].push({ quantity: 24, unit: balance.fish.ingredients[id], expires: balance.fish.shelfLifeDays[id] });
  const menu = [...(mode.menu ?? basic)];
  let cash = initialCash(stats);
  let level = mode.level ?? 0;
  let machines = levels[level]!.machines;
  let visitsBefore = 0;
  let arrears = 0;
  let unpaidDays = 0;
  let failDay = 0;
  let soldCareer = 0;
  let bestCareer = 0;
  let priorBuyers = 0;
  let comeback = 0;
  let lowCash = cash < 10000;
  let recovery = 0;
  let snowTitle = 0;
  let shortage = false;
  let earlyShortage = false;
  const cost: Record<Ingredient, number> = { ...balance.fish.ingredients };
  const menuPrice = (id: RecipeId) => Math.round(price(id) * (basic.some(base => base === id) ? 1 : mode.priceScale ?? 1));
  let firstExpansion = 0;
  let invested = 0;
  let payback = 0;
  let firstInvestment = 0;
  let recognition = 0;
  const levelDays = level === 0 ? [] : [1];
  const path: { cash: number }[] = [];
  const snapshots: Metrics[] = [];
  const sums: Record<string, number> = {};
  const bounds = balance.customer.timeBands.map(band => ({
    ...band, hours: Math.max(0, Math.min(close, band.to) - Math.max(open, band.from)),
  }));
  for (let day = 1; day <= 300; day++) {
    if (!failDay) {
      const year = Math.floor((day - 1) / 60);
      const market = randomStream((seed + (day - 1) * 104729) ^ 0x81d2630a);
      const demand = randomStream((seed + day * 104729) ^ 0x05dd7121);
      const work = randomStream((seed + day * 104729) ^ 0xfbca8266);
      const weather = day === 1 || mode.constantMarket ? 0 : market();
      const snow = weather >= .85;
      const weatherLift = weather < .55 ? 1 : snow ? .62 : .92;
      if (!mode.constantMarket && day > 1 && (day - 1) % 7 === 0) {
        const weekMarket = randomStream((seed + day * 104729) ^ 0x1115);
        for (const id of ingredients) {
          const options = balance.ingredientMarket.pricePercents.map(percent => Math.round(
            balance.fish.ingredients[id] * percent / 100)).filter(value => value !== cost[id]);
          cost[id] = options[Math.floor(weekMarket() * options.length)]!;
        }
      }
      const expiry = ingredients.reduce((sum, id) => {
        const expired = stock[id].filter(lot => lot.expires < day);
        stock[id] = stock[id].filter(lot => lot.expires >= day);
        return sum + expired.reduce((total, lot) => total + lot.quantity * lot.unit, 0);
      }, 0);
      if (!firstExpansion && cash >= levels[1]!.expansion + balance.finance.machine + 30000) firstExpansion = day;
      if (mode.growth === 'recipe' && menu.length === 2 && menu[1] === 'cream') {
        const option = soldCareer >= 300 ? 'sweetPotato' : 'chocolate';
        const unlock = recipes[option].unlock;
        const fee = unlock.kind === 'purchase' ? unlock.cost : 0;
        if (cash >= fee + 60000) {
          menu[1] = option;
          cash -= fee;
          invested += fee;
          firstInvestment ||= day;
        }
      }
      if (mode.growth === 'expand' || mode.growth === 'slots-only' || mode.growth === 'equipment') {
        const next = levels[level + 1];
        const fee = next ? next.expansion + (next.machines - machines) * balance.finance.machine : Infinity;
        if (mode.growth === 'equipment' && machines === 1 && cash >= balance.finance.machine + 30000) {
          machines++;
          cash -= balance.finance.machine;
          invested += balance.finance.machine;
          firstInvestment ||= day;
        } else if (mode.growth !== 'equipment' && cash >= fee + 30000) {
          level++;
          machines = next!.machines;
          cash -= fee;
          invested += fee;
          levelDays[level] = day;
          firstInvestment ||= day;
        }
      }

      const regular = Math.min(2, priorBuyers * (.065 + .006 * (stats.personality - 5)));
      const rawTraffic = (.25 + .036 * stats.looks + .04 * stats.location) * (1 + .025 * (stats.luck - 5));
      const traffic = Math.min(.96, rawTraffic) / .63;
      const growth = mode.growth === 'expand' || mode.level !== undefined;
      const marketing = growth ? levels[level]!.traffic * (1 + recognition * .12) : 1;
      const trend = weatherLift === 1 && market() < .09 ? 1 : 0;
      const weights = menu.map(id => Math.min(1.15, recipes[id].demand / 100 *
        (id === 'sweetPotato' && weatherLift < 1 ? 1.25 : 1) *
        (trend && id === 'dubai' ? 2.0 : trend && id === 'chocolate' ? 1.15 : 1)));
      const attraction = weights.map((weight, index) => {
        const id = menu[index]!;
        return weight * Math.exp(-.85 * (menuPrice(id) / price(id) - 1));
      });
      const menuCoverage = mode.fullMarket ? Math.min(1.05, Math.max(...attraction) + .05 * (menu.length - 1)) : 1;
      const expected = bounds.reduce((sum, band) => sum + band.perHour * band.hours, 0)
        * weatherLift * traffic * marketing * menuCoverage + regular;
      const target = Math.max(0, Math.ceil(expected * (policy.buffer ? 3.75 : 3) + policy.buffer));
      const buy = (id: Ingredient, desired: number) => {
        const missing = Math.max(0, Math.ceil((desired - count(stock[id])) / 50));
        const tins = Math.min(missing, Math.max(0, Math.floor(cash / (50 * cost[id]))));
        if (tins < missing) {
          shortage = true;
          if (day <= 7) earlyShortage = true;
        }
        if (tins) {
          stock[id].push({ quantity: tins * 50, unit: cost[id], expires: day + balance.fish.shelfLifeDays[id] - 1 });
          cash -= tins * 50 * cost[id];
        }
      };
      buy('batter', target);
      const demandShares = weights.map((weight, index) => weight * (menu[index] === 'beans' ? 1.15 : .95));
      const totalWeight = demandShares.reduce((sum, weight) => sum + weight, 0);
      for (const [index, id] of menu.entries()) buy(id, Math.ceil(target * demandShares[index]! / totalWeight));

      let visitors = 0;
      let sold = 0;
      let buyers = 0;
      let manufactured = 0;
      let attempts = 0;
      let revenue = 0;
      let cogs = 0;
      let waste = 0;
      let taps = 0;
      let noPurchase = 0;
      const busy = levels[level]!.queue;
      const assisted = mode.assisted && level >= 2;
      const tapsPerPiece = assisted ? 4 : 5;
      const capacity = Math.min(Math.floor(seconds * 1000 / Math.max(160, policy.tapMs) / tapsPerPiece),
        Math.floor(seconds * machines * 6 / (2 * Math.max(1.2, 3.6 - .14 * (stats.cooking - 1)))));
      const ability = (stats.cooking - 5) * .013;
      const success = Math.max(.35, Math.min(.995, 1 - policy.early * .55 - policy.slow * 1.3 + ability
        - (seconds < 200 ? (policy.tapMs / 900) ** 2 * .17 : 0)));
      const serveRate = Math.min(.995, Math.max(.08, 1 - policy.tapMs / 4500 - policy.early * .22 - policy.slow * .45
        + (seconds - 330) * .00055 + (stats.personality - 5) * .004 + (stats.cooking - 5) * .008
        + (busy - 5) * .003 + (machines - 1) * .007
        - (expected - 19) * (machines === 1 ? .004 : .0015)));
      for (const band of bounds) {
        for (let window = 0, windows = Math.ceil(band.hours * 5); window < windows; window++) {
          const mu = band.hours * band.perHour * weatherLift * traffic * marketing * menuCoverage / windows;
          const n = Math.floor(mu) + Number(demand() < mu % 1);
          visitors += n;
        }
      }
      visitors += Math.floor(regular) + Number(demand() < regular % 1);
      for (let index = 0; index < visitors; index++) {
        const type = Math.floor(demand() * 3);
        const size = demand() < .25 ? 6 : 3;
        const budgetDraw = demand();
        const tasteDraw = demand();
        const assortmentDraw = demand();
        const budget = [3300, 2700, 2350][type]! + budgetDraw * [12000, 8000, 4800][type]!;
        const offers = menu.map((id, option) => ({
          id, weight: demandShares[option]! * (mode.fullMarket ? preferences[id][type]! *
            Math.exp(-[.75, 1, 1.35][type]! * (menuPrice(id) / price(id) - 1)) : 1),
          available: !mode.fullMarket || menuPrice(id) * size <= budget,
        }));
        const possible = offers.filter(offer => offer.available);
        const affinity = possible.reduce((sum, offer) => sum + offer.weight, 0) / offers.reduce((sum, offer) => sum + offer.weight, 0);
        if (!possible.length || (mode.fullMarket && assortmentDraw > affinity * Math.min(1, .91 + .05 * menu.length))) {
          noPurchase++;
          continue;
        }
        let draw = tasteDraw * possible.reduce((sum, offer) => sum + offer.weight, 0);
        const item = (possible.find(offer => (draw -= offer.weight) < 0) ?? possible.at(-1)!).id;
        const extra = growth && level >= 3 && budget >= (size + 1) * menuPrice(item) && demand() < .08 ? 1 : 0;
        const quantity = size + extra;
        if (work() > Math.min(.995, serveRate + (assisted ? .05 : 0)) || attempts + quantity > capacity || count(stock.batter) < quantity ||
            count(stock[item]) < quantity) continue;
        let completed = 0;
        let costOfReady = 0;
        for (let piece = 0; piece < quantity; ) {
          if (attempts >= capacity || count(stock.batter) === 0 || count(stock[item]) === 0) break;
          const used = consume(stock.batter, 1) + consume(stock[item], 1);
          attempts++;
          taps += tapsPerPiece;
          if (work() < success) {
            completed++;
            piece++;
            manufactured++;
            costOfReady += used;
          } else waste += used;
        }
        if (completed === quantity) {
          sold += quantity;
          buyers++;
          taps++;
          revenue += quantity * menuPrice(item);
          cogs += costOfReady;
        } else waste += costOfReady;
      }
      if (policy.buffer && attempts > 0) {
        for (const id of menu) {
          const spare = Math.min(policy.buffer, count(stock[id]), count(stock.batter), Math.max(0, capacity - attempts));
          waste += consume(stock.batter, spare) + consume(stock[id], spare);
          attempts += spare;
          manufactured += spare;
          taps += spare * tapsPerPiece;
        }
      }
      priorBuyers = buyers;
      recognition = Math.min(1, recognition + buyers / 1800);
      soldCareer += sold;
      bestCareer += Math.floor(manufactured * Math.min(.9, stats.cooking / 10));
      visitsBefore += visitors;
      const expenses = mode.legacy ? 12000 : living[year]! + balance.finance.upkeep[level]! + (assisted ? 5000 : 0);
      const operating = revenue - cogs - waste - expiry;
      cash += revenue;
      if (mode.grace === undefined) cash -= expenses;
      else {
        arrears += expenses;
        if (cash >= arrears) {
          cash -= arrears;
          arrears = 0;
          unpaidDays = 0;
        } else {
          unpaidDays++;
          if (unpaidDays > mode.grace || day === 300) failDay = day;
        }
      }
      if (cash - arrears < 30000) {
        shortage = true;
        if (day <= 7) earlyShortage = true;
      }
      lowCash ||= cash - arrears < 10000;
      if (lowCash && cash - arrears >= 1_000_000) recovery ||= day;
      if (snow && revenue >= 50000) snowTitle ||= day;
      if (stats.capital === 1 && cash - arrears + ingredients.reduce((sum, id) =>
        sum + stock[id].reduce((total, batch) => total + batch.quantity * batch.unit, 0), 0) >= 5000000) comeback ||= day;
      if (firstInvestment && baseline && day > firstInvestment && cash - arrears >= baseline[day - 1]!.cash) payback ||= day - firstInvestment;
      const values = { visits: visitors, sold, buyers, revenue, profit: operating - expenses, operating, soldCost: cogs,
        wasteCost: waste, expiration: expiry, required: expenses, manufactured, attempts, seconds, taps, noPurchase,
        arrearsDays: Number(arrears > 0), daysPlayed: 1 };
      for (const [key, value] of Object.entries(values)) sums[key] = (sums[key] ?? 0) + value;
    }
    path.push({ cash: cash - arrears });
    if (periods.includes(day)) {
      const played = sums.daysPlayed ?? 1;
      snapshots.push({
        ...Object.fromEntries(Object.entries(sums).map(([key, value]) => [key, key === 'daysPlayed' ? value : value / played])),
        cash, netCash: cash - arrears, arrears, fail: +Boolean(failDay), failureDay: failDay || undefined,
        firstExpansion: firstExpansion || undefined, firstInvestment: firstInvestment || undefined, invested, level: level + 1,
        firstLv2: levelDays[1], firstLv3: levelDays[2], firstLv4: levelDays[3], firstLv5: levelDays[4],
        portfolioPayback: payback || undefined, shortage: +shortage, earlyShortage: +earlyShortage, success: (sums.manufactured ?? 0) / Math.max(1, sums.attempts ?? 0),
        buyerRate: (sums.buyers ?? 0) / Math.max(1, visitsBefore),
        profitPerMinute: (sums.profit ?? 0) * 60 / Math.max(1, sums.seconds ?? 0),
        comeback: comeback || undefined, recovery: recovery || undefined, snowTitle: snowTitle || undefined,
        bestCareer,
      });
    }
  }
  return { snapshots, path };
}

const seed = Number(process.argv[4] ?? 100001);
const runs = Number(process.argv[3] ?? 100);
const output = process.argv[2] ?? '.test-build/dev0011-model.csv';
if (!Number.isSafeInteger(runs) || runs < 1 || !Number.isSafeInteger(seed)) throw new Error('Invalid runs or seed');
const rows = [header];
for (const mode of modes.filter(mode => !process.env.ECONOMY_MODEL_PATTERN || new RegExp(process.env.ECONOMY_MODEL_PATTERN).test(mode.name))) {
  const series = Array.from({ length: runs }, (_, index) => {
    const runSeed = seed + index * 9973;
    const baseline = mode.growth ? simulate({ ...mode, growth: undefined }, runSeed).path : undefined;
    return simulate(mode, runSeed, baseline).snapshots;
  });
  rows.push(...summarize('design', mode.name, series, seed));
}
writeFileSync(output, rows.join('\n') + '\n');

