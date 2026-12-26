import { preview } from '../engine/energy';
import { energyRules as rule } from '../config/balance';
import { MenuRibbon } from '../components/MenuRibbon';
import { BundleLedger } from './BundleLedger';
import { useFonts } from 'expo-font';
import { landscapeArt as prep } from '../components/landscapeArt';
import { art as report } from '../components/reportArt';
import { useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Asset, useAssets } from 'expo-asset';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type GestureResponderEvent, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { time, won } from '../components/ui';
import { balance } from '../config/balance';
import { operatingHours, pieceCount, recipeName, recipeState } from '../engine/progression';
import { recipeIds, recipes, type RecipeId } from '../config/progression';
import { recipeArt, recipeCutAssets } from '../components/recipeArt';
import { canPromoteBundle } from '../engine/bundlePromotion';
import { bundlePauseReason, bundleChoicePreview, missingBundleIngredients, bundleKey, estimateBundleCost, forecastShift, getBundles, getUnitPrices, orderPrice, orderSubtotal, validBundle } from '../engine/game';
import { useGame } from '../stores/game';
import type { Bundle, Save } from '../types/game';
// Popup parts from the UI-004A handoff; labels remain live React Native text.
const art = {
  popup_wood_back: require('../../assets/pocha/preparation/popups/popup_wood_back.png'),
  popup_warning: require('../../assets/pocha/preparation/popups/popup_warning.png'),
  popup_value_field: require('../../assets/pocha/preparation/popups/popup_value_field.png'),
  popup_total_tile: require('../../assets/pocha/preparation/popups/popup_total_tile.png'),
  popup_status_low: require('../../assets/pocha/preparation/popups/popup_status_low.png'),
  popup_status_good: require('../../assets/pocha/preparation/popups/popup_status_good.png'),
  popup_status_bad: require('../../assets/pocha/preparation/popups/popup_status_bad.png'),
  popup_section_title: require('../../assets/pocha/preparation/popups/popup_section_title.png'),
  popup_roof: require('../../assets/pocha/preparation/popups/popup_roof.png'),
  popup_red_square: require('../../assets/pocha/preparation/popups/popup_red_square.png'),
  popup_range_track: require('../../assets/pocha/preparation/popups/popup_range_track.png'),
  popup_range_selected: require('../../assets/pocha/preparation/popups/popup_range_selected.png'),
  popup_range_handle: require('../../assets/pocha/preparation/popups/popup_range_handle.png'),
  popup_paper_card: require('../../assets/pocha/preparation/popups/popup_paper_card.png'),
  popup_lantern: require('../../assets/pocha/preparation/popups/popup_lantern.png'),
  popup_icon_warning: require('../../assets/pocha/preparation/popups/popup_icon_warning.png'),
  popup_icon_visitors: require('../../assets/pocha/preparation/popups/popup_icon_visitors.png'),
  popup_icon_coin: require('../../assets/pocha/preparation/popups/popup_icon_coin.png'),
  popup_icon_box: require('../../assets/pocha/preparation/popups/popup_icon_box.png'),
  popup_icon_basket: require('../../assets/pocha/preparation/popups/popup_icon_basket.png'),
  popup_discount_badge: require('../../assets/pocha/preparation/popups/popup_discount_badge.png'),
  popup_clock: require('../../assets/pocha/preparation/popups/popup_clock.png'),
  popup_cancel: require('../../assets/pocha/preparation/popups/popup_cancel.png'),
  popup_apply: require('../../assets/pocha/preparation/popups/popup_apply.png'),
  icon_trash: require('../../assets/pocha/preparation/popups/icon_trash.png'),
  icon_thumbs_up: require('../../assets/pocha/preparation/popups/icon_thumbs_up.png'),
  icon_star: require('../../assets/pocha/preparation/popups/icon_star.png'),
  icon_price_tag: prep.prep_icon_price_tag,
  icon_price_face: require('../../assets/pocha/preparation/popups/icon_price_face.png'),
  icon_pencil: require('../../assets/pocha/preparation/popups/icon_pencil.png'),
  icon_stamina: require('../../assets/pocha/common/icon_stamina.png'),
  food_red_bean: require('../../assets/pocha/preparation/popups/food_red_bean.png'),
  food_custard: require('../../assets/pocha/preparation/popups/food_custard.png'),
  customer_trio: require('../../assets/pocha/preparation/popups/customer_trio.png'),
  bundle: prep.prep_icon_bundle,
};
const fish = balance.fish;
const foodArt = (id: RecipeId) => id === 'beans' ? art.food_red_bean
  : id === 'cream' ? art.food_custard : recipeArt(id)?.cut ?? prep.prep_icon_recipe;
const hour = (value: number) => time(value * 60);

type Editor = 'hours' | 'prices' | 'bundle';
const artwork = [...Object.values(art), report.bundle_ledger, report.sales_icon, report.profit_icon, prep.prep_icon_cost, ...recipeCutAssets, prep.prep_header, prep.prep_icon_cash, prep.prep_icon_visitors,
  report.increase_icon, report.decrease_icon, report.neutral_icon, report.receipt_icon, report.revenue_icon];
export function preloadPrepEditors() {
  return Asset.loadAsync(artwork);
}

export function PrepEditor({ kind, save, close }: { kind: Editor; save: Save; close: () => void }) {
  if (kind === 'hours') return <HoursEditor save={save} close={close} />;
  if (kind === 'prices') return <PriceEditor save={save} close={close} />;
  return <BundleEditor save={save} close={close} />;
}

function HoursWindow({ close, action, disabled, children }:
  { close: () => void; action: () => void; disabled: boolean; children: [ReactNode, ReactNode] }) {
  const { busy } = useGame();
  const [assets, assetError] = useAssets(artwork);
  if (!assets && !assetError) return null;
  return <Modal supportedOrientations={['landscape-left', 'landscape-right']} transparent animationType="none" onRequestClose={() => { if (!busy) close(); }}>
    <SafeAreaView style={[styles.overlay, { padding: 10 }]}>
      <View style={[priceUI.modal, styles.window]} accessibilityViewIsModal>
        <Frame source={art.popup_wood_back} style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={priceUI.rim} />
        <View style={styles.header}>
          <MenuRibbon title="영업시간 설정" height={42}><Icon source={art.popup_clock} size={21} /></MenuRibbon>
          <Pressable accessibilityRole="button" accessibilityLabel="닫기" disabled={busy} onPress={close} style={styles.close}>
            <Skin source={art.popup_red_square} style={styles.fill}><Text style={styles.controlText}>×</Text></Skin>
          </Pressable>
        </View>
        <Frame source={art.popup_lantern} style={styles.lantern} />
        <View style={styles.body}>
          <View style={styles.column}>{children[0]}</View>
          <View style={styles.column}>{children[1]}</View>
        </View>
        <View style={styles.footer}>
          <Action label="취소" disabled={busy} onPress={close} />
          <Action label="적용하기" primary disabled={disabled || busy} onPress={action} />
        </View>
      </View>
    </SafeAreaView>
  </Modal>;
}

