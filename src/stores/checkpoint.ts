import { syncDevelopment } from '../engine/selfDevelopment';
import { assignedMenus, storedShift, validShiftHours } from '../engine/staff';
import { beginEnergy, rates } from '../engine/energy';
import { balance, growthCaps, zeroGrowthCounts, statKeys, type Stats } from '../config/balance';
import { awardInitialLimits, normalizeInitialLimits } from '../engine/character';
import { restoreNews } from '../engine/news';
import { recipes, recipeIds } from '../config/progression';
import { staffEnabled } from '../config/staff';
import { grantRecipes, recipeState, pendingMastery } from '../engine/progression';
import { stages } from '../config/fame';
import { initialFame } from '../engine/fame';
import { completedDays, operatingYear, settlementPhase, totalOperatingDays } from '../engine/calendar';
import type { Save, Shift, TitleCollection } from '../types/game';

import { defaultFood } from '../config/foods';
import { checkFoodProgress } from '../engine/foods';
import { equipmentTypes, starter, slotLayout, usedSpace } from '../config/equipment';
import { legacyStalls, stallAt } from '../config/stalls';

type StoredGame = { schema: 3; save: Save | null; titles: TitleCollection; shift?: Shift };
type LegacyEnvelope = { schema: 2; save: Save | null; titles: TitleCollection };

type StoredStats = Stats & { diligence?: number };

function restoreStats(raw: StoredStats): Stats {
  return Object.fromEntries(statKeys.map(key =>
    [key, key === 'stamina' ? raw.stamina ?? raw.diligence : raw[key]]
  )) as Stats;
}

