import { landscapeArt as art } from './landscapeArt';
import { overviewArt } from './overviewArt';
import { shopArt } from './shopArt';
import { dishes } from './sellingMenuArt';
import { pochaArt } from './pochaArt';
import { flowerStages } from './flowerArt';
import { counterArt, displayFood } from './counterArt';

function matching(pattern: RegExp): number[] {
  return Object.entries(art).filter(([key]) => pattern.test(key)).map(([, source]) => source);
}

export const titleImages = matching(/^(title_|icon_(play|continue|settings|title_collection))/);
export const createImages = [
  ...matching(/^(setup_character_|icon_character_|icon_stat_)/),
  art.new_game_background, art.setup_header_frame, art.icon_play, art.prep_icon_cash, art.prep_icon_clock,
];
export const foodImages = [
  ...matching(/^(food_select_|product_|icon_food_)/),
  art.icon_play, art.icon_stat_capital, art.setup_header_frame, art.title_button_disabled, art.title_button_primary, art.title_button_small,
  art.new_game_background, art.icon_equipment, art.icon_ingredient_cost, art.icon_stat_manufacturing,
  art.prep_icon_inventory, art.prep_icon_visitors, art.prep_icon_cash, art.prep_icon_calendar,
];
export const prepImages = [
  ...Object.values(overviewArt), ...matching(/^(prep_icon_|prep_survival_|setup_character_|prep_start_button|product_)/),
  shopArt.stall_lv1, shopArt.stall_lv2, shopArt.light, shopArt.tray, shopArt.steam, ...Object.values(dishes),
  art.menu_ribbon, art.setup_header_frame, art.prep_owner_default, art.title_button_small, art.title_button_primary,
  art.title_button_disabled, art.icon_play, art.icon_settings, art.icon_stat_stamina, art.hud_wood,
];
export const serviceImages = [
  ...Object.values(counterArt), ...Object.values(displayFood), art.fish_burnt,
  ...Object.values(pochaArt.customer), ...Object.values(flowerStages),
];
