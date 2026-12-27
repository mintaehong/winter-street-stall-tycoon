import { bundleMaterials } from '../engine/game';
import { ingredientKeys, ingredientLabels } from '../config/balance';
import { PrepHeaderButton } from '../components/PrepHeaderButton';
import { SelfDevelopment } from './SelfDevelopment';
import { preview } from '../engine/energy';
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
import { femaleCharacterFit, landscapeArt as art } from '../components/landscapeArt';
import { balance } from '../config/balance';
import { useFonts } from 'expo-font';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Heading, Note, promotionPercent, time, won } from '../components/ui';
import { currentWeather, type forecastShift } from '../engine/game';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { menuIssue, recipeState } from '../engine/progression';

const titles = {
  yesterday: '어제의 장사', prices: '판매 가격', bundle: '묶음 판매',
  selling: '판매 메뉴', hours: '영업시간', forecast: '오늘의 예상 영업', menu: '설정', staff: '직원 관리', manager: '가게 관리', review: '개발 검수',
};
export type PrepPanel = keyof typeof titles | 'attributes' | 'items' | 'phone' | 'forecastOrder' | 'ingredients' | 'recipes' | 'collection';

const fonts = { PrepBold: require('../../assets/pocha/common/fonts/NanumSquareRoundB.ttf') };
const menuTabs = [
  { label: '영업 준비', items: [
    ['ingredients', '재료 및 재고', art.prep_icon_inventory],
    ['selling', '판매 메뉴', art.prep_icon_price],
    ['prices', '판매 가격', art.prep_icon_price_tag],
    ['bundle', '묶음 판매', art.prep_icon_bundle],
    ['hours', '영업시간', art.prep_icon_clock],
  ] },
  { label: '가게 운영', items: [
    ['manager', '가게 관리', art.prep_icon_stall],
    ['items', '아이템', art.prep_icon_inventory],
    ...(__DEV__ ? [['staff', '직원 관리', art.prep_icon_visitors] as const] : []),
    ['recipes', '레시피 도감', art.prep_icon_recipe],
    ['collection', '칭호 도감', art.prep_icon_title],
    ['yesterday', '어제의 장사', art.prep_icon_yesterday],
    ['menu', '설정', art.prep_icon_settings],
  ] },
] as const;

