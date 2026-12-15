import { stalls } from '../../src/config/stalls';
import { starter } from '../../src/config/equipment';
import { newGame, settle, storage } from '../../src/engine/game';
import { play, randomStream } from './engine-play';
import { scenarios } from './scenarios';
import { configure } from './expansion';

// Paired snapshots only. No stock or cash carries over to campaign runs.
configure(process.argv[2]!);
for(const p of scenarios.filter(x=>['normal','expert'].includes(x.name))){
  const base=newGame({owner:'분석',shop:'분석',stats:p.stats})!;
  for(const score of [0,100,300,600,1000]){
    for(const stall of stalls){
      const kinds=stall.level===2?['small','large']:stall.level===1?['small']:['large'];
      for(const kind of kinds){
        const ingredients=kind==='small'?{batter:150,beans:100,cream:50}:{batter:240,beans:150,cream:100};
        for(let machines=1;machines<=stall.maxCookingEquipment;machines++){
          const equipment=Array.from({length:machines},(_,i)=>({...starter(),position:i+1,id:'m'+i}));
          const save={...base,stallLevel:stall.level,fame:{...base.fame,score,peak:score},equipment,ingredients};
          if(storage(save).remaining<0) throw Error('capacity');
          for(let i=0;i<100;i++){
            const seed=100001+i+save.day*104729;
            const {shift,utilization,stockTimeout,productionTimeout}=play(save,p,machines,randomStream(seed),randomStream(seed^0xfbca8266));
            const r=settle(save,shift).history.at(-1)!;
            const w=r.wasteBreakdown!;
            const failed=w.burnt+w.poorQuality!;
            const made=Object.values(r.production!).reduce((n,v)=>n+v.made,0);
            console.log(JSON.stringify({profile:p.name,score,level:stall.level,kind,machines,i,
              sold:r.sold,profit:r.profit,operating:r.operatingProfit,failed,made,utilization,
              lost:r.lost,overflow:r.traffic!.overflow,stockTimeout,productionTimeout}));
          }
        }
      }
    }
  }
}
