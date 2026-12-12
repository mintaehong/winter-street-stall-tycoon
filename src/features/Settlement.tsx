import { StyleSheet, Text, View } from 'react-native';
import { Button, colors, Heading, Note, won } from '../components/ui';
import { useGame } from '../stores/game';
import { recipeIds, recipes } from '../config/progression';
import { bundleKey } from '../engine/game';
import { recipeName } from '../engine/progression';
import type { Result } from '../types/game';

export function Settlement({ result }: { result: Result }) {
  const { next, busy } = useGame();
  const waste = result.wasteBreakdown;
  const mixed = result.mixedSales;
  const rows = [
    ['총매출', won(result.revenue)], ['판매한 붕어빵', result.sold + '개'],
    ...(mixed ? [
      ['조합 판매', mixed.bundles + '묶음'],
      ['조합 매출', won(mixed.revenue)],
      ['총 할인액', won(mixed.discount)],
    ] : []),
    ...(result.soldIngredientCost === undefined ? [['사용한 재료 원가', won(result.ingredientCost)]] : [
      ['판매 제품 재료 원가', won(result.soldIngredientCost)],
      ['제조 실패 및 폐기 비용', won(result.ingredientCost - result.soldIngredientCost)],
    ]),
    ['폐기 및 제조 실패', result.waste + '개'],
    ['유통기한 만료 비용', won(result.expiredIngredientCost ?? 0)],
    ['영업이익', won(result.revenue - result.ingredientCost - (result.expiredIngredientCost ?? 0))],
    ...(waste ? [
      ['태운 붕어빵', waste.burnt + '개'],
      ...(waste.poorQuality === undefined ? [] : [['품질 미달 폐기', waste.poorQuality + '개']]),
      ['마감 때 남은 완성품', waste.unsold + '개'],
      ['마감 때 제조 중', waste.unfinished + '개'],
    ] : []),
    ['방문 고객', result.visits + '명'], ['구매 고객', result.buyers + '명'], ['이탈 고객', result.lost + '명'],
    ['고객 평균 만족도', result.buyers ? result.satisfaction + '점' : '—'],
    ['가게 유지비', won(result.upkeep ?? 0)], ['생활비', won(result.living)], ['순이익', won(result.profit)], ['최종 보유 현금', won(result.cash)],
  ];
  return <>
    <Heading>겨울 {result.day}일 정산</Heading>
    {result.unlockedRecipes?.map(id => <Text key={id} style={styles.value}>새 레시피 획득 · {recipes[id].name}</Text>)}
    <View>{rows.map(([label, value]) => <View style={styles.line} key={label}>
      <Note>{label}</Note><Text style={styles.value}>{value}</Text>
    </View>)}</View>
    {recipeIds.filter(id => (result.soldByFlavor?.[id] ?? 0) > 0).map(id => <Note key={id}>
      {recipes[id].name} · {result.soldByFlavor?.[id]}개 · 매출 {won(result.revenueByFlavor?.[id] ?? 0)}
    </Note>)}
    {mixed?.byBundle?.map(row => <Note key={bundleKey(row.bundle)}>
      {recipeName(row.bundle)} · {row.bundles}묶음 · 매출 {won(row.revenue)} · 할인 {won(row.discount)}
    </Note>)}
    <Button disabled={busy} onPress={() => void next()}>다음 날 준비</Button>
  </>;
}
const styles = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6,
    borderBottomWidth: 1, borderColor: colors.line },
  value: { color: colors.gold, fontWeight: '800' },
});
