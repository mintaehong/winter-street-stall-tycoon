import { energyRules as rule } from '../config/balance';
import { discounted } from '../config/items';
import { fameEnabled } from '../config/fame';
import { fishSales, isFoodUnlocked, runFishSales } from './foods';
import { balance, ingredientKeys, type Flavor, type Ingredient } from '../config/balance';
import { toppingFor, recipeMaterials, isRoast, rawFor, basicRecipes, productRecipes, progression, recipeIds, recipes, titles, marketingRule, titleTargets, type TitleId } from '../config/progression';
import type { Career, FlavorMap, RecipeMetrics, RecipeProgress, Save, Shift, TitleCollection } from '../types/game';

export const recipeState = (save: Save): RecipeProgress => save.recipes ?? {
  unlocked: basicRecipes(save.productId ?? 'fish'), active: basicRecipes(save.productId ?? 'fish'), metrics: {}, events: [],
};
export const careerState = (save: Save): Career => save.career ?? {
  initialStats: { ...save.character.stats }, bestMade: 0, failures: save.history.reduce((sum, day) =>
    sum + (day.wasteBreakdown?.burnt ?? 0) + (day.wasteBreakdown?.poorQuality ?? 0), 0),
  maxDays: 0, hadLowCash: save.cash < titleTargets.lowCash || save.history.some(day => day.cash < titleTargets.lowCash),
};
export function sellingLimit(save: Save, cooking = save.currentStats.cooking) {
  const limits = progression.menuLimitsByCooking;
  const skill = Math.max(1, Math.min(limits.length, Math.floor(cooking)));
  return limits[skill - 1]!;
}

