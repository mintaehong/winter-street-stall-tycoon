import { packSize, ingredientKeys } from '../config/balance';
import { bundleMaterials, type forecastShift } from '../engine/game';
import type { Save } from '../types/game';

export const gaugeRatio = (value: number, total: number) =>
  total > 0 ? Math.max(0, Math.min(1, value / total)) : 0;
export const tone = (value: number) => value > 0 ? 'profit' : value < 0 ? 'loss' : 'neutral';

export function forecastShortages(save: Save, forecast: ReturnType<typeof forecastShift>) {
  const needs = bundleMaterials(forecast.demandByFlavor);
  return ingredientKeys.flatMap(id => {
    const missing = (needs[id] ?? 0) - (save.ingredients[id] ?? 0);
    return missing > 0 ? [{ id, bags: Math.ceil(missing / packSize(id)) }] : [];
  });
}
