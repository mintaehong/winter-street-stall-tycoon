import test from 'node:test';
import assert from 'node:assert/strict';
import {learning,intermediate,emergency} from './learning';
import {scenarios} from './scenarios';
import {character} from './attributes';
import {dailyExpenses,startShift,settle} from '../../src/engine/game';

const p=scenarios.find(x=>x.name==='beginner')!;
test('piecewise practice keeps character and input buffer unchanged',()=>{
  const expected=[[1,900,30,15],[60,825,25,13],[120,750,20,10],[180,675,15,8],[240,600,12,6],[300,600,12,6]];
  for(const [d,t,e,l] of expected){
    const x=learning(p,d!);
    assert.equal(x.stats,p.stats);
    assert.equal(x.buffer,p.buffer);
    assert.equal(x.tapMs,t);
    assert.ok(Math.abs(x.early*100-e!)<1e-8&&Math.abs(x.slow*100-l!)<1e-8);
  }
  assert.equal(learning(p,90).tapMs,787.5);
  assert.equal(p.tapMs,900);
});
test('relief only covers one exact shortfall within limit',()=>{
  assert.equal(emergency(0,50000,false),50000);
  assert.equal(emergency(0,50001,false),0);
  assert.equal(emergency(7000,50000,true),0);
  assert.equal(emergency(50000,50000,false),0);
  assert.equal(emergency(50001,50000,false),0);
});
test('paying a last day shortfall changes settlement without inflating sales or profit',()=>{
  const s={...character(p.stats),day:300,year:5,cash:1234};
  const a=startShift(s,()=>.5);
  const aid=emergency(a.cash,dailyExpenses(s).total,false);
  const unpaid=settle(s,a),paid=settle(s,{...a,cash:a.cash+aid});
  assert.equal(unpaid.endReason,'bankrupt');
  assert.equal(paid.endReason,'survived');
  assert.equal(paid.cash,0);
  assert.equal(unpaid.history.at(-1)!.payment!.unpaid,aid);
  for(const k of ['revenue','profit','operatingProfit'] as const)
    assert.equal(unpaid.history.at(-1)![k],paid.history.at(-1)![k]);
});

test('LM25 and LM50 interpolate daily improvements without changing B3 mechanics',()=>{
  for(const share of [.25,.5] as const){
    for(let day=1;day<=300;day++){
      const model=intermediate(p,day,share);
      const full=learning(p,day);
      for(const k of ['tapMs','early','slow'] as const)
        assert.ok(Math.abs(model[k]-(p[k]*(1-share)+full[k]*share))<1e-10);
      assert.equal(model.stats,p.stats);
      assert.equal(model.buffer,p.buffer);
    }
    const last=intermediate(p,300,share);
    assert.equal(last.tapMs,share===.25?825:750);
    assert.ok(Math.abs(last.early-(share===.25?.255:.21))<1e-10);
    assert.ok(Math.abs(last.slow-(share===.25?.1275:.105))<1e-10);
  }
});
