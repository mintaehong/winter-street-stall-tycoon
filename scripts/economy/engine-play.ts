import {credit} from './attributes';
import { kitchen,type Contract } from './staff';
import { progression } from '../../src/config/progression';
import { balance, type Ingredient } from '../../src/config/balance';
import { buyIngredientOrder, cookTiming, forecastShift, operateSlot, slotStatus, sell, startShift, tick } from '../../src/engine/game';
import type { IngredientOrder, Save, Shift, Slot } from '../../src/types/game';
import { type Scenario } from './scenarios';

const flavors = ['beans', 'cream'] as const;

const { fish } = balance;

export function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

export function restock(save: Save, policy: Scenario, limit = Infinity) {
  const visits = forecastShift(save).visitors + 1;
  const target = Math.min(limit, Math.ceil(visits * (policy.buffer ? 3.75 : 3) + policy.buffer));
  const order: IngredientOrder = {};
  const needs = { batter: target, beans: Math.ceil(target * 0.56), cream: Math.ceil(target * 0.44) };
  for (const ingredient of ['batter', ...flavors] as const) {
    const missing = needs[ingredient] - (save.ingredients[ingredient] ?? 0);
    order[ingredient] = Math.max(0, Math.ceil(missing / fish.purchaseLot));
  }
  const result = buyIngredientOrder(save, order);
  return { order, save: result, rejected: result === save && Object.values(order).some(count => count > 0) };
}

export function soldQuality(food:Shift['food'],items:{beans:number;cream:number}) {
  let best=0;
  for(const flavor of flavors)
    for(const q of (food[flavor]??[]).slice(0,items[flavor]))
      if(q>=progression.bestQuality) best++;
  return best;
}

