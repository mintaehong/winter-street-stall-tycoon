import type {Scenario} from './scenarios';

const knots=[
  [1,900,.30,.15],[60,825,.25,.13],[120,750,.20,.10],
  [180,675,.15,.08],[240,600,.12,.06],[300,600,.12,.06]
] as const;

export function learning(p:Scenario,day:number):Scenario{
  if(day<1||day>300)throw Error('day');
  const right=knots.findIndex(k=>day<=k[0]);
  const a=knots[Math.max(0,right-1)]!,b=knots[right]!;
  const ratio=a===b?0:(day-a[0])/(b[0]-a[0]);
  const value=(i:1|2|3)=>a[i]+(b[i]-a[i])*ratio;
  return {...p,tapMs:value(1),early:value(2),slow:value(3)};
}

export function emergency(cash:number,due:number,used:boolean){
  const shortage=due-cash;
  return !used&&shortage>0&&shortage<=50000?shortage:0;
}

export function intermediate(p:Scenario,day:number,share:.25|.5):Scenario{
  const full=learning(p,day);
  const blend=(key:'tapMs'|'early'|'slow')=>p[key]+(full[key]-p[key])*share;
  return {...p,tapMs:blend('tapMs'),early:blend('early'),slow:blend('slow')};
}
