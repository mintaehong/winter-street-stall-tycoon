import { bundleMaterials } from '../engine/game';
import { ingredientKeys, ingredientLabels } from '../config/balance';
import { SelfDevelopment } from './SelfDevelopment';
import { beginEnergy, preview } from '../engine/energy';
import { Items } from './Items';
import { PhoneButton } from './Phone';
import { StaffManager } from './StaffManager';
import { prepStatus, shortageMessage } from './prepStatus';
import { TodayForecast } from './TodayForecast';
import { TitleLaurel } from '../components/TitleLaurel';
import { todayPromotion } from '../engine/bundlePromotion';
import { ReviewMenu } from './ReviewMenu';
import { stages, fameEnabled } from '../config/fame';
import { influx, stageAt } from '../engine/fame';
import { StallManager } from './StallManager';
import { Settings } from './Settings';
import { StatDetails } from './StatDetails';
import { completedDays, totalOperatingDays, operatingYear, winterDate } from '../engine/calendar';
import { useState, type ReactNode } from 'react';
import { landscapeArt as art } from '../components/landscapeArt';
import { balance } from '../config/balance';
import { overviewArt as a } from '../components/overviewArt';
import { Art } from '../components/ScaledArt';
import { recipes } from '../config/progression';
import { foods, type FoodId } from '../config/foods';
import { stallAt } from '../config/stalls';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Heading, Note, promotionPercent, time, won } from '../components/ui';
import { currentWeather, dailyExpenses, type forecastShift } from '../engine/game';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { menuIssue, recipeState } from '../engine/progression';

const titles = {
  yesterday: '어제의 장사', prices: '판매 가격', bundle: '묶음 판매',
  selling: '판매 메뉴', hours: '영업시간', forecast: '오늘의 예상 영업', menu: '설정', staff: '직원 관리', manager: '가게 관리', review: '개발 검수',
  rest: '오늘은 휴무로 할까요?',
};
export type PrepPanel = keyof typeof titles | 'attributes' | 'items' | 'phone' | 'forecastOrder' | 'ingredients' | 'recipes' | 'collection';

const menuTabs = [
  { label: '영업 준비', items: [
    ['ingredients', '재료 및 재고', a.icon_prep_inventory],
    ['selling', '판매 메뉴', a.icon_sales_menu],
    ['prices', '판매 가격', a.icon_sales_price],
    ['bundle', '묶음 판매', a.icon_bundle],
    ['hours', '영업시간', a.icon_prep_clock],
  ] },
  { label: '가게 운영', items: [
    ['manager', '가게 관리', art.prep_icon_stall],
    ['items', '아이템', art.prep_icon_inventory],
    ...(__DEV__ ? [['staff', '직원 관리', art.prep_icon_visitors] as const] : []),
    ['recipes', '레시피 도감', art.prep_icon_recipe],
    ['collection', '칭호 도감', art.prep_icon_title],
    ['yesterday', '어제의 장사', art.prep_icon_yesterday],
  ] },
] as const;

