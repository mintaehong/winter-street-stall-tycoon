import { flowerProducts } from './flowerArt';
const icons = {
  beans: require('../../assets/pocha/recipes/navigation/bungeoppang_red_bean_cut_trimmed.png'),
  cream: require('../../assets/pocha/recipes/navigation/bungeoppang_custard_cut_trimmed.png'),
  chocolate: require('../../assets/pocha/recipes/navigation/bungeoppang_chocolate_cut_trimmed.png'),
  cheese: require('../../assets/pocha/recipes/navigation/bungeoppang_cheese_cut_trimmed.png'),
  pizza: require('../../assets/pocha/recipes/navigation/bungeoppang_pizza_cut_trimmed.png'),
  book: require('../../assets/pocha/recipes/navigation/recipe_closed_book_trimmed.png'),
  coin: require('../../assets/pocha/recipes/navigation/recipe_coin_trimmed.png'),
  cash: require('../../assets/pocha/recipes/navigation/icon_prep_cash_trimmed.png'),
  balance: require('../../assets/pocha/recipes/navigation/ui_report_cash_icon_trimmed.png'),
  check: require('../../assets/pocha/recipes/navigation/icon_prep_normal_trimmed.png'),
  lock: require('../../assets/pocha/recipes/navigation/recipe_lock_trimmed.png'),
  glow: require('../../assets/pocha/recipes/navigation/recipe_gold_glow_trimmed.png'),
  sparkles: require('../../assets/pocha/recipes/navigation/recipe_sparkles_trimmed.png'),
  alert: require('../../assets/pocha/recipes/navigation/recipe_warning_icon_trimmed.png'),
  section: require('../../assets/pocha/recipes/navigation/recipe_section_title_168x30.png'),
};

export const recipeIcons = {
  ...icons, ...flowerProducts,
};

export const wideRecipeUI = {
  frame: require('../../assets/pocha/recipes/navigation/ui_recipe_modal_frame_744x366.png'),
  page: require('../../assets/pocha/recipes/navigation/recipe_paper_716x254.png'),
  row: require('../../assets/pocha/recipes/navigation/recipe_paper_700x61.png'),
  left: require('../../assets/pocha/recipes/navigation/recipe_paper_281x238.png'),
  right: require('../../assets/pocha/recipes/navigation/recipe_paper_413x238.png'),
  tab: require('../../assets/pocha/recipes/navigation/recipe_button_secondary_174x44.png'),
  selected: require('../../assets/pocha/recipes/navigation/recipe_badge_yellow_174x44.png'),
  action: require('../../assets/pocha/recipes/navigation/recipe_button_primary_150x44.png'),
  remove: require('../../assets/pocha/recipes/navigation/recipe_button_secondary_150x44.png'),
  apply: require('../../assets/pocha/recipes/navigation/recipe_button_primary_716x44.png'),
  cancel: require('../../assets/pocha/recipes/navigation/recipe_button_secondary_300x44.png'),
  buy: require('../../assets/pocha/recipes/navigation/recipe_button_primary_406x44.png'),
  disabled: require('../../assets/pocha/recipes/navigation/ui_prep_start_button_disabled_406x44.png'),
  tile: require('../../assets/pocha/recipes/navigation/recipe_value_tile_396x36.png'),
  debt: require('../../assets/pocha/recipes/navigation/recipe_badge_red_396x36.png'),
  warning: require('../../assets/pocha/recipes/navigation/recipe_warning_396x74.png'),
};

export const smallRecipeUI = {
  frame: require('../../assets/pocha/recipes/navigation/ui_recipe_modal_frame_544x304.png'),
  page: require('../../assets/pocha/recipes/navigation/recipe_paper_516x192.png'),
  row: require('../../assets/pocha/recipes/navigation/recipe_paper_500x62.png'),
  left: require('../../assets/pocha/recipes/navigation/recipe_paper_201x176.png'),
  right: require('../../assets/pocha/recipes/navigation/recipe_paper_293x176.png'),
  tab: require('../../assets/pocha/recipes/navigation/recipe_button_secondary_124x44.png'),
  selected: require('../../assets/pocha/recipes/navigation/recipe_badge_yellow_124x44.png'),
  action: require('../../assets/pocha/recipes/navigation/recipe_button_primary_118x44.png'),
  remove: require('../../assets/pocha/recipes/navigation/recipe_button_secondary_118x44.png'),
  apply: require('../../assets/pocha/recipes/navigation/recipe_button_primary_516x44.png'),
  cancel: require('../../assets/pocha/recipes/navigation/recipe_button_secondary_216x44.png'),
  buy: require('../../assets/pocha/recipes/navigation/recipe_button_primary_290x44.png'),
  disabled: require('../../assets/pocha/recipes/navigation/ui_prep_start_button_disabled_290x44.png'),
  tile: require('../../assets/pocha/recipes/navigation/recipe_value_tile_276x28.png'),
  debt: require('../../assets/pocha/recipes/navigation/recipe_badge_red_276x28.png'),
  warning: require('../../assets/pocha/recipes/navigation/recipe_warning_276x36.png'),
};

export const recipeButtons = {
  disabled: require('../../assets/pocha/recipes/navigation/ui_prep_start_button_disabled_150x44.png'),
};
