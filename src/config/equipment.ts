import { defaultFood, type FoodId } from './foods';
import { balance } from './balance';

export const grill = {
  type: 'bungeoppang_grill', foodId: defaultFood, name: '붕어빵 틀', price: 50_000, category: 'fish',
  slots: balance.fish.slotCount, rule: 'twoSides', space: 1, asset: 'griddle',
} as const;

export const flowerGrill = {
  ...grill, type: 'gukhwappang_grill', foodId: 'gukhwappang', name: '국화빵 틀', price: 70_000, slots: 10,
  category: 'gukhwappang',
} as const;
export const roaster = {
  ...grill, type: 'sweet_potato_roaster', foodId: 'roastedSweetPotato', name: '군고구마 구이통',
  price: 100_000, slots: 4, category: 'roastedSweetPotato', rule: 'drawer', asset: 'roaster',
} as const;
export const equipmentTypes = { [grill.type]: grill, [flowerGrill.type]: flowerGrill, [roaster.type]: roaster };
export type Equipment = {
  id: string; type: keyof typeof equipmentTypes; foodId: FoodId; position: number; day: number; price: number;
  transaction?: string; upgrade?: number; employeeId?: string;
};

export const starter = (device: typeof grill | typeof flowerGrill | typeof roaster = grill): Equipment => ({
  id: 'starter', type: device.type, foodId: device.foodId, position: 1, day: 1, price: device.price,
});

export const usedSpace = (items: Equipment[]) =>
  items.reduce((sum, item) => sum + equipmentTypes[item.type].space, 0);

export const slotLayout = (items: Equipment[]) => items.flatMap(item =>
  Array.from({ length: equipmentTypes[item.type].slots }, (_, i) => ({
    equipmentId: item.id, ...(item.type === roaster.type ? { drawer: true } : {}), ...(item.foodId === 'gukhwappang' ? { flower: true } : {}), slotId: item.id + '/' + (i + 1),
  })));