export function PrepDashboard({ save, forecast, panel, select, close, onTitle, details }:
  { save: Save; forecast: ReturnType<typeof forecastShift>; panel: PrepPanel | null; select: (panel: PrepPanel) => void;
    close: () => void; onTitle: () => void; details: ReactNode }) {
  const power = preview(save);
  const { busy, start, rest, schedule: updateSchedule, error } = useGame();
  const bonus = todayPromotion(save)?.multiplierBonus ?? 0;
  const opening = time(save.schedule.open * 60);
  const closing = save.schedule.close > 24 ? '익일 ' + time((save.schedule.close - 24) * 60) : time(save.schedule.close * 60);
  const { active } = recipeState(save);
  const demand = active.reduce((sum, id) => sum + (forecast.demandByFlavor[id] ?? 0), 0);
  const growth = influx(save);
  const next = stages.find(s => s.min > growth.score);
  const needs = bundleMaterials(forecast.demandByFlavor);
  const missing = ingredientKeys.filter(id => (needs[id] ?? 0) > (save.ingredients[id] ?? 0))
    .map(id => ingredientLabels[id]);
  const shortage = missing.length > 0 || forecast.sold < demand;
  const score = growth.score;
  const stage = stageAt(score);
  const weather = { clear: a.icon_prep_weather_clear, lightSnow: art.prep_icon_weather_snow,
    blizzard: art.prep_icon_weather_blizzard }[save.weather ?? 'clear'];
  const loss = forecast.profit < 0;
  const status = prepStatus(forecast.expectedUnpaid, forecast.profit, shortage);
  const rows = [
    ['예상 방문 고객', forecast.visitors + '명', a.icon_prep_visitors],
    ['예상 매출', won(forecast.revenue), a.icon_prep_cash],
    [forecast.expenses.employeeWages ? '필수 지출 (급여 ' + won(forecast.expenses.employeeWages) + ')' : '오늘의 필수 지출', won(forecast.expenses.total), art.prep_icon_cost],
    ['예상 순이익', (forecast.profit > 0 ? '+' : '') + won(forecast.profit), loss ? art.prep_icon_loss : a.icon_prep_profit],
  ] as const;

  const screen = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const availableWidth = screen.width - inset.left - inset.right;
  const height = Math.min(screen.height - inset.top - inset.bottom, availableWidth / 1.74);
  const width = Math.min(availableWidth, screen.width < 760 ? screen.width - 16 : screen.width * 0.9, height * 2.18);
  const scale = Math.min(width / 760, height / 369);
  const compact = width < 710;
  const fontSize = Math.max(11, 13.5 * scale);
  const cash = won(save.cash);
  const resting = save.schedule.restToday;
  const days = completedDays(save);
  const schedule = resting ? '휴무 · 0시간' : opening + ' ~ ' + closing;
  const startLabel = resting ? '휴무' : power.blocked ? '시간 조정' : '영업 시작';
  const confirmRest = () => select('rest');
  const open = resting ? confirmRest : power.blocked ? () => select('hours') : menuIssue(save) ? () => select('selling') : start;
  // Older saves can have a pending day off set in the hours editor.
  const dayOff = resting ? () => void updateSchedule({ ...save.schedule, restToday: false }) : confirmRest;
  const topHeight = Math.max(44, height * 0.127);
  const statusHeight = height * 0.085;
  const bottomHeight = height * 0.165;
  const gap = 6 * scale;
  const panelCaps: [number, number, number, number] = [675, 111, 47, 17 * scale];
  const divider = { height: '54%', width: 1.5 * scale, backgroundColor: '#da9129', borderRadius: 2 } as const;
  const statusCell = { paddingHorizontal: 10 * scale, gap: 5 * scale };
  const badge = { fontSize, flexShrink: 1 } as const;
  const unread = save.news?.filter(n => !n.read).length ?? 0;

  return <View style={{ flex: 1 }}>
    <Image source={a.background} resizeMode="cover" fadeDuration={0} style={ui.fill} />
    <SafeAreaView style={[ui.center, { flex: 1 }]}>
      <View style={{ width, height, paddingTop: 2 * scale, paddingBottom: Math.max(6 * scale, 15 * scale - inset.bottom), gap }}>
        <View style={[ui.row, { height: topHeight, gap: (compact ? 6 : 17) * scale }]}>
          <View style={[ui.row, { flex: compact ? 305 : 268, gap }]}>
            <Pressable accessibilityRole="button" accessibilityLabel="타이틀로 돌아가기" onPress={onTitle}
              style={[ui.center, { width: 44, height: 44 }]}>
              <Frame source={art.title_button_small} caps={[360, 144, 72, 22]} />
              <Image source={art.icon_play} style={{ width: 23, height: 23, marginBottom: 2, transform: [{ scaleX: -1 }] }} />
            </Pressable>
            <SelfDevelopment save={save} compact={compact} />
            <PhoneButton compact={compact} unread={unread} open={() => select('phone')} />
          </View>
          <View style={[ui.center, { flex: compact ? 154 : 187, height: '100%' }]}>
            <Image source={art.setup_header_frame} resizeMode="contain" style={ui.fill} />
            <Text accessibilityRole="header" style={[ui.light, { fontSize: (compact ? 18 : 23) * scale, paddingBottom: 5 * scale }]}>영업 준비</Text>
          </View>
          <View style={[ui.row, { flex: 268, gap: 10 * scale }]}>
            <View style={[ui.row, { flex: 1, height: 35 * scale, paddingHorizontal: (compact ? 6 : 12) * scale, paddingBottom: 2 }]}>
              <Frame source={a.prep_status_panel} caps={statusCaps} />
              <Icon source={a.icon_prep_cash} size={25 * scale} />
              <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, badge]}>보유 자금</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, ui.amount,
                { fontSize: Math.min(18, (compact ? 142 : 165) / cash.length) * scale, color: '#ad180d', letterSpacing: -0.5 }]}>{cash}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="설정" onPress={() => select('menu')}
              style={[ui.center, { width: 44, height: 44 }]}>
              <Frame source={art.title_button_small} caps={[360, 144, 72, 22]} />
              <Icon source={art.icon_settings} size={26} />
            </Pressable>
          </View>
        </View>
        <View style={[ui.row, { height: statusHeight, gap: 0 }]}>
          <Frame source={a.prep_status_panel} caps={statusCaps} />
          <View style={[ui.row, ui.status, statusCell, { flex: 237, justifyContent: 'space-evenly' }]}>
            <Icon source={a.icon_prep_calendar} size={24 * scale} />
            <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, badge, { flexShrink: 1 }]}>{winterDate(save.day)}</Text>
            <Icon source={weather} size={23 * scale} />
            <Text accessibilityLabel={'오늘 날씨 · ' + currentWeather(save).label} numberOfLines={1} adjustsFontSizeToFit style={[ui.text, badge]}>{currentWeather(save).label}</Text>
          </View>
          {fameEnabled && <>
          <View style={divider} />
          <View style={[ui.row, ui.status, statusCell, { flex: 332 }]}>
            <Icon source={a.icon_prep_fame} size={25 * scale} />
            <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, badge]}>유명세</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, ui.rank, { fontSize: fontSize - 1 }]}>{stage.name}</Text>
            <Segments ratio={next ? (score - stage.min) / (next.min - stage.min) : 1} />
            <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, badge]}>{next ? score + ' / ' + next.min : score + '점'}</Text>
          </View></>}
          <View style={divider} />
          <View style={[ui.row, ui.status, statusCell, { flex: 223 }]}>
            <Icon source={art.icon_stat_stamina} size={25 * scale} />
            <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, badge]}>체력</Text>
            <Segments ratio={power.current / power.max} />
            <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, badge]}>{Math.floor(power.current)} / {power.max}</Text>
          </View>
        </View>
        <View style={{ flex: 1, flexDirection: 'row', gap, marginBottom: 6 * scale }}>
          <Stall save={save} scale={scale} onPress={() => select('attributes')} />
          <View style={{ flex: 248, padding: 7 * scale, paddingBottom: 9 * scale, gap: 4 * scale }}>
            <Frame source={a.prep_status_panel} caps={panelCaps} />
            <Pressable accessibilityRole="button" accessibilityLabel="예상 영업 상세보기"
              onPress={() => select('forecast')} style={ui.ledger}>
              <View style={[ui.row, { flex: 1.3, paddingHorizontal: 6 * scale, backgroundColor: '#ffbc6a88', borderTopLeftRadius: 9, borderTopRightRadius: 9 }]}>
                <Icon source={a.icon_sales_menu} size={22 * scale} />
                <Text style={[ui.text, { fontSize: fontSize + 3, letterSpacing: -0.4 }]}>오늘의 영업 정보</Text>
              </View>
              {rows.map(([title, value, image], i) => <View key={title} style={[ui.row, ui.ledgerRow, i === 3 && ui.profit]}>
                <Icon source={image} size={21 * scale} />
                <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, badge, { flex: 1.3, fontSize: compact ? 10 : fontSize, letterSpacing: -0.35 }]}>{title}</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, ui.amount, { fontSize: fontSize + 1.5, letterSpacing: -0.45 },
                  i === 3 && { color: loss ? '#a82112' : '#216619' }]}>{value}</Text>
              </View>)}
              <View style={[ui.row, { flex: 1.25, marginTop: 4 * scale, paddingHorizontal: 10 * scale, paddingBottom: 1 }]}>
                <Frame source={a.prep_management_button} caps={[573, 96, 40, 12 * scale]} />
                <Icon source={a.icon_forecast} size={22 * scale} />
                <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, badge, { flex: 1 }]}>
                  {bonus ? '오늘 입소문 +' + promotionPercent(bonus) : '오늘의 장사 전망'}
                </Text>
                <View style={[ui.center, ui.row, { height: '80%', paddingHorizontal: 6 * scale }]}>
                  <Frame source={a.prep_management_button} caps={[573, 96, 36, 9 * scale]} />
                  <Text style={[ui.text, { fontSize: fontSize - 1 }]}>상세</Text>
                  <Chevron size={10 * scale} />
                </View>
              </View>
            </Pressable>
            <PrepNotification scale={scale} status={status} missing={missing} error={error} select={select} />
          </View>
          <ManagementMenu select={select} scale={scale} />
        </View>
        <View style={[ui.row, { height: bottomHeight, gap, paddingHorizontal: 8 * scale }]}>
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0,
            top: -8 * scale, bottom: -7 * scale, borderRadius: 23 * scale, overflow: 'hidden',
            borderWidth: 2 * scale, borderColor: '#43190b', backgroundColor: '#7d3819' }}>
            <View style={{ position: 'absolute', top: -7 * scale, bottom: -5 * scale, left: -5 * scale, right: -5 * scale }}>
              <Frame source={art.hud_wood} caps={[2400, 132, 62, 21 * scale]} />
            </View>
          </View>
          <View style={[ui.row, { flex: 460, height: '100%', paddingHorizontal: 15 * scale, paddingBottom: 2 * scale, gap: 10 * scale }]}>
            <Frame source={a.prep_status_panel} caps={panelCaps} />
            <View style={{ flex: 1.65, gap: scale }}>
              <View style={ui.row}>
                <Icon source={a.icon_prep_survival} size={22 * scale} />
                <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, badge]}>생존 진행도</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, ui.amount, { fontSize }]}>
                  {operatingYear(save.day)}년차 · {days} / {totalOperatingDays}일
                </Text>
              </View>
              <Gauge ratio={days / totalOperatingDays} />
              <View style={ui.row}>
                {Array.from({ length: balance.run.years }, (_, i) =>
                  <Text key={i} style={[ui.text, { flex: 1, fontSize: fontSize - 2, textAlign: 'center' }]}>{i + 1}년</Text>)}
              </View>
            </View>
            <Pressable accessibilityRole="button" onPress={() => select('hours')} style={[ui.row, ui.energy]}>
              <Icon source={a.icon_prep_energy} size={32 * scale} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, { fontSize: fontSize - 1 }]}>
                  예상 체력 소모 {resting ? 0 : Number((power.start - power.end).toFixed(2))}
                </Text>
                <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, { fontSize }]}>{schedule}</Text>
              </View>
            </Pressable>
          </View>
          <Pressable accessibilityRole="button" disabled={busy} onPress={dayOff}
            style={({ pressed }) => [ui.row, ui.center, ui.action, { flex: 102, gap: 2 * scale, opacity: pressed || busy ? 0.7 : 1 }]}>
            <Frame source={art.title_button_small} caps={[360, 144, 62, 24 * scale]} />
            <Icon source={a.icon_rest} size={29 * scale} />
            <Text style={[ui.text, { fontSize: (resting ? 13 : 21) * scale, paddingBottom: 3 * scale }]}>{resting ? '휴무 취소' : '휴무'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={busy} onPress={open}
            style={({ pressed }) => [ui.row, ui.center, ui.action, { flex: 197, opacity: pressed ? 0.8 : 1 }]}>
            <PanelFrame source={busy ? art.title_button_disabled : art.title_button_primary}
              caps={[735, 168, 72, 28 * scale]} goldEdge={busy ? 0 : 1.25 * scale} />
            <Icon source={art.icon_play} size={26 * scale} />
            <Text style={[ui.light, { fontSize: 24 * scale, paddingBottom: 4 * scale }]}>{startLabel}</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
    {panel === 'attributes' ? <StatDetails save={save} close={close} />
      : panel === 'items' ? <Items save={save} close={close} /> : panel === 'staff' && __DEV__ ? <StaffManager save={save} close={close} /> : panel === 'forecast' ? <TodayForecast save={save} forecast={forecast} demand={demand}
      missing={missing} close={close} order={() => select('forecastOrder')} />
      : panel === 'rest' ? <RestDialog save={save} close={close} busy={busy} confirm={() => { close(); rest(); }} />
      : panel === 'forecastOrder' || panel === 'phone' ? details : panel === 'menu' ? <Settings save={save} close={close} onTitle={onTitle}
      manage={() => select('manager')} review={() => select('review')} /> : panel === 'manager' ? <StallManager save={save} close={close} /> : panel === 'ingredients' || panel === 'hours' || panel === 'prices' || panel === 'bundle' || panel === 'yesterday' || panel === 'selling' || panel === 'recipes' || panel === 'collection'
      ? details : panel && <Modal supportedOrientations={['landscape-left', 'landscape-right']} transparent animationType="fade" onRequestClose={close}>
      <SafeAreaView style={styles.overlay}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <View style={styles.between}>
            <Heading>{titles[panel]}</Heading>
            <Button compact secondary label="닫기" onPress={close}>×</Button>
          </View>
          <ScrollView style={styles.dialogScroll} contentContainerStyle={styles.dialogBody} keyboardShouldPersistTaps="handled">
            {panel === 'review' && __DEV__ ? <ReviewMenu close={close} /> : details}
            {error && <Note error>{error}</Note>}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>}
  </View>;
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overlay: { flex: 1, backgroundColor: '#140e18bd', justifyContent: 'center', padding: 14 },
  dialog: { width: '100%', maxWidth: 850, maxHeight: '92%', alignSelf: 'center', borderWidth: 2,
    borderColor: '#a76337', backgroundColor: '#262135', borderRadius: 13, padding: 12, gap: 9 },
  dialogScroll: { flexGrow: 0, flexShrink: 1 },
  dialogBody: { gap: 8 },
});

