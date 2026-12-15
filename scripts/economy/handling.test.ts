import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, startShift, tick, cookTiming, operateSlot, settle,storage,slotStatus } from '../../src/engine/game';
import { starter } from '../../src/config/equipment';
import { scenarios } from './scenarios';
import { play,randomStream } from './engine-play';
import { handling } from './handling';
import { configure } from './expansion';
import { purchase } from './ordering';
import { growth } from './growth';

const p=scenarios.find(x=>x.name==='normal')!;
const base=newGame({owner:'test',shop:'test',stats:p.stats})!;
const s={...base,ingredients:{batter:150,beans:100,cream:50}};
configure('C2S1');
test('deadline inclusive, all patience terms scaled and reset',()=>{
  for(const k of [0,1,2,3,0]){
    handling('P'+k,5);
    const shift={...startShift(s,()=>.1),arrivals:[1]};
    const entered=tick(s,shift,1,()=>.1);
    const deadline=1+(32000+1100*p.stats.personality)*(10+k)/10;
    assert.equal(entered.customers[0]!.deadline,deadline);
    const before=tick(s,entered,deadline-2);
    assert.equal(before.customers.length,1);
    assert.equal(tick(s,before,1).stats.traffic!.timedOut,1);
  }
});
test('delay preserves early penalty, ideal margin and burn boundary',()=>{
  const skill=p.stats.cooking;
  const t=cookTiming(skill);
  handling('M2',skill);
  const m=cookTiming(skill);
  assert.equal(m.ready,t.ready*.8);
  assert.equal(m.ideal-m.ready,t.ideal-t.ready);
  handling('P0',skill);
  let shift=startShift(s,()=>.1);
  for(const ingredient of ['batter','beans','batter'] as const)shift=operateSlot(s,shift,0,ingredient);
  const early=operateSlot(s,{...shift,elapsed:t.ready-1},0).slots[0]!;
  assert.ok(early.phase==='flipped'&&early.quality===85+skill-8);
  assert.equal(slotStatus(shift.slots[0]!,t.burn-1,skill),'turn');
  assert.equal(operateSlot(s,{...shift,elapsed:t.burn},0).stats.burnt,1);
});
test('single and multiple device charges, timers and accounting',()=>{
  for(const machines of [1,2,6]){
    const save={...s,stallLevel:5 as const,equipment:Array.from({length:machines},(_,i)=>({...starter(),id:'m'+i,position:i+1})),
      fame:{...s.fame,score:1000}};
    const {ops,shift}=play(save,p,machines,randomStream(33),randomStream(11),handling('P1A3L2D1',5));
    if(machines===1)assert.equal(ops.switches,0);
    else assert.ok(ops.switches>0);
    assert.ok(ops.deviceMs<=ops.switches*200&&ops.deviceMs>=ops.switches*200-200);
    assert.ok(ops.checks<=shift.stats.visits);
    assert.ok(ops.checkMs<=ops.checks*300);
    assert.ok(Math.abs(ops.busy+ops.timer+ops.idle-shift.duration)<.001);
  }
});
test('all batch variants debit exact material, conserve production and count only sold quality',()=>{
  for(const code of ['A1','A2','A3','A3L2','P1A3L2D1']){
    const settings=handling(code,5);
    for(let i=0;i<20;i++){
      const {ops,shift,soldBest,counted}=play(s,p,1,randomStream(i+1),randomStream(i+99),settings);
      const r=settle(s,shift).history.at(-1)!;
      const w=r.wasteBreakdown!;
      const used=s.ingredients.batter-shift.ingredients.batter;
      assert.equal(used,r.sold+r.waste);
      assert.ok(ops.empty<=used&&used<=ops.empty*settings.limit);
      assert.equal(150-shift.ingredients.beans-shift.ingredients.cream!,used-shift.slots.filter(v=>v.phase==='batter').length);
      const products=Object.values(r.production!);
      const made=products.reduce((n,v)=>n+v.made,0), best=products.reduce((n,v)=>n+v.best,0);
      assert.equal(made,counted+w.unsold);
      assert.equal(counted,r.sold);
      assert.ok(best>=soldBest&&best-soldBest<=w.unsold);
      const day=growth('F2',s.fame,1,{...r,made,best,failed:w.burnt+w.poorQuality!,soldBest},0);
      assert.equal(day.change.quality,+(counted>=15&&soldBest>=.8*counted));
    }
  }
});
test('purchase respects money and storage, scaling does not affect order constraints',()=>{
  const poor={...base,cash:5000};
  const result=purchase(poor,{batter:20,cream:10,beans:10});
  assert.ok(result.save.cash>=0&&storage(result.save).remaining>=0);
  assert.equal(storage(result.save).max,24);
});
