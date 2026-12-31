import { recipeIds } from '../config/progression';
import type { Result } from '../types/game';

export function journalState(r: Result) {
  if (r.energy?.rest) return 'rest';
  return r.profit > 0 ? 'profit' : r.profit < 0 ? 'loss' : 'even';
}

export function orderCompletion(r: Result) {
  if (!(r.visits > 0) || r.buyers == null) return { tone: 'gray' } as const;
  const ratio = r.buyers / r.visits;
  return { ratio, tone: ratio >= 0.9 ? 'green' : ratio >= 0.7 ? 'orange' : 'red' } as const;
}

// Recipe IDs already distinguish each food/flavour pair. Only the sale knows
// the actual bundle allocation, including the last item's rounding remainder.
export function menuSales(r: Result, by: 'quantity' | 'revenue') {
  const rows = recipeIds.flatMap(id => {
    const quantity = r.soldByFlavor?.[id] ?? 0;
    return quantity > 0 ? [{ id, quantity, revenue: r.revenueByFlavor?.[id] ?? 0 }] : [];
  });
  if (rows.reduce((sum,row) => sum + row.quantity, 0) !== r.sold) return [];
  const known = !!r.revenueByFlavor && rows.reduce((sum,row) => sum + row.revenue, 0) === r.revenue;
  const total = by === 'quantity' ? r.sold : r.revenue;
  return rows.map(row => ({
    ...row, revenue: known ? row.revenue : undefined,
    share: total > 0 && (known || by === 'quantity') ? row[by] / total : undefined,
  })).sort((a,b) => {
    const quantity = b.quantity-a.quantity;
    const revenue = (b.revenue ?? 0)-(a.revenue ?? 0);
    return by === 'quantity' ? quantity || revenue : revenue || quantity;
  });
}
