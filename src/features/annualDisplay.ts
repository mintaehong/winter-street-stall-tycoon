import { balance } from '../config/balance';
import type { report } from '../engine/report';
import type { Save } from '../types/game';

export type AnnualSummary = ReturnType<typeof report>;

export function annualDisplay(save: Save, year: number, r: AnnualSummary) {
  const start = (year - 1) * balance.run.daysPerYear;
  const absent = r.days > 0 && !save.history.some(row => row.day > start && row.day <= start + r.days);
  const cost = r.ingredients !== undefined && r.expired !== undefined && r.mandatory !== undefined
    ? r.ingredients + r.expired + r.mandatory : undefined;
  const products = r.products.filter(p => p.sold !== undefined && p.sold > 0);
  // Legacy rows may have a total without a complete breakdown.
  const known = r.sold === 0 || (r.products.every(p => p.sold !== undefined)
    && products.reduce((sum, p) => sum + p.sold!, 0) === r.sold);
  const top = !known ? undefined : products.sort((a, b) => b.sold! - a.sold!).slice(0, 3);
  const partial = !absent && r.days > 0 && (!known || !r.tracked ||
    [r.visits, r.revenue, r.profit, cost].includes(undefined));
  return { absent, partial, top, cost };
}
