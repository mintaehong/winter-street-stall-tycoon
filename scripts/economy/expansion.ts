import { stalls, baseStorageKg } from '../../src/config/stalls';
import { dailyExpenses } from '../../src/engine/economy';
import type { Save } from '../../src/types/game';

const costs = [[0,250,500,850,1300],[0,200,350,600,900],[0,150,250,450,700]];
const upkeep = [[5,9,15,24,36],[5,8,12,17,23],[5,7,9,12,16]];
const capacity = [[18,36,72,126,216],[24,36,54,72,108],[30,40,55,70,90]];

// One isolated Node process per condition.
export function configure(key:string) {
  const c=Number(key[1]), s=Number(key[3]);
  stalls.forEach((v,i)=>{
    v.cost=1000*costs[c]![i]!;
    v.upkeep=1000*upkeep[c]![i]!;
    v.storageMultiplier=capacity[s]![i]!/baseStorageKg;
  });
}
export type Daily=Record<string,number>;
export function decision(s:Save, history:Daily[], mode:string) {
  const week=history.slice(-7);
  const avg=(k:string)=>week.reduce((a,b)=>a+b[k]!,0)/Math.max(1,week.length);
  const current=stalls[s.stallLevel-1]!, next=stalls.at(s.stallLevel);
  const extra=(next?.upkeep??current.upkeep)-current.upkeep;
  const budget=7*dailyExpenses(s).total+3*avg('purchases');
  const reserve=budget+7*extra;
  const ready=week.length===7 && avg('profit')>0;
  const bottleneck=ready && avg('productionTimeout')>=1 && avg('utilization')>=0.45;
  const full=s.equipment.length===current.maxCookingEquipment;
  const margin=avg('operating')/Math.max(1,avg('sold'));
  const potential=3*(avg('overflow')+avg('stockTimeout')+(full&&bottleneck?avg('productionTimeout'):0));
  const gain=margin*Math.min(avg('sold')*0.2,potential*0.5)-extra;
  const invest=(next?.cost??0)+(full&&bottleneck?50000:0);
  const demand=mode==='demand';
  return {budget,reserve, bottleneck,
    expand:!demand || (ready && gain*(301-s.day)>invest && s.cash-invest>=reserve),
    buy:demand?bottleneck:mode==='needed'?bottleneck:mode!=='one'};
}
