import {defaultStats,statKeys,type Stats} from '../../src/config/balance';
import {hours} from '../../src/engine/character';
import {newGame} from '../../src/engine/game';

export function character(stats:Stats){
  if(statKeys.some(k=>!Number.isInteger(stats[k])||stats[k]<1||stats[k]>10))throw Error('attribute range');
  const draft={owner:'분석',shop:'분석',stats};
  const valid=newGame(draft);
  if(valid)return valid;
  // Isolated controls and growth points bypass only the total constraint.
  const base=newGame({...draft,stats:defaultStats})!;
  return {...base,character:draft,currentStats:stats,career:{...base.career!,initialStats:stats},
    schedule:{...base.schedule,...hours(stats.diligence)},cash:base.cash+(stats.capital-5)*20000};
}
export const credit=(q:number)=>Math.min(1,Math.max(0,(q-80)/15));
export function accumulate(prior:number,sum:number,sold:number){
  const total=prior+(sold>=15?sum/sold:0);
  const point=Number(total>=1-1e-10);
  return {point,carry:Math.max(0,total-point)};
}

export const plans:Record<string,Stats>={
  capital35:{looks:4,capital:10,location:4,luck:4,personality:4,cooking:4,diligence:5},
  skill4:{...defaultStats,cooking:4},
  growth40:{...defaultStats,diligence:10},
  growth45:{...defaultStats,diligence:10,location:10}
};
