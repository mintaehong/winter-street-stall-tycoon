import { discounted } from '../config/items';
import { fameEnabled } from '../config/fame';
import { balance, ingredientKeys, type Flavor, type Ingredient } from '../config/balance';
import { basicRecipes, productRecipes, progression, recipeIds, recipes, titles, titleTargets, type TitleId } from '../config/progression';
import type { Career, FlavorMap, RecipeMetrics, RecipeProgress, Save, Shift, TitleCollection } from '../types/game';
import { hours } from './character';

export const recipeState = (save: Save): RecipeProgress => save.recipes ?? {
  unlocked: basicRecipes(save.productId ?? 'fish'), active: basicRecipes(save.productId ?? 'fish'), metrics: {}, events: [],
};
export const careerState = (save: Save): Career => save.career ?? {
  initialStats: { ...save.character.stats }, bestMade: 0, failures: save.history.reduce((sum, day) =>
    sum + (day.wasteBreakdown?.burnt ?? 0) + (day.wasteBreakdown?.poorQuality ?? 0), 0),
  maxDays: 0, hadLowCash: save.cash < titleTargets.lowCash || save.history.some(day => day.cash < titleTargets.lowCash),
};
export function sellingLimit(save: Save) {
  const limits = progression.menuLimitsByCooking;
  const skill = Math.max(1, Math.min(limits.length, Math.floor(save.currentStats.cooking)));
  return limits[skill - 1]!;
}

export function menuIssue(save: Save, ids: readonly Flavor[] = recipeState(save).active) {
  const limit = sellingLimit(save);
  if (!ids.length) return '판매 메뉴를 한 종류 이상 선택해 주세요.';
  if (ids.length > limit) return `제조 실력 ${save.currentStats.cooking}에서는 ${limit}종까지 판매할 수 있어요. ${ids.length - limit}종을 빼 주세요.`;
  if (new Set(ids).size !== ids.length) return '같은 메뉴를 두 번 선택할 수 없어요.';
  const { unlocked } = recipeState(save);
  if (ids.some(id => !unlocked.includes(id) || !recipeIds.includes(id))) return '보유한 레시피만 판매할 수 있어요.';
  return null;
}

// A replacement is atomic even at capacity. Old over-limit drafts can be reduced one slot at a time.
export function editMenuSlot(save: Save, draft: Flavor[], index: number, id: Flavor | null) {
  if (save.phase !== 'prep' || !Number.isInteger(index) || index < 0 || index > draft.length) return draft;
  if (id === null) return draft.length > 1 && index < draft.length ? draft.filter((_, i) => i !== index) : draft;
  if (draft.includes(id)) return draft;
  const next = [...draft];
  next[index] = id;
  return menuIssue(save, next) ? draft : next;
}
export const ingredientAllowed = (save: Save, ingredient: Ingredient) => ingredient === 'batter' || recipeState(save).unlocked.includes(ingredient);
export const recipeName = (items: FlavorMap<number>, singleUnit = false) => {
  const ordered = recipeIds.filter(id => (items[id] ?? 0) > 0);
  return ordered.map(id => recipes[id].short + ' ' + items[id] + (ordered.length === 1 && singleUnit ? '개' : '')).join(' + ');
};
export const pieceCount = (items: FlavorMap<number>) => recipeIds.reduce((sum, id) => sum + (items[id] ?? 0), 0);
export const recipeCounts = <T>(ids: readonly Flavor[], value: (id: Flavor) => T, zero: T): FlavorMap<T> => ({
  beans: zero, cream: zero, ...Object.fromEntries(ids.map(id => [id, value(id)])),
});
export const defaultMetrics = (): RecipeMetrics => ({ made: 0, sold: 0, best: 0, failed: 0, revenue: 0, ingredientCost: 0 });
export function recordRecipe(metrics: RecipeProgress['metrics'] | undefined, id: Flavor, changes: Partial<RecipeMetrics>) {
  const next = { ...defaultMetrics(), ...metrics?.[id] };
  for (const key of Object.keys(changes) as (keyof RecipeMetrics)[]) next[key] += changes[key] ?? 0;
  return { ...metrics, [id]: next };
}

export function masteryProgress(save: Save, metric: 'sold' | 'best' | 'made', shift?: Shift) {
  if (metric === 'made') {
    const made = (metrics: Shift['recipeMetrics']) =>
      Object.values(metrics ?? {}).reduce((sum, row) => sum + row.made, 0);
    return made(recipeState(save).metrics) + made(shift?.recipeMetrics);
  }
  if (metric === 'sold') return save.totalSold + (shift?.stats.sold ?? 0);
  return careerState(save).bestMade + Object.values(shift?.recipeMetrics ?? {}).reduce((sum, row) => sum + row.best, 0);
}

export function pendingMastery(save: Save, shift?: Shift) {
  const state = recipeState(save);
  return productRecipes(save.productId ?? 'fish').filter(id => {
    const rule = recipes[id].unlock;
    return rule.kind === 'mastery' && !state.unlocked.includes(id) && (
      masteryProgress(save, rule.metric, shift) >= rule.count ||
      ('alternativeMade' in rule && masteryProgress(save, 'made', shift) >= rule.alternativeMade));
  });
}

