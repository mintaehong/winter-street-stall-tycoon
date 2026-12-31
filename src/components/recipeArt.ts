import { flowerRecipes } from './flowerArt';
import { roasterArt } from './roasterArt';
import { isRoast, type RecipeId } from '../config/progression';

type RecipeArtwork = { finished: number; cut: number; filling: number; pack: number };

export const filledArt = {
  beans: require('../../assets/pocha/food/bungeoppang/fish_redbean.png'),
  cream: require('../../assets/pocha/food/bungeoppang/bungeoppang_filled_custard.png'),
  chocolate: require('../../assets/pocha/food/bungeoppang/bungeoppang_filled_chocolate.png'),
  cheese: require('../../assets/pocha/food/bungeoppang/bungeoppang_filled_cheese.png'),
  pizza: require('../../assets/pocha/food/bungeoppang/bungeoppang_filled_pizza.png'),
  sweetPotato: require('../../assets/pocha/food/bungeoppang/bungeoppang_filled_sweet_potato.png'),
  creamCheese: require('../../assets/pocha/food/bungeoppang/bungeoppang_filled_cream_cheese.png'),
  injeolmi: require('../../assets/pocha/food/bungeoppang/bungeoppang_filled_injeolmi.png'),
  dubai: require('../../assets/pocha/food/bungeoppang/bungeoppang_filled_dubai_chocolate.png'),
} satisfies Partial<Record<RecipeId, number>>;

const art: Partial<Record<RecipeId, RecipeArtwork>> = {
  ...Object.fromEntries(Object.entries(flowerRecipes).map(([id, { product, filling }]) =>
    [id, { finished: product, cut: product, filling, pack: filling }])),
  chocolate: {
    finished: require('../../assets/pocha/food/bungeoppang/bungeoppang_chocolate.png'),
    cut: require('../../assets/pocha/food/bungeoppang/bungeoppang_chocolate_cut.png'),
    filling: require('../../assets/pocha/food/fillings/filling_chocolate.png'),
    pack: require('../../assets/pocha/food/packs/ingredient_chocolate_pack.png'),
  },
  cheese: {
    finished: require('../../assets/pocha/food/bungeoppang/bungeoppang_cheese.png'),
    cut: require('../../assets/pocha/food/bungeoppang/bungeoppang_cheese_cut.png'),
    filling: require('../../assets/pocha/food/fillings/filling_cheese.png'),
    pack: require('../../assets/pocha/food/packs/ingredient_cheese_pack.png'),
  },
  pizza: {
    finished: require('../../assets/pocha/food/bungeoppang/bungeoppang_pizza.png'),
    cut: require('../../assets/pocha/food/bungeoppang/bungeoppang_pizza_cut.png'),
    filling: require('../../assets/pocha/food/fillings/filling_pizza.png'),
    pack: require('../../assets/pocha/food/packs/ingredient_pizza_pack.png'),
  },
  sweetPotato: {
    finished: require('../../assets/pocha/food/bungeoppang/bungeoppang_sweet_potato.png'),
    cut: require('../../assets/pocha/food/bungeoppang/bungeoppang_sweet_potato_cut.png'),
    filling: require('../../assets/pocha/food/fillings/filling_sweet_potato.png'),
    pack: require('../../assets/pocha/food/packs/ingredient_sweet_potato_pack.png'),
  },
  creamCheese: {
    finished: require('../../assets/pocha/food/bungeoppang/bungeoppang_cream_cheese.png'),
    cut: require('../../assets/pocha/food/bungeoppang/bungeoppang_cream_cheese_cut.png'),
    filling: require('../../assets/pocha/food/fillings/filling_cream_cheese.png'),
    pack: require('../../assets/pocha/food/packs/ingredient_cream_cheese_pack.png'),
  },
  injeolmi: {
    finished: require('../../assets/pocha/food/bungeoppang/bungeoppang_injeolmi.png'),
    cut: require('../../assets/pocha/food/bungeoppang/bungeoppang_injeolmi_cut.png'),
    filling: require('../../assets/pocha/food/fillings/filling_injeolmi.png'),
    pack: require('../../assets/pocha/food/packs/ingredient_injeolmi_pack.png'),
  },
  dubai: {
    finished: require('../../assets/pocha/food/bungeoppang/bungeoppang_dubai_chocolate.png'),
    cut: require('../../assets/pocha/food/bungeoppang/bungeoppang_dubai_chocolate_cut.png'),
    filling: require('../../assets/pocha/food/fillings/filling_dubai_chocolate.png'),
    pack: require('../../assets/pocha/food/packs/ingredient_dubai_chocolate_pack.png'),
  },
};

export const recipeArt = (id: RecipeId): RecipeArtwork | undefined =>
  isRoast(id) ? { finished: roasterArt.cut, cut: roasterArt.cut, filling: roasterArt.raw, pack: roasterArt.basket } : art[id];

export const recipePackAssets = Object.values(art).map(variant => variant.pack);
export const recipeCutAssets = Object.values(art).map(variant => variant.cut);
