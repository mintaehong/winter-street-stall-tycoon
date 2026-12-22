import { preview } from '../engine/energy';
import { Asset } from 'expo-asset';
import { Image, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { forecastArt as art } from '../components/forecastArt';
import { yesterdayArt as book } from '../components/yesterdayArt';
import { landscapeArt as prep } from '../components/landscapeArt';
import { salesArt as sales } from '../components/salesArt';
import { art as report } from '../components/reportArt';
import { promotionPercent, won } from '../components/ui';
import { todayPromotion } from '../engine/bundlePromotion';
import { forecastRemark } from '../engine/forecastRemark';
import { winterDate } from '../engine/calendar';
import type { forecastShift } from '../engine/game';
import type { Save } from '../types/game';

export const preloadForecast = () => Asset.loadAsync([art.title, art.customer_frame, art.production_frame, art.material_warning, art.material_order_button]);
type Props = {
  save: Save; forecast: ReturnType<typeof forecastShift>;
  demand: number; missing: string[]; order: () => void; close: () => void;
};

const ink = '#542c17';
const red = '#ad2b18';
const green = '#286733';
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;
const flex = { flex: 1 };
const fill = { width: '100%', height: '100%' } as const;
function frame(source: number, x = 10, y = x) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image accessible={false} source={source} fadeDuration={0} resizeMode="stretch" style={fill}
      capInsets={{ left: x, right: x, top: y, bottom: y }} />
  </View>;
}
function icon(source: number, size: number) {
  return <Image accessible={false} source={source} resizeMode="contain" style={{ width: size, height: size }} />;
}
function text(value: string, fontSize: number, color = ink, lines = 1) {
  return <Text numberOfLines={lines} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}
    style={{ fontFamily: 'MarketBold', fontSize, color, flexShrink: 1, includeFontPadding: false }}>{value}</Text>;
}

function Ledger({ save, forecast: f, size }: Pick<Props, 'save' | 'forecast'> & { size: number }) {
  const positive = f.profit > 0;
  const negative = f.profit < 0;
  const color = positive ? green : negative ? red : ink;
  const amount = (positive ? '+' : '') + won(f.profit);
  const expired = save.expiredIngredients?.cost ?? 0;
  const totalCost = f.revenue - f.profit;
  const tint = positive ? '#cfe4ad' : negative ? '#f6c4a4' : '#ecd5ac';
  const compact = size <= 12;
  const detail = size - (expired > 0 && f.expectedUnpaid > 0 ? 1 : 0);
  const separator = { borderTopWidth: 1, borderTopColor: '#96623670' };

  function line(title: string, value: string, tone: string, fontSize = detail, weight = 1) {
    return <View style={{ ...row, flex: weight, paddingHorizontal: 4 }}>
      <View style={{ flex: 1 }}>{text(title, detail)}</View>
      <View style={{ flex: 1.45, alignItems: 'flex-end' }}>{text(value, fontSize, tone)}</View>
    </View>;
  }
  function cost(name: string, value: number) {
    return line(name, won(value ? -value : 0), red);
  }
  function cash(title: string, value: number, closing = false) {
    const tone = !closing || value === save.cash ? ink : value > save.cash ? green : red;
    return <View style={{ flex: 1, alignItems: closing ? 'flex-end' : 'flex-start' }}>
      {text(title, detail - 1, '#754624')}
      {text(won(value), detail + 2, tone)}
    </View>;
  }

  return <View style={{ flex: 40 }}>
    {frame(book.ledger_frame)}
    <View style={{ flex: 1, paddingHorizontal: size, paddingVertical: compact ? 8 : 12 }}>
      <View style={{ ...row, gap: 5, paddingHorizontal: 3, marginBottom: 3 }}>
        {icon(report.receipt_icon, detail + 4)}
        {text('오늘의 예상 손익', detail + 3)}
      </View>
      {line('예상 매출', (f.revenue > 0 ? '+' : '') + won(f.revenue), green, detail + 4, 1.3)}
      {cost('예상 재료비', f.ingredientCost)}
      {cost('생활비', f.expenses.living)}
      {cost('가게 유지비', f.expenses.upkeep)}
      {f.expenses.employeeWages > 0 && cost('직원 급여', f.expenses.employeeWages)}
      {expired > 0 && cost('만료 재료비', expired)}
      <View style={separator} />
      {line('예상 총비용', won(totalCost), red, detail + 1, 1.25)}
      <View style={{ ...row, flex: 1.85, paddingHorizontal: 4, backgroundColor: tint, borderRadius: 6 }}>
        <View style={{ flex: 1 }}>{text('예상 순이익', detail, color)}</View>
        <View style={{ flex: 1.5, alignItems: 'flex-end' }}>
          {text(amount, Math.min(detail * 1.85, size * 8.8 / amount.length * 1.65), color)}
        </View>
      </View>
      {f.expectedUnpaid > 0 && <View style={{ ...center, backgroundColor: '#ffdbbc', paddingVertical: 1 }}>
        {text('폐업 위험 · ' + won(f.expectedUnpaid) + ' 부족', detail, red)}
      </View>}
      <View style={{ ...row, ...separator, marginTop: compact ? 4 : 7, paddingTop: compact ? 3 : 6, paddingHorizontal: 4 }}>
        {cash('현재 보유 자금', save.cash)}
        {text('→', detail + 3, '#89542a')}
        {cash('예상 마감 후 자금', f.closingCash, true)}
      </View>
      <View style={{ paddingHorizontal: 4, marginTop: 3 }}>
        {text('구매한 재료비는 현금에서 다시 빼지 않아요.', Math.max(9, detail - 2), '#754624')}
      </View>
    </View>
  </View>;
}

