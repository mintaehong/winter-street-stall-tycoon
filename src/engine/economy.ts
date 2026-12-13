import { grill, usedSpace } from '../config/equipment';
import { balance } from '../config/balance';
import type { DailyMandatoryExpenses, ExpensePayment, Save } from '../types/game';
import { operatingYear, winterDay, totalOperatingDays } from './calendar';
import { stalls, stallAt, type StallLevel } from '../config/stalls';
import { titleEffect } from './progression';

export function equipmentQuote(save: Save) {
  const position = usedSpace(save.equipment) + 1;
  return { position, transaction: [save.runId, save.day, grill.type, position, grill.price].join('/') };
}

export function installGrill(save: Save, request: ReturnType<typeof equipmentQuote>): Save {
  const { position, transaction } = equipmentQuote(save);
  if (save.phase !== 'prep' || save.endReason || save.day > totalOperatingDays ||
      save.history.some(row => row.day === save.day) || !(save.cash >= grill.price) ||
      position + grill.space - 1 > stallAt(save.stallLevel).maxCookingEquipment ||
      position !== request.position || transaction !== request.transaction ||
      save.equipment.some(item => item.position === position || item.transaction === transaction)) return save;
  const spending = save.prepSpending;
  const item = { id: 'grill-' + position, type: grill.type, position, transaction, day: save.day, price: grill.price };
  return { ...save, cash: save.cash - item.price, equipment: [...save.equipment, item],
    prepSpending: { ...spending, investment: (spending?.investment ?? 0) + item.price,
      equipment: (spending?.equipment ?? 0) + item.price } };
}

const { finance } = balance;

export function mandatoryExpenses(baseLiving: number, living: number, upkeep: number,
  employeeWages = 0, otherFixedCosts = 0): DailyMandatoryExpenses {
  return { baseLiving, living, upkeep, employeeWages, otherFixedCosts,
    total: living + upkeep + employeeWages + otherFixedCosts };
}

export function expandStall(save: Save, from: StallLevel, to: StallLevel): Save {
  const next = stalls.at(from);
  if (save.phase !== 'prep' || save.endReason || save.day > totalOperatingDays || save.stallLevel !== from ||
      !next || next.level !== to || !(save.cash >= next.cost) || save.history.some(r => r.day === save.day)) return save;
  const runId = save.runId ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  const cashAfter = save.cash - next.cost;
  const entry = { id: runId + '-' + to, runId, day: save.day, year: operatingYear(save.day),
    winterDay: winterDay(save.day), from, to, cost: next.cost, cashAfter };
  const spending = save.prepSpending;
  return { ...save, runId, cash: cashAfter, stallLevel: to, expansions: [...save.expansions, entry],
    prepSpending: { ...spending, investment: (spending?.investment ?? 0) + next.cost,
      expansion: (spending?.expansion ?? 0) + next.cost } };
}

export function dailyExpenses(save: Save, day = save.day): DailyMandatoryExpenses {
  const year = Math.min(finance.laterLiving.length + 1, operatingYear(day));
  const baseLiving = year === 1 ? finance.living : finance.laterLiving[year - 2]!;
  return mandatoryExpenses(baseLiving, Math.round(baseLiving * (1 - titleEffect(save, 'recovery'))), stallAt(save.stallLevel).upkeep);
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
