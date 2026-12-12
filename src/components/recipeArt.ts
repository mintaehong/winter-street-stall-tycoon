import type { RecipeId } from '../config/progression';

type RecipeArtwork = { finished: number; cut: number; filling: number; pack: number };

const art = {
  chocolate: {
    finished: require('../../assets/pocha/art006/bungeoppang_chocolate.png'),
    cut: require('../../assets/pocha/art006/bungeoppang_chocolate_cut.png'),
    filling: require('../../assets/pocha/art006/filling_chocolate.png'),
    pack: require('../../assets/pocha/art006/ingredient_chocolate_pack.png'),
  },
  cheese: {
    finished: require('../../assets/pocha/art006/bungeoppang_cheese.png'),
    cut: require('../../assets/pocha/art006/bungeoppang_cheese_cut.png'),
    filling: require('../../assets/pocha/art006/filling_cheese.png'),
    pack: require('../../assets/pocha/art006/ingredient_cheese_pack.png'),
  },
  pizza: {
    finished: require('../../assets/pocha/art006/bungeoppang_pizza.png'),
    cut: require('../../assets/pocha/art006/bungeoppang_pizza_cut.png'),
    filling: require('../../assets/pocha/art006/filling_pizza.png'),
    pack: require('../../assets/pocha/art006/ingredient_pizza_pack.png'),
  },
  sweetPotato: {
    finished: require('../../assets/pocha/art006/bungeoppang_sweet_potato.png'),
    cut: require('../../assets/pocha/art006/bungeoppang_sweet_potato_cut.png'),
    filling: require('../../assets/pocha/art006/filling_sweet_potato.png'),
    pack: require('../../assets/pocha/art006/ingredient_sweet_potato_pack.png'),
  },
  creamCheese: {
    finished: require('../../assets/pocha/art006/bungeoppang_cream_cheese.png'),
    cut: require('../../assets/pocha/art006/bungeoppang_cream_cheese_cut.png'),
    filling: require('../../assets/pocha/art006/filling_cream_cheese.png'),
    pack: require('../../assets/pocha/art006/ingredient_cream_cheese_pack.png'),
  },
  injeolmi: {
    finished: require('../../assets/pocha/art006/bungeoppang_injeolmi.png'),
    cut: require('../../assets/pocha/art006/bungeoppang_injeolmi_cut.png'),
    filling: require('../../assets/pocha/art006/filling_injeolmi.png'),
    pack: require('../../assets/pocha/art006/ingredient_injeolmi_pack.png'),
  },
  dubai: {
    finished: require('../../assets/pocha/art006/bungeoppang_dubai_chocolate.png'),
    cut: require('../../assets/pocha/art006/bungeoppang_dubai_chocolate_cut.png'),
    filling: require('../../assets/pocha/art006/filling_dubai_chocolate.png'),
    pack: require('../../assets/pocha/art006/ingredient_dubai_chocolate_pack.png'),
  },
} satisfies Record<Exclude<RecipeId, 'beans' | 'cream'>, RecipeArtwork>;

export const recipeArt = (id: RecipeId): RecipeArtwork | undefined =>
  id === 'beans' || id === 'cream' ? undefined : art[id];

export const recipePackAssets = Object.values(art).map(variant => variant.pack);
export const recipeCutAssets = Object.values(art).map(variant => variant.cut);