function heading(source: number, title: string, size: number) {
  return <View style={{ ...row, alignSelf: 'flex-start', gap: 4, backgroundColor: '#87411e', borderRadius: 7,
    paddingHorizontal: 7, height: size * 1.65, minWidth: size * 10 }}>
    {icon(source, size + 1)}{text(title, size - 1, '#fff4db')}
  </View>;
}

function Customers({ save, forecast: f, demand, size }: Pick<Props, 'save' | 'forecast' | 'demand'> & { size: number }) {
  const power = preview(save);
  const bonus = todayPromotion(save)?.multiplierBonus ?? 0;
  function stat(source: number, name: string, value: string, divider = false, color = ink) {
    return <View style={{ ...center, flex: 1, gap: 3, borderLeftWidth: divider ? 1 : 0, borderColor: '#92491b44' }}>
      <View style={{ ...row, gap: 4 }}>
        {icon(source, size + 3)}{text(name, size - 1)}
      </View>
      {text(value, size + 7, color)}
    </View>;
  }
  return <View style={{ flex: 1, paddingVertical: 7, paddingHorizontal: size }}>
    {frame(art.customer_frame, 10, 9)}
    {heading(prep.prep_icon_visitors, '고객 방문 전망', size)}
    {text('개점 ' + power.start.toFixed(2) + ' · 예정 필요 ' + power.cost.toFixed(2) + ' · 마감 ' + power.end.toFixed(2), size)}
    {text((power.blocked ? '개점 불가' : power.end === 0 ? '체력 소진 마감 · 가능 ' + power.possibleHours.toFixed(2) + '시간' : '예정 시간 영업 가능') + ' · 내일 같은 시각 회복 +' + power.nextRecovery.toFixed(2), size - 1)}
    <View style={{ ...row, flex: 1 }}>
      {stat(prep.prep_icon_visitors, '예상 방문 고객', f.visitors + '명')}
      {stat(report.sales_icon, '예상 상품 수요', demand + '개', true)}
      {bonus > 0 && stat(prep.prep_icon_fame, '할인 입소문 효과', '+' + promotionPercent(bonus), true, green)}
    </View>
  </View>;
}

function orderButton(order: () => void, size: number) {
  return <Pressable accessibilityRole="button" onPress={order} style={{ ...center, height: 44 }}>
    <View style={{ ...center, width: '100%', height: 33 }}>
      {frame(art.material_order_button, 12, 10)}{text('재료 주문하기', size)}
    </View>
  </Pressable>;
}