function Frame({ source, style }: { source: ImageSourcePropType; style: StyleProp<ViewStyle> }) {
  return <View style={style} pointerEvents="none">
    <Image source={source} resizeMode="stretch" fadeDuration={0} accessible={false} style={styles.image} />
  </View>;
}

export function Icon({ source, size }: { source: ImageSourcePropType; size: number }) {
  return <Image source={source} resizeMode="contain" fadeDuration={0} accessible={false} style={{ width: size, height: size }} />;
}

function Skin({ source, style, children }: { source: ImageSourcePropType; style: StyleProp<ViewStyle>; children: ReactNode }) {
  return <View style={style}>
    <Frame source={source} style={StyleSheet.absoluteFill} />
    {children}
  </View>;
}

export function Action({ label, accessibilityLabel, primary, square, icon, disabled, locked, selected, compact, onPress }:
  { label: string; accessibilityLabel?: string; primary?: boolean; square?: boolean; icon?: ImageSourcePropType; disabled?: boolean; locked?: boolean; selected?: boolean; compact?: boolean; onPress: () => void }) {
  const source = square ? art.popup_red_square : primary ? art.popup_apply : art.popup_cancel;
  const unavailable = disabled || locked;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} disabled={unavailable}
    accessibilityState={{ disabled: unavailable, selected }} onPress={onPress} hitSlop={compact ? 5 : undefined}
    style={({ pressed }) => [styles.action, square && styles.square,
      compact && styles.compactAction, compact && square && styles.compactSquare,
      (disabled || pressed) && styles.faded]}>
    <Skin source={source} style={styles.fill}>
      {icon && <Icon source={icon} size={13} />}
      <Text style={[square ? styles.controlText : primary ? styles.white : styles.buttonText, compact && styles.compactButtonText]}>{label}</Text>
    </Skin>
  </Pressable>;
}

export function Stepper({ label, value, down, up, less, more, compact, locked }:
  { label: string; value: ReactNode; down: boolean; up: boolean; less: () => void; more: () => void; compact?: boolean; locked?: boolean }) {
  return <View style={styles.stepper}>
    <Action square compact={compact} locked={locked} label="−" accessibilityLabel={label + ' 낮추기'} disabled={!down} onPress={less} />
    <Skin source={art.popup_value_field} style={[styles.value, compact && styles.compactValue]}>{typeof value === 'string' ? <Text style={styles.valueText}>{value}</Text> : value}</Skin>
    <Action square compact={compact} locked={locked} label="+" accessibilityLabel={label + ' 높이기'} disabled={!up} onPress={more} />
  </View>;
}

function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Skin source={art.popup_paper_card} style={[styles.card, style]}>{children}</Skin>;
}

export function useDayDemand(save: Save, dayStart: number, dayEnd: number) {
  return useMemo(() => {
    const day = forecastShift({ ...save, schedule: { ...save.schedule, restToday: false, open: dayStart, close: dayEnd } });
    return day.periods.map(p => ({ ...p, perHour: p.count / (p.to - p.from) }));
  }, [save, dayStart, dayEnd]);
}

export function DemandChart({ dayStart, dayEnd, open, end, resting, periods, busyDemand, staff }:
  { dayStart: number; dayEnd: number; open: number; end: number; resting: boolean;
    periods: ReturnType<typeof useDayDemand>; busyDemand?: number; staff?: boolean }) {
  const cycleHours = dayEnd - dayStart;
  const cyclePosition = (at: number) => (at - dayStart) / cycleHours * 100;
  const clockLabel = (at: number) => at > 24 ? '익일 ' + hour(at - 24) : hour(at);
  const peak = Math.max(0, ...periods.map(p => p.perHour));
  return <>
    <View style={[styles.chart, staff && styles.staffPlot]} accessibilityLabel={staff ? '근무시간과 시간대별 예상 고객 수' : '최대 영업 범위의 시간별 예상 손님'}>
      {Array.from({ length: Math.ceil(dayEnd) - Math.floor(dayStart) }, (_, index) => {
        const at = Math.max(dayStart, Math.floor(dayStart) + index);
        const until = Math.min(dayEnd, Math.floor(at) + 1);
        const demand = periods.find(p => p.from <= at && at < p.to)?.perHour ?? 0;
        const from = Math.max(open, at);
        const to = Math.min(end, until);
        const duration = until - at;
        const expected = staff ? duration * demand : resting ? 0 : Math.max(0, to - from) * demand;
        return <View key={at} style={[styles.barColumn, { flex: duration }]}
          accessible accessibilityLabel={clockLabel(at) + (staff ? ' 예상 ' : ' 영업 중 예상 ') + expected.toFixed(1) + '명'}>
          <View style={[styles.bar, { height: peak ? `${demand / peak * 95}%` : 0 }]}>
            {!resting && to > from && <View style={[styles.activeBar, demand === busyDemand && styles.peak,
              { left: `${(from - at) / duration * 100}%`, width: `${(to - from) / duration * 100}%` }]} />}
          </View>
        </View>;
      })}
    </View>
    <View style={[styles.dayTrack, staff && styles.staffPlot]}>
      {(!staff || !resting) && <View style={[styles.activeBar, { left: `${cyclePosition(open)}%`, width: `${(end - open) / cycleHours * 100}%` }]} />}
    </View>
    <View style={styles.axis}>
      <Text style={styles.tick}>{clockLabel(dayStart)}</Text>
      {[12, 16, 20].map(at => <Text key={at} style={[styles.tick, styles.axisTick, { left: `${cyclePosition(at)}%` }]}>{clockLabel(at)}</Text>)}
      <Text style={styles.tick}>{clockLabel(dayEnd)}</Text>
    </View>
  </>;
}