function Icon({ source, size }: { source: number; size: number }) {
  return <Image source={source} resizeMode="contain" style={{ width: size, height: size }} />;
}

function Chevron({ size }: { size: number }) {
  // The 96px canvas contains only an 18×32px arrow.
  return <View style={{ width: size, height: size * 1.5, overflow: 'hidden' }}>
    <Image source={art.prep_icon_chevron} resizeMode="contain"
      style={{ position: 'absolute', width: size * 4.5, height: size * 4.5, left: -size * 1.75, top: -size * 1.5 }} />
  </View>;
}

const statusCaps: [number, number, number, number] = [675, 111, 45, 13];

function Frame({ source, caps }: { source: number; caps?: [number, number, number, number] }) {
  if (!caps) return <Image accessible={false} source={source} resizeMode="stretch" style={ui.fill} />;
  return <PanelFrame source={source} caps={caps} />;
}

function PanelFrame({ source, caps, goldEdge = 0 }: {
  source: number; caps: [number, number, number, number]; goldEdge?: number;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}
    onLayout={({ nativeEvent: { layout } }) => setSize(layout)}>
    {goldEdge > 0 && size.width > 0 && <Art source={source} tintColor="#efb94bc9"
      box={[-goldEdge, -goldEdge, size.width + 2 * goldEdge, size.height + 2 * goldEdge]}
      scale={1} caps={caps} overlap={0.5} />}
    <Art source={source} box={[0, 0, size.width, size.height]} scale={1} caps={caps} overlap={0.5} />
  </View>;
}

