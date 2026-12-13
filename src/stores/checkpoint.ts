import { completedDays, operatingYear, settlementPhase, totalOperatingDays } from '../engine/calendar';
import type { Save, Shift, TitleCollection } from '../types/game';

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
  const bankrupt = save.endReason === 'bankrupt' || save.history.at(-1)?.bankrupt === true;
  const phase = bankrupt || save.day > day || save.phase === 'runComplete' ? 'runComplete' : save.phase === 'prep' ? 'prep' : settlementPhase(day);
  const shift = envelope.schema === 3 && phase === 'prep' ? envelope.shift : undefined;
  if (shift && (!Number.isFinite(shift.elapsed) || !Number.isFinite(shift.duration) ||
      shift.elapsed < 0 || shift.duration <= 0 || shift.elapsed > shift.duration ||
      !Number.isFinite(shift.cash) || !shift.stats || !shift.food || !shift.ingredients || !shift.ingredientLots ||
      !shift.orderOffersByType || !shift.returnVisits || !Array.isArray(shift.returnCandidates) ||
      !Array.isArray(shift.slots) || !Array.isArray(shift.customers) || !Array.isArray(shift.arrivals) ||
      !Number.isInteger(shift.nextArrivalIndex) || shift.nextArrivalIndex < 0 || shift.nextArrivalIndex > shift.arrivals.length)) {
    throw new Error('Invalid shift checkpoint');
  }
  return {
    schema: 3, titles: envelope.titles,
    save: { ...save, day, year: operatingYear(day), phase,
      survivedDays: save.survivedDays ?? completedDays({ ...save, day, phase }) - Number(bankrupt),
      ...(phase === 'runComplete' ? { endReason: bankrupt ? 'bankrupt' : 'survived' } : {}),
      ...(bankrupt ? { bankruptcyDay: save.bankruptcyDay ?? day } : {}) },
    ...(shift ? { shift } : {}),
  };
}

export const encodeGame = (save: Save, titles: TitleCollection, shift?: Shift) =>
  JSON.stringify({ schema: 3, save, titles, ...(shift && save.phase === 'prep' ? { shift } : {}) } satisfies StoredGame);