export function PrepDashboard({ save, forecast, panel, select, close, onTitle, details }:
  { save: Save; forecast: ReturnType<typeof forecastShift>; panel: PrepPanel | null; select: (panel: PrepPanel) => void;
    close: () => void; onTitle: () => void; details: ReactNode }) {
  const power = preview(save);
  const { busy, start, error } = useGame();
  useFonts(fonts);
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
  const screen = useWindowDimensions();
  const [area, setArea] = useState({ width: screen.width, height: screen.height });
  const width = Math.min(820, area.width - 20);
  const height = Math.min(373, area.height - 16);
  const compact = width < 680 || height < 350 || screen.fontScale > 1.15;
  const menuWidth = Math.min(182, Math.round(161 + (width - 548) * 0.08));
  const centerWidth = Math.round((width - menuWidth - 12) * (width < 680 ? 0.535 : 0.475));
  const narrowHeader = width - menuWidth - centerWidth - 12 < 225;
  const score = growth.score;
  const stage = stageAt(score);
  const weather = { clear: art.prep_icon_weather_clear, lightSnow: art.prep_icon_weather_snow,
    blizzard: art.prep_icon_weather_blizzard }[save.weather ?? 'clear'];
  const loss = forecast.profit < 0;
  const status = prepStatus(forecast.expectedUnpaid, forecast.profit, shortage);
  const fontSize = compact ? 11 : 14;
  const amount = (value: string) => <Text numberOfLines={1} adjustsFontSizeToFit
    style={[ui.text, ui.amount, { fontSize: compact ? 12 : 15 }]}>{value}</Text>;
  const rows = [
    ['예상 방문 고객', forecast.visitors + '명', art.prep_icon_visitors],
    ['예상 매출', won(forecast.revenue), art.prep_icon_cash],
    [forecast.expenses.employeeWages ? '필수 지출 (급여 ' + won(forecast.expenses.employeeWages) + ')' : '총 필수 지출', won(forecast.expenses.total), art.prep_icon_cost],
    ['예상 순이익', (forecast.profit > 0 ? '+' : '') + won(forecast.profit), loss ? art.prep_icon_loss : art.prep_icon_profit],
  ] as const;

  return <View style={{ flex: 1 }}>
    <Image source={art.setup_background} style={[ui.fill, { position: 'absolute' }]} />
    <SafeAreaView style={{ flex: 1 }}>
      <View style={[ui.center, { flex: 1 }]} onLayout={({ nativeEvent: { layout } }) =>
        setArea({ width: layout.width, height: layout.height })}>
        <View style={{ width, height, flexDirection: 'row', gap: 6 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flex: 1, flexDirection: 'row', gap: 6 }}>
              <View style={{ flex: 1 }}>
                <View style={[ui.row, { height: compact ? 48 : 52, gap: 3, paddingHorizontal: 5 }]}>
                  <Frame source={art.prep_header} />
                  <PrepHeaderButton label="뒤로" accessibilityLabel="타이틀로 돌아가기" compact={narrowHeader}
                    weight={1} onPress={onTitle} icon={<Text style={[ui.text, { fontSize: narrowHeader ? 13 : 19 }]}>←</Text>} />
                  <SelfDevelopment save={save} compact={narrowHeader} />
                  <PhoneButton compact={narrowHeader} unread={!!save.news?.some(n => !n.read)} open={() => select('phone')} />
                </View>
                <View style={[ui.row, { height: compact ? 42 : 49, paddingHorizontal: compact ? 7 : 14,
                  paddingTop: 8, gap: compact ? 2 : 6 }]}>
                  <Frame source={art.prep_date_frame} />
                  <Icon source={art.prep_icon_calendar} size={compact ? 19 : 29} />
                  <Text numberOfLines={compact ? 2 : 1} adjustsFontSizeToFit style={[ui.text, { flex: 1, fontSize }]}>
                    {compact ? winterDate(save.day).replace(' · ', '\n') : winterDate(save.day)}
                  </Text>
                  <View style={[ui.row, ui.weather, { paddingLeft: compact ? 3 : 10, gap: compact ? 1 : 4 }]}>
                    <Icon source={weather} size={compact ? 18 : 26} />
                    <Text accessibilityLabel={'오늘 날씨 · ' + currentWeather(save).label}
                      style={[ui.text, { fontSize }]}>{currentWeather(save).label}</Text>
                  </View>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="능력치 상세"
                  onPress={() => select('attributes')} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.8 : 1 })}>
                  <Image source={art.prep_stall_lv1} resizeMode="stretch" style={ui.stall} />
                  <Image source={save.character.gender ? art[`setup_character_${save.character.gender}`] : art.prep_owner_default}
                    resizeMode="contain" style={[ui.owner, compact && { height: undefined, aspectRatio: 0.82 },
                      save.character.gender === 'female' && femaleCharacterFit]} />
                  <View style={[ui.row, ui.sign, { height: compact ? 27 : 35, paddingHorizontal: compact ? 6 : 10 }]}>
                    <Frame source={art.prep_stall_signboard} />
                    <View style={[ui.center, { width: compact ? 33 : 43, height: compact ? 17 : 22 }]}>
                      <Frame source={art.prep_level_tag} />
                      <Text style={[ui.text, { fontSize: compact ? 10 : 12 }]}>Lv.{save.stallLevel}</Text>
                    </View>
                    <Text numberOfLines={1} accessibilityLabel={save.character.shop}
                      style={[ui.text, { fontSize, flex: 1, textAlign: 'center' }]}>{save.character.shop}</Text>
                    <Icon source={art.prep_icon_chevron} size={12} />
                  </View>
                </Pressable>
              </View>
              <View style={{ width: centerWidth, gap: compact ? 3 : 5 }}>
                <View style={[ui.row, { height: compact ? 36 : 46, paddingHorizontal: 14 }]}>
                  <Frame source={art.prep_cash_frame} />
                  <Icon source={art.prep_icon_cash} size={compact ? 22 : 29} />
                  <Text style={[ui.text, { fontSize }]}>보유 자금</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, ui.amount, { fontSize: compact ? 15 : 20, color: '#a82e1c' }]}>{won(save.cash)}</Text>
                </View>
                {fameEnabled && <View style={{ height: compact ? 49 : 59, justifyContent: 'center', paddingHorizontal: compact ? 18 : 23, paddingBottom: 5 }}>
                  <Frame source={art.prep_fame_frame} />
                  <View style={ui.row}>
                    <Icon source={art.prep_icon_fame} size={compact ? 16 : 20} />
                    <Text style={[ui.text, { fontSize }]}>유명세</Text>
                    {amount(next ? stage.name : '최대 유명세')}
                  </View>
                  <View style={ui.row}>
                    <Gauge ratio={next ? (score - stage.min) / (next.min - stage.min) : 1} />
                    <Text style={[ui.text, { fontSize }]}>{next ? score + ' / ' + next.min : score + '점'}</Text>
                  </View>
                </View>}
                <Pressable accessibilityRole="button" accessibilityLabel="예상 영업 상세보기"
                  onPress={() => select('forecast')} style={[ui.ledger, { paddingHorizontal: compact ? 17 : 22 }]}>
                  <Frame source={art.prep_forecast_ledger} />
                  <View style={[ui.row, { flex: 1.25 }]}>
                    <Icon source={art.prep_icon_forecast} size={compact ? 15 : 20} />
                    <Text style={[ui.text, { fontSize: fontSize + 1, flex: 1 }]}>{bonus ? '오늘 입소문 +' + promotionPercent(bonus) : '오늘의 장사 전망'}</Text>
                    <Text style={ui.text}>상세 〉</Text>
                  </View>
                  {rows.map(([title, value, image], i) => <View key={title} style={[ui.row, { flex: 1, paddingHorizontal: 3 }]}>
                    {i === 3 && <Frame source={art.prep_profit_strip} />}
                    <Icon source={image} size={compact ? 13 : 16} />
                    <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, { fontSize, flexShrink: 1 }]}>{title}</Text>
                    <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, ui.amount, { fontSize: compact ? 12 : 15 },
                      i === 3 && { color: loss ? '#a82112' : '#37601a' }]}>{value}</Text>
                  </View>)}
                </Pressable>
                <PrepNotification width={centerWidth} status={status} missing={missing} error={error} select={select} />
              </View>
            </View>
            <View style={[ui.row, { height: compact ? 54 : 62, paddingBottom: 6, paddingHorizontal: compact ? 21 : 29, gap: 9 }]}>
              <Frame source={art.prep_survival_progress} />
              <View style={{ flex: 1 }}>
                <View style={ui.row}>
                  <Icon source={art.prep_icon_survival} size={compact ? 14 : 18} />
                  <Text style={[ui.text, { fontSize }]}>생존 진행도</Text>
                  {amount(operatingYear(save.day) + '년차 · ' + completedDays(save) + ' / ' + totalOperatingDays + '일')}
                </View>
                <View style={ui.row}><Gauge survival ratio={completedDays(save) / totalOperatingDays} /></View>
                <View style={ui.row}>
                  {Array.from({ length: balance.run.years }, (_, i) =>
                    <Text key={i} style={[ui.text, { flex: 1, fontSize: 10, lineHeight: 11, textAlign: 'center' }]}>{i + 1}년</Text>)}
                </View>
              </View>
              <Pressable accessibilityRole="button" onPress={() => select('hours')} style={[ui.row, { width: '34%', height: 44 }]}>
                <Icon source={art.prep_icon_clock} size={compact ? 20 : 30} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, { fontSize: 11 }]}>체력 {Math.floor(power.current)}/{power.max}</Text>
                  <Gauge ratio={power.current / power.max} />
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, { fontSize: fontSize + 1 }]}>
                    {save.schedule.restToday ? '휴무 · 0시간' : `영업시간 ${opening} ~ ${closing}`}
                  </Text>
                </View>
              </Pressable>
            </View>
          </View>
          <ManagementMenu width={menuWidth} height={height} busy={busy} startLabel={save.schedule.restToday ? '휴무' : power.blocked ? '시간 조정' : '영업 시작'} start={save.schedule.restToday ? start : power.blocked ? () => select('hours') : menuIssue(save) ? () => select('selling') : start}
            select={select} compact={compact} />
        </View>
      </View>
    </SafeAreaView>
    {panel === 'attributes' ? <StatDetails save={save} close={close} />
      : panel === 'items' ? <Items save={save} close={close} /> : panel === 'staff' && __DEV__ ? <StaffManager save={save} close={close} /> : panel === 'forecast' ? <TodayForecast save={save} forecast={forecast} demand={demand}
      missing={missing} close={close} order={() => select('forecastOrder')} />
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

function Frame({ source }: { source: number }) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image source={source} resizeMode="stretch" style={ui.fill} />
  </View>;
}

