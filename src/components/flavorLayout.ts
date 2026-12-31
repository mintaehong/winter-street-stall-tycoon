import type { RecipeId } from '../config/progression';

// Non-transparent bounds in sellingMenuArt.dishes, measured in source pixels.
type Silhouette = readonly [width: number, height: number, left: number, top: number, inkWidth: number, inkHeight: number];
const fish = [327, 204, 7, 5, 313, 193] as const;
const flower = [384, 384, 17, 33, 350, 318] as const;
const shortFlower = [384, 384, 17, 33, 350, 317] as const;
const potato = [354, 177, 0, 0, 354, 177] as const;
export const silhouettes: Record<RecipeId, Silhouette> = {
  roastChestnut: potato, roastPumpkin: potato, roastHoney: potato, roastPurple: potato,
  roastButter: potato, roastCheese: potato, roastBrulee: potato, roastIce: potato,
  beans: [330, 204, 7, 5, 317, 193],
  chocolate: [333, 204, 7, 4, 322, 194],
  cheese: [306, 189, 5, 0, 295, 185],
  cream: fish, pizza: fish, sweetPotato: fish, creamCheese: fish, injeolmi: fish, dubai: fish,
  flowerBeans: [291, 228, 7, 4, 280, 222],
  flowerCream: [291, 228, 3, 0, 285, 228],
  chestnut: flower, mugwort: shortFlower, sesame: flower, matcha: flower, corn: flower, yakgwa: shortFlower,
};

export function flavorLayout(width: number, height: number, bounds: Silhouette) {
  const [w, h, x, y, inkWidth, inkHeight] = bounds;
  const scale = Math.min(width * 0.46 / inkWidth, height * 0.89 / inkHeight);
  const center = width / 2;
  const baseline = height * 0.92;
  return {
    image: {
      left: center - (x + inkWidth / 2) * scale, top: baseline - (y + inkHeight) * scale,
      width: w * scale, height: h * scale,
    },
    shadow: { center, y: baseline - 2, width: inkWidth * scale * 0.75, height: inkHeight * scale * 0.1 },
  };
}
