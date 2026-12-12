import type { TitleId } from '../config/progression';

export const titleArt = {
  firstSale: require('../../assets/pocha/art006/titles/title_first_customer.png'),
  marketing: require('../../assets/pocha/art006/titles/title_face_marketing.png'),
  goldenHands: require('../../assets/pocha/art006/titles/title_golden_hands.png'),
  comebackCapital: require('../../assets/pocha/art006/titles/title_rags_to_riches.png'),
  goodLuck: require('../../assets/pocha/art006/titles/title_heavens_luck.png'),
  snowSeller: require('../../assets/pocha/art006/titles/title_snowy_business.png'),
  angel: require('../../assets/pocha/art006/titles/title_angel_owner.png'),
  noSleep: require('../../assets/pocha/art006/titles/title_tireless_owner.png'),
  failure: require('../../assets/pocha/art006/titles/title_failure_to_success.png'),
  wordOfMouth: require('../../assets/pocha/art006/titles/title_hidden_master.png'),
  recovery: require('../../assets/pocha/art006/titles/title_comeback.png'),
} satisfies Record<TitleId, number>;

export const titleStatusArt = {
  locked: require('../../assets/pocha/art006/titles/title_hidden_locked.png'),
  frame: require('../../assets/pocha/art006/titles/title_equipped_frame.png'),
  marker: require('../../assets/pocha/art006/titles/title_equipped_marker.png'),
};
