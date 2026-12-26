import { flowerProducts } from './flowerArt';
import { landscapeArt } from './landscapeArt';

const art = {
  book: require('../../assets/pocha/recipes/recipe_open_book.png'),
  close: require('../../assets/pocha/preparation/sales_menu/icon_sales_menu_close.png'),
  cooking: require('../../assets/pocha/new_game/cooking.png'),
  plus: require('../../assets/pocha/preparation/sales_menu/icon_sales_menu_plus.png'),
  remove: require('../../assets/pocha/preparation/sales_menu/icon_sales_menu_remove.png'),
  replace: require('../../assets/pocha/new_game/reset.png'),
  menu: landscapeArt.prep_icon_price,
  cheese: require('../../assets/pocha/preparation/sales_menu/icon_sales_recipe_cheese.png'),
  chocolate: require('../../assets/pocha/preparation/sales_menu/icon_sales_recipe_chocolate.png'),
  creamCheese: require('../../assets/pocha/preparation/sales_menu/icon_sales_recipe_cream_cheese.png'),
  cream: require('../../assets/pocha/preparation/sales_menu/icon_sales_recipe_custard.png'),
  dubai: require('../../assets/pocha/preparation/sales_menu/icon_sales_recipe_dubai_chocolate.png'),
  injeolmi: require('../../assets/pocha/preparation/sales_menu/icon_sales_recipe_injeolmi.png'),
  pizza: require('../../assets/pocha/preparation/sales_menu/icon_sales_recipe_pizza.png'),
  beans: require('../../assets/pocha/preparation/sales_menu/icon_sales_recipe_red_bean.png'),
  sweetPotato: require('../../assets/pocha/preparation/sales_menu/icon_sales_recipe_sweet_potato.png'),
  button_primary: require('../../assets/pocha/preparation/sales_menu/ui_sales_menu_button_primary.png'),
  close_button: require('../../assets/pocha/preparation/sales_menu/ui_sales_menu_close_button.png'),
  header: require('../../assets/pocha/preparation/sales_menu/ui_sales_menu_header.png'),
  modal_frame: require('../../assets/pocha/recipes/navigation/ui_recipe_modal_frame_744x366.png'),
  panel: require('../../assets/pocha/preparation/sales_menu/ui_sales_menu_panel.png'),
};

export const salesArt = {
  ...art, ...flowerProducts,
};