function Gauge({ ratio, survival = false }: { ratio: number; survival?: boolean }) {
  const [width, setWidth] = useState(0);
  const progress = Math.max(0, Math.min(1, ratio));
  return <View style={{ flex: 1, height: 11 }} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    <Frame source={survival ? art.prep_survival_gauge_empty : art.prep_fame_gauge_empty} />
    <View style={{ overflow: 'hidden', width: width * progress }}>
      <Image source={survival ? art.prep_survival_gauge_filled : art.prep_fame_gauge_filled}
        resizeMode="stretch" style={{ width, height: 11 }} />
    </View>
    {survival && Array.from({ length: balance.run.years - 1 }, (_, i) =>
      <View key={i} style={[ui.tick, { left: width * (i + 1) / balance.run.years }]} />)}
  </View>;
}

const statusAppearance = {
  bankruptcy: [art.prep_icon_bankruptcy, '#A22F24', '이대로라면 오늘 지출도\n감당하기 어렵겠어…'],
  deficit: [art.prep_icon_loss, '#9C3D2A', '오늘은 적자를 볼 것 같은데…'],
  shortage: [art.prep_icon_inventory, '#8D561F', ''],
  profit: [art.prep_icon_cash, '#386237', '준비 끝! 오늘도 열심히 팔아보자!'],
  breakeven: [art.prep_icon_forecast, '#795B42', '오늘은 본전이라도 챙겨야겠어.'],
} as const;

