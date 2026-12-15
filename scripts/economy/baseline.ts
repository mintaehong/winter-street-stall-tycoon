import {learning,intermediate,emergency} from './learning';
import {character,plans,accumulate} from './attributes';
import { hire,payroll } from './staff';
import { handling } from './handling';
import { growth } from './growth';
import { stageAt } from '../../src/engine/fame';
import { configure, decision, type Daily } from './expansion';
import { stalls } from '../../src/config/stalls';
import { grill } from '../../src/config/equipment';
import { equipmentQuote, installGrill, expandStall, dailyExpenses } from '../../src/engine/economy';
import { nextDay, nextYear, settle, storage, ingredientOrderCost } from '../../src/engine/game';
import type { Save } from '../../src/types/game';
import { play, restock, randomStream } from './engine-play';
import { scenarios, type Scenario } from './scenarios';
import { ids, targets, purchase, type Observation } from './ordering';

const controls=process.argv[8]?handling(process.argv[8],5):undefined;
function run(base:Scenario, policy:string, mode:string, i:number) {
  let s:Save = character(base.stats);
  let carry=0;
  const cap = mode.startsWith('target') ? Number(mode.slice(-1)) : 5;
  const reserve = ['stable','one','needed'].includes(mode)||cap<5 ? 200000 : 50000;
  const days:Daily[]=[];
  const experiment=process.argv[6], rule=process.argv[7];
  const activity:Record<number,Daily>={};
  const recent:Observation[]=[];
  const totals:Record<string,number>={ retries:0, maxStorage:0, minCash:s.cash };
  const first:Record<string,number>={};
  const checkpoints:Record<number,object>={};
  function add(key:string,n:number) { totals[key]=(totals[key]??0)+n; }
  for(let day=1;day<=300;day++){
    const model=process.argv[12];
    const p=model==='L1'?learning(base,day):model==='LM25'?intermediate(base,day,.25):
      model==='LM50'?intermediate(base,day,.5):base;
    const seed=100001+i+day*104729;
    const opening=s.cash;
    const beforeInvestment=s;
    const plan=decision(s,days,mode);
    const next=stalls.at(s.stallLevel);
    if(mode!=='hold'){
      const full=s.equipment.length===stalls[s.stallLevel-1]!.maxCookingEquipment;
      if(plan.expand && next && next.level<=cap && s.cash>=next.cost+reserve && (mode!=='equipment'||full))
        s=expandStall(s,s.stallLevel,next.level);
      if(plan.buy && (mode!=='aggressive'||s.stallLevel===5)&&s.cash>=grill.price+(mode==="demand"?7*dailyExpenses(s).total+plan.budget-7*dailyExpenses(beforeInvestment).total:reserve))
        s=installGrill(s,equipmentQuote(s));
    }
    const level=s.stallLevel;
    first['lv'+level]??=day;
    const team=process.argv[9]==='H1'?hire(s,'H1',days):undefined;
    const wage=team?.wage??0;
    if(wage){
      first.hired??=day;
      s=payroll(s,wage);
    }
    const before=s;
    const wanted=policy==='new'?targets(s,p,recent,team?.extra):null;
    const result=wanted?purchase(s,wanted):restock(s,p);
    const initial=wanted??result.order;
    const cash=ingredientOrderCost(s,initial)>s.cash;
    const space=storage(s,initial).remaining<0;
    const adjusted=!!wanted&&(cash||space);
    const submitted=Object.values(result.order).some(n=>n>0);
    s=result.save;
    if(cash) first.cashLimit??=day;
    if(s.cash<dailyExpenses(s).total){
      first.short??=day;
      if(level>1) first.afterExpansion??=day;
      first['shortLv'+level]??=day;
    }
    const st=storage(s), ratio=st.used/st.max;
    const {failureCost,stockLostUnits,qualitySum,creditSum,staff,ops,types,soldBest,counted,shift,utilization,stockTimeout,productionTimeout,serviceTimeout,emptyAt,requested}=
      play(s,p,s.equipment.length,randomStream(seed),randomStream(seed^0xfbca8266),controls,team,randomStream(seed^0x7437));
    if(controls){
      const group=activity[level]??={};
      for(const [k,v] of Object.entries({...ops,...types})){
        group[k]=k==='maxWait'?Math.max(group[k]??0,v):(group[k]??0)+v;
      }
    }
    // No refund titles in this cohort. Aid settles only the missing mandatory expense.
    const aid=process.argv[13]==='R1'?emergency(shift.cash,dailyExpenses(s).total,!!first.aid):0;
    if(aid)first.aid=day;
    const end=settle(s,aid?{...shift,cash:shift.cash+aid}:shift);
    const r=end.history.at(-1)!, t=r.traffic!, f=r.cashFlow!, w=r.wasteBreakdown!;
    const made=Object.values(r.production!).reduce((n,v)=>n+v.made,0);
    const failed=w.burnt+w.poorQuality!;
    const fameData:Daily={};
    if(rule){
      const best=Object.values(r.production!).reduce((n,v)=>n+v.best,0);
      if(counted!==r.sold || soldBest>best || best-soldBest>w.unsold || soldBest>counted) throw Error('quality');
      const counts={visits:r.visits,buyers:r.buyers,made,best,failed,sold:r.sold,soldBest};
      const original=growth('F0',s.fame,day,counts,days.length).change;
      const q1=process.argv[11]==='Q1';
      const next=accumulate(carry,creditSum,r.sold);
      carry=next.carry;
      if(process.argv[11])Object.assign(fameData,{creditSum,qualitySum,carry});
      const res=growth(rule,s.fame,day,{...counts,...(q1?{qualityPoint:next.point}:{})},days.length);
      end.fame=res.state;
      const a=r.fame=res.change;
      const from=stageAt(a.start).min,to=stageAt(a.score).min;
      Object.assign(fameData,{best,soldBest,unsoldBest:best-soldBest,score:a.score,peak:end.fame.peak,
        gain:a.gain,loss:a.loss,delta:a.delta,capped:+(a.gain===(rule.startsWith('F0')?10:6)),
        sales:a.sales,bonus:Math.max(0,a.service),quality:a.quality,oldQuality:original.quality,
        soldQuality5:r.sold>=5&&soldBest/r.sold>=.8?2:0,
        servicePenalty:+(a.service<0),failurePenalty:+(a.failure<0),decline:+(a.delta<0),
        drop:+(to<from),returnUp:+(to>from&&s.fame.reached[to]!==undefined),
        attempts:shift.arrivals.length,visits:r.visits,buyers:r.buyers});
    }
    const used={batter:0,beans:0,cream:0};
    for(const id of ids){
      const bought=(s.ingredients[id]??0)-(before.ingredients[id]??0);
      const left=end.ingredients[id]??0;
      used[id]=(s.ingredients[id]??0)-left;
      if(left<0||used[id]<0)throw Error('inventory');
      add(id+'Bought',bought); add(id+'Used',used[id]); add(id+'Left',left);
      add(id+'Expired',s.expiredIngredients?.quantities[id]??0);
      add(id+'Reduced',Number((initial[id]??0)>(result.order[id]??0)));
      add(id+'Partial',Number(bought>0&&(initial[id]??0)>(result.order[id]??0)));
    }
    for(const id of [...ids,'all']){
      add(id+'Out',Number(emptyAt[id]!==undefined)); add(id+'Ms',emptyAt[id]??0);
    }
    recent.push({...used,made,sold:r.sold,requested:requested.beans+requested.cream,requestedBeans:requested.beans});
    if(recent.length>7)recent.shift();
    if(st.remaining<0||s.cash<0||end.cash<0||used.batter!==r.sold+r.waste||
      used.beans+used.cream!==used.batter-shift.slots.filter(v=>v.phase==='batter').length||
      made!==r.sold+w.unsold||r.visits+t.overflow!==shift.arrivals.length||
      r.visits!==r.buyers+t.timedOut+t.closing||t.timedOut!==stockTimeout+productionTimeout+serviceTimeout||
      opening-wage-f.expansion!-f.equipment!-f.ingredientPurchases!==s.cash||
      end.cash!==Math.max(0,s.cash+aid+r.revenue-r.living-r.upkeep!)||
      r.profit!==r.revenue-r.ingredientCost-r.expiredIngredientCost!-r.living-r.upkeep!)
      throw Error(JSON.stringify({day,used,r,opening}));
    totals.minCash=Math.min(totals.minCash!,s.cash,end.cash);
    totals.maxStorage=Math.max(totals.maxStorage!,ratio);
    for(const [key,v] of Object.entries({
      days:1,attempts:shift.arrivals.length,admitted:r.visits,buyers:r.buyers,overflow:t.overflow,
      timeout:t.timedOut,closing:t.closing,stockTimeout,productionTimeout,serviceTimeout,
      sold:r.sold,made,failed,utilization,machines:s.equipment.length,revenue:r.revenue,
      operating:r.operatingProfit!,profit:r.profit-wage,deficit:Number(r.profit-wage<0),expansion:f.expansion!,
      equipment:f.equipment!,purchases:f.ingredientPurchases,expiredCost:r.expiredIngredientCost!,
      storage:ratio,adjusted:+adjusted,spaceAdjusted:+(adjusted&&space),cashAdjusted:+(adjusted&&cash),
      overSpace:+space,overCash:+cash,rejected:+result.rejected,submitted:+submitted,
      impossible:Number('impossible' in result && result.impossible),noOrder:+!submitted,
      existing:+(s===before),['daysLv'+level]:1,['soldLv'+level]:r.sold,
      ['cashY'+r.year]:end.cash,['daysY'+r.year]:1
    }))add(key,v);
    if(experiment) days.push({ ...fameData,
      ...(process.argv[12]?{failureCost,stockLostUnits,aid,unpaid:r.payment!.unpaid}:{}),
      level,year:r.year,stage:[100,300,600,1000].filter(n=>s.fame.score>=n).length,
      machines:s.equipment.length,sold:r.sold,revenue:r.revenue,operating:r.operatingProfit!,
      ...(team?{staffSold:0,...staff}:{}),
      upkeep:r.upkeep!,profit:r.profit-wage,utilization,overflow:t.overflow,productionTimeout,stockTimeout,
      departures:t.timedOut+t.closing,failed,made,expansion:f.expansion!,equipment:f.equipment!,
      budget:f.expansion?plan.reserve:plan.budget,balance:before.cash,low:Math.min(s.cash,end.cash),
      purchases:f.ingredientPurchases,expired:r.expiredIngredientCost!,storage:ratio,adjusted:+adjusted,
      batter:+('batter' in emptyAt),beans:+('beans' in emptyAt),cream:+('cream' in emptyAt),all:+('all' in emptyAt)
    });
    s=end;
    if([30,60,120,180,240,300].includes(day))
      checkpoints[day]={...totals,level,cash:s.cash,fame:s.fame.score,solvent:+!r.bankrupt};
    if(s.endReason)break;
    s=(s.phase==='yearComplete'?nextYear:nextDay)(s,randomStream(seed^0x81d2630a));
  }
  return {i,activity:controls?activity:undefined,days:experiment?days:undefined,reason:s.endReason,level:s.stallLevel,cash:s.cash,first:{...first,...s.fame.reached},totals,checkpoints};
}

const [, ,name,policy,mode,count]=process.argv;
if(process.argv[6]) configure(process.argv[6]);
const profile=name==="beginner40"?{...scenarios.find(p=>p.name==="beginner")!,stats:{looks:6,capital:6,location:6,luck:5,personality:5,cooking:6,diligence:6}}:plans[name!] ? {...scenarios.find(p=>p.name==='normal')!,name:name!,stats:plans[name!]!}
  :scenarios.find(p=>p.name===name)!;
for(let i=Number(process.argv[10]??0);i<Number(count??100);i++) console.log(JSON.stringify(run(profile,policy!,mode!,i)));
