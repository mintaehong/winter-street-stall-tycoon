import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const key = 'winter-stall.settings';
const defaults = { bgm: 100, sfx: 100, vibration: true };
type Preferences = typeof defaults;
export const volume = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

let writes = Promise.resolve();
let loading: Promise<void> | undefined;

export const useSettings = create<{
  values: Preferences;
  ready: boolean;
  error: string;
  load: () => Promise<void>;
  update: (patch: Partial<Preferences>) => void;
}>((set, get) => ({
  values: defaults, ready: false, error: '',
  load: () => loading ??= AsyncStorage.getItem(key).then(raw => {
    const data = raw && JSON.parse(raw);
    set({ values: {
      bgm: Number.isFinite(data?.bgm) ? volume(data.bgm) : defaults.bgm,
      sfx: Number.isFinite(data?.sfx) ? volume(data.sfx) : defaults.sfx,
      vibration: typeof data?.vibration === 'boolean' ? data.vibration : defaults.vibration,
    } });
  }).catch(() => set({ error: '설정을 불러오지 못했어요' })).finally(() => set({ ready: true })),
  update: patch => {
    const values = { ...get().values, ...patch };
    set({ values });
    // Skip intermediate drag positions while a device write is in progress.
    writes = writes.then(async () => {
      if (get().values !== values) return;
      await AsyncStorage.setItem(key, JSON.stringify(values));
      set({ error: '' });
    }).catch(() => set({ error: '설정을 저장하지 못했어요' }));
  },
}));
