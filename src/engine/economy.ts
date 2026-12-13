import { balance } from '../config/balance';
import type { DailyMandatoryExpenses, ExpensePayment, Save } from '../types/game';
import { operatingYear } from './calendar';
import { titleEffect } from './progression';

const { finance } = balance;

export function mandatoryExpenses(baseLiving: number, living: number, upkeep: number,
  employeeWages = 0, otherFixedCosts = 0): DailyMandatoryExpenses {
  return { baseLiving, living, upkeep, employeeWages, otherFixedCosts,
    total: living + upkeep + employeeWages + otherFixedCosts };
}

function stallMaintenanceCost() {
  return finance.upkeep[0];
}

export function dailyExpenses(save: Save, day = save.day): DailyMandatoryExpenses {
  const year = Math.min(finance.laterLiving.length + 1, operatingYear(day));
  const baseLiving = year === 1 ? finance.living : finance.laterLiving[year - 2]!;
  return mandatoryExpenses(baseLiving, Math.round(baseLiving * (1 - titleEffect(save, 'recovery'))), stallMaintenanceCost());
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
