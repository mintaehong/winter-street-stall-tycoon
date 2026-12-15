import test from 'node:test';
import assert from 'node:assert/strict';
import { initialFame, stageAt } from '../../src/engine/fame';
import { growth, limits, type Counts } from './growth';
import { soldQuality } from './engine-play';

const base={visits:10,buyers:10,made:20,best:20,failed:0,sold:15,soldBest:15};
for(const rule of ['F1','F2']){
  const calc=(data:Partial<Counts>)=>growth(rule,initialFame(1),1,{...base,...data},0).change;
  test(rule+' excludes unsold and zero buyers',()=>{
    assert.equal(calc({sold:0,soldBest:0,buyers:0}).gain,0);
    assert.equal(calc({soldBest:0}).quality,0);
    assert.equal(calc({buyers:0}).gain,0);
    assert.equal(calc({visits:0,buyers:0,sold:0,soldBest:0}).service,0);
  });
  test(rule+' sold quantity and quality boundaries',()=>{
    assert.equal(calc({sold:14,soldBest:14}).quality,0);
    assert.equal(calc({soldBest:12}).quality,1);
    for(const best of [79,80])
      assert.equal(calc({made:100,best,sold:100,soldBest:best}).quality,+(best===80));
  });
  test(rule+' service thresholds and caps',()=>{
    assert.equal(calc({visits:9,buyers:9}).service,0);
    assert.equal(calc({visits:9,buyers:2}).service,0);
    assert.equal(calc({buyers:2}).service,-2);
    assert.equal(calc({buyers:4}).service,rule==='F1'?-2:0);
    assert.equal(calc({buyers:5}).service,0);
    assert.equal(calc({buyers:8}).service,rule==='F1'?0:1);
    assert.equal(calc({visits:20,buyers:17}).service,1);
    assert.equal(calc({visits:20,buyers:19}).service,2);
    const full=calc({visits:100,buyers:100,made:100,best:100,sold:100,soldBest:100});
    assert.equal(full.service,2);
    assert.equal(full.sales,rule==='F1'?3:4);
    assert.equal(full.gain,6);
  });
  test(rule+' failure counts and loss independent of positive cap',()=>{
    const failed={made:6,best:6,sold:6,soldBest:6,failed:3};
    assert.equal(calc(failed).failure,0);
    assert.equal(calc({...failed,made:7}).failure,-1);
    const change=calc({visits:20,buyers:20,failed:10,sold:20,soldBest:20});
    assert.deepEqual([change.gain,change.loss,change.delta],[6,1,5]);
  });
}
test('FIFO mixed quantities and unsold tails',()=>{
  assert.equal(soldQuality({beans:[90,89,100],cream:[92,95,90]},{beans:2,cream:2}),3);
});
test('score and daily bounds, duplicate day guard',()=>{
  assert.equal(limits(999,9,0,6).score,1000);
  assert.deepEqual(limits(1,0,10,6),{score:0,delta:-1,gain:0,loss:5});
  assert.throws(()=>growth('F1',initialFame(1),1,base,1),/duplicate/);
});
test('drop and return keep first date',()=>{
  const start={score:100,peak:100,reached:{0:1,100:19}};
  const low=growth('F1',start,20,{...base,buyers:0,sold:0,soldBest:0},19);
  assert.equal(stageAt(low.state.score).min,0);
  const high=growth('F1',low.state,21,base,20);
  assert.equal(stageAt(high.state.score).min,100);
  assert.equal(high.state.reached[100],19);
});
test('F0Q only changes the quality basis',()=>{
  const s=initialFame(1);
  const prev=growth('F0',s,1,base,0);
  assert.deepEqual(growth('F0Q',s,1,base,0),prev);
  const unsold={...base,buyers:0,sold:0,soldBest:0};
  assert.equal(growth('F0',s,1,unsold,0).change.quality,2);
  assert.equal(growth('F0Q',s,1,unsold,0).change.quality,0);
});
