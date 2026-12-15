import test from 'node:test';
import assert from 'node:assert/strict';
import { cookTiming, operatePair, operateSlot, settle, startShift } from '../../src/engine/game';
import { dailyExpenses } from '../../src/engine/economy';
import { character, accumulate } from './attributes';
import { play, randomStream } from './engine-play';
import { scenarios } from './scenarios';
import { growth } from './growth';

test('representative BAL seeds match runtime F2 and per-sale Q1', () => {
  const scenario = scenarios[1]!;
  const save = character(scenario.stats);
  save.fame.qualityCarry = .75;
  let paid = 0;
  for (const seed of [204730,204731,204732]) {
    const { shift, counted, creditSum, soldBest } = play(save,scenario,1,randomStream(seed),randomStream(seed^0xfbca8266));
    const end = settle(save,shift);
    const r = end.history.at(-1)!;
    assert.equal(r.sold,counted);
    assert.equal(r.qualityCount,counted);
    assert.ok(Math.abs(r.qualitySum!-creditSum)<1e-10);
    const {point,carry} = accumulate(.75,creditSum,counted);
    paid += point;
    const made = Object.values(r.production!).reduce((n,v)=>n+v.made,0);
    const failed = r.wasteBreakdown!.burnt+r.wasteBreakdown!.poorQuality!;
    const ref = growth('F2',save.fame,1,{visits:r.visits,buyers:r.buyers,sold:r.sold,
      made,failed,best:0,soldBest,qualityPoint:point},0);
    const {qualityCarry,...change} = r.fame!;
    assert.deepEqual(change,ref.change);
    assert.ok(Math.abs(qualityCarry!-carry)<1e-10);
    assert.equal(end.cash,save.cash+r.revenue-dailyExpenses(save).total);
    console.log({seed,sold:r.sold,score:change.score,point,carry});
  }
  assert.ok(paid>0);
});

test('two simultaneous pieces match ten single actions at equal timing', () => {
  const save = character(scenarios[1]!.stats);
  const start = startShift(save,randomStream(204730));
  const {ready} = cookTiming(save.currentStats.cooking);
  const run = (paired: boolean) => {
    let shift = start;
    for (const ingredient of ['batter','beans','batter','batter','batter'] as const) {
      const phase = shift.slots[0]!.phase;
      if (phase==='cook'||phase==='flipped') shift = {...shift,elapsed:shift.elapsed+ready};
      shift = paired && phase!=='flipped'
        ? operatePair(save,shift,[shift.slots[0]!,shift.slots[3]!],ingredient).shift
        : operateSlot(save,operateSlot(save,shift,0,ingredient),3,ingredient);
    }
    return shift;
  };
  const pair = run(true);
  assert.deepEqual(pair,run(false));
  assert.equal(pair.cash,start.cash);
  assert.equal(pair.food.beans.length,2);
  assert.equal(pair.ingredients.batter,start.ingredients.batter-2);
  assert.equal(pair.ingredients.beans,start.ingredients.beans-2);
});
