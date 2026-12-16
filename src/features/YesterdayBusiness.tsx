import { Asset } from 'expo-asset';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { yesterdayArt as art } from '../components/yesterdayArt';
import { landscapeArt as prep } from '../components/landscapeArt';
import { salesArt as sales } from '../components/salesArt';
import { art as report } from '../components/reportArt';
import { promotionPercent, won } from '../components/ui';
import { winterDate } from '../engine/calendar';
import { todayPromotion } from '../engine/bundlePromotion';
import type { Result, Save } from '../types/game';

export const preloadYesterday = () => Asset.loadAsync(Object.values(art));

function frame(source: number, edge = 10) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image accessible={false} source={source} fadeDuration={0} resizeMode="stretch"
      capInsets={{ left: edge, right: edge, top: edge, bottom: edge }} style={s.fill} />
  </View>;
}
function icon(source: number, size: number) {
  return <Image accessible={false} source={source} resizeMode="contain" style={{ width: size, height: size }} />;
}

function advice(r: Result) {
  if (r.wasteBreakdown && r.wasteBreakdown.unsold > 0)
    return ['완성품이 남았어요.', '마감 전에는 조금씩 구워 보세요.'];
  if (r.lost > 0) return ['기다리다 떠난 손님이 있어요.', '남은 시간이 짧은 주문부터 챙겨 보세요.'];
  if (r.profit < 0) return ['어제는 적자였어요.', '오늘의 예상 매출과 지출을 확인해 보세요.'];
  return ['오늘도 장사를 준비해 볼까요?', '예상 판매량에 맞춰 재료를 확인해 보세요.'];
}

function Journal({ result: r, bonus, size }: { result: Result; bonus?: number; size: number }) {
  const positive = r.profit > 0;
  const negative = r.profit < 0;
  const color = positive ? '#287433' : negative ? '#ae2a16' : '#55311b';
  const amount = (positive ? '+' : '') + won(r.profit);
  const production = r.production && Object.values(r.production);
  const total = (key: 'made' | 'failed') => production?.reduce((sum, item) => sum + item[key], 0);
  const [reason, tip] = advice(r);
  const delta = r.fame?.delta;
  const mixed = r.mixedSales;
  const money = won;
  function row(image: number, name: string, value: number | undefined, unit: string | typeof money, highlight = false) {
    const display = value == null ? '미집계' : typeof unit === 'function' ? unit(value) : value.toLocaleString('ko-KR') + unit;
    return <View style={[s.row, { minHeight: size * 1.57 }, highlight && {
      backgroundColor: positive ? '#dce8ad' : negative ? '#f9c7a7' : '#efdcba',
    }]}>
      {icon(image, size + 3)}
      <Text style={[s.text, { fontSize: size }]}>{name}</Text>
      <Text style={[s.text, s.value, { fontSize: size + 1 }, highlight && { color }]}>{display}</Text>
    </View>;
  }
  function heading(image: number, name: string) {
    return <View style={[s.line, { width: size * 11, minHeight: size * 1.48, paddingHorizontal: 5, backgroundColor: '#86421e', borderRadius: 6 }]}>
      {icon(image, size + 2)}
      <Text style={[s.text, { color: '#fff7db', fontSize: size - 1 }]}>{name}</Text>
    </View>;
  }
  return <View style={s.columns}>
    <View style={s.left}>
      <View style={[s.card, s.line, { minHeight: size * 6 }]}>
        {frame(positive ? art.profit_frame_positive : negative ? art.profit_frame_negative : art.profit_frame_neutral)}
        {icon(prep.prep_icon_cash, size * 3.4)}
        <View style={s.flex}>
          <Text style={[s.text, { fontSize: size + 1, textAlign: 'center' }]}>전날 순이익 · {positive ? '흑자' : negative ? '적자' : '손익분기'}</Text>
          <Text
            style={[s.text, s.value, { color, fontSize: Math.max(10, Math.min(size * 2, Math.floor((size === 11 ? 180 : 290) / amount.length))) }]}>{amount}</Text>
        </View>
      </View>
      <View style={[s.card, s.flex]}>
        {frame(art.ledger_frame)}
        {heading(report.receipt_icon, '손익 장부')}
        {row(report.revenue_icon, '매출', r.revenue, money)}
        {row(prep.prep_icon_inventory, '재료비', r.ingredientCost, money)}
        {!!r.expiredIngredientCost && row(prep.prep_icon_loss, '만료 재료비', r.expiredIngredientCost, money)}
        {row(prep.prep_icon_cost, '생활비', r.living, money)}
        {row(prep.prep_icon_stall, '가게 유지비', r.upkeep ?? r.expenses?.upkeep, money)}
        {!!r.expenses?.employeeWages && row(prep.prep_icon_cost, '인건비', r.expenses.employeeWages, money)}
        {!!r.expenses?.otherFixedCosts && row(prep.prep_icon_cost, '기타 고정비', r.expenses.otherFixedCosts, money)}
        {row(prep.prep_icon_cash, '순이익', r.profit, () => amount, true)}
      </View>
    </View>
    <View style={s.right}>
      <View style={[s.card, { flexGrow: 4 }]}>
        {frame(art.performance_frame)}
        {heading(report.sales_icon, '판매 및 고객 성과')}
        <View style={s.pair}>
          <View style={s.flex}>
            {row(prep.prep_icon_normal, '제조 성공', total('made'), '개')}
            {row(report.sales_icon, '판매 수량', r.sold, '개')}
            {row(prep.prep_icon_inventory, '남은 완성품', r.wasteBreakdown?.unsold, '개')}
            {row(prep.prep_icon_loss, '제조 실패', total('failed'), '개')}
          </View>
          <View style={s.divider}>
            {row(prep.prep_icon_visitors, '방문 고객', r.visits, '명')}
            {row(report.revenue_icon, '구매 고객', r.buyers, '명')}
            {row(prep.prep_icon_warning, '이탈 고객', r.lost, '명')}
          </View>
        </View>
      </View>
      <View style={[s.card, { flexGrow: 2 }]}>
        {frame(art.growth_frame)}
        {heading(prep.prep_icon_bundle, '묶음 판매 및 성장')}
        <View style={s.pair}>
          <View style={s.flex}>
            {row(prep.prep_icon_bundle, '묶음 판매', mixed?.bundles, '세트')}
            {row(report.sales_icon, '할인 금액', mixed?.discount, money)}
          </View>
          <View style={s.divider}>
            {row(prep.prep_icon_visitors, size === 11 ? '할인 입소문' : '오늘의 할인 입소문', bonus, n => (n > 0 ? '+' : '') + promotionPercent(n))}
            {row(prep.prep_icon_fame, '유명세 증감', delta, n => (n > 0 ? '+' : '') + n + '점')}
          </View>
        </View>
      </View>
      <View style={[s.card, s.line, { minHeight: size * 5.6, flexGrow: 1 }]}>
        {frame(art.advice_frame)}
        <Image accessible={false} source={art.owner} resizeMode="contain" style={{ width: size * 6, height: size * 5 }} />
        <View style={s.flex}>
          {heading(report.receipt_icon, '오늘의 장사 조언')}
          <Text style={[s.text, { fontSize: size, marginTop: 3 }]}>{reason}</Text>
          <Text style={[s.text, { fontSize: size, color: '#aa3018' }]}>{tip}</Text>
        </View>
      </View>
    </View>
  </View>;
}