function HoursEditor({ save, close }: { save: Save; close: () => void }) {
  const { schedule, error, busy } = useGame();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compact = width - insets.left - insets.right < 730;
  const allowed = operatingHours(save);
  const step = 1;
  const [restToday, setRestToday] = useState(!!save.schedule.restToday);
  const [open, setOpen] = useState(Math.max(rule.earliest, Math.ceil(save.schedule.open)));
  const [end, setEnd] = useState(Math.max(open + step, Math.floor(save.schedule.close)));
  const p = preview(save, open, end);
  const earliest = Math.max(allowed.open, end - rule.day);
  const latest = Math.min(rule.latest, end - step);
  const last = allowed.close;
  // Keep demand and the vertical scale fixed while the player moves either handle.
  const { open: dayStart, close: dayEnd } = allowed;
  const cycleHours = dayEnd - dayStart;
  const clockLabel = (at: number) => at > 24 ? '익일 ' + hour(at - 24) : hour(at);
  const periods = useDayDemand(save, dayStart, dayEnd);
  const peakPeriod = periods.filter(p => p.from < end && p.to > open && p.perHour > 0)
    .sort((a, b) => b.perHour - a.perHour)[0];
  const span = allowed.close - allowed.open;
  const trackWidth = useRef(0);
  const drag = useRef<{ start: boolean; origin: number } | null>(null);
  function moveHandle({ nativeEvent }: GestureResponderEvent) {
    if (!drag.current || !trackWidth.current) return;
    const { start, origin } = drag.current;
    const offset = (nativeEvent.pageX - origin) / trackWidth.current * span;
    const value = allowed.open + Math.round(offset / step) * step;
    setRestToday(false);
    if (start) setOpen(Math.max(earliest, Math.min(value, latest)));
    else setEnd(Math.min(last, Math.max(value, open + step)));
  }
  function grabHandle(event: GestureResponderEvent) {
    if (!trackWidth.current) return;
    const { locationX, pageX } = event.nativeEvent;
    const at = allowed.open + locationX / trackWidth.current * span;
    const start = at < (open + end) / 2;
    const handleX = ((start ? open : end) - allowed.open) / span * trackWidth.current;
    // Preserve the grab offset close to a knob. Tapping the track jumps to the nearest step.
    drag.current = { start, origin: pageX - (Math.abs(handleX - locationX) < 9 ? handleX : locationX) };
    moveHandle(event);
  }
  const startPercent = (open - allowed.open) / span * 100;
  const endPercent = (end - allowed.open) / span * 100;
  const timeCard = (label: string, controls: ReactNode) => (
    <Card style={compact ? styles.compactCard : styles.timeCard}>
      <View style={styles.row}>
        <Icon source={art.popup_clock} size={19} />
        <Text style={styles.heading}>{label}</Text>
      </View>
      <View style={compact && styles.grow}>{controls}</View>
    </Card>
  );
  return <HoursWindow close={close}
    disabled={restToday === !!save.schedule.restToday && (restToday || (open === save.schedule.open && end === save.schedule.close))}
    action={() => void schedule({ ...save.schedule, restToday, open: restToday ? save.schedule.open : open,
      close: restToday ? save.schedule.close : end }).then(saved => { if (saved) close(); })}>
    <>
    <View style={compact ? styles.stacked : styles.timeCards}>
      {timeCard('개점', <Stepper label="개점" value={hour(open)} down={open > earliest} up={open < latest}
        less={() => { setRestToday(false); setOpen(open - step); }} more={() => { setRestToday(false); setOpen(open + step); }} />)}
      {timeCard('마감', <Stepper label="마감" value={clockLabel(end)} down={end - step > open} up={end < last}
        less={() => { setRestToday(false); setEnd(end - step); }} more={() => { setRestToday(false); setEnd(end + step); }} />)}
    </View>
    <Card style={styles.rangeCard}>
      <View style={styles.row}>
        <Icon source={art.icon_stamina} size={22} />
        <Text adjustsFontSizeToFit numberOfLines={3} style={[styles.ink, { flex: 1, fontSize: 12, color: p.blocked || !p.end ? '#ad3124' : '#503323' }]}>
          {restToday ? '휴무 · 생활비와 가게 유지비는 지출됩니다.' : <>{p.forced ? '체력 부족 · 강제 휴무' : p.blocked ? '개점을 늦추세요' : !p.end ? '체력 소진 마감 예상' : '예상 체력'} · 개점 {p.start.toFixed(1)} → 마감 {p.end.toFixed(1)}{'\n'}예정 필요 {p.cost.toFixed(2)} · 가능 {p.possibleHours.toFixed(2)}시간{'\n'}내일 같은 시각 개점 시 회복 +{p.nextRecovery.toFixed(2)}</>}
        </Text>
      </View>
      <View style={styles.range} hitSlop={{ top: 6, bottom: 6, left: 12, right: 12 }}
        onLayout={event => { trackWidth.current = event.nativeEvent.layout.width; }}
        onStartShouldSetResponder={() => true} onResponderGrant={grabHandle} onResponderMove={moveHandle}
        onResponderRelease={() => { drag.current = null; }} onResponderTerminate={() => { drag.current = null; }}
        accessibilityLabel={restToday ? '선택 시간 0시간' : '선택 시간 ' + hour(open) + ' ~ ' + hour(end)}>
        <Frame source={art.popup_range_track} style={styles.track} />
        {!restToday && <Frame source={art.popup_range_selected} style={[styles.selectedTrack, { left: startPercent + '%', width: (endPercent - startPercent) + '%' }]} />}
        {([{ at: open, position: startPercent }, { at: end, position: endPercent }]).map(({ at, position }) =>
          <Frame key={at} source={art.popup_range_handle} style={[styles.marker, { left: position + '%' }]} />)}
      </View>
      <View style={styles.between}>
        <Text style={styles.small}>{hour(allowed.open)}</Text>
        <Text style={styles.small}>{clockLabel(allowed.close)}</Text>
      </View>
    </Card>
    </>
    <Card style={styles.grow}>
      <View style={styles.row}>
        {!compact && <Icon source={art.customer_trio} size={46} />}
        <View style={styles.grow}>
          <View style={styles.between}><Text style={styles.ink}>영업시간</Text><Text style={styles.highlight}>{restToday ? '휴무 · 0시간' : end - open + '시간 / ' + cycleHours + '시간'}</Text></View>
          <View style={styles.between}>
            <Text style={styles.ink}>손님이 많은 시간</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.highlight, styles.peakTime]}>{!restToday && peakPeriod ? hour(Math.max(open, peakPeriod.from)) + ' ~ ' + hour(Math.min(end, peakPeriod.to)) : '방문 예측 없음'}</Text>
          </View>
        </View>
        <Pressable accessibilityRole="button" disabled={busy}
          onPress={() => setRestToday(value => !value)}
          style={({ pressed }) => [styles.restToggle, (busy || pressed) && styles.faded]}>
          <Skin source={art.popup_cancel} style={styles.fill}>
            <Text style={styles.buttonText}>{restToday ? '휴무 취소' : '휴무'}</Text>
          </Skin>
        </Pressable>
      </View>
      <DemandChart {...{ dayStart, dayEnd, open, end, periods }} resting={restToday} busyDemand={peakPeriod?.perHour} />
      <Skin source={art.popup_warning} style={styles.warningRow}>
        <Icon source={art.popup_icon_warning} size={13} />
        <Text accessibilityLiveRegion="polite" style={[styles.small, styles.grow]}>
          {error || '손잡이를 끌어 시간을 조절하세요.'}
        </Text>
      </Skin>
    </Card>
  </HoursWindow>;
}

