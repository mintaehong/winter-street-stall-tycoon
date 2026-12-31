import { dishes } from './sellingMenuArt';
import type { FoodId } from '../config/foods';

export const collectionArt = {
  badge_achievement: require('../../assets/pocha/recipes/collection/badge_achievement.png'),
  badge_acquisition: require('../../assets/pocha/recipes/collection/badge_acquisition.png'),
  badge_condition: require('../../assets/pocha/recipes/collection/badge_condition.png'),
  badge_equipment: require('../../assets/pocha/recipes/collection/badge_equipment.png'),
  badge_hidden: require('../../assets/pocha/recipes/collection/badge_hidden.png'),
  badge_locked: require('../../assets/pocha/recipes/collection/badge_locked.png'),
  badge_owned: require('../../assets/pocha/recipes/collection/badge_owned.png'),
  badge_purchase: require('../../assets/pocha/recipes/collection/badge_purchase.png'),
  gold_ribbon: require('../../assets/pocha/recipes/collection/gold_ribbon.png'),
  gold_star: require('../../assets/pocha/recipes/collection/gold_star.png'),
  hidden_question: require('../../assets/pocha/recipes/collection/hidden_question.png'),
  selection_ring: require('../../assets/pocha/recipes/collection/selection_ring.png'),
  sparkle: require('../../assets/pocha/recipes/collection/sparkle.png'),
  sunburst: require('../../assets/pocha/recipes/collection/sunburst.png'),
  tab_arrow: require('../../assets/pocha/recipes/collection/tab_arrow.png'),
  eomuk: require('../../assets/pocha/recipes/collection/eomuk.png'),
  flower_black_sesame: require('../../assets/pocha/recipes/collection/flower_black_sesame.png'),
  flower_chestnut: require('../../assets/pocha/recipes/collection/flower_chestnut.png'),
  flower_mugwort: require('../../assets/pocha/recipes/collection/flower_mugwort.png'),
  hotteok: require('../../assets/pocha/recipes/collection/hotteok.png'),
};

export const recipePictures = {
  ...dishes, chestnut: collectionArt.flower_chestnut, mugwort: collectionArt.flower_mugwort,
  sesame: collectionArt.flower_black_sesame,
};

export const foodPictures = {
  fish: dishes.beans, gukhwappang: dishes.flowerBeans,
  roastedSweetPotato: require('../../assets/pocha/preparation/sales_menu/food/sweet_potato_chestnut.png'),
  hotteok: collectionArt.hotteok, eomuk: collectionArt.eomuk,
  takoyaki: require('../../assets/pocha/new_game/product_takoyaki.png'),
} satisfies Record<FoodId, number>;
