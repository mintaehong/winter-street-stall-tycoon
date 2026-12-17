import { OwnerRemark } from '../components/OwnerRemark';
import { fameEnabled } from '../config/fame';
import { stageAt } from '../engine/fame';
import { StyleSheet, Text, View } from 'react-native';
import { colors, Heading, Note, promotionPercent, won } from '../components/ui';
import { recipeIds, recipes } from '../config/progression';
import { bundleKey } from '../engine/game';
import { recipeName } from '../engine/progression';
import { balance } from '../config/balance';
import { durationLabel, winterDate } from '../engine/calendar';
import type { Result, Save } from '../types/game';

export function Settlement({ result, save }: { result: Result; save: Save }) {
  const waste = result.wasteBreakdown;
  const promo = result.bundlePromotion;
  const mixed = result.mixedSales;
  const { phase } = save;
  const { expenses, payment, cashFlow } = result;
  const f = fameEnabled ? result.fame : undefined;
  const signed = (n: number) => (n > 0 ? '+' : '') + n;
  const operations = [
    ...(f ? [
      ['오늘의 유명세 변화', signed(f.delta)],
      ['개점 → 마감', f.start + ' → ' + f.score + '점'],
      ...(f.gain - f.loss !== f.delta ? [['점수 한도 조정', signed(f.delta - f.gain + f.loss)]] : []),
      ['정상 판매', signed(f.sales)], [f.service < 0 ? '낮은 주문 완료율' : '주문 처리', signed(f.service)],
      [f.qualityCarry === undefined ? '제조 품질' : '판매품 품질', signed(f.quality)],
      ...(f.qualityCarry === undefined ? [] : [['품질 이월', f.qualityCarry.toFixed(3) + '점'],
        ['일일 획득 한도 조정', signed(f.gain - f.sales - Math.max(f.service, 0) - f.quality)]]), ['제조 실패', signed(f.failure)],
      [stageAt(f.start) === stageAt(f.score) ? '단계 유지' : f.delta > 0 ? '단계 상승' : '단계 하락', stageAt(f.score).name],
    ] : []),
    ['총매출', won(result.revenue)], ['판매한 붕어빵', result.sold + '개'],
    ...(mixed ? [
      ['조합 판매', mixed.bundles + '묶음'],
      ['조합 매출', won(mixed.revenue)],
      ...(!promo?.complete ? [['총 할인액', won(mixed.discount)]] : []),
    ] : []),
    ...(result.soldIngredientCost === undefined ? [['사용한 재료 원가', won(result.ingredientCost)]] : [
      ['판매 제품 재료 원가', won(result.soldIngredientCost)],
      ['제조 실패 및 폐기 비용', won(result.ingredientCost - result.soldIngredientCost)],
    ]),
    ['폐기 및 제조 실패', result.waste + '개'],
    ['유통기한 만료 비용', won(result.expiredIngredientCost ?? 0)],
    ['영업이익', won(result.operatingProfit ?? (result.revenue - result.ingredientCost - (result.expiredIngredientCost ?? 0)))],
    ...(waste ? [
      ['태운 붕어빵', waste.burnt + '개'],
      ...(waste.poorQuality === undefined ? [] : [['품질 미달 폐기', waste.poorQuality + '개']]),
      ['마감 때 남은 완성품', waste.unsold + '개'],
      ['마감 때 제조 중', waste.unfinished + '개'],
    ] : []),
    ...(result.traffic ? [
      ['방문 시도', result.visits + result.traffic.overflow + '명'], ['만석', result.traffic.overflow + '명'],
      ['시간 초과', result.traffic.timedOut + '명'], ['마감 미처리', result.traffic.closing + '명'],
      ['평균 / 최대 대기', (result.elapsedMs ? (result.traffic.personMs / result.elapsedMs).toFixed(1) : '—') + ' / ' + result.traffic.peak + '명'],
      ['만석 시간 비율', result.elapsedMs ? (100 * result.traffic.fullMs / result.elapsedMs).toFixed(1) + '%' : '—'],
      ['주문 완료율', result.visits ? (100 * result.buyers / result.visits).toFixed(1) + '%' : '—'],
      ['평균 구매 대기', result.buyers ? (result.traffic.serviceMs / result.buyers / 1000).toFixed(1) + '초' : '—'],
      ['만석 예상 결제액 (참고)', won(Math.round(result.traffic.missedEstimate))],
    ] : [['방문·이탈 상세', '데이터 없음']]),
    ['입장 고객', result.visits + '명'], ['구매 고객', result.buyers + '명'], ['입장 후 이탈', result.lost + '명'],
    ['고객 평균 만족도', result.buyers ? result.satisfaction + '점' : '—'],
  ];
  const mandatory = [
    ...(expenses ? [['기본 생활비', won(expenses.baseLiving)], ['칭호 생활비 절감액', won(expenses.baseLiving - expenses.living)]] : []),
    ['생활비', won(result.living)], ['가게 유지비', won(result.upkeep ?? 0)],
    ...(expenses ? [['총 필수 지출', won(expenses.total)]] : []),
  ];
  const outcome = [
    ['순이익', won(result.profit)],
    ...(cashFlow ? [['준비 시작 보유 자금', won(cashFlow.openingCash)], ['재료 구매 지출', won(cashFlow.ingredientPurchases)],
      ...(cashFlow.equipment ? [['투자 중 조리기구', won(cashFlow.equipment)]] : []),
      ...(cashFlow.expansion ? [['투자 중 가게 확장', won(cashFlow.expansion)]] : []),
      ['투자 지출', won(cashFlow.investment)], ['제조 실패 환급', won(cashFlow.failureRefund)], ['실제 보유 자금 변화', won(cashFlow.change)]] : []),
    ...(payment ? [['납부 직전 보유 자금', won(payment.cashBefore)], ['실제 지급 가능 금액', won(payment.available)],
      ['실제 납부 금액', won(payment.paid)], ['미납 금액', won(payment.unpaid)],
      ['납부 상태', result.bankrupt ? '미납 · 폐업' : '완납 · 생존']] : []),
    ...(payment?.unpaid ? [['생활비 납부', won(payment.livingPaid)], ['가게 유지비 납부', won(payment.upkeepPaid)]] : []),
    ['최종 보유 현금', won(result.cash)],
  ];
  const sections = result.bankrupt
    ? [['필수 지출', mandatory], ['최종 결과', outcome], ['영업 결과', operations]] as const
    : [['영업 결과', operations], ['필수 지출', mandatory], ['최종 결과', outcome]] as const;
  return <>
    <Heading>{winterDate(result.day)} 정산</Heading>
    <OwnerRemark save={save} result={result} />
    {result.elapsedMs !== undefined && <Note>실제 영업 {durationLabel(result.elapsedMs)}</Note>}
    {phase === 'yearComplete' && <Note>{result.year}년 차 {balance.run.daysPerYear}일 영업 완료</Note>}
    {phase === 'settlement' && <Note>다음 영업 · {winterDate(result.day + 1)}</Note>}
    {promo?.complete && <View style={styles.promotion}>
      <Text style={styles.value}>할인 묶음 구매 {promo.discountedBuyers}명 · 총 할인 {won(promo.actualDiscount)}</Text>
      {phase !== 'runComplete' && !promo.closed && <Note>{promo.multiplierBonus > 0
        ? '할인 소식이 퍼졌어요! 내일 신규 고객 방문 수요 +' + promotionPercent(promo.multiplierBonus)
        : '입소문은 기준가보다 저렴한 할인 묶음을 2명 이상 구매해야 생겨요.'}</Note>}
    </View>}
    {result.unlockedRecipes?.map(id => <Text key={id} style={styles.value}>새 레시피 획득 · {recipes[id].name}</Text>)}
    {sections.map(([label, rows]) => <View key={label}>
      <Heading>{label}</Heading>
      {rows.map(([name, value]) => <View style={styles.line} key={name}>
        <Note>{name}</Note><Text style={styles.value}>{value}</Text>
      </View>)}
    </View>)}
    {recipeIds.filter(id => (result.soldByFlavor?.[id] ?? 0) > 0).map(id => <Note key={id}>
      {recipes[id].name} · {result.soldByFlavor?.[id]}개 · 매출 {won(result.revenueByFlavor?.[id] ?? 0)}
    </Note>)}
    {mixed?.byBundle?.map(row => <Note key={bundleKey(row.bundle)}>
      {recipeName(row.bundle)} · {row.bundles}묶음 · 매출 {won(row.revenue)} · 할인 {won(row.discount)}
    </Note>)}
  </>;
}
const styles = StyleSheet.create({
  promotion: { padding: 9, borderRadius: 8, backgroundColor: '#62391f', gap: 3 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6,
    flexWrap: 'wrap', borderBottomWidth: 1, borderColor: colors.line },
  value: { maxWidth: '100%', color: colors.gold, fontWeight: '800' },
});
