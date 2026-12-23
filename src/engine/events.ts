import { restoreNews } from './news';
import { balance, ingredientKeys, type Ingredient } from '../config/balance';
import { events, eventPolicy, type DailyEvent } from '../config/events';
import type { Save } from '../types/game';
import { ingredientAllowed, recipeState, titleEffect } from './progression';

export function positiveEventWeight(save: Save, luck = save.currentStats.luck) {
  return (1 + (luck - balance.character.base) * eventPolicy.positivePerLuck)
    * (1 + titleEffect(save, 'goodLuck'));
}

export function prepareEvents(save: Save, random = Math.random): Save {
  save = restoreNews(save);
  if (save.phase !== 'prep' || save.eventDay === save.day) return save;
  const next = { ...save, eventDay: save.day };
  if (save.event || random() >= eventPolicy.chance) return next;
  const positive = positiveEventWeight(save);
  const keys = Object.keys(events) as DailyEvent['kind'][];
  const weight = (id: DailyEvent['kind']) => events[id].positive ? positive : 1;
  let draw = random() * keys.reduce((sum, id) => sum + weight(id), 0);
  const kind = keys.find(id => (draw -= weight(id)) < 0) ?? 'delay';
  const remaining = events[kind].days;
  const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)]!;
  let event: DailyEvent;
  switch (kind) {
    case 'trend': event = { kind, remaining, flavor: pick(recipeState(save).unlocked) }; break;
    case 'influencer': event = { kind, remaining, reward: false }; break;
    case 'sale': case 'surge': case 'delay':
      event = { kind, remaining, ingredient: pick(ingredientKeys.filter(id => ingredientAllowed(save, id))) }; break;
    default: event = { kind, remaining };
  }
  return restoreNews({ ...next, event, positiveStreak: events[kind].positive ? (save.positiveStreak ?? 0) + 1 : 0 });
}

export function afterEvent(event: DailyEvent | undefined, satisfied = false): DailyEvent | undefined {
  if (event?.kind === 'influencer' && !event.reward)
    return satisfied ? { ...event, reward: true, remaining: events.influencer.rewardDays } : undefined;
  return event && event.remaining > 1 ? { ...event, remaining: event.remaining - 1 } : undefined;
}

export const visiting = (e?: DailyEvent) => e?.kind === 'influencer' && !e.reward;
export const delayed = (save: Save, id: Ingredient) => save.event?.kind === 'delay' && save.event.ingredient === id;
export function eventTraffic(e?: DailyEvent) {
  if (!e || visiting(e)) return 1;
  const rule = events[e.kind];
  return 'traffic' in rule ? 1 + rule.traffic / 100 : 1;
}
