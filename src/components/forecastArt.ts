import { materialArt } from './materialArt';
import { overviewArt } from './overviewArt';
import { statArt } from './statArt';
import { phoneArt } from './phoneArt';
import { journalArt, yesterdayArt } from './yesterdayArt';
import { landscapeArt } from './landscapeArt';

const { winter_street, material_sign, status_panel, close, button_order, icon_cart } = materialArt;
const { icon_prep_calendar, icon_prep_cash, icon_self_development, icon_prep_profit, icon_forecast,
  icon_prep_visitors, icon_sales_menu, icon_prep_energy, icon_prep_inventory, icon_prep_warning } = overviewArt;

export const forecastArt = {
  winter_street, material_sign, status_panel, close, button_order, icon_cart,
  icon_prep_calendar, icon_prep_cash, icon_self_development, icon_prep_profit, icon_forecast,
  icon_prep_visitors, icon_sales_menu, icon_prep_energy, icon_prep_inventory, icon_prep_warning,
  info: statArt.info, msg: phoneArt.msg,
  icon_success: require('../../assets/pocha/ingredients/icon_success.png'),
  owner_female_thinking: require('../../assets/pocha/preparation/forecast/owner_female_thinking.png'),
  owner_female_tired: require('../../assets/pocha/preparation/forecast/owner_female_tired.png'),
  owner_male_tired: require('../../assets/pocha/preparation/forecast/owner_male_tired.png'),
  owner_male_thinking: require('../../assets/pocha/preparation/forecast/owner_male_thinking.png'),
  owner_male_joy: yesterdayArt.owner, owner_male_worried: journalArt.owner_worried,
  owner_female_joy: journalArt.owner_female_joy, owner_female_worried: journalArt.owner_female_worried,
};
export const forecastWeather = {
  clear: overviewArt.icon_prep_weather_clear, lightSnow: statArt.icon_light_snow,
  blizzard: landscapeArt.prep_icon_weather_blizzard,
};
