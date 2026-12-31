import { fameEnabled } from '../config/fame';
import { balance, ingredientKeys, type Ingredient, type Flavor } from '../config/balance';
import { packSize } from '../config/balance';
import { roaster, flowerGrill, equipmentTypes } from '../config/equipment';
import { attendanceRewards, discounted, discountRates, itemIds, items, policy, type Item, type Target } from '../config/items';
import { recipes } from '../config/progression';
import { stalls, type StallLevel } from '../config/stalls';
import type { IngredientLot, IngredientLots, IngredientOrder, Save, Shift } from '../types/game';
import { operatingYear, totalOperatingDays } from './calendar';
import { dailyExpenses, equipmentQuote, expandStall, installGrill } from './economy';
import { buyIngredientOrder, ingredientOrderCost, settle, stockLots, storage } from './game';
import { materialsFor, purchaseRecipe, recipeState } from './progression';

type Bag = Partial<Record<Item, number>>;
type Reward = Item | 'grant' | number;
export function itemDaysLeft(save: Save, id: Item) {
  if (id === 'preserve' || (id === 'fame' && !fameEnabled)) return 0;
  return Math.max(0, (save.support?.until?.[id] ?? 0) - save.day + 1);
}

export type Attendance = { date: string; step: number; reward: Reward; bag: Bag; grants: number };
type Action = Item | Target | 'grant' | 'waiver' | 'supply' | 'extension';
export type Support = {
  shop?: { start: number; refresh: number; goods: Item[]; sold?: Item[] };
  offers?: { day: number; flags: Record<Target, boolean> };
  purchased?: Bag;
  until?: Partial<Record<'sns' | 'fame', number>>;
  log?: { day: number; action: Action; source: 'shop' | 'attendance' | 'ad'; amount?: number; ingredient?: Ingredient }[];
};
const pick = <T>(list: readonly T[], random: () => number) => list[Math.floor(random() * list.length)]!;
export const periodStart = (day: number) => day - (day - 1) % policy.period;

export function prepareSupport(save: Save, random = Math.random): Save {
  if (save.phase !== 'prep') return save;
  const start = periodStart(save.day);
  let { shop, offers } = save.support ?? {};
  if (shop?.start === start && offers?.day === save.day) return save;
  if (shop?.start !== start) {
    // Exclude a different product at each rotation.
    const omitted = pick(shop?.goods ?? itemIds, random);
    shop = { start, refresh: start + policy.period, goods: itemIds.filter(id => id !== omitted).slice(0, policy.saleCount) };
  }
  if (offers?.day !== save.day) {
    const flags = Object.fromEntries(Object.keys(discountRates).map(key => [key, random() < policy.offerChance])) as Record<Target, boolean>;
    offers = { day: save.day, flags };
  }
  return { ...save, support: { ...save.support, shop, offers } };
}

function record(save: Save, entry: Omit<NonNullable<Support['log']>[number], 'day'>): Save {
  return { ...save, support: { ...save.support, log: [...(save.support?.log ?? []), { ...entry, day: save.day }] } };
}

export function localDate(now = new Date()) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

const add = (bag: Bag | undefined, id: Item, count: number) => ({ ...bag, [id]: (bag?.[id] ?? 0) + count });
export function claimAttendance(save: Save, date = localDate(), random = Math.random): Save {
  const prev = save.attendance;
  if (save.phase !== 'prep' || (prev && date <= prev.date)) return save;
  const index = (prev?.step ?? 0) % attendanceRewards.length;
  const slot = attendanceRewards[index]!;
  const reward = slot === 'random' ? pick(itemIds, random) : slot;
  const cash = typeof reward === 'number' ? reward : 0;
  const bag = typeof reward === 'string' && reward !== 'grant' ? add(prev?.bag, reward, 1) : prev?.bag ?? {};
  return { ...save, cash: save.cash + cash,
    prepSpending: cash ? { ...save.prepSpending, attendance: (save.prepSpending?.attendance ?? 0) + cash } : save.prepSpending,
    attendance: { date, step: index + 1, reward, bag, grants: (prev?.grants ?? 0) + Number(reward === 'grant') } };
}

