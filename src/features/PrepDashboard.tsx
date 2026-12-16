import { TitleLaurel } from '../components/TitleLaurel';
import { todayPromotion } from '../engine/bundlePromotion';
import { ReviewMenu } from './ReviewMenu';
import { stages, fameEnabled } from '../config/fame';
import { influx, stageAt } from '../engine/fame';
import { slotLayout } from '../config/equipment';
import { StallManager } from './StallManager';
import { Records } from './Report';
import { completedDays, durationLabel, totalOperatingDays, operatingYear, winterDate } from '../engine/calendar';
import { useState, type ReactNode } from 'react';
import { landscapeArt as art } from '../components/landscapeArt';
import { balance } from '../config/balance';
import { useFonts } from 'expo-font';
import { stallAt, baseStorageKg } from '../config/stalls';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Heading, Note, promotionPercent, time, won } from '../components/ui';
import { currentWeather, shiftDuration, type forecastShift } from '../engine/game';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { menuIssue, recipeState } from '../engine/progression';
import { recipes } from '../config/progression';

const titles = {
  yesterday: '어제의 장사', prices: '판매 가격', bundle: '묶음 판매',
  selling: '판매 메뉴', hours: '영업시간', forecast: '오늘의 예상 영업', menu: '설정', manager: '가게 관리', review: '개발 검수',
};
export type PrepPanel = keyof typeof titles | 'ingredients' | 'recipes' | 'collection';

const fonts = { PrepBold: require('../../assets/pocha/common/fonts/NanumSquareRoundB.ttf') };
const menu = [
  ['ingredients', '재료 및 재고', art.prep_icon_inventory],
  ['prices', '판매 가격', art.prep_icon_price],
  ['bundle', '묶음 판매', art.prep_icon_bundle],
  ['hours', '영업시간', art.prep_icon_clock],
  ['recipes', '레시피 도감', art.prep_icon_recipe],
  ['selling', '판매 메뉴', art.prep_icon_price],
  ['collection', '칭호 도감', art.prep_icon_title],
  ['yesterday', '어제의 장사', art.prep_icon_yesterday],
  ['menu', '설정', art.prep_icon_settings],
  ['manager', '가게 관리', art.prep_icon_stall],
] as const;
const visibleMenu = menu.filter(([key]) => key !== 'manager' || __DEV__);