function PrepNotification({ width, status, missing, error, select }: {
  width: number; status: ReturnType<typeof prepStatus>; missing: string[];
  error?: string | null; select: (key: PrepPanel) => void;
}) {
  const small = width < 297;
  const [icon, color, message] = statusAppearance[status];
  const target = status === 'shortage' ? 'ingredients'
    : status === 'bankruptcy' || status === 'deficit' ? 'forecast' : undefined;
  const fontSize = small ? (target ? 10.5 : 11.5) : (target ? 12.7 : 14);
  const text = status === 'shortage' ? shortageMessage(missing, small) : message;
  // Wrap short Korean phrases at a word boundary on the narrowest panels.
  const narrowText = width < 240 && text.length > 12 && text.length <= 17
    ? text.replace(/ (부족하네\.|볼 것 같은데…)$/, '\n$1') : text;
  return <View style={{ height: small ? 44 : 59, justifyContent: 'center' }}>
    <Frame source={art.prep_status_panel} />
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: small ? 6 : 10,
      paddingRight: target ? (small ? 4 : 8) : (small ? 8 : 12) }}>
      <Icon source={icon} size={small ? 24 : 32} />
      <Text numberOfLines={2} adjustsFontSizeToFit style={[ui.text, { flex: 1, marginLeft: small ? 3 : 6,
        marginRight: target && !small ? 1 : 0, fontSize, color: error ? '#A22F24' : color,
        top: small ? 2 : 3, lineHeight: small ? 12 : 15, fontFamily: 'MarketRegular' }]}>
        {error || narrowText}
      </Text>
      {target && <Pressable accessibilityRole="button" onPress={() => select(target)}
        style={[ui.center, { width: small ? 58 : 80, height: 44 }]}>
        {({ pressed }) => <View style={[ui.row, ui.center, { width: small ? 52 : 74, height: small ? 24 : 29 }]}>
          <Frame source={pressed ? art.prep_menu_button_pressed : art.prep_status_button} />
          <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, { fontSize: small ? 9.8 : 10.9, color: '#442515' }]}>
            {target === 'ingredients' ? '재료 주문' : '상세 확인'}
          </Text>
          {!small && <Image source={art.prep_icon_chevron} style={{ width: 5, height: 10 }} resizeMode="stretch" />}
        </View>}
      </Pressable>}
    </View>
  </View>;
}