function RestDialog({ save, close, confirm, busy }: {
  save: Save; close: () => void; confirm: () => void; busy: boolean;
}) {
  const screen = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const width = Math.min(460, screen.width - inset.left - inset.right - 32);
  const scale = Math.min(width / 460, (screen.height - inset.top - inset.bottom) / 320);
  const energy = beginEnergy(save, true);
  const expenses = dailyExpenses(save, save.day, undefined, 0);
  const shortfall = expenses.total - save.cash;
  const rows = [
    [a.icon_prep_energy, '휴무 후 체력', energy.start.toFixed(1) + ' → ' + energy.remaining.toFixed(1)],
    [art.prep_icon_cost, '생활비와 가게 유지비', won(expenses.total)],
  ] as const;

  return <Modal transparent animationType="fade" supportedOrientations={['landscape-left', 'landscape-right']}
    onRequestClose={close}>
    <SafeAreaView style={[styles.overlay, { backgroundColor: '#14132988' }]}>
      <View accessibilityViewIsModal style={{ width, alignSelf: 'center', paddingHorizontal: 24 * scale,
        paddingTop: 48 * scale, paddingBottom: 20 * scale, gap: 8 * scale, marginTop: 22 * scale }}>
        <Frame source={a.prep_forecast_panel} caps={[786, 555, 90, 22]} />
        <View style={[ui.center, { position: 'absolute', top: -26 * scale, alignSelf: 'center',
          width: 320 * scale, height: 74 * scale }]}>
          <Frame source={art.setup_header_frame} />
          <Text accessibilityRole="header" style={[ui.light, { fontSize: 21 * scale, paddingBottom: 6 * scale }]}>
            {titles.rest}
          </Text>
        </View>
        <View style={[ui.row, ui.center, { gap: 8 * scale }]}>
          <Icon source={a.icon_rest} size={36 * scale} />
          <Text style={[ui.text, { fontSize: 16 * scale }]}>오늘은 영업을 쉬고 체력을 회복합니다.</Text>
        </View>
        <View style={{ borderRadius: 12, overflow: 'hidden' }}>
          {rows.map(([icon, label, value]) => <View key={label} style={[ui.row, ui.ledgerRow,
            { height: 34 * scale, paddingHorizontal: 12 * scale, gap: 8 * scale }]}>
            <Icon source={icon} size={23 * scale} />
            <Text style={[ui.text, { fontSize: 15 * scale }]}>{label}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, ui.amount, { fontSize: 17 * scale }]}>{value}</Text>
          </View>)}
        </View>
        {shortfall > 0 && <View style={[ui.row, ui.center]}>
          <Icon source={a.icon_prep_warning} size={21 * scale} />
          <Text style={[ui.text, { fontSize: 14 * scale, color: '#a82112' }]}>필수 지출에 {won(shortfall)}이 부족합니다.</Text>
        </View>}
        <View style={[ui.row, { height: 48 * scale, gap: 6 * scale }]}>
          <Pressable accessibilityRole="button" onPress={close}
            style={({ pressed }) => [ui.center, ui.action, { flex: 1, opacity: pressed ? 0.8 : 1 }]}>
            <Frame source={art.title_button_small} />
            <Text style={[ui.text, { fontSize: 18 * scale, paddingBottom: 3 }]}>취소</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={busy} onPress={confirm}
            style={({ pressed }) => [ui.center, ui.action, { flex: 1.4, opacity: pressed ? 0.8 : 1 }]}>
            <Frame source={busy ? art.title_button_disabled : art.title_button_primary} />
            <Text style={[ui.light, { fontSize: 19 * scale, paddingBottom: 3 }]}>휴무 확정</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  </Modal>;
}

