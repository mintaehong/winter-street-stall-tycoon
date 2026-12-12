import { balance, type Ingredient } from '../../src/config/balance';
import { buyIngredientOrder, cookTiming, forecastShift, operateSlot, sell, startShift, tick } from '../../src/engine/game';
import type { IngredientOrder, Save, Shift, Slot } from '../../src/types/game';
import { type Scenario } from './scenarios';

const flavors = ['beans', 'cream'] as const;

const { fish } = balance;

export function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

export function restock(save: Save, policy: Scenario) {
  const visits = forecastShift(save).visitors + 1;
  const target = Math.ceil(visits * (policy.buffer ? 3.75 : 3) + policy.buffer);
  const order: IngredientOrder = {};
  const needs = { batter: target, beans: Math.ceil(target * 0.56), cream: Math.ceil(target * 0.44) };
  for (const ingredient of ['batter', ...flavors] as const) {
    const missing = needs[ingredient] - (save.ingredients[ingredient] ?? 0);
    order[ingredient] = Math.max(0, Math.ceil(missing / fish.purchaseLot));
  }
  const result = buyIngredientOrder(save, order);
  return { save: result, rejected: result === save && Object.values(order).some(count => count > 0) };
}

export function play(save: Save, policy: Scenario, machines: number, random: () => number, actions: () => number) {
  let shift: Shift = startShift(save, random);
  shift = { ...shift, slots: Array.from({ length: fish.slotCount * machines }, (): Slot => ({ phase: 'empty' })) };
  const timing = cookTiming(save.currentStats.cooking);
  const due = shift.slots.map(() => 0);
  let dropped = 0;
  let stockTimeout = 0;
  let productionTimeout = 0;
  let serviceTimeout = 0;
  const actionDelay = () => {
    const roll = actions();
    if (roll < policy.early) return timing.ready - 200;
    if (roll < policy.early + policy.slow) return timing.burn + 150;
    return timing.ready + policy.tapMs;
  };
  function choose(): { index: number; ingredient: Ingredient } | undefined {
    const index = shift.slots.findIndex((slot, i) => slot.phase !== 'empty' && due[i]! <= shift.elapsed);
    if (index >= 0) return { index, ingredient: shift.slots[index]!.phase === 'batter' ? pending[index]! : 'batter' };
    const empty = shift.slots.findIndex(slot => slot.phase === 'empty');
    if (empty < 0 || shift.ingredients.batter <= 0) return;
    for (const flavor of flavors) {
      const inProgress = shift.slots.filter((slot, i) => slot.phase === 'batter' ? pending[i] === flavor :
        'flavor' in slot && slot.flavor === flavor).length;
      const wanted = shift.customers.reduce((sum, entry) => sum + entry.items[flavor], policy.buffer);
      const capacity = (shift.ingredients[flavor] ?? 0) - shift.slots.filter((slot, i) => slot.phase === 'batter' && pending[i] === flavor).length;
      if (capacity > 0 && wanted > inProgress + (shift.food[flavor]?.length ?? 0)) {
        pending[empty] = flavor;
        return { index: empty, ingredient: 'batter' };
      }
    }
  }
  const pending: Ingredient[] = [];
  let nextAction = 0;
  while (shift.elapsed < shift.duration) {
    // Wake on arrivals and deadlines even while the player is busy.
    const arrival = shift.arrivals[shift.nextArrivalIndex] ?? Infinity;
    const deadline = Math.min(Infinity, ...shift.customers.map(entry => entry.deadline));
    if (shift.elapsed >= nextAction) {
      const buyer = shift.customers.find(entry => flavors.every(id => (shift.food[id]?.length ?? 0) >= entry.items[id]));
      if (buyer) {
        shift = sell(save, shift, buyer.id);
        nextAction = shift.elapsed + policy.tapMs;
      } else {
        const action = choose();
        if (action) {
          shift = operateSlot(save, shift, action.index, action.ingredient);
          const phase = shift.slots[action.index]!.phase;
          due[action.index] = shift.elapsed + (phase === 'cook' || phase === 'flipped' ? actionDelay() : 0);
          nextAction = shift.elapsed + policy.tapMs;
        } else {
          nextAction = Math.min(arrival, deadline, ...due.filter(time => time > shift.elapsed));
        }
      }
    }
    const time = Math.min(shift.duration, arrival, deadline, nextAction);
    const previous = shift;
    shift = time < arrival && time < deadline
      ? { ...shift, elapsed: time }
      : tick(save, shift, time - shift.elapsed, random);
    if (shift.elapsed <= previous.elapsed) throw new Error('Simulation clock did not advance');
    for (const entry of previous.customers.filter(entry => entry.deadline <= shift.elapsed)) {
      if (flavors.every(id => (previous.food[id]?.length ?? 0) >= entry.items[id])) {
        serviceTimeout++;
        continue;
      }
      const missing = flavors.map(id => Math.max(0, entry.items[id] - (previous.food[id]?.length ?? 0)
        - previous.slots.filter((slot, index) => slot.phase === 'batter' ? pending[index] === id :
          'flavor' in slot && slot.flavor === id).length));
      if (missing.some((count, index) => count > (previous.ingredients[flavors[index]!] ?? 0))
        || missing.reduce((sum, count) => sum + count, 0) > previous.ingredients.batter) stockTimeout++;
      else productionTimeout++;
    }
    dropped += shift.nextArrivalIndex - previous.nextArrivalIndex - (shift.stats.visits - previous.stats.visits);
  }
  return { shift, dropped, stockTimeout, productionTimeout, serviceTimeout };
}

