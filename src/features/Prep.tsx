import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, colors, Heading, Note, Row, time, won } from '../components/ui';
import { balance } from '../config/balance';
import { hours } from '../engine/character';
import { bundleKey, currentWeather, forecastShift, getBundles, getUnitPrices, orderPrice, validBundle } from '../engine/game';
import { useGame } from '../stores/game';
import type { Bundle, Save } from '../types/game';
import { IngredientShop, preloadIngredientShop } from './IngredientShop';

function Stepper({ label, value, down, up, less, more, busy }:
  { label: string; value: ReactNode; down: boolean; up: boolean; less: () => void; more: () => void; busy: boolean }) {
  return <View style={styles.setting}>
    <Text style={styles.label}>{label}</Text>
    <Button secondary compact disabled={busy || !down} onPress={less} label={label + ' 낮추기'}>−</Button>
    {typeof value === 'string' ? <Text style={styles.value}>{value}</Text> : value}
    <Button secondary compact disabled={busy || !up} onPress={more} label={label + ' 높이기'}>+</Button>
  </View>;
}

function UnitPriceInput({ label, price, busy, onApply }:
  { label: string; price: number; busy: boolean; onApply: (value: number) => void }) {
  const { minUnitPrice, maxUnitPrice, unitPriceStep } = balance.fish;
  const [draft, setDraft] = useState(String(price));
  const normalized = draft.replace(/[\s,]/g, '');
  const entered = Number(normalized);
  const valid = /^\d+$/.test(normalized) && entered >= minUnitPrice && entered <= maxUnitPrice;
  const changed = draft !== String(price);
  const apply = () => {
    if (!busy && valid && changed) {
      if (entered === price) setDraft(String(price));
      else onApply(entered);
    }
  };
  return <View>
    <Stepper label={label} busy={busy} down={price > minUnitPrice} up={price < maxUnitPrice}
      less={() => onApply(Math.max(minUnitPrice, price - unitPriceStep))}
      more={() => onApply(Math.min(maxUnitPrice, price + unitPriceStep))}
      value={<View style={styles.priceField}>
        <TextInput accessibilityLabel={label + ' 입력'} value={draft} onChangeText={setDraft} onSubmitEditing={apply}
          style={styles.percent} keyboardType="number-pad" returnKeyType="done" maxLength={7} editable={!busy} />
        <Text style={styles.currency}>원</Text>
      </View>} />
    {changed && <>
      {!valid && <Note error>{won(minUnitPrice)}부터 {won(maxUnitPrice)}까지 입력해 주세요.</Note>}
      <Button secondary disabled={busy || !valid} label={label + ' 적용'} onPress={apply}>가격 적용</Button>
    </>}
  </View>;
}

