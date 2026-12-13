import type { TitleId } from '../config/progression';

export const titleArt = {
  firstSale: require('../../assets/pocha/achievements/icons/title_first_customer.png'),
  marketing: require('../../assets/pocha/achievements/icons/title_face_marketing.png'),
  goldenHands: require('../../assets/pocha/achievements/icons/title_golden_hands.png'),
  comebackCapital: require('../../assets/pocha/achievements/icons/title_rags_to_riches.png'),
  goodLuck: require('../../assets/pocha/achievements/icons/title_heavens_luck.png'),
  snowSeller: require('../../assets/pocha/achievements/icons/title_snowy_business.png'),
  angel: require('../../assets/pocha/achievements/icons/title_angel_owner.png'),
  noSleep: require('../../assets/pocha/achievements/icons/title_tireless_owner.png'),
  failure: require('../../assets/pocha/achievements/icons/title_failure_to_success.png'),
  wordOfMouth: require('../../assets/pocha/achievements/icons/title_hidden_master.png'),
  recovery: require('../../assets/pocha/achievements/icons/title_comeback.png'),
} satisfies Record<TitleId, number>;

export const titleStatusArt = {
  locked: require('../../assets/pocha/achievements/icons/title_hidden_locked.png'),
  frame: require('../../assets/pocha/achievements/icons/title_equipped_frame.png'),
  marker: require('../../assets/pocha/achievements/icons/title_equipped_marker.png'),
};