function Segments({ ratio }: { ratio: number }) {
  return <View style={[ui.row, { flex: 1, gap: 1, justifyContent: 'center' }]}>
    {Array.from({ length: 8 }, (_, i) =>
      <Image key={i} source={i < Math.round(ratio * 8) ? a.segmentOn : a.segmentOff}
        resizeMode="contain" style={{ flex: 1, height: 16, maxWidth: 18 }} />)}
  </View>;
}

const foodArt: Record<FoodId, number> = {
  fish: art.product_bungeoppang, gukhwappang: art.product_gukhwappang, eomuk: art.product_eomuk,
  hotteok: art.product_hotteok, takoyaki: art.product_takoyaki, roastedSweetPotato: art.product_roasted_sweet_potato,
};

function Stall({ save, scale, onPress }: { save: Save; scale: number; onPress: () => void }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const products = [...new Set(recipeState(save).active.map(id => recipes[id].product))].slice(0, 6);
  const gender = save.character.gender;
  const owner = gender ? art[`setup_character_${gender}`] : art.prep_owner_default;
  const { width, height } = size;
  // Use the visible foot line of each source, including the transparent margins.
  const floor = height - 6 * scale;
  const stall = Math.min(width * 0.9, floor * 1.10);
  const board = Math.min(width * 0.4, floor * 0.78 * 390 / 540);
  const boardHeight = board * 540 / 390;
  const ownerHeight = Math.min(floor * 0.64, width * 0.46);
  const ownerCanvas = ownerHeight * (gender === 'female' ? 540 / 444 : gender ? 540 / 514 : 1);
  const ownerWidth = ownerCanvas * (gender ? 480 / 540 : 336 / 363);
  const signWidth = Math.min(width * 0.72, stall * 0.9);
  const signHeight = signWidth * 240 / 630;
  const signLeft = (width - signWidth) * 0.5;
  const stallLeft = (width - stall) * 0.5;
  // Hide the upper ridge behind the sign, keeping both snowy eaves below the crop.
  const canopyTop = floor - stall * (887 - 116) / 900;
  const signTop = Math.max(-3 * scale, canopyTop - signHeight * 0.4);
  const boardLeft = width - board;
  const ownerLeft = width * 0.24 - ownerWidth / 2;
  const shopName = save.character.shop;
  const split = shopName.length > 9 ? Math.ceil(shopName.length / 2) : shopName.length;
  const labelSize = Math.min(19 * scale, signWidth * 0.45 / Math.max(1, split));
  const signName = split === shopName.length ? shopName : shopName.slice(0, split).trimEnd() + '\n' + shopName.slice(split).trimStart();
  return <Pressable accessibilityRole="button" accessibilityLabel="능력치 상세" onPress={onPress}
    onLayout={({ nativeEvent: { layout } }) => setSize(layout)}
    style={({ pressed }) => ({ flex: 287, opacity: pressed ? 0.8 : 1 })}>
    {width > 0 && height > 0 && <>
      <GroundShadow left={stallLeft} width={stall} floor={floor} />
      <GroundShadow left={ownerLeft + ownerWidth * 0.16} width={ownerWidth * 0.7} floor={floor} />
      <GroundShadow left={boardLeft} width={board} floor={floor} />
      <View style={{ position: 'absolute', top: canopyTop, width, height: floor - canopyTop, overflow: 'hidden' }}>
        <Image source={a.prep_stall_lv1} resizeMode="contain"
          style={{ position: 'absolute', left: stallLeft, width: stall, height: stall, bottom: -stall * 13 / 900 }} />
      </View>
      <View style={{ position: 'absolute', top: signTop, left: signLeft, width: signWidth, height: signHeight }}>
        <Image source={a.prep_stall_sign} resizeMode="contain" style={ui.fill} />
        <View style={[ui.row, { position: 'absolute', left: '15%', right: '15%', top: '32%', bottom: '14%', gap: 4 * scale }]}>
          <View style={[ui.center, { width: '31%', aspectRatio: 156 / 84 }]}>
            <Image source={a.prep_stall_level_badge} resizeMode="contain" style={ui.fill} />
            <Text style={[ui.text, { fontSize: 13 * scale, paddingBottom: 2 * scale }]}>Lv.{save.stallLevel}</Text>
          </View>
          <View style={[ui.center, { flex: 1, gap: 1 }]}>
            <Text numberOfLines={2} adjustsFontSizeToFit accessibilityLabel={shopName}
              style={[ui.light, { fontSize: labelSize, lineHeight: labelSize * 1.1, width: '100%', textAlign: 'center' }]}>
              {signName}
            </Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, ui.rank, { fontSize: 10.5 * scale, paddingVertical: 1 }]}>
              {stallAt(save.stallLevel).name}
            </Text>
          </View>
        </View>
      </View>
      <Image source={owner} resizeMode="contain" style={{ position: 'absolute', left: ownerLeft, width: ownerWidth,
        height: ownerCanvas, top: floor - ownerCanvas * (gender === 'female' ? 497 / 540 : gender ? 527 / 540 : 1) }} />
      <View style={{ position: 'absolute', left: boardLeft, top: floor - boardHeight * 506 / 540, width: board, height: boardHeight }}>
        <Image source={a.prep_menu_board} resizeMode="contain" style={ui.fill} />
        <View style={{ position: 'absolute', top: '22%', left: '26%', width: '47%', height: '55%' }}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.light, { fontSize: board * 0.09,
            textAlign: 'center', color: '#ffdd38', letterSpacing: -0.4 }]}>오늘의 메뉴</Text>
          {products.map((id, index) => {
            const rowHeight = Math.min(boardHeight * 0.175, boardHeight * 0.44 / products.length);
            return <View key={id} style={[ui.row, { height: rowHeight, gap: 1, marginLeft: -index * board * 0.012 }]}>
              <Icon source={foodArt[id]} size={Math.min(board * 0.145, rowHeight)} />
              <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.light, { flex: 1, fontSize: board * (foods[id].name.length > 3 ? 0.072 : 0.09), letterSpacing: -0.4 }]}>
                {foods[id].name}
              </Text>
            </View>;
          })}
        </View>
      </View>
    </>}
  </Pressable>;
}