const priceFonts = {
  PriceBold: require('../../assets/pocha/common/fonts/NanumSquareRoundB.ttf'),
  PriceRegular: require('../../assets/pocha/common/fonts/NanumSquareRoundR.ttf'),
};
const red = '#ac2817', green = '#316328';
const priceUI = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  split: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  modal: { width: '100%', maxWidth: 936, height: '100%', maxHeight: 540,
    paddingHorizontal: 9, borderRadius: 22, overflow: 'hidden', borderWidth: 3, borderColor: '#421b0c',
    backgroundColor: '#85411d', boxShadow: '0 4px 0 #301407, 0 7px 12px #180b0870' },
  rim: { ...StyleSheet.absoluteFill, borderRadius: 19, borderWidth: 2,
    borderColor: '#d48a43', borderTopColor: '#ffcc80', borderBottomColor: '#743413' },
  tile: { flex: 1, height: '100%', padding: 5, alignItems: 'center', justifyContent: 'space-evenly' },
  profit: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, gap: 4,
    borderRadius: 8, borderWidth: 1, borderColor: '#e8a038', backgroundColor: '#ffce5199' },
});

function Label({ children, size, color = ink, light = false }: {
  children: ReactNode; size: number; color?: string; light?: boolean;
}) {
  return <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={10 / size}
    style={{ flexShrink: 1, fontFamily: light ? 'PriceRegular' : 'PriceBold', color, fontSize: size, includeFontPadding: false }}>{children}</Text>;
}

function PriceButton({ label, onPress, disabled, flex, primary, symbol, symbolSize = 34 }: {
  label: string; onPress: () => void; disabled: boolean; flex?: number; primary?: boolean; symbol?: string; symbolSize?: number;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [priceUI.center, { height: 44, flex, width: symbol ? 44 : undefined, opacity: disabled || pressed ? 0.5 : 1 }]}>
    <Skin source={symbol ? art.popup_red_square : primary ? art.popup_apply : art.popup_cancel}
      style={[priceUI.center, symbol ? { width: symbolSize, height: symbolSize } : { width: '100%', height: 44, paddingHorizontal: 8 }]}>
      <Label size={symbol ? 20 : label.length >= 9 ? 13 : 15} color={symbol || primary ? 'white' : ink}>{symbol ?? label}</Label>
    </Skin>
  </Pressable>;
}

function Delta({ value, people, size }: { value: number; people?: boolean; size: number }) {
  const icon = value > 0 ? report.increase_icon : value < 0 ? report.decrease_icon : report.neutral_icon;
  return <View style={[priceUI.line, { flexShrink: 1 }]}>
    <Icon source={icon} size={size + 2} />
    <Label size={size} color={value > 0 ? green : value < 0 ? red : ink}>
      {value > 0 ? '+' : ''}{people ? value + '명' : won(value)}
    </Label>
  </View>;
}

type Forecast = ReturnType<typeof forecastShift>;
function PricePanel({ small, title, children, menu = false }: {
  small: boolean; title: string; children: ReactNode; menu?: boolean;
}) {
  return <Skin source={art.popup_paper_card} style={{
    flex: menu ? 0.59 : 0.41, paddingHorizontal: small ? 8 : 12,
    paddingTop: small ? 5 : 8, paddingBottom: small ? 3 : 8, gap: small ? 3 : 4,
  }}>
    <Skin source={prep.prep_header} style={[priceUI.center, { height: small ? 22 : 30 }]}>
      <Label size={small ? 14 : 16} color="white">{title}</Label>
    </Skin>
    {children}
  </Skin>;
}

