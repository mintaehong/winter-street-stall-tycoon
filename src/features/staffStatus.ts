import { attendance, assignedMenus, staffDemand } from '../engine/staff';
import type { Flavor } from '../config/balance';
import type { Shift, Worker } from '../types/game';

export function recentCollection(worker: Worker, elapsed: number) {
  const last = worker.collected;
  return last && elapsed >= last.at && elapsed - last.at < 1200 ? last.index : undefined;
}

export function staffStatus(worker: Worker, shift: Shift, active: readonly Flavor[]) {
  const state = attendance(worker, shift.elapsed);
  if (state !== '근무 중') return state;
  const menus = assignedMenus(worker).filter(id => active.includes(id));
  if (!menus.length) return '판매 메뉴 제외';
  if (worker.events.length) return '제조 중';
  if (recentCollection(worker, shift.elapsed) !== undefined) return '제조 완료';
  const { orders, missing } = staffDemand(shift, menus);
  return !orders ? '주문 대기 중' : missing ? '재료 부족' : '제조 대기 중';
}
