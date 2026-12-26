import type { Ingredient } from '../config/balance';
import { recipeArt } from './recipeArt';

export const packages = {
  batter: require('../../assets/pocha/ingredients/batter_5kg.png'),
  beans: require('../../assets/pocha/ingredients/red_bean_3kg.png'),
  cream: require('../../assets/pocha/ingredients/custard_1kg.png'),
};
export const packageImage = (id: Ingredient) => id === 'flowerBatter' ? packages.batter : id === 'batter' || id === 'beans' || id === 'cream' ? packages[id] : recipeArt(id)?.pack;
