import type { RecipeId } from '../config/progression';
import { flowerProducts } from './flowerArt';

import { roasterArt as roast } from './roasterArt';

export const productArt = {
  roastChestnut: roast.cut, roastPumpkin: roast.cut, roastHoney: roast.cut, roastPurple: roast.cut,
  roastButter: roast.cut, roastCheese: roast.cut, roastBrulee: roast.cut, roastIce: roast.cut,
  ...flowerProducts,
  beans: require('../../assets/pocha/preparation/sales_menu/food/fish_red_bean.png'),
  cream: require('../../assets/pocha/preparation/sales_menu/food/fish_custard.png'),
  chocolate: require('../../assets/pocha/preparation/sales_menu/food/fish_chocolate.png'),
  cheese: require('../../assets/pocha/preparation/staff/fish_cheese.png'),
  pizza: require('../../assets/pocha/preparation/sales_menu/food/fish_pizza.png'),
  sweetPotato: require('../../assets/pocha/preparation/sales_menu/food/fish_sweet_potato.png'),
  creamCheese: require('../../assets/pocha/preparation/sales_menu/food/fish_cream_cheese.png'),
  injeolmi: require('../../assets/pocha/preparation/sales_menu/food/fish_injeolmi.png'),
  dubai: require('../../assets/pocha/preparation/sales_menu/food/fish_dubai_chocolate.png'),
} satisfies Record<RecipeId, number>;
