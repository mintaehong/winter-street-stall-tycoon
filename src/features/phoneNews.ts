import { events } from '../config/events';
import { items } from '../config/items';
import { recipes } from '../config/progression';
import { operatingYear, winterDay } from '../engine/calendar';
import { isFoodUnlocked } from '../engine/foods';
import { itemDaysLeft } from '../engine/items';
import type { News } from '../engine/news';
import { ingredientAllowed, recipeState } from '../engine/progression';
import type { Save } from '../types/game';
import { newsText } from './newsText';

export type Tab = 'active' | 'past';
export type Post = News | {
  product: 'sns' | 'fame'; fish: boolean; id: string; start: number; end: number;
  channel: 'sns'; read: true; result: 'applied'; event: { remaining: number };
};

export function inbox(save: Save) {
  const news = save.news ?? [];
  const active: Post[] = news.filter(n => n.event.remaining > 0);
  const past = news.filter(n => !n.event.remaining);
  const fish = recipeState(save).active.some(id => recipes[id].product === 'fish');
  for (const product of ['sns','fame'] as const) {
    const remaining = itemDaysLeft(save, product);
    if (!remaining) continue;
    const end = save.day + remaining - 1;
    active.push({ id: 'item-' + product, product, fish, start: end - items[product].days + 1,
      end, channel: 'sns', read: true, result: 'applied', event: { remaining } });
  }
  return { active, past, unread: news.filter(n => !n.read).length };
}

export function shortcut(save: Save, id: string) {
  const n = save.news?.find(entry => entry.id === id);
  const e = save.event;
  if (!e?.remaining || !n?.event.remaining || save.phase !== 'prep' || save.day < n.start || save.day > n.end) return;
  if (e.kind === 'sale' && n.event.kind === 'sale' && e.ingredient === n.event.ingredient && ingredientAllowed(save, e.ingredient))
    return { ingredient: e.ingredient };
  if (e.kind === 'trend' && n.event.kind === 'trend' && e.flavor === n.event.flavor &&
    recipeState(save).unlocked.includes(e.flavor) && isFoodUnlocked(recipes[e.flavor].product, save.foodProgress))
    return { flavor: e.flavor };
}

export const occurrence = (post: Post, day: number) =>
  (operatingYear(post.start) === operatingYear(day) ? '' : operatingYear(post.start) + '년 차 ') +
  winterDay(post.start) + '일 발생 · 종료';

export function postText(n: Post) {
  if ('product' in n) {
    const reels = n.product === 'sns';
    return {
      title: reels ? '홍보 릴스 인기 폭발!' : n.fish ? '동네에 소문난 붕어빵집' : '동네에 소문난 가게',
      description: reels ? (n.fish ? '갓 구운 붕어빵을 올린 릴스에' : '가게를 소개한 릴스에') + '\n“여기 어디예요?” 댓글이 줄줄이 달렸어요!'
        : '손님들이 친구를 태그하며\n우리 가게를 추천하고 있어요!',
      label: reels ? '신규 손님 유입률' : '유명세 획득량', value: '+' + items[n.product].bonus + '%',
    };
  }
  const text = newsText(n);
  const e = n.event;
  if (e.kind === 'trend') {
    const name = recipes[e.flavor].name;
    return { ...text, title: name + ' 인기 급상승!', label: name + ' 주문 선호도',
      description: name + '을 찾는 손님이 늘었어요.\n판매 메뉴에 추가하면 주문에 반영돼요.' };
  }
  if ('ingredient' in e) {
    const name = e.ingredient === 'batter' ? '붕어빵 반죽' : e.ingredient === 'flowerBatter' ? '국화빵 반죽' : recipes[e.ingredient].ingredient;
    return { ...text, label: name + (e.kind === 'delay' ? ' 신규 발주' : ' 신규 발주 가격'),
      title: name + ({ sale: ' 특가 행사!', surge: ' 가격 인상', delay: ' 배송 지연' })[e.kind],
      description: !e.remaining ? ({ sale:'신규 발주 특가 행사가 끝났어요.',surge:'가격 인상 기간이 끝났어요.',delay:'배송 지연이 끝났어요.' })[e.kind] : e.kind === 'delay' ? '배송이 늦어져 신규 발주가 어려워요.' :
        e.kind === 'sale' ? '사장님, 특별 할인가로 준비했어요.\n행사 기간에 저렴하게 주문하실 수 있어요.' :
        '공급 가격이 올라 새로 주문하는 재료에\n인상된 가격이 적용돼요.' };
  }
  if (n.result === 'missed') return { ...text, title: '인플루언서 방문 종료',
    description: '아쉽게도 이번에는 홍보 효과를 얻지 못했어요.\n다음 기회에 다시 도전해 봐요!' };
  const label = '신규 손님 유입률';
  if (n.result === 'pending') return { ...text, label, title: '인플루언서 방문 예정!',
    description: '오늘 유명 인플루언서가 가게를 찾아온대요!\n만족스러운 한 끼를 준비해 주세요.' };
  if (n.result === 'earned') return { ...text, label, title: '인플루언서 방문 성공!',
    description: !e.remaining ? '인플루언서가 우리 가게를 소개해서\n많은 손님이 찾아왔어요!'
      : '인플루언서가 우리 가게를 소개했어요!\n소식을 듣고 찾아오는 손님이 늘었어요.' };
  return { ...text, label };
}

export function cardEffect(post: Post, small: boolean, {label, value}: ReturnType<typeof postText>) {
  if ('kind' in post.event && post.event.kind === 'trend') return '주문 선호도 ' + value;
  if (post.result === 'pending' && 'traffic' in post.effect) return '만족도 ' + post.effect.threshold + '점 이상';
  const short = post.channel === 'supplier' && small
    ? (post.event.kind === 'delay' ? '신규 발주' : '발주 가격')
    : label.replace(' 신규 발주 가격',' 발주가').replace(' 신규 발주',' 발주').replace(' 속재료','');
  return short + ' ' + value;
}

export function tone(n: Post) {
  if (!n.event.remaining) return 'past';
  if (n.result === 'pending') return 'conditional';
  return 'product' in n || events[n.event.kind].positive ? 'gain' : 'loss';
}
