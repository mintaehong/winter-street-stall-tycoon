import { statChanges, type StatChange } from '../engine/statChanges';
import { develop, syncDevelopment } from '../engine/selfDevelopment';
import type { Stat } from '../config/balance';
import { preview } from '../engine/energy';
import { buyItem, claimAttendance, crisisReward, finish, prepareSupport, purchase, useItem,
  type AdResult, type Crisis, type Purchase, type Rescue } from '../engine/items';
import type { Item } from '../config/items';
import { readNews } from '../engine/news';
import { prepareEvents } from '../engine/events';
import { assignStaff } from '../engine/staff';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { equipmentQuote, installGrill, expandStall } from '../engine/economy';
import { defaultFood, type FoodId } from '../config/foods';
import { carryFoodProgress, checkFoodProgress } from '../engine/foods';
import { starter } from '../config/equipment';
import { operatingYear } from '../engine/calendar';
import { defaultStats } from '../config/balance';
import { stallAt, type StallLevel } from '../config/stalls';
import { decodeGame, encodeGame } from './checkpoint';
import { balance, type Flavor, type Ingredient } from '../config/balance';
import { collectionIds, titleTargets, type TitleId } from '../config/progression';
import { type SlotInput, buyIngredientOrder, newGame, nextDay, nextYear, operateSlot, restShift, sell, setSchedule, startShift, tick } from '../engine/game';
import { careerState, collectTitles, completeRecipeEvent, equipTitle, menuIssue, purchaseRecipe, selectRecipes, type RecipeEvent } from '../engine/progression';
import type { Character, IngredientOrder, Save, Schedule, Shift, TitleCollection } from '../types/game';

function recordTitles(save: Save, found: TitleId[]): Save {
  const growth = save.growth;
  return { ...save, runTitles: [...(save.runTitles ?? []), ...found],
    growth: growth && { ...growth, titles: { ...growth.titles, ...Object.fromEntries(found.map(id => [id, save.day])) } } };
}

declare const __DEV__: boolean;
const primary = 'winter-stall.save';
const sandbox = primary + '.qa002';
type Review = { day: number; cash: number; level: StallLevel; count: number; score: number; load: number };

type State = {
  developmentGranted?: boolean;
  changes: StatChange[]; dismissChange(change: StatChange): void;
  develop(expected: Save, stat: Stat): Promise<boolean>;
  rescue?: Rescue;
  buyItem(id: Item): Promise<boolean>;
  useItem(id: Item): Promise<boolean>;
  claim(): Promise<boolean>;
  checkout(expected: Save, order: Purchase, result: AdResult | 'normal'): Promise<boolean>;
  crisis(action: Crisis, id: Ingredient | undefined, result: AdResult): Promise<boolean>;
  readNews(id: string): Promise<boolean>;
  staff(team: NonNullable<Save['employees']>): Promise<boolean>;
  testing: boolean;
  review(request: Review | 'resume' | 'exit'): Promise<boolean>;
  purchaseEquipment(request: ReturnType<typeof equipmentQuote>): Promise<boolean>;
  expand(from: StallLevel, to: StallLevel): Promise<boolean>;
  save: Save | null; shift: Shift | null; loaded: boolean; busy: boolean; paused: boolean; error: string | null;
  titles: TitleCollection; newTitles: TitleId[];
  load(): Promise<void>; create(character: Character, food?: FoodId): Promise<boolean>; dismissFoodUnlocks(): Promise<void>; readFood(id: FoodId): Promise<boolean>; orderIngredients(order: IngredientOrder): Promise<boolean>;
  schedule(value: Schedule): Promise<boolean>; next(): Promise<boolean>; nextSeason(): Promise<boolean>;
  rest(): void; start(): void; close(choice?: 'grant' | 'waiver' | 'decline'): Promise<boolean>; step(delta: number): void; slot(index: number | Shift['slots'][number], ingredient: SlotInput): void;
  serve(id: number): void; pause(): void; suspend(): void;
  unlockRecipe(id: Flavor): Promise<boolean>; menu(ids: Flavor[]): Promise<boolean>;
  completeRecipeEvent(event: RecipeEvent): Promise<boolean>;
  equip(id?: TitleId): Promise<boolean>; dismissTitle(id: TitleId): void; readTitle(id: TitleId): Promise<void>;
};