function GroundShadow({ left, width, floor }: { left: number; width: number; floor: number }) {
  const depth = width * 0.14;
  return <View pointerEvents="none" style={{ position: 'absolute', left: left + width * 0.07,
    width: width * 0.86, height: depth, top: floor - depth / 2, borderRadius: depth / 2,
    transform: [{ scaleY: 0.24 }], backgroundColor: '#291c3926',
    boxShadow: [{ offsetX: 0, offsetY: 0, blurRadius: depth * 0.55, color: '#21143266' }] }} />;
}

function Gauge({ ratio }: { ratio: number }) {
  const [width, setWidth] = useState(0);
  return <View style={{ height: 11 }} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    <Frame source={art.prep_survival_gauge_empty} />
    <View style={{ overflow: 'hidden', width: width * ratio }}>
      <Image source={art.prep_survival_gauge_filled} resizeMode="stretch" style={{ width, height: 11 }} />
    </View>
    {Array.from({ length: balance.run.years - 1 }, (_, i) =>
      <View key={i} style={[ui.tick, { left: width * (i + 1) / balance.run.years }]} />)}
  </View>;
}

const statusAppearance = {
  bankruptcy: [art.prep_icon_bankruptcy, '#A22F24', '이대로라면 오늘 지출도 감당하기 어렵겠어…'],
  deficit: [art.prep_icon_loss, '#9C3D2A', '오늘은 적자를 볼 것 같은데…'],
  shortage: [a.icon_prep_warning, '#bc190b', ''],
  profit: [a.icon_prep_cash, '#386237', '준비 끝! 오늘도 열심히 팔아보자!'],
  breakeven: [a.icon_forecast, '#795B42', '오늘은 본전이라도 챙겨야겠어.'],
} as const;

