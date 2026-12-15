import {stalls} from '../../src/config/stalls';
import {starter} from '../../src/config/equipment';
import {newGame,settle,storage} from '../../src/engine/game';
import {play,randomStream} from './engine-play';
import {scenarios} from './scenarios';
import {configure} from './expansion';
import {handling} from './handling';
import {contract} from './staff';

configure('C2S1');
const p=scenarios.find(x=>x.name==='normal')!;
const base=newGame({owner:'분석',shop:'분석',stats:p.stats})!;
const controls=handling('P1A3L2',p.stats.cooking);
for(const {level,maxCookingEquipment:n} of stalls.slice(2)){
  const equipment=Array.from({length:n},(_,i)=>({...starter(),position:i+1,id:'m'+i}));
  const s={...base,cash:1e6,stallLevel:level,fame:{...base.fame,score:600,peak:600},equipment,
    ingredients:{batter:350,beans:200,cream:150}};
  if(storage(s).remaining<0)throw Error('capacity');
  for(const grade of ['H0','H1','H2'] as const){
    if(grade==='H0'&&level!==4)continue;
    const team=grade==='H0'?undefined:contract(s,grade,level-2);
    for(let i=0;i<20;i++){
      const seed=100001+i+104729;
      const {shift,staff,utilization,stockTimeout,productionTimeout,serviceTimeout,counted}=
        play(s,p,n,randomStream(seed),randomStream(seed^0xfbca8266),controls,team,randomStream(seed^0x7437));
      const r=settle(s,shift).history.at(-1)!;
      const {sold,revenue,profit,operatingProfit:operating,visits,buyers}=r;
      const made=Object.values(r.production!).reduce((a,b)=>a+b.made,0);
      if(counted!==sold||made!==sold+r.wasteBreakdown!.unsold||350-shift.ingredients.batter!==sold+r.waste)throw Error('inventory');
      console.log(JSON.stringify({grade,level,i,...staff,sold,made,revenue,profit:profit-(team?.wage??0),operating,
        visits,buyers,attempts:shift.arrivals.length,utilization,stockTimeout,productionTimeout,serviceTimeout,machines:n}));
    }
  }
}
