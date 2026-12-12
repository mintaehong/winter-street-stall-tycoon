import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import type { Flavor, Ingredient } from '../config/balance';
import { titleTargets, type TitleId } from '../config/progression';
import { buyIngredientOrder, newGame, nextDay, operateSlot, sell, setSchedule, settle, startShift, tick } from '../engine/game';
import { careerState, collectTitles, completeRecipeEvent, equipTitle, purchaseRecipe, selectRecipes, type RecipeEvent } from '../engine/progression';
import type { Character, IngredientOrder, Save, Schedule, Shift, TitleCollection } from '../types/game';

const key = 'winter-stall.save';
type StoredGame = { schema: 2; save: Save | null; titles: TitleCollection };
type State = {
  save: Save | null; shift: Shift | null; loaded: boolean; busy: boolean; paused: boolean; error: string | null;
  titles: TitleCollection; newTitles: TitleId[];
  load(): Promise<void>; create(character: Character): Promise<boolean>; orderIngredients(order: IngredientOrder): Promise<boolean>;
  schedule(value: Schedule): Promise<boolean>; next(): Promise<boolean>;
  start(): void; close(): Promise<boolean>; step(delta: number): void; slot(index: number, ingredient: Ingredient): void;
  serve(id: number): void; pause(): void;
  unlockRecipe(id: Flavor): Promise<boolean>; menu(ids: Flavor[]): Promise<boolean>;
  completeRecipeEvent(event: RecipeEvent): Promise<boolean>;
  equip(id?: TitleId): Promise<boolean>; dismissTitle(id: TitleId): void;
};

export const useGame = create<State>((set, get) => {
  async function commit(save: Save, endShift = false) {
    if (get().busy || save === get().save) return false;
    set({ busy: true, error: null });
    try {
      const career = careerState(save);
      if (save.cash < titleTargets.lowCash && !career.hadLowCash) save = { ...save, career: { ...career, hadLowCash: true } };
      const { collection, found } = collectTitles(get().titles, save, new Date().toISOString());
      const stored: StoredGame = { schema: 2, save, titles: collection };
      await AsyncStorage.setItem(key, JSON.stringify(stored));
      set({ save, titles: collection, newTitles: [...get().newTitles, ...found],
        ...(endShift ? { shift: null, paused: false } : {}) });
      return true;
    } catch {
      set({ error: '저장에 실패했습니다. 다시 시도해 주세요.', ...(endShift ? { paused: true } : {}) });
      return false;
    } finally {
      set({ busy: false });
    }
  }

  function update(operation: (save: Save) => Save) {
    const { save, shift } = get();
    return save && !shift ? commit(operation(save)) : Promise.resolve(false);
  }

  function play(operation: (save: Save, shift: Shift) => Shift) {
    const { save, shift, busy, paused } = get();
    if (save && shift && !busy && !paused) set({ shift: operation(save, shift) });
  }

  return {
    save: null, shift: null, loaded: false, busy: false, paused: false, error: null, titles: {}, newTitles: [],
    async load() {
      if (get().loaded || get().busy) return;
      set({ busy: true, error: null });
      try {
        const raw = await AsyncStorage.getItem(key);
        const stored: StoredGame | Save | null = raw === null ? null : JSON.parse(raw);
        const envelope = stored && 'schema' in stored && stored.schema === 2 ? stored : undefined;
        const save = envelope ? envelope.save : stored as Save | null;
        if (save && save.version !== 1) throw new Error('Unsupported save');
        const { collection, found } = save ? collectTitles(envelope?.titles ?? {}, save, new Date().toISOString())
          : { collection: envelope?.titles ?? {}, found: [] };
        if (raw && (!envelope || found.length)) {
          const next: StoredGame = { schema: 2, save, titles: collection };
          await AsyncStorage.setItem(key, JSON.stringify(next));
        }
        set({ save, loaded: true, titles: collection, newTitles: found });
      } catch {
        set({ error: '저장 데이터를 불러오지 못했습니다.' });
      } finally {
        set({ busy: false });
      }
    },
    create(character) {
      const save = newGame(character);
      return save && get().loaded ? commit(save, true) : Promise.resolve(false);
    },
    orderIngredients: order => update(save => buyIngredientOrder(save, order)),
    unlockRecipe: id => update(save => purchaseRecipe(save, id)),
    menu: ids => update(save => selectRecipes(save, ids)),
    completeRecipeEvent: event => update(save => completeRecipeEvent(save, event)),
    equip: id => update(save => equipTitle(save, get().titles, id)),
    dismissTitle: id => set(state => ({ newTitles: state.newTitles.filter(item => item !== id) })),
    schedule: value => update(save => setSchedule(save, value)),
    next: () => update(nextDay),
    start() {
      const { save, busy, shift } = get();
      if (save?.phase === 'prep' && !busy && !shift) set({ shift: startShift(save), paused: false, error: null });
    },
    close() {
      const { save, shift } = get();
      return save && shift ? commit(settle(save, shift), true) : Promise.resolve(false);
    },
    step(delta) {
      play((save, shift) => tick(save, shift, delta));
      const { shift, busy, paused } = get();
      if (shift && shift.elapsed >= shift.duration && !busy && !paused) void get().close();
    },
    slot: (index, ingredient) => play((save, shift) => operateSlot(save, shift, index, ingredient)),
    serve: id => play((save, shift) => sell(save, shift, id)),
    pause() {
      const { shift, paused, busy } = get();
      if (shift && !busy) set({ paused: !paused });
    },
  };
});