export function purchaseRecipe(save: Save, id: Flavor, ad = false): Save {
  const state = recipeState(save);
  const rule = recipes[id].unlock;
  if (save.phase !== 'prep' || recipes[id].product !== (save.productId ?? 'fish') || rule.kind !== 'purchase') return save;
  const cost = ad ? discounted(rule.cost, 'recipe') : rule.cost;
  if (state.unlocked.includes(id) || save.cash < cost) return save;
  return { ...save, cash: save.cash - cost,
    growth: save.growth && { ...save.growth, recipes: { ...save.growth.recipes, [id]: save.day } },
    prepSpending: { ...save.prepSpending, investment: (save.prepSpending?.investment ?? 0) + cost },
    recipes: { ...state, unlocked: [...state.unlocked, id] } };
}

export type RecipeEvent = { id: 'grandmotherRecipe'; affinity: number } | { id: 'chocolateTrend'; qualified: boolean };
// Future event producers call this only after the corresponding event completes.
export function completeRecipeEvent(save: Save, event: RecipeEvent): Save {
  const state = recipeState(save);
  if (state.events.includes(event.id) ||
    (event.id === 'grandmotherRecipe' ? !(event.affinity >= progression.grandmotherAffinity) : !event.qualified)) return save;
  const unlocked = productRecipes(save.productId ?? 'fish').filter(id => {
    const rule = recipes[id].unlock;
    return rule.kind === 'event' && rule.event === event.id && !state.unlocked.includes(id);
  });
  return { ...save, growth: save.growth && { ...save.growth, recipes: { ...save.growth.recipes,
    ...Object.fromEntries(unlocked.map(id => [id, save.day])) } },
    recipes: { ...state, events: [...state.events, event.id], unlocked: [...state.unlocked, ...unlocked] } };
}

export function selectRecipes(save: Save, ids: Flavor[]): Save {
  const state = recipeState(save);
  if (save.phase !== 'prep' || menuIssue(save, ids)) return save;
  return { ...save, recipes: { ...state, active: [...ids], menuConfigured: true } };
}

export function titleEffect(save: Save, id: TitleId): number {
  return save.equippedTitle === id ? titles[id].effect : 0;
}

export function operatingHours(save: Save) {
  const available = hours(save.currentStats.diligence);
  const bonus = titleEffect(save, 'noSleep');
  return { open: available.open - bonus, close: available.close + bonus };
}

export function equipTitle(save: Save, collection: TitleCollection, id?: TitleId): Save {
  if (save.phase !== 'prep' || (id && !collection[id]) || save.equippedTitle === id) return save;
  const next = { ...save, equippedTitle: id };
  const available = operatingHours(next);
  if (id === 'noSleep') return next;
  const open = Math.max(available.open, Math.ceil(save.schedule.open));
  const close = Math.min(available.close, Math.floor(save.schedule.close));
  return { ...next, schedule: { ...save.schedule, ...(open < close ? { open, close } : available) } };
}

export function netAssets(save: Save) {
  return save.cash + ingredientKeys.reduce((sum, key) => {
    const lots = save.ingredientLots?.[key];
    return sum + (lots ? lots.reduce((subtotal, lot) => subtotal + lot.value, 0)
      : save.ingredientValues?.[key] ?? (save.ingredients[key] ?? 0) * balance.fish.ingredients[key]);
  }, 0);
}

export function earnedTitles(save: Save): TitleId[] {
  const career = careerState(save);
  const last = save.history.at(-1);
  const unlocked: TitleId[] = [];
  if (career.initialStats.looks === 10 && save.event?.kind === 'boom') unlocked.push('marketing');
  if ((save.positiveStreak ?? 0) >= titleTargets.positiveEvents) unlocked.push('goodLuck');
  if (fameEnabled && career.initialStats.location === 1 && save.fame.peak >= titleTargets.recognition) unlocked.push('wordOfMouth');
  if (save.totalSold >= 1) unlocked.push('firstSale');
  if (career.initialStats.cooking === 1 && save.currentStats.cooking >= 10) unlocked.push('goldenHands');
  if (career.initialStats.capital === 1 && netAssets(save) >= titleTargets.assets) unlocked.push('comebackCapital');
  if (save.phase !== 'prep' && save.weather === 'blizzard' && last?.day === save.day &&
    last.revenue >= titleTargets.snowRevenue) unlocked.push('snowSeller');
  if (career.maxDays >= titleTargets.longDays) unlocked.push('noSleep');
  if (career.failures >= titleTargets.failure) unlocked.push('failure');
  if (save.endReason !== 'bankrupt' && career.hadLowCash && save.cash >= titleTargets.recoveredCash) unlocked.push('recovery');
  return unlocked;
}

export function collectTitles(collection: TitleCollection, save: Save, date: string) {
  const found = earnedTitles(save).filter(id => !collection[id]);
  const next = { ...collection };
  for (const id of found) next[id] = { date, day: save.day, year: save.year };
  return { collection: next, found };
}
