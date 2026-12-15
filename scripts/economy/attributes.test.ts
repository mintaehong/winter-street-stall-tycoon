import test from 'node:test';
import assert from 'node:assert/strict';
import {accumulate,credit,character,plans} from './attributes';
import {defaultStats} from '../../src/config/balance';
import {shiftDuration,newGame} from '../../src/engine/game';
import {growth} from './growth';
import {initialFame} from '../../src/engine/fame';

test('Q1 credit clips each piece before averaging',()=>{
  assert.deepEqual([79,80,85,89,90,95,99].map(credit),[0,0,1/3,.6,2/3,1,1]);
});
test('Q1 excludes short days and carries fractional points exactly',()=>{
  assert.deepEqual(accumulate(.7,14,14),{point:0,carry:.7});
  let carry=0,paid=0;
  for(let i=0;i<30;i++){
    const next=accumulate(carry,10,15);
    carry=next.carry;paid+=next.point;
  }
  assert.equal(paid,20);
  assert.ok(carry<1e-9);
});
test('F2 ceiling consumes the integer even when service fills the cap',()=>{
  const {point,carry}=accumulate(.5,15,30);
  const d={visits:20,buyers:20,made:30,failed:0,best:0,sold:30,soldBest:0,qualityPoint:point};
  const {change}=growth('F2',initialFame(1),1,d,0);
  assert.equal(change.quality,1);
  assert.equal(change.gain,6);
  assert.equal(carry,0);
  assert.equal(accumulate(carry,12,15).point,0);
});
test('virtual points change schedule without weakening actual character validation',()=>{
  assert.equal(newGame({owner:'x',shop:'x',stats:plans.growth45!}),null);
  assert.throws(()=>character({...defaultStats,looks:11}));
  assert.equal(character(plans.capital35!).cash,225200);
  assert.equal(shiftDuration(character(plans.growth40!).schedule),480000);
  assert.equal(character(plans.skill4!).cash,character(defaultStats).cash);
});
