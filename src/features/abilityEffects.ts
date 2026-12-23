import type { Stat } from '../config/balance';
import { initialQuality, newVisitorMultiplier, returnChance, satisfactionBonus, startingCapital } from '../engine/character';
import { hourlyCost, rates } from '../engine/energy';
import { positiveEventWeight } from '../engine/events';
import { cookTiming } from '../engine/game';
import { sellingLimit, titleEffect } from '../engine/progression';
import { developedStat } from '../engine/selfDevelopment';
import type { Save } from '../types/game';

export const effectSummaries: Record<Stat, string> = {
  looks: '외모와 운은 일반 손님 유입 배율에 함께 반영됩니다.',
  capital: '캐릭터 생성 시 초기 자본금에만 적용됩니다.',
  luck: '일반 손님 유입과 이벤트 발생 시 긍정 이벤트의 선택 가중치에 영향을 줍니다.',
  personality: '구매 만족도를 보정하고 재방문 후보의 확정 확률에 영향을 줍니다.',
  cooking: '굽는 시간과 적정 시간 여유, 제조 시작 품질, 판매 메뉴 상한에 영향을 줍니다.',
  stamina: '최대 체력, 영업 중 시간당 소모량, 휴식 중 시간당 회복량에 영향을 줍니다.',
};

const number = (value: number, digits = 2) => value.toLocaleString('ko-KR', { maximumFractionDigits: digits });
const multiplier = (value: number) => number(value, 3) + '배';
const points = (value: number) => number(value) + '점';
const seconds = (ms: number) => number(ms / 1000, 4) + '초';
const rate = (value: number) => points(value) + '/시간';

type Metric = { label: string; value: string };

export function abilityMetrics(save: Save, stat: Stat, value = save.currentStats[stat]): Metric[] {
  const { looks, luck } = save.currentStats;
  switch (stat) {
    case 'looks': return [{ label: '기본 유입', value: multiplier(newVisitorMultiplier(value, luck)) }];
    case 'capital': {
      const initial = (save.career?.initialStats ?? save.character.stats).capital;
      return [{ label: '생성 시 초기 자본금', value: number(startingCapital(initial), 0) + '원' }];
    }
    case 'luck': return [
      { label: '기본 유입', value: multiplier(newVisitorMultiplier(looks, value)) },
      { label: '긍정 이벤트 가중치', value: multiplier(positiveEventWeight(save, value)) },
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
        { label: '한 면 굽기', value: seconds(ready) },
        { label: '적정 시간 여유', value: seconds(ideal - ready) },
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
