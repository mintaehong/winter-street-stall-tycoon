import { balance } from '../../src/config/balance';
import { dailyExpenses } from '../../src/engine/economy';
import { buyIngredientOrder, cookTiming, forecastShift, ingredientOrderCost, nearestExpiration, shiftDuration, storage } from '../../src/engine/game';
import type { Save } from '../../src/types/game';
import type { Scenario } from './scenarios';

export const ids = ['batter','beans','cream'] as const;
type Stock = Record<typeof ids[number], number>;
export type Observation = Stock & { sold:number; made:number; requested:number; requestedBeans:number };
const lot = balance.fish.purchaseLot;

export function targets(s: Save, p: Scenario, recent: Observation[], extra=0): Stock {
  const demand = (forecastShift(s).visitors + 1) * 3.75;
  const slots = s.equipment.length * balance.fish.slotCount;
  const cycle = 2 * cookTiming(s.currentStats.cooking).ready + 5 * p.tapMs;
  const capacity = shiftDuration(s.schedule) * Math.min(slots / cycle, 1 / (5.27 * p.tapMs)) + extra;
  const sum = (k:keyof Observation) => recent.reduce((n,d)=>n+d[k],0);
  const yieldRate = (sum('made') + 20 * (1-p.early-p.slow)**2) / (sum('batter') + 20);
  const weight = recent.length / 14;
  const sales = Math.min(demand, capacity * yieldRate);
  const goal = sales * (1-weight) + weight * Math.min(sales, sum('sold') / Math.max(1,recent.length));
  const batches = Math.min(capacity, goal / yieldRate + 2*p.buffer);
  const beans = (56 + sum('beans') + sum('requestedBeans')) /
    (100 + sum('beans') + sum('cream') + sum('requested'));
  function need(id:typeof ids[number], share:number) {
    const days = Math.min(balance.fish.shelfLifeDays[id], nearestExpiration(s,id) === s.day ? 1.10 : 1.15);
    return Math.max(0,Math.ceil((batches * share * days - (s.ingredients[id] ?? 0))/lot));
  }
  return { batter:need('batter',1), beans:need('beans',beans), cream:need('cream',1-beans) };
}

export function purchase(s:Save, wanted:Stock) {
  const space = storage(s,wanted).remaining < 0;
  const cash = ingredientOrderCost(s,wanted) > s.cash;
  let order = wanted;
  let impossible = false;
  if (space || cash) {
    const reserve = dailyExpenses(s).total + ingredientOrderCost(s,{batter:1, cream:1});
    let best = -Infinity;
    impossible = true;
    for (let batter=0;batter<=wanted.batter;batter++)
      for (let beans=0;beans<=wanted.beans;beans++)
        for (let cream=0;cream<=wanted.cream;cream++) {
          const candidate = {batter,beans,cream};
          if (storage(s,candidate).remaining < 0) continue;
          const cost = ingredientOrderCost(s,candidate);
          if (cost>s.cash) continue;
          if (cost) impossible=false;
          const b = s.ingredients.beans + beans*lot, c = (s.ingredients.cream ?? 0) + cream*lot;
          const possible = Math.min(s.ingredients.batter + batter*lot,b+c);
          const balanced = Math.min(possible,b/.56,c/.44);
          const score = possible + balanced - Math.max(0,reserve-s.cash+cost)/1000 - cost/1e6;
          if (score>best) { best=score; order=candidate; }
        }
  }
  const cost = ingredientOrderCost(s,order);
  if (cost>s.cash || storage(s,order).remaining<0) throw Error('invalid order');
  const save = cost ? buyIngredientOrder(s,order) : s;
  return {save,order,space,cash,impossible,rejected:!!cost && save===s};
}
