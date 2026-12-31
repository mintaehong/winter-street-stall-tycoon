import { productArt } from './productArt';
import { landscapeArt } from './landscapeArt';

const art = {
  book: require('../../assets/pocha/recipes/recipe_open_book.png'),
  close: require('../../assets/pocha/preparation/sales_menu/icon_sales_menu_close.png'),
  cooking: require('../../assets/pocha/new_game/cooking.png'),
  plus: require('../../assets/pocha/preparation/sales_menu/icon_sales_menu_plus.png'),
  remove: require('../../assets/pocha/preparation/sales_menu/icon_sales_menu_remove.png'),
  replace: require('../../assets/pocha/new_game/reset.png'),
  menu: landscapeArt.prep_icon_price,
  button_primary: require('../../assets/pocha/preparation/sales_menu/ui_sales_menu_button_primary.png'),
  close_button: require('../../assets/pocha/preparation/sales_menu/ui_sales_menu_close_button.png'),
  header: require('../../assets/pocha/preparation/sales_menu/ui_sales_menu_header.png'),
  modal_frame: require('../../assets/pocha/recipes/navigation/ui_recipe_modal_frame_744x366.png'),
  panel: require('../../assets/pocha/preparation/sales_menu/ui_sales_menu_panel.png'),
};

export const salesArt = {
  ...art, ...productArt,
};
