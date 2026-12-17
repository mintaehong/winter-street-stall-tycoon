import { balance, ingredientKeys } from '../config/balance';
import { stalls } from '../config/stalls';
import type { IngredientOrder, Result, Save } from '../types/game';
import { totalOperatingDays } from './calendar';
import { dailyExpenses } from './economy';

// 마감, 다음 날 준비 순서. 시점에 따라 달라지지 않는 문구는 공유한다.
const lines = {
  'ADV-001': ['이러다 가게 문 닫겠는데… 당분간 지출을 줄여야겠다.'],
  'ADV-002': ['오늘따라 손이 영 안 풀렸네. 조리 타이밍에 더 집중해야지.', '어제는 손이 영 안 풀렸네. 오늘은 조리 타이밍에 더 집중해야지.'],
  'ADV-003': ['조금만 더 빨리 만들었으면 더 많이 팔 수 있었을 텐데!'],
  'ADV-004': ['욕심내서 너무 많이 만들었나 봐. 다음엔 조금씩 만들어야겠다.', '어제는 욕심내서 너무 많이 만들었나 봐. 오늘은 조금씩 만들어야겠다.'],
  'ADV-005': ['손님들을 너무 오래 기다리게 했네. 좀 더 부지런히 움직여야지!'],
  'ADV-006': ['손님이 제법 많아졌네? 슬슬 가게를 넓혀 볼까?'],
  'ADV-007': ['손님이 좀 부족하네. 묶음 할인이라도 해 볼까?'],
  'ADV-008': ['아차, 재료가 부족했네! 다음 장사 전에는 꼭 확인해야지.', '아차, 어제 재료가 부족했네! 오늘은 열기 전에 꼭 확인해야지.'],
  'ADV-009': ['이 재료들 곧 상하겠는데? 얼른 써야겠다.'],
  'ADV-010': ['아깝게 재료를 버렸네… 다음엔 조금만 주문해야지.', '어제 아깝게 재료를 버렸네… 오늘은 조금만 주문해야지.'],
  'ADV-011': ['할인 행사가 제법 소문났나 봐! 손님이 더 오려나?'],
  'ADV-012': ['할인 효과가 제대로 터졌네! 손님맞이 준비를 해야겠다.'],
  'ADV-013': ['열심히 장사했는데 적자라니… 어디서 돈이 새는 거지?'],
  'ADV-014': ['오늘도 돈을 벌었다! 이대로만 가자.', '어제도 돈을 벌었다! 오늘도 이대로만 가자.'],
  'ADV-015': ['대박! 장사 시작하고 이렇게 많이 번 건 처음이야!'],
  'ADV-016': ['이제 슬슬 우리 가게를 알아보는 사람들이 생기나 봐!'],
  'ADV-017': ['평판이 좀 떨어졌네… 손님들에게 더 신경 써야겠다.'],
  'ADV-018': ['후아, 오늘도 고생했다. 내일도 힘내 보자!', '후아, 어제도 고생했다. 오늘도 힘내 보자!'],
} as const;
export type RemarkId = keyof typeof lines;
const priority = [
  'ADV-001', 'ADV-008', 'ADV-002', 'ADV-003', 'ADV-005', 'ADV-004', 'ADV-006',
  'ADV-009', 'ADV-010', 'ADV-007', 'ADV-017', 'ADV-013', 'ADV-015', 'ADV-012',
  'ADV-011', 'ADV-016', 'ADV-014', 'ADV-018',
] as const;
const ended = (r: Result) => r.bankrupt || r.day >= totalOperatingDays;
const ratio = (n: number | undefined, d: number, percent = 30) =>
  n != null && d > 0 && n * 100 >= d * percent;

export function baseRemark(r: Result, history: Result[]): RemarkId {
  const rows = r.production && Object.values(r.production);
  const made = rows?.reduce((sum, row) => sum + row.made, 0) ?? 0;
  const attempts = made + (rows?.reduce((sum, row) => sum + row.failed, 0) ?? 0);
  const t = r.traffic;
  const next = !ended(r);
  const promo = r.bundlePromotion;
  const bonus = promo?.complete && !promo.closed ? promo.multiplierBonus : 0;
  const cap = balance.fish.mixedBundle.wordOfMouth.cap;
  const conditions: Partial<Record<RemarkId, boolean>> = {
    'ADV-002': next && attempts >= 10 && ratio(attempts - made, attempts),
    'ADV-003': ratio(t?.productionMisses, r.visits),
    'ADV-005': next && r.visits >= 10 && ratio(t?.timedOut, r.visits),
    'ADV-004': next && made >= 10 && ratio(r.wasteBreakdown?.unsold, made),
    'ADV-006': next && !!t && t.level < stalls.length && ratio(t.overflow, r.visits + t.overflow, 20),
    'ADV-010': next && (r.expiredIngredientCost ?? 0) > 0,
    // ADV-007은 실측 생산 여력과 수요를 비교할 수 있을 때까지 보류한다.
    'ADV-017': next && (r.fame?.delta ?? 0) < 0,
    'ADV-013': r.profit < 0,
    'ADV-015': r.profit > 0 && history.length > 0 && history.every(day => day.profit < r.profit),
    'ADV-012': next && bonus === cap,
    'ADV-011': next && bonus > 0 && bonus < cap,
    'ADV-016': (r.fame?.delta ?? 0) > 0,
    'ADV-014': next && r.profit > 0,
  };
  return priority.find(id => conditions[id]) ?? 'ADV-018';
}

export function currentRemark(save: Save, r: Result): RemarkId {
  const previous = () => save.history.filter(day => day.day < r.day);
  let base = r.baseRemark ?? baseRemark(r, previous());
  if (ended(r) || save.endReason) return base;
  if (base === 'ADV-006' && save.stallLevel >= stalls.length && r.traffic) {
    base = baseRemark({ ...r, traffic: { ...r.traffic, level: save.stallLevel } }, previous());
  }
  const day = r.day + 1;
  const needs: IngredientOrder = r.traffic?.materialNeeds ?? {};
  const warnings: Partial<Record<RemarkId, boolean>> = {
    'ADV-001': save.cash < dailyExpenses(save, day).total,
    'ADV-008': ingredientKeys.some(key => (save.ingredients[key] ?? 0) < (needs[key] ?? 0)),
    'ADV-009': ingredientKeys.some(key => save.ingredientLots?.[key]?.some(lot =>
      lot.quantity > 0 && lot.usableThrough === day)),
  };
  return priority.find(id => warnings[id] || id === base) ?? base;
}

export function remarkText(save: Save, r: Result) {
  const yesterday = save.phase === 'prep';
  const id = (!yesterday && r.closingRemark) || currentRemark(save, r);
  if (id === 'ADV-018' && ended(r)) return '후아, 오늘도 고생했다.';
  const [closing, prep] = lines[id];
  return yesterday ? prep ?? closing : closing;
}
