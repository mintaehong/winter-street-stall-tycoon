import { balance } from '../../src/config/balance';
import { cookTiming } from '../../src/engine/game';
const original=structuredClone(balance.customer);
const side=balance.fish.sideMs;
export function handling(code:string,skill:number){
  const value=(k:string)=>Number(code.match(new RegExp(k+'([0-9])'))?.[1]??0);
  const factor=10+value('P');
  const c=balance.customer;
  Object.assign(c,{patienceMs:original.patienceMs*factor/10,personalityPatienceMs:original.personalityPatienceMs*factor/10});
  c.types.forEach((t,i)=>Object.assign(t,{patience:original.types[i]!.patience*factor/10}));
  Object.assign(balance.fish,{sideMs:side});
  const base=cookTiming(skill).ready;
  Object.assign(balance.fish,{sideMs:side-base*value('M')/10});
  return {batch:value('A'),delay:value('D'),limit:value('L')||6};
}
