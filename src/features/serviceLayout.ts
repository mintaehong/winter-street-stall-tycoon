import { recipeIds, recipes, type RecipeId } from '../config/progression';
import type { Customer, Shift } from '../types/game';

export function serviceLayout(width: number, height: number) {
  const compact = width < 730 || height < 365;
  const scale = Math.min(width / (compact ? 568 : 844), height / (compact ? 320 : 390));
  const top = Math.min(height - 184, height * (compact ? 136 / 320 : 159 / 390));
  const side = width * (compact ? 114 / 568 : 160 / 844);
  const gap = width * (compact ? 6 / 568 : 10 / 844);
  const shelf = compact ? side : width * 172 / 844;
  return {
    width, height, compact, top, lower: height - top, side, gap, shelf,
    center: width - side - shelf - 2 * gap, hud: top * (compact ? 30 / 136 : 33 / 159),
    font: Math.max(10, (compact ? 11 : 14) * scale)
  };
}
export type Layout = ReturnType<typeof serviceLayout>;

export function stockFor(shift: Shift, order: Customer | undefined, id: RecipeId) {
  // Recipe ids are globally unique, even for fillings shared across foods.
  const count = shift.food[id]?.length ?? 0;
  const need = order?.items[id] ?? 0;
  return { count, need, missing: Math.max(0, need - count) };
}

export function saleTarget(order: Customer, id: RecipeId) {
  return [order.id, order.arrival, recipes[id].product, id, ...recipeIds.map(k => order.items[k] ?? 0)].join('/');
}

export function orderAction(shift: Shift, order: Customer, id: RecipeId, pressed: string | undefined) {
  const live = shift.customers.find(c => c.id === order.id);
  if (!live || live.deadline <= shift.elapsed || shift.elapsed >= shift.duration ||
      !live.items[id] || pressed !== saleTarget(live, id) || pressed !== saleTarget(order, id)) return 'discard';
  return recipeIds.some(k => stockFor(shift, live, k).missing) ? 'select' : 'sell';
}

export function canSell(shift: Shift, order: Customer, id: RecipeId, pressed: string | undefined) {
  return orderAction(shift, order, id, pressed) === 'sell';
}

export function movedBeyondTap(dx: number, dy: number) {
  return dx * dx + dy * dy > 8 * 8;
}

export function shelfLayout(layout: Layout, count: number) {
  const columns = count <= 2 ? 1 : 2;
  const rows = count <= 4 ? 2 : 3;
  const inset = layout.shelf * 5 / 114;
  const top = layout.lower * (rows === 3 ? 22 / 184 : 26 / 184);
  const step = (layout.lower - top - layout.lower * 3 / 184) / rows;
  return { columns, rows, inset, top, step, cell: (layout.shelf - inset * 2) / columns - 1 };
}

// Relative to the lower counter. Keep half-open edges even at fractional point sizes.
export function drawerGrid(layout: Layout, tabs: number) {
  const { center, lower, compact } = layout;
  const height = lower - tabs;
  const left = center * (compact ? 18 / 328 : .075);
  const gap = center * (compact ? 3 / 328 : .035);
  const width = center * (compact ? 144 / 328 : .41);
  const top = height * (compact ? 67 / 420 : .105);
  const row = height * (compact ? 50 / 140 : .4);
  return { left, gap, width, top, row };
}

export function drawerHit(grid: ReturnType<typeof drawerGrid>, x: number, y: number) {
  const { width, row, gap } = grid;
  const col = x >= width + gap ? 1 : 0;
  const local = x - col * (width + gap);
  if (local < 0 || local >= width || y < 0 || y >= row * 2) return;
  return { index: (y >= row ? 2 : 0) + col, button: local >= width - 44 };
}