function PriceLedger({ before, after, small }: { before: Forecast; after: Forecast | null; small: boolean }) {
  const size = small ? 11 : 13;
  const dash = '—';
  return <PricePanel small={small} title="오늘의 예상 경영 효과">
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', gap: 2 }} showsVerticalScrollIndicator={false}>
      <View style={[priceUI.line, { height: small ? 56 : 64, gap: 7 }]}>
        {(['visitors', 'revenue'] as const).map(key => {
          const people = key === 'visitors';
          return <Skin key={key} source={art.popup_paper_card} style={priceUI.tile}>
            <View style={priceUI.line}>
              <Icon source={people ? prep.prep_icon_visitors : prep.prep_icon_cash} size={size + 4} />
              <Label size={size}>{people ? '예상 방문 고객' : '예상 매출'}</Label>
            </View>
            <Label size={small ? 15 : 20}>{!after ? dash : people ? before.visitors + ' → ' + after.visitors + '명' : won(after.revenue)}</Label>
            {after && <Delta people={people} value={after[key] - before[key]} size={size} />}
          </Skin>;
        })}
      </View>
      <View style={priceUI.split}>
        <View style={priceUI.line}><Icon source={art.popup_icon_basket} size={size + 5} /><Label size={size}>예상 재료 원가</Label></View>
        <Label size={size + 2}>{after ? won(after.ingredientCost) : dash}</Label>
      </View>
      <View style={[priceUI.split, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#a97755' }]}>
        <View style={priceUI.line}><Icon source={report.receipt_icon} size={size + 5} /><Label size={size}>일일 필수 지출</Label></View>
        <Label size={size + 2}>{after ? won(after.expenses.total) : dash}</Label>
      </View>
      <View style={[priceUI.profit, { minHeight: small ? 44 : 50 }]}>
        <Icon source={report.revenue_icon} size={small ? 24 : 36} />
        <View style={{ flex: 1 }}>
          <Label size={size + 1}>예상 순이익</Label>
          <Label size={small ? 18 : 24} color={after && after.profit < 0 ? red : green}>{after ? won(after.profit) : dash}</Label>
        </View>
        {after && <Delta value={after.profit - before.profit} size={size} />}
      </View>
      <View style={priceUI.center}><Label light size={size - 1}>예측치 · 실제 결과와 다를 수 있어요</Label></View>
    </ScrollView>
  </PricePanel>;
}

function PriceEditor({ save, close }: { save: Save; close: () => void }) {
  const { schedule, busy } = useGame();
  const [assets, assetError] = useAssets(artwork);
  const [fonts, fontError] = useFonts(priceFonts);
  const { width } = useWindowDimensions();
  const [body, setBody] = useState({ width: 0, height: 0 });
  const small = body.width < 635 || body.height < 222;
  const current = getUnitPrices(save.schedule);
  const { unlocked, active } = recipeState(save);
  const flavors = [...unlocked].sort((a, b) => Number(active.includes(b)) - Number(active.includes(a)));
  const { minUnitPrice: min, maxUnitPrice: max, unitPriceStep: step } = fish;
  const [draft, setDraft] = useState(() => Object.fromEntries(flavors.map(id => [id, String(Math.round(current[id]))])));
  const [failed, setFailed] = useState(false);
  const prices = { ...current, ...Object.fromEntries(flavors.map(id => [id, Number(draft[id])])) };
  const validPrice = (value: number) => Number.isInteger(value) && value >= min && value <= max;
  const valid = flavors.every(id => validPrice(prices[id]));
  const changed = flavors.some(id => prices[id] !== Math.round(current[id]));
  const before = useMemo(() => forecastShift(save), [save]);
  const next = { ...save.schedule, unitPrices: prices };
  const after = !valid ? null : changed ? forecastShift({ ...save, schedule: next }) : before;
  const set = (id: RecipeId, value: string) => setDraft(prev => ({ ...prev, [id]: value.replace(/[^0-9]/g, '') }));
  const apply = async () => {
    const saved = await schedule(next);
    setFailed(!saved);
  };
  if ((!assets && !assetError) || (!fonts && !fontError)) return null;
  return <Modal transparent supportedOrientations={['landscape-left', 'landscape-right']} onRequestClose={() => { if (!busy) close(); }}>
    <SafeAreaView style={[styles.overlay, priceUI.center, { paddingVertical: 8, paddingHorizontal: width >= 800 ? 28 : 12 }]}>
      <Skin source={art.popup_wood_back} style={[priceUI.modal, flavors.length <= 2 && { maxHeight: 334 }]}>
        <View pointerEvents="none" style={priceUI.rim} />
        <View style={styles.header}>
          <MenuRibbon title="판매 가격 설정" height={44}><Icon source={art.icon_price_tag} size={24} /></MenuRibbon>
          <View style={{ position: 'absolute', right: 0 }}>
            <PriceButton symbol="×" label="닫기" disabled={busy} onPress={close} />
          </View>
        </View>
        <View style={{ flex: 1, flexDirection: 'row', gap: 8 }} onLayout={({ nativeEvent }) => setBody(nativeEvent.layout)}>
          <PricePanel small={small} menu title={`해금 ${flavors.length}종 · 판매 중 ${active.length}종`}>
            {(!valid || failed) && <View style={priceUI.center}>
              <Label size={12} color={red}>{!valid ? won(min) + ' ~ ' + won(max) : '저장 실패 · 다시 시도해 주세요'}</Label>
            </View>}
            <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: small ? 3 : 4 }}>
              {flavors.map(id => {
                const base = fish.unitPrices[id];
                const value = prices[id];
                const price = validPrice(value) ? value : Math.round(current[id]);
                const name = recipes[id].name;
                const selling = active.includes(id);
                const ratio = base ? ' ' + (value > base ? '+' : '') + ((value / base - 1) * 100).toFixed(1) + '%' : '';
                return <Skin key={id} source={art.popup_paper_card} style={[priceUI.line, {
                  height: small ? 81 : 87, paddingHorizontal: small ? 9 : 14,
                }]}>
                  <Image source={foodArt(id)} resizeMode="contain" style={{ width: small ? 42 : 59, height: 58 }} />
                  <View style={{ flex: 1, height: '100%', justifyContent: 'center', paddingTop: small ? 3 : 5 }}>
                    <View style={{ paddingLeft: 6, gap: 1 }}>
                      <View style={[priceUI.split, { height: small ? 17 : 20 }]}>
                        <Label size={small ? 14 : 16}>{name}</Label>
                        <View style={[priceUI.center, { width: small ? 54 : 64, height: small ? 16 : 19,
                          borderRadius: 6, backgroundColor: selling ? '#36633a' : '#715344' }]}>
                          <Label size={small ? 10 : 12} color="#fff9e9">{selling ? '판매 중' : '판매 제외'}</Label>
                        </View>
                      </View>
                      <View style={priceUI.split}>
                        <Label light color="#765039" size={small ? 11 : 13}>기준 {won(base)}  ·  적용 {won(Math.round(current[id]))}</Label>
                        <Label size={small ? 10 : 12}>{!validPrice(value) ? '범위 초과' : value === base ? '기준가' : (value > base ? '비쌈' : '저렴') + ratio}</Label>
                      </View>
                    </View>
                    <View style={[priceUI.line, { gap: 0 }]}>
                      <PriceButton symbol="−" label={name + ' 가격 낮추기'} disabled={busy || price <= min} onPress={() => set(id, String(Math.max(min, price - step)))} />
                      <Skin source={art.popup_value_field} style={[priceUI.line, { width: small ? 66 : 92, height: 33, justifyContent: 'center', gap: 0 }]}>
                        <TextInput accessibilityLabel={name + ' 판매가 입력'} value={draft[id]} onChangeText={v => set(id, v)}
                          keyboardType="number-pad" maxLength={5} editable={!busy} selectTextOnFocus
                          style={{ position: 'relative', height: 26, padding: 0, fontFamily: 'PriceBold', fontSize: small ? 11 : 15, color: value === base ? ink : red, width: small ? 37 : 51, textAlign: 'right' }} />
                        <Label size={small ? 12 : 16} color={value === base ? ink : red}>원</Label>
                      </Skin>
                      <PriceButton symbol="+" label={name + ' 가격 높이기'} disabled={busy || price >= max} onPress={() => set(id, String(Math.min(max, price + step)))} />
                      <Label light color="#765039" size={small ? 11 : 13}>변경 예정</Label>
                    </View>
                  </View>
                </Skin>;
              })}
            </ScrollView>
          </PricePanel>
          <PriceLedger small={small} before={before} after={after} />
        </View>
        <View style={[priceUI.line, { height: 54, gap: 7 }]}>
          <PriceButton flex={28} label="기준가로 초기화" disabled={busy}
            onPress={() => setDraft(prev => ({ ...prev, ...Object.fromEntries(active.map(id => [id, String(fish.unitPrices[id])])) }))} />
          <PriceButton flex={24} label="취소" disabled={busy} onPress={close} />
          <PriceButton flex={46} primary label="적용하기" disabled={busy || !valid || !changed} onPress={apply} />
        </View>
      </Skin>
    </SafeAreaView>
  </Modal>;
}

const bundleUI = StyleSheet.create({
  paused: { ...StyleSheet.absoluteFill, margin: 3, borderRadius: 10, backgroundColor: '#64422e1a' },
  badge: { borderRadius: 5, backgroundColor: '#923423', paddingHorizontal: 6, paddingVertical: 2 },
  reason: { flexDirection: 'row', alignItems: 'center', marginTop: 3, gap: 4, paddingHorizontal: 5,
    paddingVertical: 3, borderRadius: 5, backgroundColor: '#ffdbab' },
  reasonText: { flex: 1, fontSize: 12, fontFamily: 'PriceBold', color: '#802616' },
});