export function Prep({ save }: { save: Save }) {
  const { schedule, start, busy } = useGame();
  const { open, close, mixedDiscount = 0 } = save.schedule;
  const bundles = getBundles(save.schedule);
  const allowed = hours(save.currentStats.diligence);
  const flavors = ['beans', 'cream'] as const;
  const currentPrices = getUnitPrices(save.schedule);
  const prices = { beans: Math.round(currentPrices.beans), cream: Math.round(currentPrices.cream) };
  const forecast = forecastShift(save);
  const { maxPieces } = balance.fish.mixedBundle;
  const yesterday = save.history.at(-1);
  const [beans, setBeans] = useState(2);
  const [cream, setCream] = useState(1);
  const [percent, setPercent] = useState(String(100 - mixedDiscount));
  const [editing, setEditing] = useState<string | null>(null);
  useEffect(() => {
    void preloadIngredientShop().catch(() => {});
  }, []);
  const [shopOpen, setShopOpen] = useState(false);
  const draft = { beans, cream, pricePercent: Number(percent) };
  const valid = validBundle(draft);
  const duplicate = bundles.some(bundle => bundleKey(bundle) === bundleKey(draft) && bundleKey(bundle) !== editing);
  const saveBundles = (next: Bundle[]) => schedule({ ...save.schedule, bundles: next, bundle: undefined, mixedDiscount: 0 });
  const applyBundle = async () => {
    const next = editing ? bundles.map(bundle => bundleKey(bundle) === editing ? draft : bundle) : [...bundles, draft];
    if (await saveBundles(next)) setEditing(null);
  };

  return <>
    <View style={styles.forecastLine}>
      <Heading>영업 준비</Heading>
      <Text style={styles.weather}>오늘 날씨 · {currentWeather(save).label}</Text>
    </View>
    {yesterday && <View style={styles.forecast}>
      <Text style={styles.label}>전날 영업</Text>
      <Note>판매 {yesterday.sold}개{yesterday.wasteBreakdown
        ? ` · 남은 완성품 ${yesterday.wasteBreakdown.unsold}개`
        : ` · 폐기 및 제조 실패 ${yesterday.waste}개`}</Note>
      {yesterday.mixedSales && <>
        {yesterday.mixedSales.byBundle ? <>
          {yesterday.mixedSales.byBundle.map(row => <Note key={bundleKey(row.bundle)}>
            팥 {row.bundle.beans} + 슈크림 {row.bundle.cream} · {100 - row.bundle.pricePercent}% 할인 · {row.bundles}묶음 판매
          </Note>)}
          <Note>총 할인액 {won(yesterday.mixedSales.discount)}</Note>
        </> : <>
          {yesterday.mixedSales.bundle && <Note>묶음 구성 · 팥 {yesterday.mixedSales.bundle.beans} + 슈크림 {yesterday.mixedSales.bundle.cream}</Note>}
          <Note>조합 할인 {yesterday.mixedSales.rate}% · {yesterday.mixedSales.bundles}묶음 판매 · 총 할인액 {won(yesterday.mixedSales.discount)}</Note>
        </>}
        <Note>순이익 {won(yesterday.profit)}</Note>
      </>}
    </View>}
    <Button secondary onPress={() => setShopOpen(true)}>재료 주문 · 보유 재고</Button>
    {shopOpen && <IngredientShop save={save} onClose={() => setShopOpen(false)} />}
    {flavors.map(flavor => <UnitPriceInput key={flavor + prices[flavor]} label={balance.fish.flavors[flavor] + ' 1개 판매가'}
      price={prices[flavor]} busy={busy} onApply={value =>
        void schedule({ ...save.schedule, unitPrices: { ...prices, [flavor]: value } })} />)}
    <View style={styles.forecast}>
      <Text style={styles.label}>묶음 판매 설정</Text>
      {bundles.length === 0 && <Note>{mixedDiscount > 0 ? '이전 조합 할인 적용 중' : '등록한 묶음 없음'}</Note>}
      {bundles.map(bundle => {
        const key = bundleKey(bundle);
        const name = `팥 ${bundle.beans} + 슈크림 ${bundle.cream}`;
        return <View key={key} style={styles.bundleRow}>
          <Note>{name} · 정가의 {bundle.pricePercent}% · {won(orderPrice(save.schedule, { items: bundle }))}</Note>
          <Row>
            <Button compact secondary label={name + ' 묶음 수정'} disabled={busy} onPress={() => {
              setEditing(key);
              setBeans(bundle.beans);
              setCream(bundle.cream);
              setPercent(String(bundle.pricePercent));
            }}>수정</Button>
            <Button compact secondary label={name + ' 묶음 해제'} disabled={busy} onPress={() => {
              void saveBundles(bundles.filter(item => bundleKey(item) !== key)).then(saved => {
                if (saved && editing === key) setEditing(null);
              });
            }}>해제</Button>
          </Row>
        </View>;
      })}
      <Stepper label="묶음 팥 개수" value={beans + '개'} busy={busy} down={beans > 1} up={beans + cream < maxPieces}
        less={() => setBeans(beans - 1)} more={() => setBeans(beans + 1)} />
      <Stepper label="묶음 슈크림 개수" value={cream + '개'} busy={busy} down={cream > 1} up={beans + cream < maxPieces}
        less={() => setCream(cream - 1)} more={() => setCream(cream + 1)} />
      <View style={styles.forecastLine}>
        <Text style={styles.label}>정가의 몇 %를 받을지</Text>
        <TextInput accessibilityLabel="묶음 판매가 비율" value={percent} onChangeText={value => setPercent(value.replace(/\D/g, ''))}
          style={styles.percent} keyboardType="number-pad" maxLength={3} />
        <Text style={styles.label}>%</Text>
      </View>
      <Note>{valid
        ? `묶음 판매가 ${won(orderPrice({ ...save.schedule, bundles: [draft] }, { items: draft }))}`
        : '판매가 비율은 1~100%로 입력해 주세요.'}</Note>
      {duplicate && <Note error>같은 구성의 묶음이 이미 등록돼 있어요.</Note>}
      <Button secondary disabled={busy || !valid || duplicate} onPress={() => void applyBundle()}>
        {editing ? '묶음 수정 저장' : '묶음 추가'}
      </Button>
      {editing && <Button secondary disabled={busy} onPress={() => setEditing(null)}>수정 취소</Button>}
      {bundles.length === 0 && mixedDiscount > 0 && <Button secondary disabled={busy}
        onPress={() => void saveBundles([])}>이전 조합 할인 해제</Button>}
    </View>
    <Stepper label="개점" value={time(open * 60)} busy={busy} down={open > allowed.open} up={open + 1 < close}
      less={() => void schedule({ ...save.schedule, open: open - 1 })}
      more={() => void schedule({ ...save.schedule, open: open + 1 })} />
    <Stepper label="마감" value={time(close * 60)} busy={busy} down={close - 1 > open} up={close < allowed.close}
      less={() => void schedule({ ...save.schedule, close: close - 1 })}
      more={() => void schedule({ ...save.schedule, close: close + 1 })} />
    <Note>영업 가능 시간 {time(allowed.open * 60)}–{time(allowed.close * 60)}</Note>
    <View style={styles.forecast}>
      <View style={styles.forecastLine}>
        <Text style={styles.label}>예상 매출</Text><Text style={styles.forecastRevenue}>{won(forecast.revenue)}</Text>
      </View>
      <Note>예상 방문 약 {forecast.visitors}명 · 예상 판매 {forecast.sold}개</Note>
      {forecast.mixedChance > 0 && <>
        <Note>예상 수요 · 팥 {forecast.demandByFlavor.beans}개 · 슈크림 {forecast.demandByFlavor.cream}개</Note>
        <Note>현재 재료로 예상 판매 · 팥 {forecast.soldByFlavor.beans}개 · 슈크림 {forecast.soldByFlavor.cream}개</Note>
        <Note>예상 조합 주문 비중 약 {Math.round(forecast.mixedChance * 100)}%</Note>
      </>}
      <Note>예상 순이익 {won(forecast.profit)} · 재료비와 생활비 반영</Note>
      <View style={styles.timeBands}>
        {forecast.periods.map(period => <View style={styles.forecastLine} key={period.label}>
          <Note>{time(period.from * 60)}–{time(period.to * 60)} · {period.label}</Note>
          <Text style={styles.periodCount}>약 {period.count}명</Text>
        </View>)}
      </View>
      <Note>실제 방문 인원과 도착 시각은 달라질 수 있어요.</Note>
    </View>
    <Button disabled={busy} onPress={start}>영업 시작</Button>
  </>;
}

const styles = StyleSheet.create({
  setting: { flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderColor: colors.line, paddingBottom: 6 },
  label: { flex: 1, color: colors.cream, fontWeight: '700' },
  weather: { color: colors.cream, fontSize: 13, fontWeight: '800', marginLeft: 6 },
  value: { minWidth: 76, textAlign: 'center', color: colors.gold, fontWeight: '800', fontVariant: ['tabular-nums'] },
  forecast: { gap: 3, backgroundColor: colors.panel, borderRadius: 7, padding: 10 },
  forecastLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  forecastRevenue: { color: colors.gold, fontWeight: '900', fontSize: 18 },
  timeBands: { borderTopWidth: 1, borderColor: colors.line, marginTop: 4, paddingTop: 4 },
  periodCount: { color: colors.cream, fontWeight: '800' },
  percent: { color: colors.gold, backgroundColor: colors.background, borderRadius: 5, minWidth: 58, minHeight: 44,
    textAlign: 'center', fontWeight: '900' },
  priceField: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  currency: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  bundleRow: { gap: 4, borderBottomWidth: 1, borderColor: colors.line, paddingBottom: 5 },
});
