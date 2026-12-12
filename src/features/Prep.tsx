import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, Note, time, won } from '../components/ui';
import { PrepDashboard, type PrepPanel } from './PrepDashboard';
import { PrepEditor, preloadPrepEditors } from './PrepEditor';
import { bundleKey, forecastShift } from '../engine/game';
import type { Save } from '../types/game';
import { IngredientShop, preloadIngredientShop } from './IngredientShop';
import { TitleCollectionPanel } from './ProgressionPanel';
import { preloadRecipePanel, RecipePanel } from './RecipePanel';
import { recipeName, recipeState } from '../engine/progression';
import { recipes } from '../config/progression';

export function Prep({ save, onTitle }: { save: Save; onTitle: () => void }) {
  const [panel, setPanel] = useState<PrepPanel | null>(null);
  const forecast = forecastShift(save);
  const active = recipeState(save).active;
  const yesterday = save.history.at(-1);
  useEffect(() => {
    void preloadIngredientShop().catch(() => {});
    void preloadRecipePanel().catch(() => {});
    void preloadPrepEditors().catch(() => {});
  }, []);

  const closePanel = () => setPanel(null);
  return <PrepDashboard save={save} forecast={forecast} panel={panel} select={setPanel} close={closePanel} onTitle={onTitle} details={<>
    {panel === 'ingredients' && <IngredientShop save={save} onClose={closePanel} />}
    {panel === 'recipes' && <RecipePanel save={save} close={closePanel} />}
    {panel === 'collection' && <TitleCollectionPanel close={closePanel} />}
    {panel === 'yesterday' && yesterday && <View style={styles.forecast}>
      <Text style={styles.label}>전날 영업</Text>
      <Note>판매 {yesterday.sold}개{yesterday.wasteBreakdown
        ? ` · 남은 완성품 ${yesterday.wasteBreakdown.unsold}개`
        : ` · 폐기 및 제조 실패 ${yesterday.waste}개`}</Note>
      {yesterday.mixedSales && <>
        {yesterday.mixedSales.byBundle ? <>
          {yesterday.mixedSales.byBundle.map(row => <Note key={bundleKey(row.bundle)}>
            {recipeName(row.bundle)} · {100 - row.bundle.pricePercent}% 할인 · {row.bundles}묶음 판매
          </Note>)}
          <Note>총 할인액 {won(yesterday.mixedSales.discount)}</Note>
        </> : <>
          {yesterday.mixedSales.bundle && <Note>묶음 구성 · {recipeName(yesterday.mixedSales.bundle)}</Note>}
          <Note>조합 할인 {yesterday.mixedSales.rate}% · {yesterday.mixedSales.bundles}묶음 판매 · 총 할인액 {won(yesterday.mixedSales.discount)}</Note>
        </>}
        <Note>순이익 {won(yesterday.profit)}</Note>
      </>}
    </View>}
    {(panel === 'prices' || panel === 'bundle' || panel === 'hours') &&
      <PrepEditor key={panel} kind={panel} save={save} close={closePanel} />}
    {panel === 'forecast' &&
    <View style={styles.forecast}>
      <View style={styles.forecastLine}>
        <Text style={styles.label}>예상 매출</Text><Text style={styles.forecastRevenue}>{won(forecast.revenue)}</Text>
      </View>
      <Note>예상 방문 약 {forecast.visitors}명 · 예상 판매 {forecast.sold}개</Note>
      <Note>예상 수요 · {active.map(id => recipes[id].short + ' ' + (forecast.demandByFlavor[id] ?? 0) + '개').join(' · ')}</Note>
      <Note>현재 재료로 예상 판매 · {active.map(id => recipes[id].short + ' ' + (forecast.soldByFlavor[id] ?? 0) + '개').join(' · ')}</Note>
      <Note>예상 주문 비중 · 묶음 {Math.round(forecast.bundleChance * 100)}% · 개별 {Math.round(forecast.individualChance * 100)}%</Note>
      <Note>예상 할인 {won(forecast.discount)} · 예상 재료비 {won(forecast.ingredientCost)}</Note>
      <Note>예상 순이익 {won(forecast.profit)} · 재료비와 생활비 반영</Note>
      <View style={styles.timeBands}>
        {forecast.periods.map(period => <View style={styles.forecastLine} key={period.label}>
          <Note>{time(period.from * 60)}–{time(period.to * 60)} · {period.label}</Note>
          <Text style={styles.periodCount}>약 {period.count}명</Text>
        </View>)}
      </View>
      <Note>실제 방문 인원과 도착 시각은 달라질 수 있어요.</Note>
    </View>
    }
  </>} />;
}

const styles = StyleSheet.create({
  label: { flex: 1, color: colors.cream, fontWeight: '700' },
  forecast: { gap: 3, backgroundColor: colors.panel, borderRadius: 7, padding: 10 },
  forecastLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  forecastRevenue: { color: colors.gold, fontWeight: '900', fontSize: 18 },
  timeBands: { borderTopWidth: 1, borderColor: colors.line, marginTop: 4, paddingTop: 4 },
  periodCount: { color: colors.cream, fontWeight: '800' },
});
