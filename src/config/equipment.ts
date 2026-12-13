import { balance } from './balance';

export const grill = {
  type: 'bungeoppang_grill', name: '붕어빵 틀', price: 50_000, category: 'fish',
  slots: balance.fish.slotCount, rule: 'twoSides', space: 1, asset: 'griddle',
} as const;

export const equipmentTypes = { [grill.type]: grill };
export type Equipment = {
  id: string; type: keyof typeof equipmentTypes; position: number; day: number; price: number;
  transaction?: string; upgrade?: number; employeeId?: string;
};

export const starter = (): Equipment => ({
  id: 'starter', type: grill.type, position: 1, day: 1, price: balance.finance.machine,
});

export const usedSpace = (items: Equipment[]) =>
  items.reduce((sum, item) => sum + equipmentTypes[item.type].space, 0);

export const slotLayout = (items: Equipment[]) => items.flatMap(item =>
  Array.from({ length: equipmentTypes[item.type].slots }, (_, i) => ({
    equipmentId: item.id, slotId: item.id + '/' + (i + 1),
  })));