export function decodeGame(raw: string | null): StoredGame {
  if (raw === null) return { schema: 3, save: null, titles: {} };
  const parsed = JSON.parse(raw) as StoredGame | LegacyEnvelope | Save;
  const envelope = 'schema' in parsed
    ? parsed
    : { schema: 2 as const, save: parsed, titles: {} };
  if (envelope.schema !== 2 && envelope.schema !== 3) throw new Error('Unsupported save schema');
  let save = envelope.save;
  if (!save) return { schema: 3, save: null, titles: envelope.titles };
  if (save.version !== 1 || !Number.isSafeInteger(save.day) || save.day < 1 ||
      !['prep', 'settlement', 'yearComplete', 'runComplete'].includes(save.phase)) throw new Error('Invalid save');

  // Previous builds had no market moves. Initial location never implies a move.
  delete (save as Save & { legacyWordOfMouthEligible?: boolean }).legacyWordOfMouthEligible;
  save.character.stats = restoreStats(save.character.stats);
  save.growthLimits = { ...growthCaps };
  save.growthCounts ??= { ...zeroGrowthCounts };
  save.currentStats = restoreStats(save.currentStats);
  save.energy ??= { remaining: rates(save.currentStats.stamina).max, anchor: 0 };
  if (!Number.isFinite(save.energy.remaining) || save.energy.remaining < 0 || !Number.isFinite(save.energy.anchor))
    throw new Error('Invalid saved energy');
  if (save.career) save.career.initialStats = restoreStats(save.career.initialStats);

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
  const legacyInitialLimits = save.initialLimits === undefined;
  save.initialLimits = normalizeInitialLimits(save.initialLimits);
  if (legacyInitialLimits) save.initialLimitAwards ??= {};
  if (legacyInitialLimits && phase !== 'runComplete') {
    // Both growth paths were permanent, so the initial and current values identify a real cap hit.
    save = awardInitialLimits(save, save.career?.initialStats ?? save.character.stats);
  }
  const shift = envelope.schema === 3 && phase === 'prep' ? envelope.shift : undefined;
  if (!shift && save.schedule.close > 24) save.schedule = { ...save.schedule, close: 24 };
  if (shift && (!Number.isFinite(shift.elapsed) || !Number.isFinite(shift.duration) ||
      shift.elapsed < 0 || (shift.duration <= 0 && !(shift.duration === 0 && shift.energy?.remaining === 0)) || shift.elapsed > shift.duration ||
      !Number.isFinite(shift.cash) || !shift.stats || !shift.food || !shift.ingredients || !shift.ingredientLots ||
      !shift.orderOffersByType || !shift.returnVisits || !Array.isArray(shift.returnCandidates) ||
      !Array.isArray(shift.slots) || !Array.isArray(shift.customers) || !Array.isArray(shift.arrivals) ||
      !Number.isInteger(shift.nextArrivalIndex) || shift.nextArrivalIndex < 0 || shift.nextArrivalIndex > shift.arrivals.length)) {
    throw new Error('Invalid shift checkpoint');
  }
  const storedEquipment = save.equipment ?? [starter()];
  if (!Array.isArray(storedEquipment) || !storedEquipment.length || storedEquipment.some((item, i) =>
    item.position !== i + 1 || !item.id || !Object.prototype.hasOwnProperty.call(equipmentTypes, item.type) ||
    (item.foodId !== undefined && item.foodId !== equipmentTypes[item.type].foodId)) ||
    new Set(storedEquipment.map(item => item.id)).size !== storedEquipment.length ||
    usedSpace(storedEquipment) > stallAt(save.stallLevel ?? 1).maxCookingEquipment) throw new Error('Invalid installation');
  const equipment = storedEquipment.map(item => ({ ...item, foodId: equipmentTypes[item.type].foodId }));
  const team = save.employees ?? [];
  if (!Array.isArray(team) || team.length >= equipment.length ||
      team.length > stallAt(save.stallLevel ?? 1).maxEmployees ||
      new Set(team.map(e => e.equipmentId)).size !== team.length ||
      team.some(e => !validShiftHours(e) || !equipment.some(item => item.id === e.equipmentId && item.foodId === recipes[e.menu]?.product) || !recipeIds.includes(e.menu)))
    throw new Error('Invalid staff assignment');
  if (shift) {
    shift.energy ??= beginEnergy(save);
    const e = shift.energy;
    if (![e.start, e.remaining, e.recovered].every(n => Number.isFinite(n) && n >= 0) ||
        ![e.orders, e.madeActions].every(n => Number.isSafeInteger(n) && n >= 0) ||
        (e.rest && (shift.elapsed !== 0 || shift.openingWages !== 0))) throw new Error('Invalid shift energy');
    const workers = shift.workers ?? [];
    const scheduled = new Set<number>();
    if (!Array.isArray(workers) || (staffEnabled && workers.length !== (shift.energy.rest ? 0 : team.length)) ||
        (workers.length && (!Number.isSafeInteger(shift.openingWages) || shift.openingWages! < 0)) ||
        workers.some((w, i) => {
          if (!validShiftHours(w) || [w.startMs, w.endMs, w.pay].some(n => n !== undefined && (!Number.isSafeInteger(n) || n < 0)) ||
              w.equipmentId !== team[i]?.equipmentId || w.menu !== team[i]?.menu || w.secondMenu !== team[i]?.secondMenu ||
              !Number.isSafeInteger(w.launch) || w.launch < shift.elapsed ||
              ![w.failed, w.made].every(n => Number.isSafeInteger(n) && n >= 0)) return true;
          return w.events.some(({ index, at }) => {
            const slot = shift.slots[index];
            if (!slot || scheduled.has(index) || !Number.isFinite(at) || at <= shift.elapsed ||
                slot.equipmentId !== w.equipmentId || (slot.phase !== 'cook' && slot.phase !== 'flipped') ||
                !assignedMenus(w).includes(slot.flavor)) return true;
            scheduled.add(index);
            return false;
          });
        })) throw new Error('Invalid staff checkpoint');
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
      if ('drawer' in ids && ids.drawer && slot.phase !== 'empty') {
        const units = slot.batch;
        if ((slot.phase !== 'filled' && slot.phase !== 'flipped') || !Array.isArray(units) ||
            !units.length || units.length > balance.roast.capacity ||
            units.some(u => recipes[u.flavor]?.product !== 'roastedSweetPotato' || !Number.isSafeInteger(u.cost) || u.cost < 0) ||
            slot.flavor !== units[0]!.flavor || slot.cost !== units[0]!.cost ||
            (slot.phase === 'flipped' && (!Number.isFinite(slot.since) || slot.since < 0 || slot.since > shift.elapsed)))
          throw new Error('Invalid roasting drawer');
      } else if (slot.batch || slot.drawer && !('drawer' in ids)) throw new Error('Unexpected roasting batch');
      return { ...slot, ...ids };
    });
  }
  // Grant the new alternative from completed production, never replay a past settlement.
  if (!ended && pendingMastery({ ...save, equipment }).includes('creamCheese')) {
    const recipes = recipeState(save);
    save.recipes = grantRecipes(recipes, ['creamCheese']);
  }
  return {
    schema: 3, titles: envelope.titles,
    save: checkFoodProgress(syncDevelopment(restoreNews({ ...save, productId: save.productId ?? defaultFood, employees: team.map(e => storedShift(save.schedule, e)), fame, equipment, day, year: operatingYear(day), phase,
      stallLevel: save.stallLevel ?? 1, expansions: save.expansions ?? [],
      survivedDays: save.survivedDays ?? completedDays({ ...save, day, phase }) - Number(bankrupt),
      ...(phase === 'runComplete' ? { endReason: bankrupt ? 'bankrupt' : 'survived' } : {}),
      ...(bankrupt ? { bankruptcyDay: save.bankruptcyDay ?? day } : {}) })), shift),
    ...(shift ? { shift } : {}),
  };
}

export const encodeGame = (save: Save, titles: TitleCollection, shift?: Shift) =>
  JSON.stringify({ schema: 3, save, titles, ...(shift && save.phase === 'prep' ? { shift } : {}) } satisfies StoredGame);
