import { balance, energyRules as rule } from '../config/balance';
import type { Save, Shift } from '../types/game';

export const hourMs = balance.clock.realMs * 60 / balance.clock.gameMinutes;
export function rates(n: number) {
  const d = Math.min(20, Math.max(1, n)) - 5;
  return { max: rule.capacity + rule.capacityStep * d, hourly: rule.hourly - rule.hourlyStep * d,
    recovery: rule.recovery + rule.recoveryStep * d };
}

export function hourlyCost(save: Save, stamina = save.currentStats.stamina) {
  return rates(stamina).hourly * (save.equippedTitle === 'noSleep' ? 0.95 : 1);
}

export function preview(save: Save, open = save.schedule.open, close = save.schedule.close) {
  const { max, recovery } = rates(save.currentStats.stamina);
  const current = save.energy?.remaining ?? max;
  // Last settlement's timestamp, relative to today's midnight. May be positive after overnight service.
  const anchor = save.energy?.anchor ?? 0;
  const at = (time: number) => Math.min(max, current + Math.max(0, time - anchor) * recovery);
  const start = at(open);
  const hours = Math.max(0, close - open);
  const hourly = hourlyCost(save);
  const cost = hours * hourly;
  const minimum = hourly * rule.minimumHours;
  const blocked = open < anchor || start < minimum;
  const possibleHours = blocked ? 0 : Math.min(hours, start / hourly);
  const end = Math.max(0, start - possibleHours * hourly);
  const nextRecovery = Math.min(max - end, (24 - possibleHours) * recovery);
  return { max, current, start, cost, end, possibleHours, nextRecovery, recovered: start - current,
    blocked, forced: anchor > rule.latest || at(rule.latest) < minimum };
}

export function beginEnergy(save: Save, rest = false): Energy {
  const p = preview(save, rest ? rule.day : save.schedule.open);
  return { start: rest ? p.current : p.start, remaining: p.start, recovered: p.recovered,
    madeActions: 0, orders: 0, ...(rest ? { rest: p.forced ? 'forced' : 'voluntary' } : {}) };
}
export type Energy = {
  start: number; remaining: number; recovered: number; madeActions: number; orders: number;
  rest?: 'forced' | 'voluntary';
};
export function spend(shift: Shift, action: 'manufacture' | 'service' | number): Shift {
  const e = shift.energy;
  if (!e || e.rest) return shift;
  if (action === 'manufacture') return { ...shift, energy: { ...e, madeActions: e.madeActions + 1 } };
  if (action === 'service') return { ...shift, energy: { ...e, orders: e.orders + 1 } };
  const remaining = e.remaining - action > 1e-8 ? e.remaining - action : 0;
  return { ...shift, duration: remaining ? shift.duration : shift.elapsed, energy: { ...e, remaining } };
}

export function energyRecord(save: Save, shift: Shift) {
  const e = shift.energy ?? beginEnergy(save);
  const open = save.schedule.open;
  const hours = shift.elapsed / hourMs;
  return { ...e, open: e.rest ? null : open, close: e.rest ? null : open + hours, hours,
    spent: e.rest ? 0 : e.start - e.remaining,
    status: e.rest ? (e.rest === 'forced' ? '강제 휴무' : '자발적 휴무') :
      e.remaining === 0 ? '체력 소진 강제 마감' : '정상 마감' };
}
