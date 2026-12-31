import { productRecipes, recipes } from '../config/progression';
import { balance } from '../config/balance';
import { roaster, flowerGrill, starter } from '../config/equipment';
import { startingCapital } from './character';
import { defaultFood, foodIds, foods, type FoodAchievements, type FoodId } from '../config/foods';
import type { Result, Save, Shift } from '../types/game';

export type FoodProgress = {
  achievements: FoodAchievements;
  unlocked: FoodId[];
  pending: FoodId[];
  unread?: FoodId[];
};

export function initialFoodProgress(): FoodProgress {
  return {
    achievements: { fishSold: 0, survivedFirstYear: false, netProfit: 0, customersServed: 0, peakCooking: 0 },
    unlocked: [defaultFood],
    pending: [],
  };
}

export function isFoodUnlocked(id: FoodId, progress?: FoodProgress): boolean {
  return id === defaultFood || progress?.unlocked.includes(id) === true;
}

type PlayableFoodId = { [Id in FoodId]: typeof foods[Id]['implemented'] extends true ? Id : never }[FoodId];

export function canSelectFood(id: FoodId, progress?: FoodProgress): id is PlayableFoodId {
  return foods[id]?.implemented === true && isFoodUnlocked(id, progress);
}

export function startingBudget(id: PlayableFoodId, capital: number) {
  const flower = id === 'gukhwappang';
  const potato = id === roaster.foodId;
  const equipment = starter(potato ? roaster : flower ? flowerGrill : undefined);
  const ingredientCost = balance.fish.initialStock * (potato ? recipes.roastChestnut.cost : flower ? recipes.flowerBeans.cost : recipes.beans.cost);
  return { equipment, ingredientCost, cash: startingCapital(capital) - equipment.price - ingredientCost };
}

function collectFoods(progress: FoodProgress, record = progress.achievements): FoodProgress {
  const found = foodIds.filter(id => {
    const unlock = foods[id].unlock;
    return unlock && !isFoodUnlocked(id, progress) && unlock.value(record) >= unlock.target;
  });
  return found.length
    ? { ...progress, unlocked: [...progress.unlocked, ...found], pending: [...progress.pending, ...found],
        unread: [...(progress.unread ?? progress.pending), ...found] }
    : progress;
}

function restoreFoodProgress(save: Save): FoodProgress {
  if (save.foodProgress) return save.foodProgress;
  const progress = initialFoodProgress();
  let netProfit = 0;
  let peakNetProfit = 0;
  let customersServed = 0;
  for (const day of save.history) {
    netProfit += day.profit ?? 0;
    peakNetProfit = Math.max(peakNetProfit, netProfit);
    customersServed += day.buyers ?? 0;
  }
  const achievements = {
    fishSold: runFishSales(save),
    survivedFirstYear: (save.survivedDays ?? 0) >= balance.run.daysPerYear,
    netProfit,
    customersServed,
    peakCooking: save.currentStats.cooking,
  };
  return collectFoods({ ...progress, achievements }, { ...achievements, netProfit: peakNetProfit });
}

export function runFishSales(save: Save) {
  return (save.totalSold ?? 0) - save.history.reduce((sum, day) => sum + day.sold - fishSales(day), 0);
}

export function fishSales(sales: Pick<Result, 'sold' | 'soldByFlavor'>) {
  return sales.sold - [...productRecipes('gukhwappang'), ...productRecipes('roastedSweetPotato')].reduce((sum, id) => sum + (sales.soldByFlavor?.[id] ?? 0), 0);
}

function addSales(record: FoodAchievements, sales: Pick<Result, 'sold' | 'buyers' | 'soldByFlavor'>): FoodAchievements {
  return { ...record, fishSold: record.fishSold + fishSales(sales), customersServed: record.customersServed + sales.buyers };
}

export function checkFoodProgress(save: Save, shift?: Shift): Save {
  const progress = restoreFoodProgress(save);
  const peakCooking = Math.max(progress.achievements.peakCooking, save.currentStats.cooking);
  const updated = peakCooking === progress.achievements.peakCooking ? progress
    : { ...progress, achievements: { ...progress.achievements, peakCooking } };
  // The live shift contributes to eligibility. Its counts enter the ledger at close.
  const record = shift ? addSales(updated.achievements, shift.stats) : updated.achievements;
  const foodProgress = collectFoods(updated, record);
  return foodProgress === save.foodProgress ? save : { ...save, foodProgress };
}

export function recordFoodSettlement(previous: Save, closed: Save, result: Result): Save {
  const progress = restoreFoodProgress(previous);
  const record = progress.achievements;
  return checkFoodProgress({ ...closed, foodProgress: { ...progress, achievements: {
    ...addSales(record, result),
    netProfit: record.netProfit + result.profit,
    survivedFirstYear: record.survivedFirstYear || (closed.survivedDays ?? 0) >= balance.run.daysPerYear,
  } } });
}

export function carryFoodProgress(save: Save, shift: Shift | null): FoodProgress {
  const progress = checkFoodProgress(save, shift ?? undefined).foodProgress!;
  return shift ? { ...progress, achievements: addSales(progress.achievements, shift.stats) } : progress;
}
