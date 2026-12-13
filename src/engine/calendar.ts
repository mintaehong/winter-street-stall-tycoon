import { balance } from '../config/balance';
import type { Save } from '../types/game';

const { years, daysPerYear } = balance.run;
export const totalOperatingDays = years * daysPerYear;
export const operatingYear = (day: number) => 1 + Math.floor((day - 1) / daysPerYear);
export const winterDay = (day: number) => 1 + (day - 1) % daysPerYear;
export const settlementPhase = (day: number): Save['phase'] =>
  day >= totalOperatingDays ? 'runComplete' : winterDay(day) === daysPerYear ? 'yearComplete' : 'settlement';
export const completedDays = (save: Save) => save.phase === 'prep' ? save.day - 1 : save.day;
export const winterDate = (day: number) => operatingYear(day) + '년 차 · 겨울 ' + winterDay(day) + '일';

export function durationLabel(ms: number) {
  const seconds = Math.round(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return [minutes ? minutes + '분' : '', seconds % 60 || !minutes ? seconds % 60 + '초' : ''].filter(Boolean).join(' ');
}