export function menuIssue(save: Save, ids: readonly Flavor[] = recipeState(save).active) {
  const limit = sellingLimit(save);
  if (!ids.length) return '판매 메뉴를 한 종류 이상 선택해 주세요.';
  if (ids.length > limit) return `제조 실력 ${save.currentStats.cooking}에서는 ${limit}종까지 판매할 수 있어요. ${ids.length - limit}종을 빼 주세요.`;
  if (new Set(ids).size !== ids.length) return '같은 메뉴를 두 번 선택할 수 없어요.';
  const { unlocked } = recipeState(save);
  if (ids.some(id => !unlocked.includes(id) || !recipeIds.includes(id) || !save.equipment.some(e => e.foodId === recipes[id].product))) return '보유한 레시피만 판매할 수 있어요.';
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
export function materialsFor(ids: Flavor[]): Ingredient[] {
  return [...new Set<Ingredient>(ids.flatMap(id => Object.keys(recipeMaterials(id)) as Ingredient[]))];
}
// A queued topping still belongs to its lot. Other recipes can use only the free portions.
export function freePortions(shift: Shift, key: Ingredient) {
  const held = shift.ingredients[key] ?? 0;
  if (!held || key === 'batter' || key === 'flowerBatter') return held;
  const reserved = shift.slots.reduce((n, slot) =>
    n + (slot.batch?.filter(unit => toppingFor(unit.flavor) === key).length ?? 0), 0);
  return Math.max(0, held - reserved);
}

export const ingredientAllowed = (save: Save, ingredient: Ingredient) => materialsFor(recipeState(save).unlocked).includes(ingredient);
export const recipeName = (items: FlavorMap<number>, singleUnit = false) => {
  const ordered = recipeIds.filter(id => (items[id] ?? 0) > 0);
  const showFood = ordered.some(id => recipes[id].product !== 'fish');
  return ordered.map(id => (showFood ? recipes[id].name : recipes[id].short) + ' ' + items[id] + (ordered.length === 1 && singleUnit ? '개' : '')).join(' + ');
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

export function masteryProgress(save: Save, metric: 'sold' | 'best' | 'made' | 'owner' | 'hidden', shift?: Shift, product = 'fish') {
  if (metric === 'owner') return save.history.reduce((sum, day) => sum + (day.flowerMade ?? 0), 0) + (shift?.stats.flowerMade ?? 0);
  if (metric === 'hidden') return 0;
  if (product === 'gukhwappang' || product === 'roastedSweetPotato') {
    const count = (metrics: Shift['recipeMetrics']) => productRecipes(product).reduce((sum, id) => sum + (metrics?.[id]?.sold ?? 0), 0);
    return count(recipeState(save).metrics) + count(shift?.recipeMetrics);
  }
  if (metric === 'made') {
    const made = (metrics: Shift['recipeMetrics']) =>
      productRecipes('fish').reduce((sum, id) => sum + (metrics?.[id]?.made ?? 0), 0);
    return made(recipeState(save).metrics) + made(shift?.recipeMetrics);
  }
  if (metric === 'sold') return runFishSales(save) + (shift ? fishSales(shift.stats) : 0);
  return careerState(save).bestMade + productRecipes('fish').reduce((sum, id) => sum + (shift?.recipeMetrics?.[id]?.best ?? 0), 0);
}

export function baseSales(save: Save, id: Flavor, shift?: Shift) {
  const raw = rawFor(id);
  return (recipeState(save).metrics[raw]?.sold ?? 0) + (shift?.recipeMetrics?.[raw]?.sold ?? 0);
}

export function pendingMastery(save: Save, shift?: Shift) {
  const state = recipeState(save);
  const pending = recipeIds.filter(id => {
    const rule = recipes[id].unlock;
    return isFoodUnlocked(recipes[id].product, save.foodProgress) &&
      save.equipment.some(e => e.foodId === recipes[id].product) && rule.kind === 'mastery' &&
      rule.metric !== 'hidden' && !state.unlocked.includes(id) && (
        (isRoast(id) ? baseSales(save, id, shift) >= rule.count &&
          (id !== 'roastBrulee' || masteryProgress(save, 'sold', shift, recipes[id].product) >= balance.roast.bruleeSales)
          : masteryProgress(save, rule.metric, shift, recipes[id].product) >= rule.count) ||
        ('alternativeMade' in rule && masteryProgress(save, 'made', shift) >= rule.alternativeMade));
  });
  const today = shift?.stats ?? save.history.at(-1);
  const made = today?.flowerMade ?? 0;
  const failed = today?.flowerFailed ?? 0;
  if (isFoodUnlocked('gukhwappang', save.foodProgress) && !state.unlocked.includes('yakgwa') && made >= recipes.yakgwa.unlock.count && failed <= (made + failed) * balance.flower.hiddenFailureLimit &&
      productRecipes('gukhwappang').every(id => id === 'yakgwa' || state.unlocked.includes(id) || pending.includes(id)))
    pending.push('yakgwa');
  const roast = productRecipes('roastedSweetPotato');
  const sold = roast.reduce((n, id) => n + (today?.soldByFlavor?.[id] ?? 0), 0);
  if (!shift && today && "day" in today && today.day === save.day && today.roastFailed === 0 &&
      (today.roastUnsold ?? Infinity) <= balance.roast.maxUnsold &&
      Math.min(sold, today.sold - sold) >= recipes.roastIce.unlock.count &&
      !state.unlocked.includes('roastIce') && roast.every(id =>
        id === 'roastIce' || state.unlocked.includes(id) || pending.includes(id))) pending.push('roastIce');
  return pending;
}

// Persist each notice with its grant so a failed write can never announce ownership.
export function grantRecipes(state: RecipeProgress, ids: Flavor[], ad = false): RecipeProgress {
  const added = ids.filter(id => !state.unlocked.includes(id));
  if (!added.length) return state;
  return { ...state, unlocked: [...state.unlocked, ...added],
    pending: [...(state.pending ?? []), ...added.map(id => ({ id, ad }))] };
}

export function purchaseRecipe(save: Save, id: Flavor, ad = false): Save {
  const state = recipeState(save);
  const rule = recipes[id].unlock;
  if (save.phase !== 'prep' || !isFoodUnlocked(recipes[id].product, save.foodProgress) ||
      !save.equipment.some(e => e.foodId === recipes[id].product) || rule.kind !== 'purchase') return save;
  const cost = ad ? discounted(rule.cost, 'recipe') : rule.cost;
  if (state.unlocked.includes(id) || save.cash < cost) return save;
  return { ...save, cash: save.cash - cost,
    growth: save.growth && { ...save.growth, recipes: { ...save.growth.recipes, [id]: save.day } },
    prepSpending: { ...save.prepSpending, investment: (save.prepSpending?.investment ?? 0) + cost },
    recipes: grantRecipes(state, [id], ad) };
}

export type RecipeEvent = { id: 'grandmotherRecipe'; affinity: number } | { id: 'chocolateTrend'; qualified: boolean };
// Future event producers call this only after the corresponding event completes.
export function completeRecipeEvent(save: Save, event: RecipeEvent): Save {
  const state = recipeState(save);
  if (!save.equipment.some(e => e.foodId === 'fish') || state.events.includes(event.id) ||
    (event.id === 'grandmotherRecipe' ? !(event.affinity >= progression.grandmotherAffinity) : !event.qualified)) return save;
  const unlocked = productRecipes('fish').filter(id => {
    const rule = recipes[id].unlock;
    return rule.kind === 'event' && rule.event === event.id && !state.unlocked.includes(id);
  });
  return { ...save, growth: save.growth && { ...save.growth, recipes: { ...save.growth.recipes,
    ...Object.fromEntries(unlocked.map(id => [id, save.day])) } },
    recipes: grantRecipes({ ...state, events: [...state.events, event.id] }, unlocked) };
}

export function selectRecipes(save: Save, ids: Flavor[]): Save {
  const state = recipeState(save);
  if (save.phase !== 'prep' || menuIssue(save, ids)) return save;
  return { ...save, recipes: { ...state, active: [...ids], menuConfigured: true } };
}

export function titleEffect(save: Save, id: TitleId): number {
  return save.equippedTitle === id ? titles[id].effect : 0;
}

export function operatingHours(_save: Save) {
  return { open: rule.earliest, close: rule.day };
}

export function equipTitle(save: Save, collection: TitleCollection, id?: TitleId): Save {
  if (save.phase !== 'prep' || (id && !collection[id]) || save.equippedTitle === id) return save;
  return { ...save, equippedTitle: id };
}

export function netAssets(save: Save) {
  return save.cash + ingredientKeys.reduce((sum, key) => {
    const lots = save.ingredientLots?.[key];
    return sum + (lots ? lots.reduce((subtotal, lot) => subtotal + lot.value, 0)
      : save.ingredientValues?.[key] ?? (save.ingredients[key] ?? 0) * balance.fish.ingredients[key]);
  }, 0);
}

export function longDays(save: Save) {
  return new Set(save.history.filter(day => day.energy?.status === '정상 마감' && day.energy.hours >= 14).map(day => day.day)).size;
}

export function earnedTitles(save: Save): TitleId[] {
  const career = careerState(save);
  const last = save.history.at(-1);
  const unlocked: TitleId[] = [];
  if (career.initialStats.looks === marketingRule.looks && save.event?.kind === marketingRule.event) unlocked.push('marketing');
  if ((save.positiveStreak ?? 0) >= titleTargets.positiveEvents) unlocked.push('goodLuck');
  if (fameEnabled && !save.hasRelocated && save.fame.peak >= titleTargets.recognition) unlocked.push('wordOfMouth');
  if (masteryProgress(save, 'sold') >= 1) unlocked.push('firstSale');
  const closingCooking = save.phase !== 'prep' && last?.day === save.day
    ? last.naturalGrowth?.find(roll => roll.stat === 'cooking')?.before : undefined;
  if (career.initialStats.cooking === 1 && (closingCooking ?? save.currentStats.cooking) >= 10) unlocked.push('goldenHands');
  if (career.initialStats.capital === 1 && netAssets(save) >= titleTargets.assets) unlocked.push('comebackCapital');
  if (save.phase !== 'prep' && save.weather === 'blizzard' && last?.day === save.day &&
    last.revenue >= titleTargets.snowRevenue) unlocked.push('snowSeller');
  if (longDays(save) >= titleTargets.longDays) unlocked.push('noSleep');
  if (career.failures >= titleTargets.failure) unlocked.push('failure');
  if (save.endReason !== 'bankrupt' && career.hadLowCash && save.cash >= titleTargets.recoveredCash) unlocked.push('recovery');
  return unlocked;
}

export function collectTitles(collection: TitleCollection, save: Save, date: string) {
  const found = earnedTitles(save).filter(id => !collection[id]);
  const next = { ...collection };
  for (const id of found) next[id] = { unread: true, date, day: save.day, year: save.year };
  return { collection: next, found };
}
