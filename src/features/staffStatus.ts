import { batterFor, fillingFor } from '../config/progression';
import { attendance } from '../engine/staff';
import type { Flavor } from '../config/balance';
import type { Shift, Worker } from '../types/game';

export function recentCollection(worker: Worker, elapsed: number) {
  const last = worker.collected;
  return last && elapsed >= last.at && elapsed - last.at < 1200 ? last.index : undefined;
}

export function staffStatus(worker: Worker, shift: Shift, active: readonly Flavor[]) {
  const state = attendance(worker, shift.elapsed);
  if (state !== '근무 중') return state;
  const menu = worker.menu;
  if (!active.includes(menu)) return '판매 메뉴 제외';
  if (worker.events.length) return '제조 중';
  if (recentCollection(worker, shift.elapsed) !== undefined) return '제조 완료';
  const orders = shift.customers.reduce((n, c) => n + (c.items[menu] ?? 0), 0);
  if (!orders) return '주문 대기 중';
  const cooking = shift.slots.filter(slot => 'flavor' in slot && slot.flavor === menu).length;
  if (orders > cooking + (shift.food[menu]?.length ?? 0) &&
      (!shift.ingredients[batterFor(menu)] || !shift.ingredients[fillingFor(menu)])) return '재료 부족';
  return '제조 대기 중';
}
