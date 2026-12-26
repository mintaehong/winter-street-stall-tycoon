import type { RecipeId } from '../config/progression';

export const flowerGrillArt = require('../../assets/pocha/service/equipment/grill_gukhwappang_base.png');
export const flowerProduct = require('../../assets/pocha/food/gukhwappang/gukhwappang_product_plain.png');

export const flowerStages = {
  empty: require('../../assets/pocha/food/gukhwappang/gukhwappang_slot_empty.png'),
  batter: require('../../assets/pocha/food/gukhwappang/gukhwappang_slot_batter.png'),
  covered: require('../../assets/pocha/food/gukhwappang/gukhwappang_slot_covered.png'),
  flipped: require('../../assets/pocha/food/gukhwappang/gukhwappang_slot_flipped.png'),
  cooked: require('../../assets/pocha/food/gukhwappang/gukhwappang_slot_cooked.png'),
  burnt: require('../../assets/pocha/food/gukhwappang/gukhwappang_slot_burnt.png'),
};

export const flowerRecipes = {
  flowerBeans: {
    product: require('../../assets/pocha/food/gukhwappang/gukhwappang_product_red_bean.png'),
    filling: require('../../assets/pocha/food/gukhwappang/gukhwappang_filling_red_bean.png'),
  },
  flowerCream: {
    product: require('../../assets/pocha/food/gukhwappang/gukhwappang_product_custard.png'),
    filling: require('../../assets/pocha/food/gukhwappang/gukhwappang_filling_custard.png'),
  },
  chestnut: {
    product: require('../../assets/pocha/food/gukhwappang/gukhwappang_product_chestnut.png'),
    filling: require('../../assets/pocha/food/gukhwappang/gukhwappang_filling_chestnut.png'),
  },
  mugwort: {
    product: require('../../assets/pocha/food/gukhwappang/gukhwappang_product_mugwort.png'),
    filling: require('../../assets/pocha/food/gukhwappang/gukhwappang_filling_mugwort.png'),
  },
  sesame: {
    product: require('../../assets/pocha/food/gukhwappang/gukhwappang_product_black_sesame.png'),
    filling: require('../../assets/pocha/food/gukhwappang/gukhwappang_filling_black_sesame.png'),
  },
  matcha: {
    product: require('../../assets/pocha/food/gukhwappang/gukhwappang_product_matcha.png'),
    filling: require('../../assets/pocha/food/gukhwappang/gukhwappang_filling_matcha.png'),
  },
  corn: {
    product: require('../../assets/pocha/food/gukhwappang/gukhwappang_product_sweet_corn.png'),
    filling: require('../../assets/pocha/food/gukhwappang/gukhwappang_filling_sweet_corn.png'),
  },
  yakgwa: {
    product: require('../../assets/pocha/food/gukhwappang/gukhwappang_product_yakgwa_injeolmi.png'),
    filling: require('../../assets/pocha/food/gukhwappang/gukhwappang_filling_yakgwa_injeolmi.png'),
  },
} satisfies Partial<Record<RecipeId, { product: number; filling: number }>>;

export const flowerProducts = {
  flowerBeans: flowerRecipes.flowerBeans.product,
  flowerCream: flowerRecipes.flowerCream.product,
  chestnut: flowerRecipes.chestnut.product,
  mugwort: flowerRecipes.mugwort.product,
  sesame: flowerRecipes.sesame.product,
  matcha: flowerRecipes.matcha.product,
  corn: flowerRecipes.corn.product,
  yakgwa: flowerRecipes.yakgwa.product,
};

// Coordinates in the delivered 1260 × 690 grill image.
export const flowerLayout = {
  width: 1260, height: 690,
  rows: [
    { x: [238, 430, 626, 819, 1014], y: 156, width: 213, height: 186, targetWidth: 192 },
    { x: [220, 422, 626, 828, 1028], y: 362, width: 225, height: 196, targetWidth: 200 },
  ],
};