function ManagementMenu({ width, height, compact, busy, startLabel, start, select }: {
  width: number; height: number; compact: boolean; busy: boolean; startLabel: string;
  start: () => void; select: (key: PrepPanel) => void;
}) {
  const [tab, setTab] = useState(0);
  const visibleMenu = menuTabs[tab]!.items;
  const paddingTop = compact ? 9 : 14;
  const paddingBottom = compact ? 21 : 24;
  const startHeight = compact ? 44 : 52;
  const tabHeight = compact ? 32 : 38;
  const listHeight = height - paddingTop - paddingBottom - startHeight - tabHeight - 6;
  const rowHeight = Math.max(36, (listHeight - 3 * (visibleMenu.length - 1)) / visibleMenu.length);
  return <View style={{ width, paddingTop, paddingBottom, paddingHorizontal: compact ? 18 : 20 }}>
    <Frame source={art.prep_menu_frame} />
    <View style={[ui.row, { height: tabHeight, marginBottom: 3 }]}>
      {menuTabs.map(({ label }, index) => (
        <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: tab === index }}
          onPress={() => setTab(index)} style={[ui.center, ui.tab, tab === index && ui.selectedTab]}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, tab === index && ui.light]}>{label}</Text>
        </Pressable>
      ))}
    </View>
    <ScrollView key={tab} scrollEnabled={listHeight < visibleMenu.length * 39} style={{ flexGrow: 0, height: listHeight }}
      contentContainerStyle={{ gap: 3 }}>
      {visibleMenu.map(([key, label, image]) => {
        const management = key === 'manager';
        return <Pressable key={key} accessibilityRole="button"
          accessibilityLabel={key === 'ingredients' ? '재료 주문 · 보유 재고' : label}
          onPress={() => select(key)} style={[ui.row, { height: rowHeight, paddingHorizontal: 7 }]}>
          {({ pressed }) => <>
            <Frame source={management
              ? pressed ? art.prep_stall_management_button_pressed : art.prep_stall_management_button
              : pressed ? art.prep_menu_button_pressed : art.prep_menu_button_default} />
            {key === 'collection' ? <TitleLaurel source={image} size={22} /> : <Icon source={image} size={22} />}
            <Text numberOfLines={1} style={[ui.text, { flex: 1, fontSize: compact ? 13 : 14 }]}>{label}</Text>
            <Icon source={art.prep_icon_chevron} size={12} />
          </>}
        </Pressable>;
      })}
    </ScrollView>
    <Pressable accessibilityRole="button" disabled={busy} onPress={start} style={[ui.center, { height: startHeight, marginTop: 3 }]}>
      {({ pressed }) => <>
        <Frame source={busy ? art.prep_start_button_disabled : pressed ? art.prep_start_button_pressed : art.prep_start_button} />
        <Text style={[ui.light, { fontSize: compact ? 14 : 18 }]}>{startLabel}</Text>
      </>}
    </Pressable>
  </View>;
}

const ui = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  text: { color: '#4a2516', fontFamily: 'MarketBold', fontSize: 12, includeFontPadding: false },
  light: { color: '#fff7e6', fontFamily: 'MarketBold' },
  tab: { flex: 1, height: '100%', borderRadius: 7, borderWidth: 1, borderColor: '#99572e', backgroundColor: '#f8dbab' },
  selectedTab: { backgroundColor: '#863919', borderColor: '#582411' },
  amount: { flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
  stall: { position: 'absolute', width: '91%', height: '100%', bottom: 0, right: 0 },
  owner: { position: 'absolute', width: '37%', height: '64%', bottom: 0, left: 0 },
  sign: { position: 'absolute', top: '14%', left: '23%', width: '70%' },
  weather: { borderLeftWidth: 1, borderLeftColor: '#bc8655' },
  ledger: { flex: 1, paddingTop: 8, paddingBottom: 15 },
  tick: { position: 'absolute', top: 1, bottom: 1, width: 1, backgroundColor: '#814722' },
});
