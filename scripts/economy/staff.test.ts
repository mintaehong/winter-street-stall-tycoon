import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,startShift,tick,settle,cookTiming,shiftDuration} from '../../src/engine/game';
import {starter} from '../../src/config/equipment';
import {scenarios} from './scenarios';
import {contract,kitchen,hire,payroll} from './staff';

const p=scenarios.find(x=>x.name==='normal')!;
const s={...newGame({owner:'test',shop:'test',stats:p.stats})!,stallLevel:3 as const,
  equipment:[1,2,3].map(position=>({...starter(),position,id:'m'+position})),
  ingredients:{batter:50,beans:50,cream:50},cash:500000};
const team=contract(s,'H1',1);
const shift={...tick(s,{...startShift(s,()=>.1),arrivals:[1]},1,()=>.1),elapsed:0};
const {ready,burn}=cookTiming(p.stats.cooking);
test('requires demand, available grill and cash',()=>{
  const days=Array(7).fill({productionTimeout:5,purchases:10000,staffSold:0});
  assert.equal(hire(s,'H1',[]).count,0);
  assert.equal(hire(s,'H1',days).count,1);
  assert.equal(hire({...s,cash:1000},'H1',days).count,0);
  assert.throws(()=>contract({...s,equipment:[starter()]},'H1',1));
});
test('zero output still pays once and extended shifts scale',()=>{
  const paid=payroll(s,team.wage);
  const close=settle(paid,startShift(paid,()=>.1));
  const r=close.history.at(-1)!;
  assert.equal(team.wage,4000);
  assert.equal(close.cash,s.cash-4000-r.living-r.upkeep!);
  const long=newGame({owner:'test',shop:'test',stats:scenarios.find(x=>x.name==='long')!.stats})!;
  assert.ok(shiftDuration(long.schedule)>330000);
  assert.equal(contract({...s,schedule:long.schedule},'H2',1).wage,Math.round(6000*shiftDuration(long.schedule)/330000));
});
test('exclusive device, ingredient debit, real flip, FIFO and sales',()=>{
  const k=kitchen(s,shift,team,()=>.9);
  const a=k.work(shift,[],false);
  assert.equal(k.boundary,12);
  assert.deepEqual(a.slots.slice(0,12),shift.slots.slice(0,12));
  assert.equal(a.ingredients.batter,49);
  assert.equal(a.ingredients.beans+a.ingredients.cream!,99);
  assert.equal(a.slots[12]!.phase,'cook');
  const b=k.work({...a,elapsed:ready},[],false);
  assert.equal(b.slots[12]!.phase,'flipped');
  assert.equal(k.stats.staffMade,0);
  const c=k.work({...b,elapsed:2*ready},[],false);
  const items={beans:c.food.beans.length,cream:c.food.cream!.length};
  assert.equal(items.beans+items.cream,1);
  assert.equal(c.stats.revenue,0);
  k.sale(items);
  assert.equal(k.stats.staffSold,1);
  assert.throws(()=>k.sale(items));
});
test('burn uses real ingredients without output',()=>{
  const k=kitchen(s,shift,team,()=>0);
  const a=k.work(shift,[],false);
  const b=k.work({...a,elapsed:burn},[],false);
  assert.equal(b.stats.burnt,1);
  assert.equal(k.finish(b).staffMade,0);
  assert.equal(b.ingredients.batter,49);
});
test('idle staff cannot cook from future arrivals',()=>{
  const opening=startShift(s,()=>.1);
  const k=kitchen(s,opening,team,()=>.9);
  assert.equal(k.work(opening,[],false),opening);
  assert.equal(k.finish(opening).staffMade,0);
});
test('continuous backlog permits nominal starts on a single device',()=>{
  for(const grade of ['H1','H2'] as const){
    const plan=contract(s,grade,1);
    const c=shift.customers[0]!;
    let current:typeof shift={...shift,customers:[{...c,items:{...c.items,beans:50,cream:0}}]};
    const k=kitchen(s,current,plan,()=>.9);
    while(k.next()<current.duration){
      current=k.work({...current,elapsed:k.next()},[],false);
    }
    const stats=k.finish(current);
    assert.ok(Math.abs(stats.staffMade*(1-plan.error)-plan.rate)<1);
    assert.equal(stats.staffUnsold,stats.staffMade);
    assert.equal(stats.staffSold,0);
    assert.equal(current.stats.revenue,0);
  }
});
