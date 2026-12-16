import { balance } from '../config/balance';
import { recipeIds } from '../config/progression';
import type { BundlePromotion, FlavorMap, Save, Shift } from '../types/game';

const rules = balance.fish.mixedBundle.wordOfMouth;

export function referenceSubtotal(items: FlavorMap<number>) {
  return recipeIds.reduce((sum, id) => sum + balance.fish.unitPrices[id] * (items[id] ?? 0), 0);
}

function creditForSale(discount: number, reference: number, paid: number) {
  return Math.min(discount, Math.max(0, reference - paid));
}

function promotionBonus(eligibleBuyers: number, creditedDiscount: number, referenceTotal: number) {
  const scale = Math.min(1, Math.max(0, (eligibleBuyers - 1) / rules.scaleDivisor));
  const ratio = referenceTotal > 0 ? creditedDiscount / referenceTotal : 0;
  return Math.min(rules.cap, rules.strength * ratio * scale);
}

export function canPromoteBundle(items: FlavorMap<number>, subtotal: number, paid: number) {
  return creditForSale(Math.max(0, subtotal - paid), referenceSubtotal(items), paid) > 0;
}

// One completed order per customer ID per shift. Capture the price at payment,
// so neither repricing nor deleting a bundle can rewrite an earned bonus.
export function closePromotion(shift: Shift, runId: string, closed: boolean): BundlePromotion {
  const seen = new Set<number>();
  let discountedBuyers = 0, eligibleBuyers = 0, actualDiscount = 0, creditedDiscount = 0, referenceTotal = 0;
  for (const sale of shift.completed ?? []) {
    if (sale.outcome !== 'sold' || seen.has(sale.id)) continue;
    seen.add(sale.id);
    const reference = sale.referenceTotal ?? referenceSubtotal(sale.items);
    referenceTotal += reference;
    const discount = sale.bundleDiscount ?? 0;
    if (discount <= 0) continue;
    discountedBuyers++;
    actualDiscount += discount;
    const credit = creditForSale(discount, reference, sale.paid);
    if (credit > 0) eligibleBuyers++;
    creditedDiscount += credit;
  }
  const sourceDay = shift.influx.day;
  // Old checkpoints can lack completed orders. Never reward a partial denominator.
  const complete = seen.size === shift.stats.buyers;
  return { runId, sourceDay, targetDay: sourceDay + 1, closed, complete, buyers: shift.stats.buyers,
    discountedBuyers, eligibleBuyers, actualDiscount, creditedDiscount, referenceTotal,
    multiplierBonus: closed || !complete ? 0 : promotionBonus(eligibleBuyers, creditedDiscount, referenceTotal) };
}

export function todayPromotion(save: Save) {
  const record = save.history.at(-1);
  const promo = record?.bundlePromotion;
  if (!promo || promo.closed || !promo.complete || save.endReason || save.phase !== 'prep'
    || promo.runId !== save.runId || record?.day !== save.day - 1 || promo.sourceDay !== record.day
    || promo.targetDay !== save.day || !(promo.multiplierBonus >= 0 && promo.multiplierBonus <= rules.cap)) return;
  return promo;
}
