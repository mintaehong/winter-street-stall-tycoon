import { stalls } from '../../src/config/stalls';
import { starter } from '../../src/config/equipment';
import { newGame, settle, storage } from '../../src/engine/game';
import { play, randomStream } from './engine-play';
import { scenarios } from './scenarios';
import { configure } from './expansion';
import { handling } from './handling';
import { growth } from './growth';

configure('C2S1');
const [, ,name,kind,combination]=process.argv;
const p=scenarios.find(x=>x.name===name)!;
const base=newGame({owner:'분석',shop:'분석',stats:p.stats})!;
for(const stall of stalls){
  const level=stall.level;
  if(level===4)continue;
  const [batter,beans,cream]=level===1?[150,100,50]:level===2?[240,150,100]:[350,200,150];
  for(const score of [0,300,600,1000]){
    for(let machines=1;machines<=stall.maxCookingEquipment;machines++){
      const equipment=Array.from({length:machines},(_,i)=>({...starter(),position:i+1,id:'m'+i}));
      const save={...base,cash:1e6,stallLevel:level,fame:{...base.fame,score,peak:score},equipment,
        ingredients:{batter:batter!,beans:beans!,cream:cream!}};
      if(storage(save).remaining<0)throw Error('capacity');
      const codes=kind!=='single'?[combination!]:['P0'];
      if(kind==='single'&&machines===stall.maxCookingEquipment&&[1,5].includes(level)&&[300,1000].includes(score)){
        codes.push('P1','P2','P3','D1','D2','A1','A2','A3');
        if(name==='normal')codes.push('T0','T1','T3','T4','T5','M1','M2');
      }
      for(const code of codes){
        const controls=handling(code,p.stats.cooking);
        const tapMs=code.startsWith('T')?[900,600,450,350,300,200][Number(code[1])]!:p.tapMs;
        const policy={...p,tapMs};
        const records=[];
        for(let i=0;i<100;i++){
          const seed=100001+i+104729;
          const {shift,ops,types,utilization,stockTimeout,productionTimeout,serviceTimeout,soldBest,counted}=
            play(save,policy,machines,randomStream(seed),randomStream(seed^0xfbca8266),controls);
          const r=settle(save,shift).history.at(-1)!;
          const w=r.wasteBreakdown!;
          const failed=w.burnt+w.poorQuality!;
          const made=Object.values(r.production!).reduce((n,v)=>n+v.made,0);
          if(counted!==r.sold||made!==r.sold+w.unsold||save.ingredients.batter-shift.ingredients.batter!==r.sold+r.waste)throw Error('counts');
          const {sold,visits,buyers}=r;
          const fame=growth('F2',save.fame,1,{sold,visits,buyers,made,failed,best:0,soldBest},0).change;
          records.push({...ops,...types,utilization,stockTimeout,productionTimeout,serviceTimeout,failed,made,sold,visits,buyers,
            fameGain:fame.gain,fameLoss:fame.loss,attempts:shift.arrivals.length,overflow:r.traffic!.overflow,closing:r.traffic!.closing,
            revenue:r.revenue,operating:r.operatingProfit,profit:r.profit,soldBest});
        }
        console.log(JSON.stringify({name,level,machines,score,code,records}));
      }
    }
  }
}
