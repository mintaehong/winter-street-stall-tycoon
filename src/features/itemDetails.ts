import { items, type Item } from '../config/items';
import type { Save } from '../types/game';

export const effects = {
  sns: '신규 손님 ' + items.sns.bonus + '% 증가',
  fame: '유명세 획득량 ' + items.fame.bonus + '% 증가',
  preserve: '보유 재료 유통기한 ' + items.preserve.days + '일 연장',
  grant: '폐업 위기 시 부족한 필수 지출 지원',
};
export const names = { sns: items.sns.name, preserve: items.preserve.name, fame: items.fame.name, grant: '긴급 생계 지원금' };
export type Kind = Item | 'grant';
export const description = (id: Kind) =>
  id === 'sns' || id === 'fame' ? items[id].days + '일간 ' + effects[id] : effects[id];
export const count = (save: Save, id: Kind) => id === 'grant' ? save.attendance?.grants ?? 0 :
  (save.support?.purchased?.[id] ?? 0) + (save.attendance?.bag[id] ?? 0);
