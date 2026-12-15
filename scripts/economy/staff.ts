import type {Ingredient} from '../../src/config/balance';
import {cookTiming,operateSlot,shiftDuration} from '../../src/engine/game';
import type {Save,Shift} from '../../src/types/game';
import {dailyExpenses} from '../../src/engine/economy';
import type {Daily} from './expansion';

export const hires={
  H1:{pay:4000,rate:30,error:.08},
  H2:{pay:6000,rate:45,error:.04}
};
type Grade=keyof typeof hires;
const flavors=['beans','cream'] as const;
type Flavor=typeof flavors[number];

export function contract(s:Save,grade:Grade,count:number){
  const spec=hires[grade], scale=shiftDuration(s.schedule)/330000;
  if(count>Math.min(s.equipment.length-1,Math.max(0,s.stallLevel-2)))throw Error('assignment');
  return {...spec,count,wage:count*Math.round(scale*spec.pay),extra:scale*count*spec.rate/(1-spec.error)};
}

export function hire(s:Save,grade:Grade,days:Daily[]){
  const week=days.slice(-7);
  const mean=(key:string)=>week.reduce((n,d)=>n+d[key]!,0)/7;
  const need=mean('staffSold')+3*mean('productionTimeout');
  const reserve=7*dailyExpenses(s).total+3*mean('purchases');
  const scale=shiftDuration(s.schedule)/330000;
  let count=0;
  while(week.length===7 && count<Math.min(s.stallLevel-2,s.equipment.length-1)
    && need>scale*(count*hires[grade].rate+hires[grade].pay/500)
    && s.cash>=reserve+contract(s,grade,count+1).wage)count++;
  return contract(s,grade,count);
}
export type Contract=ReturnType<typeof contract>;

export function kitchen(save:Save,shift:Shift,team:Contract,rng:()=>number){
  const {ready,burn}=cookTiming(save.currentStats.cooking);
  const period=330000*(1-team.error)/team.rate;
  const boundary=shift.slots.length-team.count*6;
  const launches=Array.from({length:team.count},(_,i)=>Math.round(i*period/team.count));
  const events=shift.slots.map(()=>Infinity);
  const fifo:{beans:boolean[],cream:boolean[]}={beans:[],cream:[]};
  const stats={staffFailureCost:0,staffMade:0,staffFailed:0,staffSold:0,staffUnsold:0,staffUtil:0,heads:team.count,wage:team.wage};
  function step(i:number,f:Ingredient='batter'){
    if(i<boundary)throw Error('overlap');
    const next=operateSlot(save,shift,i,f);
    if(next===shift)throw Error('invalid worker action');
    shift=next;
  }
  function work(current:Shift,pending:Ingredient[],reserved:boolean){
    shift=current;
    const now=shift.elapsed;
    for(let i=boundary;i<events.length;i++){
      if(events[i]!==now)continue;
      const slot=shift.slots[i]!;
      step(i);
      if(shift.slots[i]!.phase==='flipped')events[i]=now+ready;
      else{
        events[i]=Infinity;
        if(slot.phase==='flipped'){
          fifo[slot.flavor as Flavor].push(true);
          stats.staffMade++;
        }else {stats.staffFailed++;stats.staffFailureCost+=slot.cost??0;}
      }
    }
    launches.forEach((at,j)=>{
      if(at!==now)return;
      launches[j]=at+period;
      if(now+burn>=shift.duration||reserved||!shift.ingredients.batter)return;
      const base=boundary+6*j;
      const i=shift.slots.findIndex((s,k)=>k>=base&&k<base+6&&s.phase==='empty');
      if(i<0)return;
      const needs=flavors.map(f=>{
        const planned=shift.slots.filter((s,k)=>s.phase==='batter'&&pending[k]===f).length;
        const demand=shift.customers.reduce((n,c)=>n+c.items[f],0);
        const cooking=shift.slots.filter(s=>'flavor' in s&&s.flavor===f).length;
        return Math.min((shift.ingredients[f]??0)-planned,demand-planned-cooking-(shift.food[f]?.length??0));
      });
      if(Math.max(...needs)<=0)return;
      step(i);step(i,needs[0]!>=needs[1]!?'beans':'cream');step(i);
      const fail=rng()<team.error;
      events[i]=now+(fail?burn:ready);
      stats.staffUtil+=(fail?burn:2*ready)/(shift.duration*team.count*6);
    });
    return shift;
  }
  return {boundary,work,stats,next:()=>Math.min(...launches,...events.slice(boundary)),
    player(f:Flavor){fifo[f].push(false);},
    sale(items:Record<Flavor,number>){
      for(const f of flavors){
        if(fifo[f].length<items[f])throw Error('sale before completion');
        stats.staffSold+=fifo[f].splice(0,items[f]).filter(Boolean).length;
      }
    },
    finish(current:Shift){
      for(const f of flavors){
        if(fifo[f].length!==current.food[f]?.length)throw Error('stock mismatch');
        stats.staffUnsold+=fifo[f].filter(Boolean).length;
      }
      if(stats.staffMade!==stats.staffSold+stats.staffUnsold)throw Error('worker counts');
      return stats;
    }};
}

// Reserve payroll before ordering so stock purchases cannot spend it again.
export function payroll(s:Save,wage:number){
  if(wage<0||wage>s.cash)throw Error('payroll');
  return {...s,cash:s.cash-wage};
}
