import { stageAt, type Fame } from '../../src/engine/fame';

export type Counts={visits:number;buyers:number;made:number;best:number;failed:number;sold:number;soldBest:number;qualityPoint?:number};
export function limits(start:number, positive:number, negative:number, cap:number) {
  const gain=Math.min(cap,positive), loss=Math.min(5,negative);
  const score=Math.max(0,Math.min(1000,start+gain-loss));
  return {gain,loss,score,delta:score-start};
}

export function growth(rule:string,state:Fame,day:number,d:Counts,lastDay:number) {
  if(day<=lastDay) throw Error('duplicate settlement');
  if(!['F1','F2','F0','F0Q'].includes(rule)) throw Error(rule);
  const old=rule==='F0Q'||rule==='F0', relaxed=rule==='F2';
  const {visits,buyers,made,failed,sold,soldBest}=d;
  const rate=visits?buyers/visits:0;
  const eligible=rule==='F0'||(buyers>0 && sold>0);
  const sales=eligible?Math.min(old?6:relaxed?4:3,Math.floor(buyers/(old?3:relaxed?4:5))):0;
  const service=visits<(old?5:10)?0:rate<(relaxed?.4:.5)?(old?-3:-2):
    !eligible?0:rate>=(old?.9:.95)?2:!old&&rate>=(relaxed?.8:.85)?1:0;
  const quality=rule==='F0'?(made>=5&&d.best/made>=.8?2:0):d.qualityPoint??(eligible&&sold>=(old?5:15)&&soldBest/sold>=.8?(old?2:1):0);
  const failure=made+failed>=(old?5:10)&&failed/(made+failed)>=.3?(old?-2:-1):0;
  const start=state.score;
  const result=limits(start,sales+Math.max(0,service)+quality,Math.max(0,-service)-failure,old?10:6);
  const {score}=result;
  const reached={...state.reached};
  const threshold=stageAt(score).min;
  if(start<threshold) reached[threshold]??=day;
  return {state:{score,peak:Math.max(state.peak,score),reached},
    change:{start,sales,service,quality,failure,...result}};
}
