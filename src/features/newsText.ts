import { events } from '../config/events';
import { recipes } from '../config/progression';
import type { News } from '../engine/news';

export function newsText({ event: e, effect, result }: News) {
  const title = events[e.kind].name;
  const item = 'ingredient' in e ? e.ingredient === 'flowerBatter' ? '국화빵 반죽' : e.ingredient === 'batter' ? '반죽' : recipes[e.ingredient].ingredient : '';
  const description = {
    boom: 'SNS에서 붕어빵이 화제가 됐어요!',
    trend: e.kind === 'trend' ? recipes[e.flavor].name + '의 인기가 높아졌어요. 판매 메뉴에 편성하면 주문에 반영돼요.' : '',
    viral: '가게를 소개한 영상이 빠르게 퍼졌어요!',
    review: '아쉬운 후기가 SNS에 퍼졌어요.',
    influencer: result === 'pending' ? '오늘 인플루언서 방문 예정' :
      result === 'earned' ? '만족스러운 판매로 홍보 효과를 획득했어요!' : '방문이 끝났어요. 홍보 효과를 얻지 못했어요.',
    sale: '거래처에서 ' + item + ' 특가 행사를 열었어요.',
    surge: item + ' 공급 가격이 올랐어요.',
    delay: item + ' 배송이 늦어졌어요. 보유 재고는 사용할 수 있어요.',
  }[e.kind];
  const percent = (n: number) => (n > 0 ? '+' : '') + n + '%';
  let label = item + ' 신규 발주';
  let value = '불가';
  if ('price' in effect) {
    label += ' 가격';
    value = percent(effect.price);
  } else if ('weight' in effect && e.kind === 'trend') {
    label = recipes[e.flavor].short + ' 주문 선호도';
    value = '×' + effect.weight;
  } else if ('traffic' in effect) {
    label = '신규 고객 유입';
    value = percent(effect.traffic);
    if (result === 'pending') {
      label = '인플루언서 만족도 ' + effect.threshold + '점 이상 달성 시\n내일부터 ' + effect.rewardDays + '일간 신규 고객 유입';
    } else if (result === 'missed') {
      label = '홍보 효과';
      value = '없음';
    }
  }
  return { title, description, label, value };
}
