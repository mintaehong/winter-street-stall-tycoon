import {balance,defaultStats,statKeys} from '../../src/config/balance';
import {starter} from '../../src/config/equipment';
import {settle,storage} from '../../src/engine/game';
import {play,randomStream} from './engine-play';
import {configure} from './expansion';
import {handling} from './handling';
import {growth} from './growth';
import {contract} from './staff';
import {character} from './attributes';
import {scenarios} from './scenarios';

configure('C2S1');
const normal=scenarios.find(p=>p.name==='normal')!;
const controls=handling('P1A3L2',5);
const profiles:Record<string,typeof defaultStats>={normal:defaultStats};
for(const k of statKeys){
  if(k==='capital')continue;
  for(const v of k==='cooking'?[1,4,6,10]:[1,10])profiles[k+v]={...defaultStats,[k]:v};
}
const grace=process.argv[2];
if(grace==='wide')Object.assign(balance.fish,{graceMs:2300});
for(const [name,stats] of Object.entries(profiles)){
  if(grace&&name!=="cooking1")continue;
  const base=character(stats);
  for(const level of [1,5] as const){
    const n=level===1?1:6,score=level===1?0:600;
    const equipment=Array.from({length:n},(_,i)=>({...starter(),position:i+1,id:'m'+i}));
    const s={...base,cash:1e6,stallLevel:level,fame:{...base.fame,score,peak:score},equipment,
      ingredients:level===1?{batter:150,beans:100,cream:50}:{batter:350,beans:200,cream:150}};
    if(storage(s).remaining<0)throw Error('capacity');
    const team=contract(s,'H1',level===1?0:2);
    for(let i=grace?10:0;i<(grace?30:10);i++){
      const seed=400001+i+104729;
      const {shift,staff,qualitySum,creditSum,soldBest,counted,ops,stockTimeout,productionTimeout}=
        play(s,normal,n,randomStream(seed),randomStream(seed^0xfbca8266),controls,team,randomStream(seed^0x7437));
      const r=settle(s,shift).history.at(-1)!;
      const {sold,profit,visits,buyers}=r;
      const production=Object.values(r.production!);
      const made=production.reduce((a,b)=>a+b.made,0),best=production.reduce((a,b)=>a+b.best,0);
      const failed=r.wasteBreakdown!.burnt+r.wasteBreakdown!.poorQuality!;
      if(counted!==sold||made!==sold+r.wasteBreakdown!.unsold||qualitySum<80*sold)throw Error('production');
      const {gain,quality,sales,service}=growth('F2',s.fame,1,{sold,visits,buyers,made,failed,best,soldBest},0).change;
      console.log(JSON.stringify({name,grace,stats,level,seed,attempts:shift.arrivals.length,visits,buyers,sold,made,best,failed,
        qualitySum,creditSum,soldBest,gain,quality,sales,service,minutes:shift.duration/60000,profit:profit-team.wage,
        wage:team.wage,staffMade:staff?.staffMade??0,busy:ops.busy/shift.duration,late:ops.late,timed:ops.timed,
        stockTimeout,productionTimeout}));
    }
  }
}
