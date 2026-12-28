import { useMemo } from 'react';
import { forecastShift } from '../engine/game';
import type { Save } from '../types/game';

export function useDayDemand(save: Save, dayStart: number, dayEnd: number) {
  return useMemo(() => {
    const day = forecastShift({ ...save, schedule: { ...save.schedule, restToday: false, open: dayStart, close: dayEnd } });
    return day.periods.map(p => ({ ...p, perHour: p.count / (p.to - p.from) }));
  }, [save, dayStart, dayEnd]);
}