export function buyItem(save: Save, id: Item): Save {
  const shop = save.support?.shop;
  const price = items[id].price;
  if (save.phase !== 'prep' || shop?.start !== periodStart(save.day) || !shop.goods.includes(id) ||
      shop.sold?.includes(id) || save.cash < price) return save;
  return { ...save, cash: save.cash - price, support: { ...save.support,
      shop: { ...shop, sold: [...(shop.sold ?? []), id] }, purchased: add(save.support?.purchased, id, 1) },
    prepSpending: { ...save.prepSpending, investment: (save.prepSpending?.investment ?? 0) + price,
      items: (save.prepSpending?.items ?? 0) + price } };
}

export function preservationTargets(save: Save) {
  const lots = stockLots(save);
  return ingredientKeys.filter(key => lots[key]?.some(lot => canPreserve(lot, save.day)));
}

function canPreserve(lot: IngredientLot, day: number) {
  return lot.quantity > 0 && lot.usableThrough >= day;
}

export function extendLots(lots: IngredientLots, day: number, expiringOnly: boolean) {
  const result = { ...lots };
  let changed = false;
  for (const key of ingredientKeys) {
    const rows = lots[key];
    if (!rows?.length) continue;
    result[key] = rows.map(lot => {
      if (!canPreserve(lot, day) || (expiringOnly && lot.usableThrough !== day)) return lot;
      changed = true;
      return { ...lot, usableThrough: lot.usableThrough + items.preserve.days };
    }).sort((a,b) => a.usableThrough - b.usableThrough);
  }
  return changed ? result : undefined;
}

export function useItem(save: Save, id: Item): Save {
  if (save.phase !== 'prep' || (id === 'fame' && !fameEnabled)) return save;
  const purchased = save.support?.purchased;
  const paid = (purchased?.[id] ?? 0) > 0;
  if (!paid && !(save.attendance?.bag[id])) return save;
  let next = save;
  if (id === 'preserve') {
    const ingredientLots = extendLots(stockLots(save), save.day, false);
    if (!ingredientLots) return save;
    next = { ...save, ingredientLots, ingredientValues: undefined };
  } else {
    if ((save.support?.until?.[id] ?? 0) >= save.day) return save;
    next = { ...save, support: { ...save.support, until: { ...save.support?.until,
      [id]: Math.min(totalOperatingDays, save.day + items[id].days - 1) } } };
  }
  if (paid) next.support = { ...next.support, purchased: add(purchased, id, -1) };
  else next.attendance = { ...save.attendance!, bag: add(save.attendance!.bag, id, -1) };
  return record(next, { action: id, source: paid ? 'shop' : 'attendance' });
}

export type Purchase =
  | { target: 'ingredients'; order: IngredientOrder }
  | { target: 'recipe'; id: Flavor }
  | { target: 'expansion'; from: StallLevel; to: StallLevel }
  | { target: 'equipment'; quote: ReturnType<typeof equipmentQuote> };
export type AdResult = 'completed' | 'declined' | 'failed';
export function offer(save: Save, target: Target, price: number) {
  const cost = discounted(price, target);
  if (!(save.phase === 'prep' && price > 0 && cost <= save.cash)) return;
  const rolls = save.support?.offers;
  if (target === 'expansion' || (target === 'equipment' && (price === flowerGrill.price || price === roaster.price)) || save.cash - price < dailyExpenses(save).total ||
      (rolls?.day === save.day && rolls.flags[target])) return cost;
}

export function quotePrice(save: Save, p: Purchase) {
  switch (p.target) {
    case 'ingredients': return ingredientOrderCost(save, p.order);
    case 'equipment': return equipmentTypes[p.quote.type]?.price ?? 0;
    case 'expansion': return stalls.at(save.stallLevel)?.cost ?? 0;
    case 'recipe': {
      const rule = recipes[p.id].unlock;
      return rule.kind === 'purchase' ? rule.cost : 0;
    }
  }
}
export function purchase(save: Save, p: Purchase, result: AdResult | 'normal'): Save {
  if (result === 'failed' || result === 'declined') return save;
  const ad = result === 'completed';
  const price = quotePrice(save, p);
  if (ad && offer(save, p.target, price) === undefined) return save;
  let next: Save;
  switch (p.target) {
    case 'ingredients': next = buyIngredientOrder(save, p.order, ad); break;
    case 'expansion': next = expandStall(save, p.from, p.to, ad); break;
    case 'equipment': next = installGrill(save, p.quote, ad); break;
    case 'recipe': next = purchaseRecipe(save, p.id, ad); break;
  }
  return ad && next !== save ? record(next, { action: p.target, source: 'ad', amount: price - (save.cash - next.cash) }) : next;
}

