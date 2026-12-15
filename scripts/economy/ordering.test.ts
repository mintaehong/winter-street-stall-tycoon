import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultStats } from '../../src/config/balance';
import { newGame, storage, ingredientOrderCost } from '../../src/engine/game';
import { configure } from './expansion';
import { ids, purchase, targets } from './ordering';
import { scenarios } from './scenarios';

const start = newGame({owner:'test', shop:'test', stats:defaultStats})!;
const empty = {...start, ingredients:{batter:0, beans:0, cream:0}};
const wanted = {batter:4, beans:2, cream:2};

test('cash constraint still allows a complete batch without an expense reserve', () => {
  const s = {...empty,cash:10000};
  const r = purchase(s,{batter:2,beans:1,cream:1});
  assert.ok(r.cash && !r.space && !r.rejected);
  assert.deepEqual(r.order,{batter:1,beans:1,cream:0});
  assert.equal(r.save.cash,0);
});

test('capacity reduction leaves usable ingredients and honors the exact boundary', () => {
  const current = purchase(empty,wanted);
  assert.deepEqual(current.order,{batter:3,beans:2,cream:2});
  assert.equal(storage(purchase(empty,{batter:3,beans:2,cream:3}).save).remaining,0);
  configure('C0S0');
  const r = purchase(empty,wanted);
  assert.ok(r.space && !r.cash && !r.rejected);
  assert.deepEqual(r.order,{batter:2,beans:2,cream:1});
  const exact = {batter:2,beans:2,cream:2};
  assert.equal(storage(purchase(empty,exact).save).remaining,0);
  configure('C2S1');
});

test('no valid pack and no need are separate from rejection', () => {
  const s = {...empty,cash:4999};
  const r = purchase(s,wanted);
  assert.ok(r.impossible && !r.rejected && r.save===s);
  assert.equal(purchase(s,empty.ingredients).impossible,false);
});

test('available stock and market prices determine affordable complements', () => {
  const s = {...empty,ingredients:{...empty.ingredients,batter:50},cash:4800,marketPrices:{cream:96}};
  const r = purchase(s,{batter:0,beans:1,cream:1});
  assert.equal(r.order.cream,1);
  assert.equal(r.save.cash,0);
});

test('profile forecasts use past mix and leave the save unchanged', () => {
  const p = scenarios.find(v=>v.name==='normal')!;
  const past = {batter:80,beans:80,cream:0,sold:70,made:75,requested:100,requestedBeans:100};
  const a = targets(empty,p,Array(7).fill(past));
  const b = targets(empty,p,Array(7).fill({...past,beans:0,cream:80,requestedBeans:0}));
  assert.ok(a.beans>b.beans && a.cream<b.cream);
  for(const cash of [0,4999,5000,10000,20000,100000]) {
    const s = {...start,cash};
    const r = purchase(s,targets(s,p,[]));
    assert.ok(storage(r.save).remaining>=0 && !r.rejected);
    assert.equal(r.save.cash,cash-ingredientOrderCost(s,r.order));
    for(const id of ids) assert.ok(Number.isInteger(r.order[id]) && r.order[id]>=0);
  }
});
