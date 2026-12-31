import type { Ingredient } from '../config/balance';
import { recipes } from '../config/progression';
import { materialArt as a } from './materialArt';
import { packageImage } from './packageImage';

const packs: Partial<Record<Ingredient, number>> = {
  batter: a.pack_fish_batter, flowerBatter: a.pack_flower_batter, beans: a.pack_red_bean, cream: a.pack_custard,
};
export const pack = (id: Ingredient) => packs[id] ?? packageImage(id);
export const nameOf = (id: Ingredient) => id === 'batter' ? '붕어빵 반죽' : id === 'flowerBatter' ? '국화빵 반죽' : recipes[id].ingredient;
export const bagCount = (count: number) => count + '봉';