function PrepNotification({ scale, status, missing, error, select }: {
  scale: number; status: ReturnType<typeof prepStatus>; missing: string[];
  error?: string | null; select: (key: PrepPanel) => void;
}) {
  const small = scale < 0.9;
  const [icon, color, message] = statusAppearance[status];
  const target = status === 'shortage' ? 'ingredients'
    : status === 'bankruptcy' || status === 'deficit' ? 'forecast' : undefined;
  const text = status === 'shortage' ? shortageMessage(missing, small) : message;
  return <View style={[ui.row, { height: 30 * scale, borderRadius: 9 * scale, borderWidth: 1,
    borderColor: '#cb8447', backgroundColor: target ? '#ffcca0' : '#ffeaba', paddingHorizontal: 4 * scale }]}>
    <Icon source={icon} size={20 * scale} />
    <Text numberOfLines={error || status === 'shortage' ? 2 : 1} adjustsFontSizeToFit
      style={[ui.text, { flex: 1, fontSize: 11.5 * scale, color: error ? '#A22F24' : color, letterSpacing: -0.3 }]}>
      {error || text}
    </Text>
    {target && <Pressable accessibilityRole="button" onPress={() => select(target)}
      style={({ pressed }) => [ui.center, { width: 58 * scale, height: 24 * scale, opacity: pressed ? 0.7 : 1 }]}>
      <Frame source={a.prep_management_button} caps={[573, 96, 36, 9 * scale]} />
      <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, { fontSize: 11 * scale }]}>
        {target === 'ingredients' ? '재료 주문' : '상세 확인'}
      </Text>
    </Pressable>}
  </View>;
}

