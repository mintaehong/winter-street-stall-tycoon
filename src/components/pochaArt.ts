export const pochaArt = {
  scene: require('../../assets/pocha/background/winter_stall.png'),
  owner: require('../../assets/pocha/owner/owner_default.png'),
  customer: {
    influencer: require('../../assets/pocha/phone/influencer/service_pending.png'),
    office: require('../../assets/pocha/customers/customer_office.png'),
    resident: require('../../assets/pocha/customers/customer_resident.png'),
    student: require('../../assets/pocha/customers/customer_student.png'),
  },
  fish: {
    empty: require('../../assets/pocha/cooking/fish_01_empty.png'),
    batter: require('../../assets/pocha/cooking/fish_02_batter.png'),
    filling: require('../../assets/pocha/cooking/fish_03_filling.png'),
    cooked: require('../../assets/pocha/cooking/fish_04_cooked.png'),
    burnt: require('../../assets/pocha/cooking/fish_05_burnt.png'),
  },
  batter: require('../../assets/pocha/ingredients/ingredient_batter.png'),
  beans: require('../../assets/pocha/ingredients/ingredient_red_bean.png'),
  calendar: require('../../assets/pocha/icons/icon_calendar.png'),
  clock: require('../../assets/pocha/icons/icon_clock.png'),
  coin: require('../../assets/pocha/icons/icon_coin.png'),
} as const;
