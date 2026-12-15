import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultStats } from '../../src/config/balance';
import { newGame, storage } from '../../src/engine/game';
import { stalls } from '../../src/config/stalls';
import { configure, decision } from './expansion';

const base=newGame({owner:'분석',shop:'분석',stats:defaultStats})!;
const day={profit:30000,operating:50000,sold:100,productionTimeout:10,overflow:10,
  stockTimeout:2,utilization:0.8,purchases:20000};
const history=Array(7).fill(day);
test('experiment changes only scale costs and capacity and restores C0S0',()=>{
  const original=stalls.map(s=>({...s}));
  configure('C2S1');
  assert.deepEqual(stalls.map(s=>storage({...base,stallLevel:s.level}).max),[24,36,54,72,108]);
  assert.deepEqual(stalls.map(s=>s.cost),[0,150000,250000,450000,700000]);
  assert.deepEqual(stalls.map(s=>s.upkeep),[5000,7000,9000,12000,16000]);
  configure('C1S2');
  assert.deepEqual(stalls.map(s=>storage({...base,stallLevel:s.level}).max),[30,40,55,70,90]);
  configure('C0S0');
  assert.deepEqual(stalls.map(s=>storage({...base,stallLevel:s.level}).max),[18,36,72,126,216]);
  assert.deepEqual(stalls.map(s=>s.cost),[0,250000,500000,850000,1300000]);
  configure('C2S1');
  assert.deepEqual(stalls,original);
});
test('demand requires seven days, investment recovery and reserve after both purchases',()=>{
  configure('C0S0');
  const s={...base,day:8,cash:458000};
  const plan=decision(s,history,'demand');
  assert.equal(plan.reserve,158000);
  assert.ok(plan.expand && plan.buy);
  assert.ok(!decision({...s,cash:s.cash-1},history,'demand').expand);
  assert.ok(!decision(s,history.slice(1),'demand').expand);
  assert.ok(!decision({...s,day:300},history,'demand').expand);
  assert.deepEqual(decision(s,[{...day,profit:-1e6},...history],'demand'),plan);
  assert.ok(!decision(s,Array(7).fill({...day,utilization:.2}),'needed').buy);
});
