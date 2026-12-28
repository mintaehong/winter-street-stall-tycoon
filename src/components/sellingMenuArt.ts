import { flowerProducts } from './flowerArt';
import { landscapeArt } from './landscapeArt';
import { overviewArt } from './overviewArt';
import { salesArt } from './salesArt';

export const weatherIcons = {
  clear: overviewArt.icon_prep_weather_clear,
  lightSnow: require('../../assets/pocha/preparation/sales_menu/menu/icon_light_snow.png'),
  blizzard: landscapeArt.prep_icon_weather_blizzard,
};

export const dishes = {
  ...flowerProducts,
  beans: require('../../assets/pocha/preparation/sales_menu/food/fish_red_bean.png'),
  cream: require('../../assets/pocha/preparation/sales_menu/food/fish_custard.png'),
  chocolate: require('../../assets/pocha/preparation/sales_menu/food/fish_chocolate.png'),
  flowerBeans: require('../../assets/pocha/preparation/sales_menu/food/flower_red_bean.png'),
  flowerCream: require('../../assets/pocha/preparation/sales_menu/food/flower_custard.png'),
  cheese: salesArt.cheese, creamCheese: salesArt.creamCheese, dubai: salesArt.dubai,
  injeolmi: salesArt.injeolmi, pizza: salesArt.pizza, sweetPotato: salesArt.sweetPotato,
};

export const menuArt = {
  badge_no_equipment: require('../../assets/pocha/preparation/sales_menu/menu/badge_no_equipment.png'),
  badge_selling: require('../../assets/pocha/preparation/sales_menu/menu/badge_selling.png'),
  card_available: require('../../assets/pocha/preparation/sales_menu/menu/card_available.png'),
  card_no_equipment: require('../../assets/pocha/preparation/sales_menu/menu/card_no_equipment.png'),
  card_selling: require('../../assets/pocha/preparation/sales_menu/menu/card_selling.png'),
  icon_cooking_skill: require('../../assets/pocha/preparation/sales_menu/menu/icon_cooking_skill.png'),
  icon_recipe_book: require('../../assets/pocha/preparation/sales_menu/menu/icon_recipe_book.png'),
  icon_sales_list: require('../../assets/pocha/preparation/sales_menu/menu/icon_sales_list.png'),
  slot_empty: require('../../assets/pocha/preparation/sales_menu/menu/slot_empty.png'),
  slot_filled: require('../../assets/pocha/preparation/sales_menu/menu/slot_filled.png'),
};
