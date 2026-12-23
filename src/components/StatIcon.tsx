import type { Stat } from '../config/balance';
import { Art, iconBox, type Rect } from './ScaledArt';
import { landscapeArt as art } from './landscapeArt';

const icons: Record<Stat, number> = {
  looks: require('../../assets/pocha/preparation/self_development/icon_self_development_haircut.png'),
  capital: art.prep_icon_cash,
  luck: require('../../assets/pocha/preparation/self_development/icon_self_development_luck.png'),
  personality: art.prep_icon_visitors,
  cooking: art.fish_cooked,
  stamina: require('../../assets/pocha/preparation/self_development/icon_self_development_exercise.png'),
};

export function StatIcon({ stat, box, scale }: { stat: Stat; box: Rect; scale: number }) {
  const bounds = stat === 'capital' ? iconBox(box, [96, 96], [16, 18, 63, 60])
    : stat === 'personality' ? iconBox(box, [96, 96], [13, 19, 69, 57])
    : stat === 'cooking' ? iconBox(box, [324, 216], [2, 21, 320, 174]) : box;
  return <Art source={icons[stat]} box={bounds} scale={scale} />;
}