function ManagementMenu({ scale, select }: { scale: number; select: (key: PrepPanel) => void }) {
  const [tab, setTab] = useState(0);
  const items = menuTabs[tab]!.items;
  return <View style={{ flex: 219, paddingHorizontal: 9 * scale, paddingTop: 6 * scale, paddingBottom: 12 * scale }}>
    <Frame source={a.prep_status_panel} caps={[675, 111, 47, 17 * scale]} />
    <View style={[ui.row, { height: '17%', marginBottom: 4 * scale }]}>
      {menuTabs.map(({ label }, index) =>
        <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: tab === index }}
          onPress={() => setTab(index)} style={[ui.center, { flex: 1, height: '100%' }]}>
          <Frame source={tab === index ? a.prep_tab_selected : a.prep_tab_default} caps={[306, 114, 43, 12 * scale]} />
          <Text style={[ui.text, { fontSize: 16 * scale }, tab === index && ui.light]}>{label}</Text>
        </Pressable>)}
    </View>
    <View style={{ flex: 1, gap: 2 * scale }}>
      {items.map(([key, label, image]) =>
        <Pressable key={key} accessibilityRole="button"
          accessibilityLabel={key === 'ingredients' ? '재료 주문 · 보유 재고' : label}
          onPress={() => select(key)} style={({ pressed }) => [ui.row,
            { flex: 1, minHeight: 0, paddingHorizontal: 14 * scale, paddingBottom: 1, opacity: pressed ? 0.7 : 1 }]}>
          <Frame source={a.prep_management_button} caps={[573, 96, 42, 12 * scale]} />
          {key === 'collection' ? <TitleLaurel source={image} size={22 * scale} /> : <Icon source={image} size={(items.length > 5 ? 20 : 24) * scale} />}
          <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, { flex: 1, fontSize: (items.length > 5 ? 13 : 14) * scale, marginLeft: 6 * scale, letterSpacing: -0.35 }]}>{label}</Text>
          <Chevron size={9 * scale} />
        </Pressable>)}
    </View>
  </View>;
}

const ui = StyleSheet.create({
  fill: { position: 'absolute', width: '100%', height: '100%', left: 0, top: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  text: { color: '#351407', fontFamily: 'MarketBold', fontSize: 12, includeFontPadding: false },
  light: { color: '#fff7e6', fontFamily: 'MarketBold', includeFontPadding: false, textShadowColor: '#421b0d',
    textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  amount: { flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
  status: { height: '100%', paddingBottom: 2 },
  rank: { backgroundColor: '#ffdb70', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2, flexShrink: 1 },
  ledger: { flex: 1 },
  ledgerRow: { flex: 1, paddingHorizontal: 5, backgroundColor: '#fff5de88', borderBottomWidth: 1, borderColor: '#dfa76c' },
  profit: { backgroundColor: '#ffec85', borderRadius: 6 },
  tick: { position: 'absolute', top: 1, bottom: 1, width: 1, backgroundColor: '#814722' },
  energy: { flex: 1, paddingLeft: 5, borderLeftWidth: 1, borderLeftColor: '#bf8859', height: '70%' },
  action: { height: '100%' },
});