export function PrepDashboard({ save, forecast, panel, select, close, onTitle, details }:
  { save: Save; forecast: ReturnType<typeof forecastShift>; panel: PrepPanel | null; select: (panel: PrepPanel) => void;
    close: () => void; onTitle: () => void; details: ReactNode }) {
  const { busy, start, error } = useGame();
  useFonts(fonts);
  const bonus = todayPromotion(save)?.multiplierBonus ?? 0;
  const realDuration = durationLabel(shiftDuration(save.schedule));
  const opening = time(save.schedule.open * 60);
  const closing = time(save.schedule.close * 60);
  const { active } = recipeState(save);
  const demand = active.reduce((sum, id) => sum + (forecast.demandByFlavor[id] ?? 0), 0);
  const growth = influx(save);
  const next = stages.find(s => s.min > growth.score);
  const slots = slotLayout(save.equipment).length;
  const shortage = forecast.sold < demand;
  const missing = [
    demand > save.ingredients.batter ? '반죽' : '',
    ...active.map(id => (forecast.demandByFlavor[id] ?? 0) > (save.ingredients[id] ?? 0) ? recipes[id].ingredient : ''),
  ].filter(Boolean);
  const screen = useWindowDimensions();
  const [area, setArea] = useState({ width: screen.width, height: screen.height });
  const width = Math.min(820, area.width - 20);
  const height = Math.min(373, area.height - 16);
  const compact = width < 680 || height < 350 || screen.fontScale > 1.15;
  const menuWidth = Math.min(182, Math.round(161 + (width - 548) * 0.08));
  const centerWidth = Math.round((width - menuWidth - 12) * (width < 680 ? 0.535 : 0.475));
  const score = growth.score;
  const stage = stageAt(score);
  const weather = { clear: art.prep_icon_weather_clear, lightSnow: art.prep_icon_weather_snow,
    blizzard: art.prep_icon_weather_blizzard }[save.weather ?? 'clear'];
  const loss = forecast.profit < 0;
  const risk = forecast.expectedUnpaid > 0;
  const extra = Number(loss) + Number(risk) + Number(shortage) - 1;
  const [warning, explanation, frame, icon] = risk
    ? ['폐업 위험', '필수 지출 부족 · 상세 확인', art.prep_warning_frame_bankruptcy, art.prep_icon_bankruptcy]
    : loss ? ['예상 적자', '예상 순이익이 음수예요 · 상세 확인', art.prep_warning_frame_loss, art.prep_icon_loss]
    : shortage ? ['재료 부족', missing.join(', ') + ' 부족 · 재료 주문', art.prep_warning_frame_shortage, art.prep_icon_warning]
    : ['정상', forecast.profit ? '재료 충분 · 예상 흑자' : '재료 충분 · 손익분기', art.prep_warning_frame, art.prep_icon_normal];
  const fontSize = compact ? 11 : 14;
  const amount = (value: string) => <Text numberOfLines={1} adjustsFontSizeToFit
    style={[ui.text, ui.amount, { fontSize: compact ? 12 : 15 }]}>{value}</Text>;
  const rows = [
    ['예상 방문 고객', forecast.visitors + '명', art.prep_icon_visitors],
    ['예상 매출', won(forecast.revenue), art.prep_icon_cash],
    ['총 필수 지출', won(forecast.expenses.total), art.prep_icon_cost],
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
                <View style={[ui.row, { height: 44, gap: 4 }]}>
                  <Pressable accessibilityRole="button" accessibilityLabel="타이틀로 돌아가기" onPress={onTitle}
                    style={[ui.center, { width: compact ? 44 : 72, height: 44 }]}>
                    <Frame source={art.prep_back_button} />
                    <Text style={[ui.light, { fontSize }]}>뒤로</Text>
                  </Pressable>
                  <View style={[ui.center, { flex: 1, height: 44 }]}>
                    <Frame source={art.prep_header} />
                    <Text accessibilityRole="header" style={[ui.light, { fontSize: compact ? 17 : 23 }]}>영업 준비</Text>
                  </View>
                </View>
                <View style={[ui.row, { height: compact ? 42 : 49, paddingHorizontal: compact ? 7 : 14,
                  paddingTop: 8, gap: compact ? 2 : 6 }]}>
                  <Frame source={art.prep_date_frame} />
                  <Icon source={art.prep_icon_calendar} size={compact ? 19 : 29} />
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, { flex: 1, fontSize }]}>
                    {winterDate(save.day)}
                  </Text>
                  <View style={[ui.row, ui.weather, { paddingLeft: compact ? 3 : 10, gap: compact ? 1 : 4 }]}>
                    <Icon source={weather} size={compact ? 18 : 26} />
                    <Text accessibilityLabel={'오늘 날씨 · ' + currentWeather(save).label}
                      style={[ui.text, { fontSize }]}>{currentWeather(save).label}</Text>
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Image source={art.prep_stall_lv1} resizeMode="stretch" style={ui.stall} />
                  <Image source={art.prep_owner_default} resizeMode="contain" style={[ui.owner, compact && { height: undefined, aspectRatio: 0.82 }]} />
                  <View style={[ui.row, ui.sign, { height: compact ? 27 : 35, paddingHorizontal: compact ? 6 : 10 }]}>
                    <Frame source={art.prep_stall_signboard} />
                    <View style={[ui.center, { width: compact ? 33 : 43, height: compact ? 17 : 22 }]}>
                      <Frame source={art.prep_level_tag} />
                      <Text style={[ui.text, { fontSize: compact ? 10 : 12 }]}>Lv.{save.stallLevel}</Text>
                    </View>
                    <Text numberOfLines={1} accessibilityLabel={save.character.shop}
                      style={[ui.text, { fontSize, flex: 1, textAlign: 'center' }]}>{save.character.shop}</Text>
                  </View>
                </View>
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
                <Pressable accessibilityRole="button" onPress={() => select(shortage && !risk && !loss ? 'ingredients' : 'forecast')}
                  style={[ui.row, { height: compact ? 44 : 55, paddingHorizontal: 9 }]}>
                  <Frame source={frame} />
                  <Icon source={icon} size={compact ? 24 : 34} />
                  <View style={{ flex: 1 }}>
                    <Text style={[ui.text, { fontSize: fontSize + 1, color: risk || loss ? '#962718' : shortage ? '#84420d' : '#34551c' }]}>
                      {warning}{extra > 0 ? ' 외 ' + extra + '건' : ''}
                    </Text>
                    <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, { fontSize: compact ? 10 : 12 }]}>
                      {error || explanation}
                    </Text>
                  </View>
                </Pressable>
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
                  <Text style={[ui.text, { fontSize }]}>오늘 영업시간</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.text, { fontSize: fontSize + 1 }]}>{opening} ~ {closing}</Text>
                </View>
              </Pressable>
            </View>
          </View>
          <ManagementMenu width={menuWidth} height={height} busy={busy} start={menuIssue(save) ? () => select('selling') : start}
            select={select} compact={compact || height < visibleMenu.length * 33 + 85} />
        </View>
      </View>
    </SafeAreaView>
    {panel === 'manager' && __DEV__ ? <StallManager save={save} close={close} /> : panel === 'ingredients' || panel === 'hours' || panel === 'prices' || panel === 'bundle' || panel === 'yesterday' || panel === 'selling' || panel === 'recipes' || panel === 'collection'
      ? details : panel && <Modal supportedOrientations={['landscape-left', 'landscape-right']} transparent animationType="fade" onRequestClose={close}>
      <SafeAreaView style={styles.overlay}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <View style={styles.between}>
            <Heading>{titles[panel]}</Heading>
            <Button compact secondary label="닫기" onPress={close}>×</Button>
          </View>
          <ScrollView style={styles.dialogScroll} contentContainerStyle={styles.dialogBody} keyboardShouldPersistTaps="handled">
            {panel === 'forecast' && <>
              {bonus > 0 && <Note>어제 할인 행사의 입소문 · 오늘 신규 고객 방문 수요 +{promotionPercent(bonus)}</Note>}
              <Note>영업 {realDuration} · 최대 대기 {stallAt(save.stallLevel).maxQueueSize}명 · 재료 보관 {baseStorageKg * stallAt(save.stallLevel).storageMultiplier}kg</Note>
              {shortage && <Note error>재료 부족 · {missing.join(', ')}</Note>}
              {fameEnabled && next && <Note>다음 유명세 단계까지 {next.min - growth.score}점</Note>}
            </>}
            {panel === 'forecast' && fameEnabled && <>
              <Note>일반 방문 수요 · 규모 ×{growth.size} · 유명세 ×{growth.fame} · 적용 ×{Number(growth.multiplier.toFixed(3))}</Note>
              <Note>틀 {save.equipment.length}대 · 동시에 {slots}개 제조</Note>
              <Note>예상 방문은 판매를 보장하지 않습니다.</Note>
              {demand > slots && <Note>예상 수요를 채우려면 최소 {Math.ceil(demand / slots)}판이 필요해요. 손님이 몰리기 전에 구워 두세요.</Note>}
            </>}
            {panel === 'menu' ? <><Button secondary onPress={onTitle}>타이틀</Button>
              {__DEV__ && <Button secondary onPress={() => select('manager')}>가게 관리 · Lv.{save.stallLevel} 열기</Button>}
              {__DEV__ && <Button secondary onPress={() => select('review')}>개발 검수</Button>}
              <Records save={save} /></> : panel === 'review' && __DEV__ ? <ReviewMenu close={close} /> : details}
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

function ManagementMenu({ width, height, compact, busy, start, select }: {
  width: number; height: number; compact: boolean; busy: boolean;
  start: () => void; select: (key: PrepPanel) => void;
}) {
  const [first, setFirst] = useState(0);
  const count = visibleMenu.length;
  // Keep the menu and start button inside the parchment, clear of the wooden rim.
  const paddingTop = compact ? 9 : 14;
  const paddingBottom = compact ? 21 : 24;
  const innerHeight = height - paddingTop - paddingBottom;
  const startHeight = compact ? 52 : Math.max(44, Math.min(52, innerHeight - 30 * count));
  const listHeight = innerHeight - startHeight - 3;
  const shown = compact ? Math.min(count, Math.max(1, Math.floor((listHeight - 31) / 47))) : count;
  const index = Math.min(first, count - shown);
  const rowHeight = compact ? 44 : (listHeight - (count - 1) * 3) / count;
  return <View style={{ width, paddingTop, paddingBottom, paddingHorizontal: compact ? 18 : 20 }}>
    <Frame source={art.prep_menu_frame} />
    {compact && <View style={[ui.row, { height: 19, paddingHorizontal: 10, paddingTop: 3, justifyContent: 'space-between' }]}>
      <Text style={ui.text}>경영 메뉴</Text>
      <Text style={ui.text}>{index + 1}–{index + shown} / {count}</Text>
    </View>}
    <ScrollView scrollEnabled={compact} style={{ flexGrow: 0, height: compact ? shown * 47 - 3 : listHeight }}
      contentContainerStyle={{ gap: 3 }} scrollEventThrottle={32}
      onScroll={e => setFirst(Math.max(0, Math.round(e.nativeEvent.contentOffset.y / 47)))}>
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
    {compact && <View style={[ui.center, { flex: 1 }]}><Text style={ui.text}>위아래로 스크롤</Text></View>}
    <Pressable accessibilityRole="button" disabled={busy} onPress={start} style={[ui.center, { height: startHeight, marginTop: 3 }]}>
      {({ pressed }) => <>
        <Frame source={busy ? art.prep_start_button_disabled : pressed ? art.prep_start_button_pressed : art.prep_start_button} />
        <Text style={[ui.light, { fontSize: compact ? 20 : 25 }]}>영업 시작</Text>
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
  amount: { flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
  stall: { position: 'absolute', width: '91%', height: '100%', bottom: 0, right: 0 },
  owner: { position: 'absolute', width: '37%', height: '64%', bottom: 0, left: 0 },
  sign: { position: 'absolute', top: '14%', left: '23%', width: '70%' },
  weather: { borderLeftWidth: 1, borderLeftColor: '#bc8655' },
  ledger: { flex: 1, paddingTop: 8, paddingBottom: 15 },
  tick: { position: 'absolute', top: 1, bottom: 1, width: 1, backgroundColor: '#814722' },
});