function Materials({ forecast, demand, missing, order, size, compact }: Pick<Props, 'forecast' | 'demand' | 'missing' | 'order'> & {
  size: number; compact: boolean;
}) {
  function quantity(label: string, count: number) {
    return <View style={{ ...row, flex: 1, justifyContent: 'space-between', gap: 4 }}>
      {text(label, size - 1)}{text(count + '개', size + 4)}
    </View>;
  }
  return <View style={{ flex: 1, flexDirection: 'row', paddingHorizontal: size, paddingVertical: 7, gap: size }}>
    {frame(art.production_frame, 10, 9)}
    <View style={{ flex: 53 }}>
      {heading(prep.prep_icon_inventory, '재료 준비', size)}
      {quantity('전체 예상 수요', demand)}
      {quantity('재료 기준 예상 판매', forecast.sold)}
    </View>
    <View style={{ flex: 47, justifyContent: 'center', borderLeftWidth: 1, borderColor: '#92491b44', paddingLeft: size }}>
      {missing.length ? <>
        <View accessible accessibilityLabel={'부족한 재료 · ' + missing.join(', ')}
          style={{ ...row, justifyContent: 'center', gap: 4, paddingHorizontal: 6, height: 30 }}>
          {frame(art.material_warning, 8, 6)}
          {icon(prep.prep_icon_warning, size + 2)}
          <Text numberOfLines={1} ellipsizeMode="tail"
            style={{ flexShrink: 1, fontFamily: 'MarketBold', color: red, fontSize: size - 1 }}>
            부족 · {missing[0]}
          </Text>
          {missing.length > 1 && text('+' + (missing.length - 1), size - 1, red)}
        </View>
        {!compact && orderButton(order, size)}
      </> : <View style={{ ...row, justifyContent: 'center', gap: 5, height: 34 }}>
        {frame(prep.prep_warning_frame, 8, 6)}
        {icon(prep.prep_icon_normal, size + 4)}{text('준비 완료', size + 1, green)}
      </View>}
    </View>
  </View>;
}

export function TodayForecast(props: Props) {
  const { save, forecast: f, demand, missing, order, close } = props;
  const screen = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const width = Math.min(960, screen.width - Math.max(12, inset.left) - Math.max(12, inset.right), screen.width * 0.92);
  const height = Math.min(488, screen.height - inset.top - inset.bottom - 14);
  const compact = width < 660 || height < 366;
  const size = width < 590 || height < 320 ? 11 : compact ? 12 : width > 900 ? 16 : 14;
  const materials = missing.length || f.sold >= demand ? missing : ['주문 구성에 필요한 재료'];
  const footerOrder = materials.length > 0 && compact;
  const advice = forecastRemark(f, save.schedule, materials[0], todayPromotion(save)?.multiplierBonus ?? 0);
  return <Modal supportedOrientations={['landscape-left', 'landscape-right']} onRequestClose={close}>
    <View style={{ ...center, flex: 1, paddingLeft: inset.left, paddingRight: inset.right, paddingTop: inset.top, paddingBottom: inset.bottom }}>
      <View style={StyleSheet.absoluteFill}><Image source={book.background} style={fill} resizeMode="cover" /></View>
      <View style={{ width, height, paddingHorizontal: compact ? 10 : 14, paddingBottom: 4 }}>
        {frame(book.report_frame, 14)}
        <View style={{ ...center, height: compact ? 42 : 48 }}>
          <View style={{ ...center, position: 'absolute', left: 0, width: width * 0.21, height: size * 2 }}>
            {frame(book.date_frame, 8)}{text(winterDate(save.day), size - 1)}
          </View>
          <View style={{ ...row, justifyContent: 'center', width: Math.min(284, width * 0.41), height: compact ? 35 : 44, gap: 7 }}>
            {frame(art.title, 0)}{icon(prep.prep_icon_calendar, size * 1.65)}{text('오늘의 예상 영업', size + 5)}
          </View>
          <Pressable accessibilityLabel="닫기" accessibilityRole="button" onPress={close}
            style={{ ...center, position: 'absolute', right: -4, height: 44, width: 44 }}>
            <View style={{ ...center, width: 33, height: 33 }}>{frame(sales.close_button, 0)}{icon(sales.close, 18)}</View>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', flex: 1, gap: compact ? 6 : 11 }}>
          <Ledger save={save} forecast={f} size={size} />
          <View style={{ flex: 60, gap: compact ? 4 : 7 }}>
            <Customers save={save} forecast={f} demand={demand} size={size} />
            <Materials forecast={f} demand={demand} missing={materials} order={order} size={size} compact={footerOrder} />
            <View style={{ ...row, height: size * 3.8, paddingHorizontal: 7, gap: 5 }}>
              {frame(book.advice_frame)}
              {icon(book.owner, size * 3.4)}
              <View style={flex}>
                {text('사장님의 한마디', size - 2, '#84512d')}
                {text(advice, size, ink, 2)}
              </View>
            </View>
          </View>
        </View>
        <View style={{ ...row, justifyContent: 'center', gap: 10 }}>
          {footerOrder && <View style={{ width: '40%' }}>{orderButton(order, size + 2)}</View>}
          <Pressable accessibilityRole="button" onPress={close} style={{ ...center, width: compact || footerOrder ? '46%' : '60%', height: 44 }}>
            <View style={{ ...center, width: '100%', height: 34 }}>
              {frame(sales.button_primary, 0)}{text('확인', size + 4, '#fff')}
            </View>
          </Pressable>
        </View>
      </View>
    </View>
  </Modal>;
}
