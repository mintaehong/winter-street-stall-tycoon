import { basicRecipes } from '../config/progression';
import { discounted } from '../config/items';
import { wage } from './staff';
import { staffEnabled } from '../config/staff';
import { isFoodUnlocked } from './foods';
import { grill, equipmentTypes, usedSpace } from '../config/equipment';
import { recentBusiness } from './report';
import { balance } from '../config/balance';
import type { DailyMandatoryExpenses, ExpensePayment, Save } from '../types/game';
import { operatingYear, winterDay, totalOperatingDays } from './calendar';
import { stalls, stallAt, type StallLevel } from '../config/stalls';
import { recipeState, titleEffect } from './progression';

export function equipmentQuote(save: Save, type: keyof typeof equipmentTypes = grill.type) {
  const device = equipmentTypes[type];
  const position = usedSpace(save.equipment) + 1;
  return { type, position, transaction: [save.runId, save.day, type, position, device.price].join('/') };
}

export function installGrill(save: Save, request: ReturnType<typeof equipmentQuote>, ad = false): Save {
  const grill = equipmentTypes[request.type ?? "bungeoppang_grill"];
  if (!grill) return save;
  const price = ad ? discounted(grill.price, 'equipment') : grill.price;
  const { position, transaction } = equipmentQuote(save, grill.type);
  if (save.phase !== 'prep' || save.endReason || save.day > totalOperatingDays ||
      save.history.some(row => row.day === save.day) || !isFoodUnlocked(grill.foodId, save.foodProgress) || !(save.cash >= price) ||
      position + grill.space - 1 > stallAt(save.stallLevel).maxCookingEquipment ||
      position !== request.position || transaction !== request.transaction ||
      save.equipment.some(item => item.position === position || item.transaction === transaction)) return save;
  const spending = save.prepSpending;
  const item = { id: 'grill-' + position, type: grill.type, foodId: grill.foodId, position, transaction, day: save.day, price };
  const state = recipeState(save);
  const recipes = save.equipment.some(e => e.foodId === grill.foodId) ? save.recipes
    : { ...state, unlocked: [...state.unlocked, ...basicRecipes(grill.foodId)] };
  return { ...save, recipes, cash: save.cash - item.price, equipment: [...save.equipment, item],
    prepSpending: { ...spending, investment: (spending?.investment ?? 0) + item.price,
      equipment: (spending?.equipment ?? 0) + item.price } };
}

const { finance } = balance;

export function mandatoryExpenses(baseLiving: number, living: number, upkeep: number,
  employeeWages = 0, otherFixedCosts = 0): DailyMandatoryExpenses {
  return { baseLiving, living, upkeep, employeeWages, otherFixedCosts,
    total: living + upkeep + employeeWages + otherFixedCosts };
}

export function expandStall(save: Save, from: StallLevel, to: StallLevel, ad = false): Save {
  const next = stalls.at(from);
  if (!next) return save;
  const cost = ad ? discounted(next.cost, 'expansion') : next.cost;
  if (save.phase !== 'prep' || save.endReason || save.day > totalOperatingDays || save.stallLevel !== from ||
      next.level !== to || !(save.cash >= cost) || save.history.some(r => r.day === save.day)) return save;
  const runId = save.runId ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  const cashAfter = save.cash - cost;
  const entry = { id: runId + '-' + to, runId, day: save.day, year: operatingYear(save.day),
    winterDay: winterDay(save.day), from, to, cost, cashAfter };
  const spending = save.prepSpending;
  return { ...save, runId, cash: cashAfter, stallLevel: to, expansions: [...save.expansions, entry],
    prepSpending: { ...spending, investment: (spending?.investment ?? 0) + cost,
      expansion: (spending?.expansion ?? 0) + cost } };
}

export function dailyExpenses(save: Save, day = save.day, upkeep = stallAt(save.stallLevel).upkeep,
  wages = staffEnabled ? (save.employees ?? []).reduce((sum, e) => sum + wage(save, e), 0) : 0): DailyMandatoryExpenses {
  const year = Math.min(finance.laterLiving.length + 1, operatingYear(day));
  const baseLiving = year === 1 ? finance.living : finance.laterLiving[year - 2]!;
  return mandatoryExpenses(baseLiving, Math.round(baseLiving * (1 - titleEffect(save, 'recovery'))), upkeep, wages);
}

export function payExpenses(cashBefore: number, expenses: DailyMandatoryExpenses): ExpensePayment {
  const available = Math.max(0, cashBefore);
  const paid = Math.min(available, expenses.total);
  const livingPaid = Math.min(paid, expenses.living);
  const upkeepPaid = Math.min(paid - livingPaid, expenses.upkeep);
  return { cashBefore, available, paid, unpaid: expenses.total - paid, livingPaid, upkeepPaid, cashAfter: available - paid };
}

export function profitAndLoss(revenue: number, ingredientCost: number, expiredCost: number, expenses: DailyMandatoryExpenses) {
  const operatingProfit = revenue - ingredientCost - expiredCost;
  return { operatingProfit, profit: operatingProfit - expenses.total };
}

export function expansionPreview(save: Save, plannedGrills = 0) {
  const next = stalls.at(save.stallLevel);
  if (!next) return;
  const available = next.maxCookingEquipment - usedSpace(save.equipment);
  const count = Math.max(0, Math.min(available, Math.floor(plannedGrills)));
  const equipment = count * grill.price;
  const afterExpansion = save.cash - next.cost;
  const balanceAfter = afterExpansion - equipment;
  const expenses = dailyExpenses({ ...save, stallLevel: next.level });
  const recent = recentBusiness(save);
  // Round only the final reserve to a whole won.
  const reserve = Math.ceil(expenses.total * 7 + (recent.spending ?? 0) * 3);
  return { next, available, count, equipment, afterExpansion, balanceAfter, expenses, recent, reserve,
    shortfall: Math.max(0, reserve - balanceAfter), surplus: Math.max(0, balanceAfter - reserve) };
}
