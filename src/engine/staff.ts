import { recipes } from '../config/progression';
import { balance } from '../config/balance';
import { h1, staffEnabled, staffPeriod } from '../config/staff';
import { stallAt } from '../config/stalls';
import type { Employee, Save, Schedule, Worker } from '../types/game';
import { recipeState } from './progression';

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
  return staffEnabled ? Math.min(stallAt(save.stallLevel).maxEmployees, save.equipment.length - 1) : 0;
}

export function validShiftHours(e: Employee) {
  return [e.shiftOpen, e.shiftClose].every(hour => hour === undefined || Number.isSafeInteger(hour)) &&
    (e.off === undefined || typeof e.off === 'boolean');
}

export function assignStaff(save: Save, team: Employee[]): Save {
  if (!staffEnabled || save.phase !== 'prep' || team.length > staffLimit(save) ||
      new Set(team.map(e => e.equipmentId)).size !== team.length ||
      team.some(e => !validShiftHours(e) || !save.equipment.some(item => item.id === e.equipmentId && item.foodId === recipes[e.menu]?.product) ||
        (!recipeState(save).active.includes(e.menu) &&
          !save.employees?.some(old => old.menu === e.menu && old.equipmentId === e.equipmentId)))) return save;
  return { ...save, employees: team.map(e => fitShift(save.schedule, e)) };
}

export function openStaff(save: Save): Worker[] {
  if (!staffEnabled) return [];
  const team = save.employees ?? [];
  return team.map((employee, index) => {
    const e = fitShift(save.schedule, employee);
    const offset = (close: number) => shiftDuration({ open: save.schedule.open, close });
    const startMs = offset(e.shiftOpen!);
    return { ...e, pay: wage(save, e), startMs, endMs: offset(e.shiftClose!),
      launch: startMs + Math.round(index * (recipes[e.menu].product === "fish" ? staffPeriod : balance.flower.staffPeriod) / team.length),
      status: '제조 대기', events: [], made: 0, failed: 0 };
  });
}
