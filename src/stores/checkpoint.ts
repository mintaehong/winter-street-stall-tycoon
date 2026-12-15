import { recipeState, pendingMastery } from '../engine/progression';
import { stages } from '../config/fame';
import { initialFame } from '../engine/fame';
import { completedDays, operatingYear, settlementPhase, totalOperatingDays } from '../engine/calendar';
import type { Save, Shift, TitleCollection } from '../types/game';

import { starter, slotLayout } from '../config/equipment';
import { legacyStalls, stallAt } from '../config/stalls';

type StoredGame = { schema: 3; save: Save | null; titles: TitleCollection; shift?: Shift };
type LegacyEnvelope = { schema: 2; save: Save | null; titles: TitleCollection };

export function decodeGame(raw: string | null): StoredGame {
  if (raw === null) return { schema: 3, save: null, titles: {} };
  const parsed = JSON.parse(raw) as StoredGame | LegacyEnvelope | Save;
  const envelope = 'schema' in parsed
    ? parsed
    : { schema: 2 as const, save: parsed, titles: {} };
  if (envelope.schema !== 2 && envelope.schema !== 3) throw new Error('Unsupported save schema');
  const save = envelope.save;
  if (!save) return { schema: 3, save: null, titles: envelope.titles };
  if (save.version !== 1 || !Number.isSafeInteger(save.day) || save.day < 1 ||
      !['prep', 'settlement', 'yearComplete', 'runComplete'].includes(save.phase)) throw new Error('Invalid save');

  const day = Math.min(save.day, totalOperatingDays);
  const fame = save.fame ?? initialFame(day);
  fame.qualityCarry ??= 0;
  if (!Number.isFinite(fame.qualityCarry) || fame.qualityCarry < 0 || fame.qualityCarry >= 1)
    throw new Error('Invalid fame carry');
  const validScore = (n: number) => Number.isInteger(n) && n >= 0 && n <= stages.at(-1)!.min;
  if (!validScore(fame.score) || !validScore(fame.peak) || fame.peak < fame.score || !fame.reached)
    throw new Error('Invalid fame');
  const bankrupt = save.endReason === 'bankrupt' || save.history.at(-1)?.bankrupt === true;
  // A persisted close takes precedence over a stale prep phase and its shift.
  const settled = save.history.some(row => row.day === day);
  const ended = bankrupt || save.endReason === 'survived' || save.day > day || save.phase === 'runComplete';
  const phase = ended ? 'runComplete' : save.phase === 'prep' && !settled ? 'prep' : settlementPhase(day);
  const shift = envelope.schema === 3 && phase === 'prep' ? envelope.shift : undefined;
  if (shift && (!Number.isFinite(shift.elapsed) || !Number.isFinite(shift.duration) ||
      shift.elapsed < 0 || shift.duration <= 0 || shift.elapsed > shift.duration ||
      !Number.isFinite(shift.cash) || !shift.stats || !shift.food || !shift.ingredients || !shift.ingredientLots ||
      !shift.orderOffersByType || !shift.returnVisits || !Array.isArray(shift.returnCandidates) ||
      !Array.isArray(shift.slots) || !Array.isArray(shift.customers) || !Array.isArray(shift.arrivals) ||
      !Number.isInteger(shift.nextArrivalIndex) || shift.nextArrivalIndex < 0 || shift.nextArrivalIndex > shift.arrivals.length)) {
    throw new Error('Invalid shift checkpoint');
  }
  const equipment = save.equipment ?? [starter()];
  if (!Array.isArray(equipment) || !equipment.length || equipment.length > stallAt(save.stallLevel ?? 1).maxCookingEquipment ||
      equipment.some((item, i) => item.position !== i + 1 || !item.id) ||
      new Set(equipment.map(item => item.id)).size !== equipment.length) throw new Error('Invalid installation');
  if (shift) {
    shift.stats.qualityCount ??= 0;
    shift.stats.qualitySum ??= 0;
    const { qualityCount, qualitySum, sold } = shift.stats;
    if (!Number.isSafeInteger(qualityCount) || qualityCount < 0 || qualityCount > sold ||
        !Number.isFinite(qualitySum) || qualitySum < 0 || qualitySum > qualityCount)
      throw new Error('Invalid sold quality');
    shift.openingUpkeep ??= legacyStalls[(save.stallLevel ?? 1) - 1]!.upkeep;
    if (!Number.isSafeInteger(shift.openingUpkeep) || shift.openingUpkeep < 0)
      throw new Error('Invalid opening upkeep');
    shift.influx ??= { day, score: fame.score, size: 1, fame: 1, multiplier: 1 };
    if (shift.influx.day !== day || shift.influx.score !== fame.score ||
        ![shift.influx.size, shift.influx.fame, shift.influx.multiplier].every(n => Number.isFinite(n) && n > 0))
      throw new Error('Invalid opening demand');
    const layout = slotLayout(equipment);
    if (shift.slots.length !== layout.length) throw new Error('Invalid slot count');
    shift.slots = shift.slots.map((slot, i) => {
      const ids = layout[i]!;
      if ((slot.slotId && slot.slotId !== ids.slotId) || (slot.equipmentId && slot.equipmentId !== ids.equipmentId))
        throw new Error('Invalid slot identity');
      return { ...slot, ...ids };
    });
  }
  // Grant the new alternative from completed production, never replay a past settlement.
  if (!ended && pendingMastery(save).includes('creamCheese')) {
    const recipes = recipeState(save);
    save.recipes = { ...recipes, unlocked: [...recipes.unlocked, 'creamCheese'] };
  }
  return {
    schema: 3, titles: envelope.titles,
    save: { ...save, fame, equipment, day, year: operatingYear(day), phase,
      stallLevel: save.stallLevel ?? 1, expansions: save.expansions ?? [],
      survivedDays: save.survivedDays ?? completedDays({ ...save, day, phase }) - Number(bankrupt),
      ...(phase === 'runComplete' ? { endReason: bankrupt ? 'bankrupt' : 'survived' } : {}),
      ...(bankrupt ? { bankruptcyDay: save.bankruptcyDay ?? day } : {}) },
    ...(shift ? { shift } : {}),
  };
}

export const encodeGame = (save: Save, titles: TitleCollection, shift?: Shift) =>
  JSON.stringify({ schema: 3, save, titles, ...(shift && save.phase === 'prep' ? { shift } : {}) } satisfies StoredGame);