function BundleEditor({ save, close }: { save: Save; close: () => void }) {
  const { schedule, busy } = useGame();
  const bundles = getBundles(save.schedule);
  const legacy = save.schedule.mixedDiscount ?? 0;
  const { defaultRegisteredDiscount, minRegisteredDiscount, maxRegisteredDiscount, discountStep } = fish.mixedBundle;
  const { active } = recipeState(save);
  const first = active[0] ?? 'beans';
  const second = active[1];
  const initial: Omit<Bundle, 'pricePercent'> = { beans: 0, cream: 0, [first]: 2, ...(second ? { [second]: 1 } : {}) };
  const [items, setItems] = useState(initial);
  const [percent, setPercent] = useState(String(defaultRegisteredDiscount));
  const [editing, setEditing] = useState<string | null>(null);
  const discount = Number(percent);
  const draft = { ...items, pricePercent: 100 - discount };
  const compositionValid = recipeIds.filter(id => (draft[id] ?? 0) > 0).length >= 2;
  const valid = percent !== '' && validBundle(draft);
  const duplicateIndex = bundles.findIndex(bundle => bundleKey(bundle) === bundleKey(draft) && bundleKey(bundle) !== editing);
  const duplicate = duplicateIndex >= 0;
  const withBundles = (next: Bundle[]) => ({ ...save.schedule, bundles: next, bundle: undefined, mixedDiscount: 0 });
  const commit = (next: Bundle[]) => schedule(withBundles(next));
  const next = editing ? bundles.map(bundle => bundleKey(bundle) === editing ? draft : bundle) : [...bundles, draft];
  const [mode, setMode] = useState<'idle' | 'new' | 'edit'>('idle');
  const [assets, assetError] = useAssets(artwork);
  const [fonts, fontError] = useFonts(priceFonts);
  const [body, setBody] = useState({ width: 0, height: 0 });
  const [failed, setFailed] = useState(false);
  const small = body.width < 700 || body.height < 374;
  const idle = mode === 'idle';
  const canSave = valid && !duplicate;
  const flavors = [...active, ...recipeIds.filter(id => !active.includes(id) && items[id])];
  const [page, setPage] = useState(0);
  const rateInput = useRef<ComponentRef<typeof TextInput>>(null);
  const count = pieceCount(items);
  const preview = !idle && valid;
  const subtotal = Math.round(orderSubtotal(save.schedule, draft));
  const price = orderPrice(withBundles([draft]), { items: draft });
  const figures = preview ? {
    subtotal, count, price,
    choices: canSave ? bundleChoicePreview(save, next, draft) : [],
    eligible: canPromoteBundle(draft, subtotal, price),
    missing: missingBundleIngredients(save, items),
    cost: estimateBundleCost(save, draft),
  } : null;
  const leave = () => {
    if (busy) return;
    if (idle) return close();
    setFailed(false);
    setMode('idle');
    setEditing(null);
    setItems(initial);
    setPercent(String(defaultRegisteredDiscount));
    setPage(0);
  };
  const saveList = async (list: Bundle[]) => {
    const saved = await commit(list);
    setFailed(!saved);
    if (saved && !idle) leave();
  };
  const warning = failed ? '저장 실패 · 다시 시도해 주세요'
    : duplicate ? '같은 구성이 이미 등록돼 있어요. 수량을 바꿔 주세요.'
    : count < fish.mixedBundle.minPieces ? '두 가지 맛을 합해 3개 이상 담아 주세요'
    : !compositionValid ? '서로 다른 맛을 2종 이상 담아 주세요'
    : !valid ? '할인율 ' + minRegisteredDiscount + '~' + maxRegisteredDiscount + '% 입력'
    : flavors.length > active.length ? '판매 메뉴에 없는 맛이 있어 판매가 중지돼요.'
    : '';
  if ((!assets && !assetError) || (!fonts && !fontError)) return null;
  const controls = (title: string, value: ReactNode, down: boolean, up: boolean, change: (step: number) => void, rate = false) => {
    const button = (direction: number, enabled: boolean) => <PriceButton
      label={title + (direction < 0 ? ' 감소' : ' 증가')} symbol={direction < 0 ? '−' : '+'}
      symbolSize={small ? 29 : 33} onPress={() => change(direction)} disabled={busy || !enabled} />;
    return <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {button(-1, down)}
      <Skin source={art.popup_value_field} style={[priceUI.center, { width: rate ? small ? 40 : 54 : small ? 28 : 38, height: small ? 27 : 32 }]}>
        {value}
      </Skin>
      {button(1, up)}
    </View>;
  };
  const rateControl = controls('묶음 할인율', <View style={{ flexDirection: 'row', alignItems: 'center' }}>
    <TextInput ref={rateInput} selectTextOnFocus accessibilityLabel="묶음 할인율 입력" value={percent} onChangeText={value => setPercent(value.replace(/[^0-9]/g, ''))}
      style={{ width: small ? 18 : 23, padding: 0, color: ink, fontFamily: 'PriceBold', textAlign: 'right', fontSize: small ? 13 : 16 }}
      keyboardType="number-pad" maxLength={2} editable={!busy} />
    <Label size={small ? 12 : 15}>%</Label>
  </View>, discount > minRegisteredDiscount, discount < maxRegisteredDiscount,
    step => setPercent(String(Math.max(minRegisteredDiscount, Math.min(maxRegisteredDiscount, discount + step * discountStep)))), true);
  const panelHeight = small ? 71 : Math.min(138, Math.max(100, body.height * .28));
  const perPage = small ? 1 : 2;
  const pages = Math.ceil(flavors.length / perPage);
  const current = Math.min(page, pages - 1);
  const start = current * perPage;
  const band = { backgroundColor: '#f1ba6555', borderRadius: 8, paddingHorizontal: 6 };
  const heading = small ? 12 : 15;
  const arrow = (direction: number) => <Pressable accessibilityRole="button"
    accessibilityLabel={direction < 0 ? '이전 상품' : '다음 상품'} hitSlop={4}
    style={[priceUI.center, { width: 26 }]} onPress={() => setPage((current + direction + pages) % pages)}>
    <Label size={12}>{direction < 0 ? '◀' : '▶'}</Label>
  </Pressable>;
  return <Modal transparent supportedOrientations={['landscape-left', 'landscape-right']} onRequestClose={leave}>
    <SafeAreaView style={[styles.overlay, priceUI.center, { padding: 2 }]}>
      <View style={{ width: '100%', maxWidth: 940, height: '100%', maxHeight: 540, justifyContent: 'center' }}
        onLayout={({ nativeEvent }) => setBody(nativeEvent.layout)}>
        <Skin source={art.popup_wood_back} style={[priceUI.modal, {
          height: idle ? Math.min(264, body.height || 264) : '100%', paddingHorizontal: small ? 5 : 10,
          paddingBottom: small ? 3 : 6, gap: small ? 1 : 4,
        }]}>
          <View pointerEvents="none" style={priceUI.rim} />
          <View style={[priceUI.center, { height: 44 }]}>
            <MenuRibbon title="묶음 판매 설정" height={43}><Icon source={art.bundle} size={24} /></MenuRibbon>
            <View style={{ position: 'absolute', right: 0 }}><PriceButton label="닫기" symbol="×" disabled={busy} onPress={leave} /></View>
          </View>
          {idle ? <View style={{ flex: 1, flexDirection: 'row', gap: 8 }}>
            <Skin source={art.popup_paper_card} style={{ flex: 1.8, padding: 12 }}>
              <Skin source={art.popup_section_title} style={[priceUI.center, { height: 26 }]}>
                <Label size={14}>등록된 묶음 상품</Label>
              </Skin>
              {failed && <Label size={12} color={red}>{warning}</Label>}
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 4, paddingVertical: 3 }}>
                {!bundles.length && <View style={[priceUI.center, { minHeight: 100 }]}>
                  <Label size={14}>{legacy ? '이전 조합 할인 적용 중' : '아직 등록한 묶음이 없어요.'}</Label>
                  {legacy > 0 && <PriceButton label="이전 조합 할인 해제" disabled={busy} onPress={() => void saveList([])} />}
                </View>}
                {bundles.map(bundle => {
                  const key = bundleKey(bundle);
                  const reason = bundlePauseReason(save, bundle);
                  const price = orderPrice(save.schedule, { items: bundle });
                  const profit = price - estimateBundleCost(save, bundle);
                  const shortages = missingBundleIngredients(save, bundle);
                  const paused = reason !== null;
                  return <Skin key={key} source={art.popup_paper_card} style={{ paddingHorizontal: 9, paddingVertical: 6 }}>
                    {paused && <View pointerEvents="none" style={bundleUI.paused} />}
                    <View style={[priceUI.line, { gap: 6 }]}>
                      <Icon source={art.bundle} size={small ? 40 : 50} />
                      <View style={{ flex: 1, gap: 1 }}>
                        <Text style={{ color: ink, fontFamily: 'PriceBold', fontSize: small ? 12 : 14 }}>{recipeName(bundle)}</Text>
                        <Label size={small ? 11 : 12}>총 {pieceCount(bundle)}개 · {100 - bundle.pricePercent}% 할인 · 부담 {won(Math.round(orderSubtotal(save.schedule, bundle)) - price)}</Label>
                        <View style={priceUI.split}>
                          <Label size={small ? 13 : 15} color={paused ? ink : red}>{won(price)}</Label>
                          <Label size={small ? 11 : 13} color={profit < 0 ? red : green}>세트 이익 {won(profit)}</Label>
                        </View>
                      </View>
                      {['수정', '삭제'].map((label, index) => <Pressable key={label} accessibilityRole="button"
                        accessibilityLabel={recipeName(bundle) + ' 묶음 ' + label} disabled={busy} onPress={() => {
                          setFailed(false);
                          if (index) return void saveList(bundles.filter(candidate => bundleKey(candidate) !== key));
                          setItems(bundle); setPercent(String(100 - bundle.pricePercent));
                          setEditing(key); setMode('edit');
                        }}>
                        <Skin source={art.popup_cancel} style={[priceUI.center, { width: 46, height: 44 }]}><Label size={12}>{label}</Label></Skin>
                      </Pressable>)}
                    </View>
                    {!paused && shortages.length > 0 && <View style={bundleUI.reason}>
                      <Text style={bundleUI.reasonText}>재료 부족 · {shortages.join(', ')} 보충 후 제조 가능</Text>
                    </View>}
                    {paused && <View style={bundleUI.reason}>
                      <View style={bundleUI.badge}><Label size={11} color="white">판매 중지</Label></View>
                      <Text style={bundleUI.reasonText}>{reason}</Text>
                    </View>}
                  </Skin>;
                })}
              </ScrollView>
            </Skin>
            <Skin source={art.popup_paper_card} style={{ flex: 1, padding: 9 }}>
              <View style={[priceUI.center, { flex: 1, gap: 4 }]}>
                <Icon source={art.bundle} size={small ? 38 : 46} />
                <Label size={15}>새 묶음 만들기</Label>
                <Label size={small ? 11 : 12}>4개부터 추가 구매를 유도해요</Label>
                <Label size={small ? 11 : 12} color={red}>할인 판매로 내일 손님이 늘 수 있어요</Label>
              </View>
              <PriceButton label="+ 묶음 추가" primary disabled={busy} onPress={() => { setFailed(false); setMode('new'); }} />
            </Skin>
          </View> : <>
            <View style={{ height: panelHeight, flexDirection: 'row', gap: 6 }}>
              <Skin source={art.popup_paper_card} style={[priceUI.line, { flex: small ? 2.26 : 3, paddingHorizontal: small ? 7 : 15, paddingVertical: 7 }]}>
                <Icon source={art.bundle} size={small ? 35 : 62} />
                <View style={{ flex: 1, alignItems: 'flex-start', justifyContent: 'space-around', height: '100%' }}>
                  <View style={[priceUI.line, { backgroundColor: '#98341c', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 2 }]}>
                    <Icon source={editing ? art.icon_pencil : art.bundle} size={small ? 11 : 14} />
                    <Label size={small ? 10 : 13} color="white">{editing ? '묶음 수정 중' : '새 묶음 구성'}</Label>
                  </View>
                  <Label size={small ? 13 : 19}>{recipeName(draft) || '맛을 선택해 주세요'}</Label>
                  <View style={[band, { maxWidth: '100%', paddingHorizontal: small ? 2 : 7, paddingVertical: 2 }]}>
                    <Label size={small ? 10 : 12} color={count < 3 ? red : ink}>총 {count}개 · {small ? '2종 이상' : '두 가지 맛 이상'} · 3~6개</Label>
                  </View>
                </View>
              </Skin>
              <Skin source={art.popup_paper_card} style={{ flex: 4.6, flexDirection: 'row', paddingHorizontal: small ? 8 : 15, paddingVertical: 7 }}>
                <View style={{ flex: 1, paddingRight: small ? 4 : 10 }}>
                  <View style={[priceUI.split, band, { height: small ? 17 : 21 }]}>
                    <Label size={heading}>상품 구성</Label>
                    {pages > 1 && <View style={priceUI.line}>{arrow(-1)}<Label size={11}>{current + 1} / {pages}</Label>{arrow(1)}</View>}
                  </View>
                  {flavors.slice(start, start + perPage).map((id, i) => {
                    const quantity = items[id] ?? 0;
                    const enabled = active.includes(id);
                    return <View key={id} style={[priceUI.line, { flex: 1, borderTopWidth: i ? 1 : 0, borderColor: '#d5a15e77' }]}>
                      <Icon source={foodArt(id)} size={small ? 21 : 32} />
                      <View style={{ flex: 1 }}><Label size={small ? 12 : 15} color={enabled ? ink : red}>{(recipes[id].product === "fish" ? recipes[id].short : recipes[id].name)}</Label></View>
                      {controls((recipes[id].product === "fish" ? recipes[id].short : recipes[id].name) + ' 수량', <Label size={small ? 14 : 17}>{quantity}</Label>,
                        quantity > 0, enabled && count < fish.mixedBundle.maxPieces,
                        step => setItems(prev => ({ ...prev, [id]: (prev[id] ?? 0) + step })))}
                    </View>;
                  })}
                </View>
                <View style={{ borderLeftWidth: 1, borderColor: '#c48c55', paddingLeft: small ? 3 : 10 }}>
                  <View style={[band, { height: small ? 17 : 21, justifyContent: 'center' }]}><Label size={heading}>할인율</Label></View>
                  <View style={[priceUI.center, { flex: 1 }]}>{rateControl}</View>
                  {!small && <Pressable accessibilityRole="button" accessibilityLabel="할인율 조절" disabled={busy}
                    style={{ flex: 1, justifyContent: 'center' }} onPress={() => rateInput.current?.focus()}>
                    <Skin source={art.popup_cancel} style={[priceUI.line, { height: 31, justifyContent: 'center' }]}>
                      <Icon source={prep.prep_icon_settings} size={15} /><Label size={13}>할인율 조절</Label>
                    </Skin>
                  </Pressable>}
                </View>
              </Skin>
            </View>
            <BundleLedger {...{ save, figures, small }} message={warning} />
            <View style={[priceUI.line, { gap: 6 }]}>
              <PriceButton flex={.45} label="취소" disabled={busy} onPress={leave} />
              <PriceButton flex={.55} label={editing ? '수정 완료' : '묶음 추가하기'} primary
                disabled={busy || !canSave} onPress={() => void saveList(next)} />
            </View>
          </>}
        </Skin>
      </View>
    </SafeAreaView>
  </Modal>;
}

