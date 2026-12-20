import { balance } from '../config/balance';
import { h1, staffEnabled, staffPeriod } from '../config/staff';
import { stallAt } from '../config/stalls';
import type { Employee, Save, Schedule, Worker } from '../types/game';
import { recipeState } from './progression';

export function shiftDuration({ open, close }: Schedule) {
  const { clock } = balance;
  return (close - open) * 60 * clock.realMs / clock.gameMinutes;
}

export function wage(save: Save) {
  return Math.round(shiftDuration(save.schedule) / h1.duration * h1.wage);
}

export function staffLimit(save: Save) {
  return staffEnabled ? Math.min(stallAt(save.stallLevel).maxEmployees, save.equipment.length - 1) : 0;
}

export function assignStaff(save: Save, team: Employee[]): Save {
  if (!staffEnabled || save.phase !== 'prep' || team.length > staffLimit(save) ||
      new Set(team.map(e => e.equipmentId)).size !== team.length ||
      team.some(e => !save.equipment.some(item => item.id === e.equipmentId) ||
        (!recipeState(save).active.includes(e.menu) &&
          !save.employees?.some(old => old.menu === e.menu && old.equipmentId === e.equipmentId)))) return save;
  return { ...save, employees: team.map(e => ({ ...e })) };
}

export function openStaff(save: Save): Worker[] {
  if (!staffEnabled) return [];
  const team = save.employees ?? [];
  return team.map((e, i) => ({ ...e, launch: Math.round(i * staffPeriod / team.length),
    status: '제조 대기', events: [], made: 0, failed: 0 }));
}