export type Crisis = 'extension' | 'supply';
function available(save: Save, action: Crisis | 'waiver') {
  const period = action === 'waiver' ? operatingYear : periodStart;
  return !save.support?.log?.some(n => n.action === action && period(n.day) === period(save.day));
}
export function shortages(save: Save, shift?: Shift): Ingredient[] {
  if (!available(save, 'supply')) return [];
  const ingredients = shift?.ingredients ?? save.ingredients;
  const keys: Ingredient[] = materialsFor(recipeState(save).active);
  return keys.filter(id => (ingredients[id] ?? 0) < balance.fish.orderUnit &&
    storage({ ...save, ingredients }, { [id]: policy.supplyPacks }).remaining >= 0);
}
export function canExtend(save: Save, shift?: Shift) {
  const lots = shift?.ingredientLots ?? stockLots(save);
  return save.day < totalOperatingDays && available(save, 'extension') &&
    ingredientKeys.some(id => lots[id]?.some(l => l.quantity > 0 && l.usableThrough === save.day));
}
export function crisisReward(save: Save, shift: Shift | undefined, action: Crisis, id: Ingredient | undefined, result: AdResult) {
  if (result !== 'completed' || save.phase !== 'prep' || shift?.energy?.rest || (shift && shift.elapsed >= shift.duration)) return;
  const inventory = shift ?? save;
  const lots = inventory.ingredientLots ?? stockLots(save);
  const ingredients = { ...inventory.ingredients };
  let ingredientLots: IngredientLots;
  if (action === 'extension') {
    if (!canExtend(save, shift)) return;
    ingredientLots = extendLots(lots, save.day, true)!;
  } else {
    if (!id || !shortages(save, shift).includes(id)) return;
    const quantity = policy.supplyPacks * packSize(id);
    ingredients[id] = (ingredients[id] ?? 0) + quantity;
    const batch = { quantity, value: 0, usableThrough: save.day + balance.fish.shelfLifeDays[id] - 1 };
    ingredientLots = { ...lots, [id]: [...(lots[id] ?? []), batch].sort((a,b) => a.usableThrough - b.usableThrough) };
  }
  const next = record(save, { action, source: 'ad', ingredient: id });
  return shift ? { save: next, shift: { ...shift, ingredients, ingredientLots } }
    : { save: { ...next, ingredients, ingredientLots, ingredientValues: undefined }, shift: undefined };
}

export type Rescue = { available: number; unpaid: number; waiver: number; grants: number };
export function rescueOptions(save: Save, closed: Save): Rescue | undefined {
  const last = closed.history.at(-1);
  const unpaid = last?.payment?.unpaid ?? 0;
  if (!unpaid || !last) return;
  const upkeep = last.upkeep ?? 0;
  const waiver = upkeep >= unpaid && available(save, 'waiver') ? upkeep : 0;
  const grants = save.attendance?.grants ?? 0;
  if (waiver || grants) return { available: last.payment!.available, unpaid, waiver, grants };
}
export function finish(save: Save, shift: Shift, choice?: 'grant' | 'waiver' | 'decline') {
  const closed = settle(save, shift);
  const options = rescueOptions(save, closed);
  if (!options || choice === 'decline') return { closed };
  if (choice === 'grant' && options.grants && save.attendance) {
    const next = record({ ...save, attendance: { ...save.attendance, grants: options.grants - 1 } },
      { action: 'grant', source: 'attendance', amount: options.unpaid });
    return { closed: settle(next, shift, undefined, options.unpaid) };
  }
  if (choice === 'waiver' && options.waiver) {
    const next = record(save, { action: 'waiver', source: 'ad', amount: options.waiver });
    return { closed: settle(next, shift, dailyExpenses(save, save.day, 0, shift.openingWages)) };
  }
  return { options };
}
