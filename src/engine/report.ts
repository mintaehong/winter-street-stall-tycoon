import { balance } from '../config/balance';
import { recipeIds, type TitleId } from '../config/progression';
import type { Result, Save } from '../types/game';
import { completedDays } from './calendar';

type Value = number | undefined;
export function comparison(current: Value, previous: Value) {
  if (current === undefined || previous === undefined) return;
  const delta = current - previous;
  return { delta, percent: previous === 0 || current * previous < 0 ? undefined : delta / Math.abs(previous) * 100 };
}

export function report(save: Save, year?: number) {
  const span = balance.run.daysPerYear;
  const first = year ? (year - 1) * span + 1 : 1;
  const last = Math.min(completedDays(save), year ? year * span : Infinity);
  const days = Math.max(0, last - first + 1);
  const inRange = (day: number) => day >= first && day <= last;
  const byDay = new Map(save.history.filter(r => inRange(r.day)).map(r => [r.day, r]));
  const history = [...new Map(save.expansions.map(e => [e.id, e])).values()];
  const owned = save.equipment.filter(item => item.day <= last);
  const purchases = owned.filter(item => item.transaction && inRange(item.day));
  const expansions = history.filter(e => inRange(e.day));
  const startLevel = history.filter(e => e.day < first).at(-1)?.to ?? 1;
  const rows = [...byDay.values()];
  const complete = rows.length === days;
  function aggregate(read: (r: Result) => Value, maximum = false) {
    if (!complete || !days) return;
    const values = rows.map(read);
    if (values.every((v): v is number => v !== undefined && Number.isFinite(v))) {
      return maximum ? Math.max(...values) : values.reduce((a, b) => a + b, 0);
    }
  }
  const products = recipeIds.map(id => ({
    id,
    sold: aggregate(r => r.soldByFlavor ? r.soldByFlavor[id] ?? 0 : undefined),
    revenue: aggregate(r => r.revenueByFlavor ? r.revenueByFlavor[id] ?? 0 : !r.sold ? 0 : undefined),
    made: aggregate(r => r.production ? r.production[id]?.made ?? 0 : undefined),
    failed: aggregate(r => r.production ? r.production[id]?.failed ?? 0 : undefined),
    discarded: aggregate(r => r.production ? r.production[id]?.discarded ?? 0 : undefined),
  }));
  const made = aggregate(r => r.production && Object.values(r.production).reduce((n, p) => n + p.made, 0));
  const failed = aggregate(r => r.wasteBreakdown?.poorQuality === undefined ? undefined :
    r.wasteBreakdown.burnt + r.wasteBreakdown.poorQuality);
  const best = aggregate(r => r.production && Object.values(r.production).reduce((n, p) => n + p.best, 0));
  const fameStart = byDay.get(first)?.fame?.start;
  const fameEnd = byDay.get(last)?.fame?.score;
  const famePeak = aggregate(r => r.fame && Math.max(r.fame.start, r.fame.score), true);
  const opening = byDay.get(first)?.cashFlow?.openingCash;
  const cash = year ? byDay.get(last)?.cash : save.cash;
  const visits = aggregate(r => r.visits);
  const growth = save.growth;
  const tracked = !!growth && growth.since <= first && complete;
  const recipes = new Set(rows.flatMap(r => r.unlockedRecipes ?? []));
  for (const id of recipeIds) if (inRange(growth?.recipes[id] ?? 0)) recipes.add(id);
  const titles = (Object.keys(growth?.titles ?? {}) as TitleId[]).filter(id => inRange(growth!.titles[id]!));
  const development = (save.development?.records ?? []).filter(r => year ? inRange(r.day) : true);
  return {
    developmentCosts: development.reduce((n, r) => n + Math.max(0, -r.cash), 0),
    developmentRewards: development.reduce((n, r) => n + Math.max(0, r.cash), 0),
    fameStart, fameEnd, famePeak,
    runPeak: save.history.length === completedDays(save) && save.history.every(row => row.fame)
      ? save.fame.peak : undefined,
    fameChange: aggregate(r => r.fame?.delta),
    days, survived: days - Number(save.endReason === 'bankrupt' && inRange(save.bankruptcyDay ?? save.day)),
    complete, tracked, products, recipes: year ? [...recipes] : save.recipes?.unlocked,
    titles: year ? titles : save.runTitles,
    revenue: aggregate(r => r.revenue) ?? (year ? undefined : save.totalRevenue),
    sold: aggregate(r => r.sold) ?? (year ? undefined : save.totalSold),
    operating: aggregate(r => r.operatingProfit), profit: aggregate(r => r.profit),
    ingredients: aggregate(r => r.ingredientCost), expired: aggregate(r => r.expiredIngredientCost),
    loss: aggregate(r => r.soldIngredientCost === undefined ? undefined : r.ingredientCost - r.soldIngredientCost),
    living: aggregate(r => r.living), upkeep: aggregate(r => r.upkeep),
    wages: aggregate(r => r.expenses?.employeeWages ?? 0),
    staffMade: aggregate(r => r.staff?.made ?? 0), staffFailed: aggregate(r => r.staff?.failed ?? 0),
    fixed: aggregate(r => r.expenses?.otherFixedCosts), mandatory: aggregate(r => r.expenses?.total),
    paid: aggregate(r => r.payment?.paid), purchases: aggregate(r => r.cashFlow?.ingredientPurchases),
    owned, equipmentPurchases: purchases, equipmentCost: purchases.reduce((sum, item) => sum + item.price, 0),
    expansions, startLevel, endLevel: expansions.at(-1)?.to ?? startLevel,
    expansion: expansions.reduce((sum, e) => sum + e.cost, 0),
    investment: aggregate(r => r.cashFlow && r.cashFlow.investment - (r.cashFlow.equipment ?? 0) - (r.cashFlow.otherInvestment ?? 0) - (r.cashFlow.expansion ?? 0)),
    attendance: aggregate(r => r.cashFlow && (r.cashFlow.attendance ?? 0)),
    grants: aggregate(r => r.cashFlow && (r.cashFlow.grant ?? 0)),
    otherInvestment: aggregate(r => r.cashFlow?.otherInvestment),
    totalInvestment: aggregate(r => r.cashFlow?.investment), refunds: aggregate(r => r.cashFlow?.failureRefund),
    opening, cash, change: cash === undefined || opening === undefined ? undefined : cash - opening,
    attempts: aggregate(r => r.traffic && r.visits + r.traffic.overflow),
    overflow: aggregate(r => r.traffic?.overflow), timedOut: aggregate(r => r.traffic?.timedOut),
    closing: aggregate(r => r.traffic?.closing),
    completion: visits && aggregate(r => r.traffic && r.buyers) !== undefined
      ? 100 * rows.reduce((sum, r) => sum + r.buyers, 0) / visits : undefined,
    levels: complete && rows.every(r => r.traffic) ? Array.from(new Set(rows.map(r => r.traffic!.level))).map(level => {
      const group = rows.filter(r => r.traffic!.level === level);
      const sum = (read: (r: Result) => number) => group.reduce((n, r) => n + read(r), 0);
      return { level, days: group.length, visits: sum(r => r.visits), buyers: sum(r => r.buyers),
        overflow: sum(r => r.traffic!.overflow), revenue: sum(r => r.revenue) };
    }) : undefined,
    visits, averageVisits: visits === undefined ? undefined : visits / days,
    buyers: aggregate(r => r.buyers), lost: aggregate(r => r.lost), waste: aggregate(r => r.waste),
    made, failed, best, success: made !== undefined && failed !== undefined && made + failed ? 100 * made / (made + failed) : undefined,
    positive: aggregate(r => Number(r.profit > 0)), negative: aggregate(r => Number(r.profit < 0)),
    peakRevenue: aggregate(r => r.revenue, true), peakOperating: aggregate(r => r.operatingProfit, true),
    peakProfit: aggregate(r => r.profit, true),
  };
}

// Use one closed ledger per day. Missing cash flow on legacy rows is not a zero purchase.
export function recentDays(save: Save) {
  const last = completedDays(save);
  return [...new Map(save.history.filter(r => r.day > last - 7 && r.day <= last)
    .map(r => [r.day, r])).values()].sort((a, b) => a.day - b.day);
}

export function recentBusiness(save: Save) {
  const rows = recentDays(save);
  const average = (read: (r: Result) => Value) => {
    const values = rows.map(read);
    if (values.length && values.every((v): v is number => v !== undefined && Number.isFinite(v)))
      return values.reduce((sum, v) => sum + v, 0) / values.length;
  };
  const visits = average(r => r.visits);
  const buyers = average(r => r.buyers);
  return { visits, sold: average(r => r.sold),
    completion: visits && buyers !== undefined ? 100 * buyers / visits : undefined,
    days: rows.length, profit: average(r => r.profit),
    spending: average(r => r.cashFlow?.ingredientPurchases) };
}