const ink = '#522713';
export const demandColors = { outside: '#cfb293', active: '#f79b31', peak: '#da581b' };
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(24, 12, 8, 0.53)', justifyContent: 'center', padding: 4 },
  window: { maxWidth: 720, maxHeight: 290, alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 6 },
  header: { height: 46, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', right: 0, top: 1, width: 44, height: 44, padding: 5 },
  lantern: { position: 'absolute', top: 13, left: 21, width: 23, height: 30 },
  body: { flex: 1, flexDirection: 'row', gap: 8 },
  column: { flex: 1, gap: 5 },
  card: { paddingHorizontal: 16, paddingVertical: 11, gap: 4 },
  timeCards: { flexDirection: 'row', gap: 6, flex: 1.2 },
  timeCard: { flex: 1, paddingHorizontal: 10, paddingVertical: 5, justifyContent: 'center', alignItems: 'stretch' },
  compactCard: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 2, paddingHorizontal: 12 },
  rangeCard: { flex: 1, justifyContent: 'space-evenly', paddingVertical: 6, gap: 0 },
  row: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  stacked: { flex: 1.4, minHeight: 99, gap: 3 },
  miniRow: { flexDirection: 'row', gap: 2, alignItems: 'center' },
  grow: { flex: 1, minWidth: 0 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 3 },
  heading: { color: ink, fontFamily: 'PrepBold', fontSize: 13 },
  ink: { color: ink, fontFamily: 'PrepBold', fontSize: 12 },
  small: { color: ink, fontFamily: 'PrepBold', fontSize: 11 },
  highlight: { color: '#B32F1B', paddingHorizontal: 3, fontFamily: 'PrepBold', fontSize: 14 },
  peakTime: { flexShrink: 1 },
  warningRow: { minHeight: 22, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7 },
  footer: { flexDirection: 'row', gap: 8, height: 48, paddingTop: 4 },
  action: { flex: 1, height: 44, paddingVertical: 3 },
  restToggle: { width: 70, height: 34 },
  square: { flexGrow: 0, flexShrink: 0, flexBasis: 40, paddingHorizontal: 4, paddingVertical: 6 },
  compactAction: { height: 32, paddingVertical: 2 },
  compactSquare: { flexBasis: 34, paddingVertical: 3 },
  compactButtonText: { fontSize: 13 },
  compactValue: { minHeight: 25 },
  image: { width: '100%', height: '100%' },
  fill: { flex: 1, flexDirection: 'row', gap: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  white: { color: '#fff6dc', fontFamily: 'PrepBold', fontSize: 15 },
  controlText: { color: '#fff6dc', fontFamily: 'PrepBold', fontSize: 18, includeFontPadding: false },
  buttonText: { color: ink, fontFamily: 'PrepBold', fontSize: 14 },
  faded: { opacity: 0.48 },
  stepper: { flexDirection: 'row', gap: 2, alignItems: 'center' },
  value: { flex: 1, minWidth: 0, justifyContent: 'center', minHeight: 30 },
  valueText: { color: ink, fontFamily: 'PrepBold', fontSize: 14, textAlign: 'center' },
  range: { position: 'relative', height: 24, marginHorizontal: 7 },
  track: { position: 'absolute', left: 0, right: 0, top: 9, height: 6 },
  selectedTrack: { position: 'absolute', top: 9, height: 6 },
  marker: { position: 'absolute', top: 3, width: 18, height: 18, marginLeft: -9 },
  chart: { flex: 1, flexDirection: 'row' },
  staffPlot: { marginHorizontal: 14 },
  barColumn: { flex: 1, alignItems: 'stretch', justifyContent: 'flex-end' },
  bar: { backgroundColor: demandColors.outside, marginHorizontal: 0.6, borderTopLeftRadius: 2, borderTopRightRadius: 2, overflow: 'hidden' },
  dayTrack: { height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: demandColors.outside },
  activeBar: { position: 'absolute', height: '100%', backgroundColor: demandColors.active },
  peak: { backgroundColor: demandColors.peak },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  axisTick: { position: 'absolute', width: 36, marginLeft: -18 },
  tick: { textAlign: 'center', color: ink, fontSize: 9 },
});