export const useGame = create<State>((set, get) => {
  let key = primary;
  let writes = Promise.resolve();
  let checkpointElapsed = 0;
  function write(snapshot: string) {
    const pending = writes.then(() => AsyncStorage.setItem(key, snapshot));
    writes = pending.catch(() => undefined);
    return pending;
  }

  // Keep only the latest pending shift while storage is busy. A prep/close
  // commit always queues behind this write and cannot be replaced by it.
  let queuedShift: (() => string) | undefined;
  function checkpoint() {
    const { save, shift, busy, titles } = get();
    if (!save || !shift || busy) return;
    checkpointElapsed = shift.elapsed;
    const pending = !!queuedShift;
    queuedShift = () => encodeGame(save, titles, shift);
    if (pending) return;
    writes = writes.then(() => {
      const snapshot = queuedShift!;
      queuedShift = undefined;
      return AsyncStorage.setItem(key, snapshot());
    }).catch(() => {
      const current = get();
      if (current.save === save && current.shift && !current.busy) set({ error: '영업 중 저장에 실패했습니다.' });
    });
  }

  async function commit(save: Save, endShift = false, growthFrom?: Save) {
    if (get().busy || save === get().save) return false;
    set({ busy: true, error: null });
    try {
      save = syncDevelopment(prepareSupport(prepareEvents(save)));
      const career = careerState(save);
      if (save.cash < titleTargets.lowCash && !career.hadLowCash) save = { ...save, career: { ...career, hadLowCash: true } };
      const { collection, found } = collectTitles(get().titles, save, new Date().toISOString());
      if (found.length) save = recordTitles(save, found);
      await write(encodeGame(save, collection));
      set({ save,
        ...(endShift ? { developmentGranted: !!growthFrom && (save.development?.granted ?? 0) > (growthFrom.development?.granted ?? 0) } : {}),
        changes: growthFrom ? statChanges(growthFrom, save) : [], titles: collection, newTitles: (save.day === 1 && save.phase === 'prep' && endShift
        ? found : [...get().newTitles, ...found]).filter(id => collectionIds.includes(id)),
        ...(endShift ? { shift: null, paused: false, rescue: undefined } : {}) });
      return true;
    } catch {
      set({ error: '저장에 실패했습니다. 다시 시도해 주세요.', ...(endShift ? { paused: true } : {}) });
      return false;
    } finally {
      set({ busy: false });
    }
  }

  function update(operation: (save: Save) => Save, trackGrowth = false) {
    const { save, shift } = get();
    return save && !shift && save.phase !== 'runComplete' ? commit(operation(save), false, trackGrowth ? save : undefined) : Promise.resolve(false);
  }

  function play(operation: (save: Save, shift: Shift) => Shift) {
    const { save, shift, busy, paused } = get();
    if (!save || !shift || busy || paused || shift.energy?.rest) return false;
    const next = operation(save, shift);
    if (next === shift) return false;
    const nextSave = next.stats.buyers !== shift.stats.buyers ? checkFoodProgress(save, next) : save;
    set({ save: nextSave, shift: next });
    if (next.energy?.remaining === 0) { checkpoint(); void get().close(); }
    return true;
  }

  return {
    changes: [],
    dismissChange: change => set(state => state.changes[0] === change ? { changes: state.changes.slice(1) } : state),
    testing: false,
    async review(request) {
      if (typeof __DEV__ === 'undefined' || !__DEV__ || get().busy || get().shift || get().save?.phase !== 'prep') return false;
      set({ busy: true, error: null });
      try {
        await writes;
        const target = request === 'exit' ? primary : sandbox;
        let raw: string | null;
        if (typeof request === 'string') {
          raw = await AsyncStorage.getItem(target);
        } else {
          const { day, cash, level, count, score, load } = request;
          if (!Object.values(request).every(Number.isSafeInteger) || day < 1 || day > 300 ||
              cash < 0 || cash > 999999999999 || !stallAt(level) || count < 1 || count > stallAt(level).maxCookingEquipment ||
              score < 0 || score > 1000 || load < 0 || load > 100) throw Error('Invalid review setup');
          let save = newGame({ owner: '검수', shop: '검수 전용', stats: defaultStats })!;
          const equipment = Array.from({length: count}, (_,i) =>
            i ? { ...starter(), id: 'test-' + i, position: i+1, price: 0 } : starter());
          Object.assign(save, { day, year: operatingYear(day), cash, equipment, stallLevel: level,
            ingredients: { batter: 100, beans: 100, cream: 50 } });
          Object.assign(save.fame, { score, peak: score });
          save = prepareSupport(save);
          const shift = load ? tick(save, { ...startShift(save),
            arrivals: Array.from({length: load}, (_,i) => i+1), returnVisits: {} }, load) : undefined;
          raw = encodeGame(save, {}, shift);
        }
        const { save, titles, shift } = decodeGame(raw);
        if (!save) throw Error('Missing checkpoint');
        if (typeof request !== 'string') await AsyncStorage.setItem(target, raw!);
        key = target;
        checkpointElapsed = shift?.elapsed ?? 0;
        set({ testing: key === sandbox, save, titles, shift: shift ?? null, paused: !!shift, newTitles: [] });
        return true;
      } catch {
        set({ error: '검수 전환 실패 · 저장 여부와 값을 확인하세요.' });
        return false;
      } finally {
        set({ busy: false });
      }
    },
    save: null, shift: null, loaded: false, busy: false, paused: false, error: null, titles: {}, newTitles: [],
    async load() {
      if (get().loaded || get().busy) return;
      set({ busy: true, error: null });
      try {
        const raw = await AsyncStorage.getItem(key);
        const decoded = decodeGame(raw);
        let { save } = decoded;
        const { shift, titles } = decoded;
        if (save && !shift) save = syncDevelopment(prepareSupport(prepareEvents(save)));
        // Preserve the previous payload before any migration writes the new envelope.
        if (raw && JSON.parse(raw).schema !== 3 && await AsyncStorage.getItem(key + '.legacy') === null) {
          await AsyncStorage.setItem(key + '.legacy', raw);
        }
        const { collection, found } = save ? collectTitles(titles, save, new Date().toISOString())
          : { collection: titles, found: [] };
        if (save) {
          if (found.length) save = recordTitles(save, found);
          const migrated = encodeGame(save, collection, shift);
          if (migrated !== raw) await write(migrated);
        }
        checkpointElapsed = shift?.elapsed ?? 0;
        set({ save, shift: shift ?? null, paused: !!shift, loaded: true, titles: collection, newTitles: found.filter(id => collectionIds.includes(id)) });
      } catch {
        set({ error: '저장 데이터를 불러오지 못했습니다.' });
      } finally {
        set({ busy: false });
      }
      const restored = get().shift;
      if (restored?.energy?.rest || restored?.energy?.remaining === 0) await get().close();
    },
    create(character, food = defaultFood) {
      const { save: previous, shift } = get();
      const progress = previous ? carryFoodProgress(previous, shift) : undefined;
      const save = newGame(character, previous?.initialLimits, food, progress);
      const attendance = previous?.attendance;
      if (save && attendance) save.attendance = attendance;
      return save && get().loaded ? commit(save, true) : Promise.resolve(false);
    },
    readFood: id => update(save => {
      const progress = save.foodProgress;
      const unread = progress?.unread ?? progress?.pending;
      return progress && unread?.includes(id)
        ? { ...save, foodProgress: { ...progress, unread: unread.filter(food => food !== id) } } : save;
    }),
    async dismissFoodUnlocks() {
      const { save, shift, busy, titles } = get();
      const progress = save?.foodProgress;
      if (busy || !save) return;
      const next = progress?.pending.length
        ? { ...save, foodProgress: { ...progress, pending: progress.pending.slice(1), unread: progress.unread ?? progress.pending } }
        : save.recipes?.pending?.length
          ? { ...save, recipes: { ...save.recipes, pending: save.recipes.pending.slice(1) } } : null;
      if (!next) return;
      set({ busy: true, error: null });
      try {
        await write(encodeGame(next, titles, shift ?? undefined));
        set({ save: next });
      } catch {
        set({ error: '획득 알림을 저장하지 못했습니다.' });
      } finally {
        set({ busy: false });
      }
    },
    develop: (expected, stat) => update(save => save === expected ? develop(save, stat) : save, true),
    buyItem: id => update(save => buyItem(save, id)),
    useItem: id => update(save => useItem(save, id)),
    claim: () => update(save => claimAttendance(save)),
    checkout: (expected, order, result) => update(save => save === expected ? purchase(save, order, result) : save),
    async crisis(action, id, result) {
      const { save, shift, busy, rescue, paused } = get();
      if (!save || busy || rescue || (shift && !paused)) return false;
      const next = crisisReward(save, shift ?? undefined, action, id, result);
      if (!next) return false;
      if (!next.shift) return commit(next.save);
      set({ busy: true, error: null });
      try {
        await write(encodeGame(next.save, get().titles, next.shift));
        set({ save: next.save, shift: next.shift });
        return true;
      } catch {
        set({ error: '위기 지원을 저장하지 못했습니다.' });
        return false;
      } finally {
        set({ busy: false });
      }
    },
    readNews: id => update(save => readNews(save, id)),
    staff: team => update(save => assignStaff(save, team)),
    purchaseEquipment: request => update(save => installGrill(save, request)),
    expand: (from, to) => update(save => expandStall(save, from, to)),
    orderIngredients: order => update(save => buyIngredientOrder(save, order)),
    unlockRecipe: id => update(save => purchaseRecipe(save, id)),
    menu: ids => update(save => selectRecipes(save, ids)),
    completeRecipeEvent: event => update(save => completeRecipeEvent(save, event)),
    equip: id => update(save => equipTitle(save, get().titles, id)),
    async readTitle(id) {
      const { save, shift, titles, busy } = get();
      const entry = titles[id];
      if (!save || busy || !entry?.unread) return;
      const next = { ...titles, [id]: { ...entry, unread: false } };
      set({ busy: true, error: null });
      try {
        await write(encodeGame(save, next, shift ?? undefined));
        set({ titles: next });
      } catch {
        set({ error: '칭호 열람 기록을 저장하지 못했습니다.' });
      } finally {
        set({ busy: false });
      }
    },
    dismissTitle: id => set(state => ({ newTitles: state.newTitles.filter(item => item !== id) })),
    schedule: value => update(save => setSchedule(save, value)),
    next: () => update(nextDay),
    nextSeason: () => update(nextYear),
    rest() {
      const { save, busy, shift } = get();
      if (!save || save.phase !== 'prep' || busy || shift) return;
      set({ shift: restShift(save), paused: true });
      checkpoint();
      void get().close();
    },
    start() {
      const { save, busy, shift } = get();
      if (save?.phase !== 'prep' || busy || shift) return;
      if (save.schedule.restToday) { get().rest(); return; }
      if (preview(save).blocked) { set({ error: '개점 시간을 늦추거나 휴무하세요.' }); return; }
      const issue = menuIssue(save);
      if (issue) { set({ error: issue }); return; }
      set({ shift: startShift(save), paused: false, error: null });
      checkpoint();
    },
    async close(choice) {
      const { save, shift, busy, rescue } = get();
      if (!save || !shift || busy || (!!choice !== !!rescue)) return false;
      const result = finish(save, shift, choice);
      if (result.options) {
        set({ rescue: result.options, paused: true });
        checkpoint();
        return false;
      }
      return commit(result.closed, true, save);
    },
    step(delta) {
      play((save, shift) => tick(save, shift, delta));
      const { shift, busy, paused } = get();
      if (shift && !busy && !paused) {
        if (shift.elapsed >= shift.duration) void get().close();
        else if (shift.elapsed - checkpointElapsed >= balance.run.autosaveMs) checkpoint();
      }
    },
    slot(index, ingredient) {
      if (play((save, shift) => operateSlot(save, shift, index, ingredient))) checkpoint();
    },
    serve(id) {
      if (play((save, shift) => sell(save, shift, id))) checkpoint();
    },
    pause() {
      const { shift, paused, busy } = get();
      if (!shift || busy || get().rescue) return;
      set({ paused: !paused });
      if (!paused) checkpoint();
    },
    suspend() {
      if (!get().shift) return;
      set({ paused: true });
      checkpoint();
    },
  };
});
