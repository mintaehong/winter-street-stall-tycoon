import type { Stat } from '../config/balance';
import { initialQuality, newVisitorMultiplier, returnChance, satisfactionBonus, startingCapital } from '../engine/character';
import { hourlyCost, rates } from '../engine/energy';
import { positiveEventWeight } from '../engine/events';
import { cookTiming } from '../engine/game';
import { sellingLimit, titleEffect } from '../engine/progression';
import { developedStat } from '../engine/selfDevelopment';
import type { Save } from '../types/game';

export const effectSummaries: Record<Stat, string> = {
  looks: '새로운 손님이 더 많이 찾아와요.\n외모와 운이 함께 적용된 효과예요.',
  capital: '새 가게를 만들 때\n초기 자본금을 결정해요.',
  luck: '가중치는 이벤트 발생 확률과 달라요.\n외모와 운이 함께 적용된 효과예요.',
  personality: '손님의 구매 만족도를 높이고\n재방문 후보가 다시 올 확률을 높여요.',
  cooking: '굽기 시간과 여유 시간, 초기 품질,\n판매 메뉴 수에 영향을 줘요.',
  stamina: '최대 체력과 영업 중 소모량,\n휴식 중 회복량에 영향을 줘요.',
};

const number = (value: number, digits = 2) => value.toLocaleString('ko-KR', { maximumFractionDigits: digits });
const multiplier = (value: number) => number(value, 3) + '배';
const points = (value: number) => number(value) + '점';
const seconds = (ms: number) => number(ms / 1000, 4) + '초';
const rate = (value: number) => points(value) + '/시간';

type Metric = { label: string; value: string };

export function abilityMetrics(save: Save, stat: Stat, value = save.currentStats[stat], detail = false): Metric[] {
  const traffic = detail ? '신규 손님 유입률' : '기본 유입';
  const factor = detail ? percentChange : multiplier;
  const time = detail ? detailSeconds : seconds;
  const { looks, luck } = save.currentStats;
  switch (stat) {
    case 'looks': return [{ label: traffic, value: factor(newVisitorMultiplier(value, luck)) }];
    case 'capital': {
      const initial = (save.career?.initialStats ?? save.character.stats).capital;
      return [{ label: '생성 시 초기 자본금', value: number(startingCapital(initial), 0) + '원' }];
    }
    case 'luck': return [
      { label: traffic, value: factor(newVisitorMultiplier(looks, value)) },
      { label: '긍정 이벤트 가중치', value: factor(positiveEventWeight(save, value)) },
    ];
    case 'personality': {
      const bonus = satisfactionBonus(value);
      return [
        { label: '만족도 보정', value: (bonus > 0 ? '+' : '') + points(bonus) },
        { label: '후보 재방문 확률', value: number(returnChance(value, titleEffect(save, 'angel')) * 100) + '%' },
      ];
    }
    case 'cooking': {
      const { ready, ideal } = cookTiming(value, titleEffect(save, 'goldenHands'));
      return [
        { label: '한 면 굽기', value: time(ready) },
        { label: '적정 시간 여유', value: time(ideal - ready) },
        { label: '초기 품질', value: points(initialQuality(value)) },
        { label: '판매 메뉴', value: sellingLimit(save, value) + '종' },
      ];
    }
    case 'stamina': {
      const { max, recovery } = rates(value);
      return [
        { label: '최대 체력', value: points(max) },
        { label: '소모', value: rate(hourlyCost(save, value)) },
        { label: '회복', value: rate(recovery) },
      ];
    }
  }
}

export function percentChange(multiplier: number) {
  const change = Math.round((multiplier - 1) * 1000) / 10;
  return (change > 0 ? '+' : '') + number(change || 0, 1) + '%';
}

export function detailSeconds(ms: number) {
  return (ms % 100 ? '약 ' : '') + number(ms / 1000, 1) + '초';
}

// The self-development preview retains its existing units and precision.
export function detailMetrics(save: Save, stat: Stat): Metric[] {
  return abilityMetrics(save, stat, save.currentStats[stat], true);
}

export function primaryEffectPreview(save: Save, stat: Stat) {
  const current = save.currentStats[stat];
  const next = developedStat(current, stat);
  if (stat === 'capital' || next <= current) return undefined;
  const [before] = abilityMetrics(save, stat);
  const [after] = abilityMetrics(save, stat, next);
  if (!before || !after) return undefined;
  const label = stat === 'cooking' ? '굽기' : stat === 'looks' || stat === 'luck' ? '유입' : before.label;
  return label + ' ' + before.value + ' → ' + after.value;
}
