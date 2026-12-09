import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import type { Ingredient } from '../config/balance';
import { buyIngredientOrder, newGame, nextDay, operateSlot, sell, setSchedule, settle, startShift, tick } from '../engine/game';
import type { Character, IngredientOrder, Save, Schedule, Shift } from '../types/game';

const key = 'winter-stall.save';
type State = {
  save: Save | null; shift: Shift | null; loaded: boolean; busy: boolean; paused: boolean; error: string | null;
  load(): Promise<void>; create(character: Character): Promise<boolean>; orderIngredients(order: IngredientOrder): Promise<boolean>;
  schedule(value: Schedule): Promise<boolean>; next(): Promise<boolean>;
  start(): void; close(): Promise<boolean>; step(delta: number): void; slot(index: number, ingredient: Ingredient): void;
  serve(id: number): void; pause(): void;
};

export const useGame = create<State>((set, get) => {
  async function commit(save: Save, endShift = false) {
    if (get().busy || save === get().save) return false;
    set({ busy: true, error: null });
    try {
      await AsyncStorage.setItem(key, JSON.stringify(save));
      set({ save, ...(endShift ? { shift: null, paused: false } : {}) });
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
    save: null, shift: null, loaded: false, busy: false, paused: false, error: null,
    async load() {
      if (get().loaded || get().busy) return;
      set({ busy: true, error: null });
      try {
        const raw = await AsyncStorage.getItem(key);
        const save: Save | null = raw === null ? null : JSON.parse(raw);
        if (raw !== null && save?.version !== 1) throw new Error('Unsupported save');
        set({ save, loaded: true });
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