export function YesterdayBusiness({ save, close }: { save: Save; close: () => void }) {
  const window = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const width = Math.min(1000, window.width - Math.max(8, inset.left) - Math.max(8, inset.right), window.width * 0.94);
  const height = Math.min(560, window.height - Math.max(6, inset.top) - Math.max(6, inset.bottom));
  const narrow = width < 665;
  const size = narrow ? 11 : width >= 900 && height > 440 ? 16 : height < 365 ? 12 : 13;
  const titleWidth = Math.min(width * 0.35, 284);
  const last = save.history.at(-1);
  const result = last?.day === save.day - 1 ? last : undefined;
  return <Modal transparent supportedOrientations={['landscape-left', 'landscape-right']} onRequestClose={close}>
    <View style={s.screen}>
      <Image source={art.background} style={s.fill} resizeMode="cover" />
      <View style={[s.screen, { marginLeft: inset.left, marginRight: inset.right, marginTop: inset.top, marginBottom: inset.bottom }]}>
        <View style={{ width, height, paddingHorizontal: narrow ? 9 : 14, paddingBottom: 5 }}>
          {frame(art.report_frame, 14)}
          <View style={s.header}>
            <View style={[s.date, { width: Math.min(width * 0.29, 175) }]}>
              {frame(art.date_frame, 8)}{icon(prep.prep_icon_calendar, 17)}
              <Text style={[s.text, s.value, { fontSize: narrow ? 11 : 13 }]}>{winterDate(result?.day ?? save.day)}</Text>
            </View>
            <View style={[s.center, { width: titleWidth, height: titleWidth * 48 / 284 }]}>
              {frame(art.report_title, 0)}
              <Text style={[s.text, { fontSize: titleWidth / 12 }]}>어제의 장사</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={close} style={s.close}>
              {frame(sales.close_button, 0)}{icon(sales.close, 23)}
            </Pressable>
          </View>
          <ScrollView style={s.flex} contentContainerStyle={s.body}>
            {result ? <Journal result={result} bonus={todayPromotion(save)?.multiplierBonus} size={size} />
              : <View style={[s.center, s.flex, { gap: 12, minHeight: 155 }]}>
                {frame(art.ledger_frame)}{icon(report.receipt_icon, 54)}
                <Text style={[s.text, { fontSize: 20 }]}>아직 영업 기록이 없어요.</Text>
                <Text style={s.text}>첫 장사를 마치면 여기에 기록됩니다.</Text>
              </View>}
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={close} style={s.confirm}>
            <View style={[s.center, s.button]}>
              {frame(sales.button_primary, 0)}
              <Text style={[s.text, { color: 'white', fontSize: 17 }]}>확인</Text>
            </View>
          </Pressable>
        </View>
      </View>
    </View>
  </Modal>;
}

const s = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  fill: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { height: 50, alignItems: 'center', justifyContent: 'center' },
  date: { position: 'absolute', left: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11, paddingTop: 5, minHeight: 32 },
  close: { position: 'absolute', right: 0, height: 44, width: 44, alignItems: 'center', justifyContent: 'center' },
  confirm: { height: 44, width: '64%', alignSelf: 'center', justifyContent: 'center' },
  button: { height: 34 },
  body: { flexGrow: 1 },
  columns: { flexDirection: 'row', flexGrow: 1, gap: 8 },
  left: { flex: 39, gap: 6 },
  right: { flex: 61, gap: 5 },
  card: { paddingHorizontal: 12, paddingVertical: 6 },
  text: { fontFamily: 'MarketBold', color: '#502914', includeFontPadding: false },
  line: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  pair: { flexDirection: 'row', flexGrow: 1, gap: 5 },
  divider: { flex: 1, borderLeftWidth: 1, borderColor: '#c29366', paddingLeft: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 3, flexGrow: 1, flexWrap: 'wrap' },
  value: { flexGrow: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