export function play(save: Save, policy: Scenario, machines: number, random: () => number, actions: () => number, controls={batch:0,delay:0,limit:6},team?:Contract,workerRandom=actions) {
  let shift: Shift = startShift(save, random);
  if (machines !== save.equipment.length) shift = { ...shift, slots: Array.from({ length: fish.slotCount * machines }, (): Slot => ({ phase: 'empty' })) };
  const crew=team?.count?kitchen(save,shift,team,workerRandom):undefined;
  const boundary=crew?.boundary??shift.slots.length;
  const timing = cookTiming(save.currentStats.cooking);
  const due = shift.slots.map(() => 0);
  let qualitySum=0, creditSum=0, soldBest=0, counted=0;
  let failureCost=0,stockLostUnits=0;
  let occupied = 0;
  let stockout: number | undefined;
  const emptyAt: Record<string, number> = {};
  const requested = { beans: 0, cream: 0 };
  let dropped = 0;
  let stockTimeout = 0;
  let productionTimeout = 0;
  let serviceTimeout = 0;
  const actionDelay = () => {
    const roll = actions();
    if (roll < policy.early) return timing.ready - 200;
    if (roll < policy.early + policy.slow) return timing.burn + 150;
    return timing.ready + policy.tapMs;
  };
  function choose(): { index: number; ingredient: Ingredient } | undefined {
    const index = shift.slots.findIndex((slot, i) => i<boundary && slot.phase !== 'empty' && due[i]! <= shift.elapsed);
    if (index >= 0) return { index, ingredient: shift.slots[index]!.phase === 'batter' ? pending[index]! : 'batter' };
    const empty = shift.slots.findIndex((slot,i) => i<boundary && slot.phase === 'empty');
    if (empty < 0 || shift.ingredients.batter <= 0) return;
    for (const flavor of flavors) {
      const inProgress = shift.slots.filter((slot, i) => slot.phase === 'batter' ? pending[i] === flavor :
        'flavor' in slot && slot.flavor === flavor).length;
      const wanted = shift.customers.reduce((sum, entry) => sum + entry.items[flavor], policy.buffer);
      const capacity = (shift.ingredients[flavor] ?? 0) - shift.slots.filter((slot, i) => slot.phase === 'batter' && pending[i] === flavor).length;
      if (capacity > 0 && wanted > inProgress + (shift.food[flavor]?.length ?? 0)) {
        pending[empty] = flavor;
        return { index: empty, ingredient: 'batter' };
      }
    }
  }
  const pending: Ingredient[] = [];
  let nextAction = 0, device=0, selected:Ingredient='batter', seen=0;
  let queued:ReturnType<typeof choose>;
  const earlyFlags=due.map(()=>false);
  const ops={inputs:0,burnt:0,empty:0,batter:0,filled:0,cook:0,flipped:0,sell:0,switches:0,selects:0,
    checks:0,checkMs:0,deviceMs:0,selectMs:0,saleMs:0,tapMs:0,busy:0,timer:0,idle:0,
    early:0,late:0,timed:0,earlyFail:0,wait:0,maxWait:0,duration:shift.duration,fullMs:0,peakQueue:0};
  const types:Record<string,number>={};
  const byType=(id:string,key:string)=>{const k=id+'_'+key;types[k]=(types[k]??0)+1;};
  const delay=controls.delay;
  function spend(key:'checkMs'|'deviceMs'|'selectMs'|'saleMs'|'tapMs',ms:number){
    const spent=Math.max(0,Math.min(shift.duration-nextAction,ms));
    ops[key]+=spent;
    ops.busy+=spent;
    nextAction+=ms;
  }
  function apply(action:NonNullable<ReturnType<typeof choose>>){
    const {index,ingredient}=action;
    const phase=shift.slots[index]!.phase;
    const base=Math.floor(index/6)*6;
    const group=[index];
    const batch=controls.batch;
    if(batch&&phase==='empty'){
      // Plan only the currently visible deficit. Reserve fillings before the next tap.
      const needed=flavors.map(f=>{
        const planned=shift.slots.filter((s,i)=>s.phase==='batter'&&pending[i]===f).length;
        const wanted=shift.customers.reduce((n,c)=>n+c.items[f],policy.buffer);
        const started=shift.slots.filter(s=>'flavor' in s&&s.flavor===f).length;
        return Math.min((shift.ingredients[f]??0)-planned,wanted-planned-started-(shift.food[f]?.length??0));
      });
      needed[pending[index]==='beans'?0:1]!--;
      for(let i=base;i<base+6&&group.length<controls.limit&&group.length<shift.ingredients.batter;i++){
        if(i===index||shift.slots[i]!.phase!=='empty')continue;
        const f=needed.findIndex(v=>v>0);
        if(f<0)break;
        pending[i]=flavors[f]!;
        needed[f]!--;
        group.push(i);
      }
    }else if(batch){
      const canTurn=(i:number)=>shift.slots[i]!.phase==='cook'&&due[i]!<=shift.elapsed&&
        slotStatus(shift.slots[i]!,shift.elapsed,save.currentStats.cooking)==='turn';
      for(let i=base;i<base+6&&group.length<controls.limit;i++){
        if(i===index||shift.slots[i]!.phase!==phase)continue;
        if(phase==='filled'||(phase==='batter'&&batch>=2&&pending[i]===ingredient)||
           (phase==='cook'&&batch>=3&&canTurn(index)&&canTurn(i)))group.push(i);
      }
    }
    ops.inputs++;ops[phase]++;
    for(const i of group){
      const slot=shift.slots[i]!;
      if(slot.phase==='empty')earlyFlags[i]=false;
      if(slot.phase==='cook'||slot.phase==='flipped'){
        ops.timed++;
        const age=shift.elapsed-slot.since;
        if(age<timing.ready){ops.early++;earlyFlags[i]=true;}
        if(age>timing.ideal)ops.late++;
      }
      const prev=shift;
      shift=operateSlot(save,shift,i,ingredient);
      if(crew && slot.phase==='flipped' && (shift.food[slot.flavor]?.length??0)>(prev.food[slot.flavor]?.length??0))
        crew.player(slot.flavor as 'beans'|'cream');
      if(prev===shift)throw Error('invalid operation');
      if(shift.stats.burnt>prev.stats.burnt||shift.stats.poorQuality>prev.stats.poorQuality)failureCost+=slot.cost??0;
      if(earlyFlags[i]&&(shift.stats.burnt>prev.stats.burnt||shift.stats.poorQuality>prev.stats.poorQuality))ops.earlyFail++;
      const after=shift.slots[i]!.phase;
      due[i]=shift.elapsed+(after==='cook'||after==='flipped'?actionDelay():0);
    }
    spend('tapMs',policy.tapMs);
  }
  while (shift.elapsed < shift.duration) {
    if(crew)shift=crew.work(shift,pending,!!queued&&shift.slots[queued.index]!.phase==='empty');
    let waiting=false;
    if (shift.elapsed >= nextAction) {
      nextAction=shift.elapsed;
      const fresh=shift.customers.find(c=>c.id>seen);
      if(queued){
        apply(queued);queued=undefined;
      }else if(delay&&fresh){
        seen=fresh.id;ops.checks++;spend('checkMs',300*delay);
      }else{
        if(!delay){ops.checks+=shift.stats.visits-seen;seen=shift.stats.visits;}
        const buyer = shift.customers.find(entry => flavors.every(id => (shift.food[id]?.length ?? 0) >= entry.items[id]));
        if (buyer) {
          for(const f of flavors)for(const q of (shift.food[f]??[]).slice(0,buyer.items[f])){
            qualitySum+=q;creditSum+=credit(q);
          }
          soldBest+=soldQuality(shift.food,buyer.items);
          counted+=buyer.items.beans+buyer.items.cream;
          crew?.sale(buyer.items);
          shift=sell(save,shift,buyer.id);
          ops.inputs++;ops.sell++;
          spend('tapMs',policy.tapMs);
          spend('saleMs',200*delay);
        }else{
          const action=choose();
          if(action){
            const dest=Math.floor(action.index/6);
            if(dest!==device){device=dest;ops.switches++;spend('deviceMs',200*delay);}
            const phase=shift.slots[action.index]!.phase;
            if(phase!=='cook'&&phase!=='flipped'&&selected!==action.ingredient){
              selected=action.ingredient;ops.selects++;spend('selectMs',100*delay);
            }
            if(nextAction>shift.elapsed)queued=action;
            else apply(action);
          }else{
            nextAction=Math.min(...due.filter(time=>time>shift.elapsed));
            waiting=true;
          }
        }
      }
    }
    // Event scheduler wakes on arrivals, never exposes them to choose().
    const arrival=shift.arrivals[shift.nextArrivalIndex]??Infinity;
    const deadline=Math.min(Infinity,...shift.customers.map(c=>c.deadline));
    const workerTime=crew?.next()??Infinity;
    if(waiting)nextAction=Math.min(nextAction,arrival,deadline,workerTime);
    const time=Math.min(shift.duration,arrival,deadline,nextAction,workerTime);
    if(waiting){
      if(shift.slots.some(s=>s.phase==='cook'||s.phase==='flipped'))ops.timer+=time-shift.elapsed;
      else ops.idle+=time-shift.elapsed;
    }
    if (!shift.ingredients.batter || flavors.some(f => !shift.ingredients[f])) stockout ??= shift.elapsed;
    for (const id of ["batter", ...flavors] as const) if (!shift.ingredients[id]) emptyAt[id] ??= shift.elapsed;
    if (!shift.ingredients.batter || (!shift.ingredients.beans && !shift.ingredients.cream)) emptyAt.all ??= shift.elapsed;
    occupied += (time - shift.elapsed) * shift.slots.filter(slot => slot.phase !== 'empty').length;
    const previous = shift;
    shift = time < arrival && time < deadline
      ? { ...shift, elapsed: time }
      : tick(save, shift, time - shift.elapsed, random);
    if (shift.elapsed <= previous.elapsed) throw new Error('Simulation clock did not advance');
    for (const entry of previous.customers.filter(entry => entry.deadline <= shift.elapsed)) {
      if (flavors.every(id => (previous.food[id]?.length ?? 0) >= entry.items[id])) {
        serviceTimeout++;byType(entry.type,'service');
        continue;
      }
      const missing = flavors.map(id => Math.max(0, entry.items[id] - (previous.food[id]?.length ?? 0)
        - previous.slots.filter((slot, index) => slot.phase === 'batter' ? pending[index] === id :
          'flavor' in slot && slot.flavor === id).length));
      if (missing.some((count, index) => count > (previous.ingredients[flavors[index]!] ?? 0))
        || missing.reduce((sum, count) => sum + count, 0) > previous.ingredients.batter){stockTimeout++;stockLostUnits+=entry.quantity;byType(entry.type,'stock');}
      else {productionTimeout++;byType(entry.type,'production');}
    }
    dropped += shift.nextArrivalIndex - previous.nextArrivalIndex - (shift.stats.visits - previous.stats.visits);
  }
  for (const customer of [...shift.completed ?? [], ...shift.customers])
    for (const id of flavors) requested[id] += customer.items[id];
  for(const c of shift.completed??[]){
    byType(c.type,'visits');
    if(c.outcome==='sold')byType(c.type,'buyers');
    ops.wait+=c.at-c.arrival;ops.maxWait=Math.max(ops.maxWait,c.at-c.arrival);
  }
  for(const c of shift.customers){
    byType(c.type,'visits');byType(c.type,'closing');
    ops.wait+=shift.duration-c.arrival;ops.maxWait=Math.max(ops.maxWait,shift.duration-c.arrival);
  }
  shift.slots.forEach((s,i)=>{
    if(s.phase!=='cook'&&s.phase!=='flipped')return;
    const age=shift.elapsed-s.since;
    if(age>=timing.burn||(s.phase==='flipped'&&age>=timing.ready&&
      s.quality-Math.max(0,age-timing.ideal)/1000*fish.delayPenaltyPerSecond<fish.minimumSaleQuality)){
      failureCost+=s.cost??0;
      if(earlyFlags[i])ops.earlyFail++;
    }
  });
  ops.fullMs=shift.stats.traffic!.fullMs;ops.peakQueue=shift.stats.traffic!.peak;
  if(Math.abs(ops.busy+ops.timer+ops.idle-shift.duration)>.001)throw Error('time');
  return { failureCost:failureCost+(crew?.stats.staffFailureCost??0),stockLostUnits,qualitySum,creditSum,staff:crew?.finish(shift),ops,types,soldBest, counted, emptyAt, requested, shift, stockout, utilization: occupied / shift.duration / shift.slots.length, dropped, stockTimeout, productionTimeout, serviceTimeout };
}

