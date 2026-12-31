import { recipeIds, recipes, isRoast } from '../config/progression';
import { balance } from '../config/balance';
import { h1, staffEnabled, staffPeriod } from '../config/staff';
import { stallAt } from '../config/stalls';
import type { Employee, Shift, Save, Schedule, Worker } from '../types/game';
import { freePortions, materialsFor, recipeState } from './progression';

export function shiftDuration({ open, close }: Schedule) {
  const { clock } = balance;
  return (close - open) * 60 * clock.realMs / clock.gameMinutes;
}

export function fitShift(schedule: Schedule, employee: Employee): Employee {
  const shiftOpen = Math.max(schedule.open, employee.shiftOpen ?? schedule.open);
  const shiftClose = Math.min(schedule.close, employee.shiftClose ?? schedule.close);
  if (shiftClose - shiftOpen < 1) return { ...employee, shiftOpen: schedule.open, shiftClose: schedule.close, off: true };
  return { ...employee, shiftOpen, shiftClose };
}

export function attendance(w: Worker, elapsed: number) {
  if (w.off) return '당일 미근무';
  if (elapsed < (w.startMs ?? 0)) return '출근 전';
  if (elapsed >= (w.endMs ?? Infinity)) return '퇴근';
  return '근무 중';
}

export function ownsSlot(w: Worker, elapsed: number, index: number, empty: boolean) {
  return attendance(w, elapsed) === '근무 중' && (empty || w.events.some(event => event.index === index));
}

export function wage(save: Save, employee?: Employee) {
  const fitted = employee && fitShift(save.schedule, employee);
  if (fitted?.off) return 0;
  return Math.round(shiftDuration({open: fitted?.shiftOpen ?? save.schedule.open, close: fitted?.shiftClose ?? save.schedule.close}) / h1.duration * h1.wage);
}

export function staffLimit(save: Save) {
  return staffEnabled ? Math.min(3, stallAt(save.stallLevel).maxEmployees, save.equipment.length - 1) : 0;
}

// Only opening snapshots use clipped hours. Keep the preferred range across edits and reloads.
export function storedShift(schedule: Schedule, e: Employee): Employee {
  const { outsideHours, ...preferred } = e;
  const saved = { ...preferred, shiftOpen: e.shiftOpen ?? schedule.open, shiftClose: e.shiftClose ?? schedule.close };
  // Re-evaluate automatic absences without cancelling a manually selected day off.
  if (outsideHours) saved.off = false;
  if (!saved.off && fitShift(schedule, saved).off) return { ...saved, off: true, outsideHours: true };
  return saved;
}

export function assignedMenus(e: Employee) {
  return e.secondMenu === undefined ? [e.menu] : [e.menu, e.secondMenu];
}

export function menuLabel(menus: Employee['menu'][]) {
  const [first, second] = menus;
  if (!first) return '미배정';
  return second ? recipes[first].short + ' · ' + recipes[second].name : recipes[first].name;
}

export function availableMenus(save: Save, equipmentId: string) {
  const { active, unlocked } = recipeState(save);
  const food = save.equipment.find(item => item.id === equipmentId)?.foodId;
  return active.filter(id => unlocked.includes(id) && recipes[id].product === food);
}

export function staffDemand(shift: Shift, menus: Employee['menu'][]) {
  let orders = 0, missing = false;
  for (const id of menus) {
    const demand = shift.customers.reduce((n, c) => n + (c.items[id] ?? 0), 0);
    orders += demand;
    const cooking = shift.slots.reduce((n, s) => n + (s.batch?.filter(unit => unit.flavor === id).length ??
      Number('flavor' in s && s.flavor === id)), 0);
    if (demand <= cooking + (shift.food[id]?.length ?? 0)) continue;
    if (materialsFor([id]).every(key => freePortions(shift, key) > 0)) return { menu: id, orders, missing: false };
    missing = true;
  }
  return { orders, missing };
}

export function validShiftHours(e: Employee) {
  return (e.name === undefined || typeof e.name === 'string') &&
    (e.secondMenu === undefined || (!isRoast(e.menu) && e.secondMenu !== e.menu && recipeIds.includes(e.secondMenu) && recipes[e.secondMenu].product === recipes[e.menu]?.product)) &&
    (e.outsideHours === undefined || typeof e.outsideHours === 'boolean') &&
    [e.shiftOpen, e.shiftClose].every(hour => hour === undefined || Number.isSafeInteger(hour)) &&
    (e.off === undefined || typeof e.off === 'boolean');
}

export function assignStaff(save: Save, team: Employee[]): Save {
  if (!staffEnabled || save.phase !== 'prep' || team.length > staffLimit(save) ||
      new Set(team.map(e => e.equipmentId)).size !== team.length ||
      team.some(e => !validShiftHours(e) || !save.equipment.some(item => item.id === e.equipmentId && item.foodId === recipes[e.menu]?.product) ||
        (!assignedMenus(e).every(id => availableMenus(save, e.equipmentId).includes(id)) &&
          !save.employees?.some(old => old.menu === e.menu && old.secondMenu === e.secondMenu && old.equipmentId === e.equipmentId)))) return save;
  return { ...save, employees: team.map(e => storedShift(save.schedule, e)) };
}

export function openStaff(save: Save): Worker[] {
  if (!staffEnabled) return [];
  const team = save.employees ?? [];
  return team.map((employee, index) => {
    const e = fitShift(save.schedule, employee);
    const offset = (close: number) => shiftDuration({ open: save.schedule.open, close });
    const startMs = offset(e.shiftOpen!);
    return { ...e, pay: wage(save, e), startMs, endMs: offset(e.shiftClose!),
      launch: startMs + Math.round(index * (isRoast(e.menu) ? balance.roast.staffPeriod : recipes[e.menu].product === "fish" ? staffPeriod : balance.flower.staffPeriod) / team.length),
      status: '제조 대기', events: [], made: 0, failed: 0 };
  });
}
