import { itemArt } from './itemArt';
import { Image } from 'react-native';
import type { Item } from '../config/items';

export const itemIcons = {
  sns: require('../../assets/pocha/common/items/item_sns_ad.png'),
  preserve: require('../../assets/pocha/common/items/item_ingredient_preservation.png'),
  fame: require('../../assets/pocha/common/items/item_fame_booster.png'),
  grant: require('../../assets/pocha/common/items/item_emergency_support.png'),
  cash: require('../../assets/pocha/recipes/navigation/icon_prep_cash_trimmed.png'),
  random: itemArt.reward_random_box,
};

export function ItemIcon({ id, size }: { id: Item | 'grant' | 'cash' | 'random'; size: number }) {
  return <Image source={itemIcons[id]} resizeMode="contain" accessible={false} fadeDuration={0}
    style={{ width: size, height: size }} />;
}
