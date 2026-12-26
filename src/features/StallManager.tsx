import { offer } from '../engine/items';
import { useCheckout } from './Rewards';
import { landscapeArt as art } from '../components/landscapeArt';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { forecastShift } from '../engine/game';
import { recentBusiness } from '../engine/report';
import { fameEnabled, stages } from '../config/fame';
import { stageAt, influx } from '../engine/fame';
import { Image, Modal, PixelRatio, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useState, type ReactNode } from 'react';
import { won } from '../components/ui';
import { baseStorageKg, stallAt, stalls, type StallLevel } from '../config/stalls';
import { equipmentTypes, flowerGrill, grill as fishGrill, slotLayout, usedSpace } from '../config/equipment';
import { equipmentQuote, dailyExpenses } from '../engine/economy';
import { useGame } from '../stores/game';
import { flowerGrillArt } from '../components/flowerArt';
import { ServiceArt } from '../components/ServiceArt';
import { Art } from '../components/ScaledArt';
import { staffEnabled } from '../config/staff';
import type { Save } from '../types/game';

const orderIcon = require('../../assets/pocha/preparation/popups/popup_icon_box.png');
const salesIcon = require('../../assets/pocha/preparation/popups/popup_icon_basket.png');
const completionIcon = require('../../assets/pocha/market/ui/check.png');
const tabs = ['가게 현황', '확장 및 장비', '경영 기록'] as const;
const stallArt: Partial<Record<StallLevel, number>> = { 1: art.prep_stall_lv1 };
function EquipmentArt({ type }: { type: keyof typeof equipmentTypes }) {
  return type === flowerGrill.type
    ? <Image source={flowerGrillArt} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
    : <ServiceArt part="grill" />;
}
const ink = '#573720';
const muted = '#754e32';
const red = '#974632';
const cream = '#fff0d7';
const panelCaps: [number, number, number, number] = [492, 90, 44, 13];
const frameCaps: [number, number, number, number] = [900, 396, 61, 20];
const cover = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' } as const;
const row = { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' } as const;

function Face({ source }: { source: number }) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image accessible={false} source={source} resizeMode="stretch" style={{ width: '100%', height: '100%' }} />
  </View>;
}

function PanelFace({ scale, outer = false }: { scale: number; outer?: boolean }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
    onLayout={({ nativeEvent: { layout: { width, height } } }) => setSize({ width, height })}>
    {size.width > 0 && size.height > 0 &&
      <Art source={outer ? art.prep_forecast_ledger : art.prep_menu_button_default} scale={scale}
        box={[0, 0, size.width / scale, size.height / scale]} caps={outer ? frameCaps : panelCaps} overlap={1 / PixelRatio.get()} />}
  </View>;
}

function Gauge({ ratio, height, completion = false }: { ratio: number; height: number; completion?: boolean }) {
  const [width, setWidth] = useState(0);
  return <View style={{ height }} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    <Face source={completion ? art.prep_survival_gauge_empty : art.prep_fame_gauge_empty} />
    <View style={{ width: width * Math.max(0, Math.min(1, ratio)), overflow: 'hidden' }}>
      <Image accessible={false} source={completion ? art.prep_survival_gauge_filled : art.prep_fame_gauge_filled} resizeMode="stretch" style={{ width, height }} />
    </View>
  </View>;
}

export function StallManager({ save, close }: { save: Save; close: () => void }) {
  const [equipmentPageHeight, setEquipmentPageHeight] = useState(0);
  const [tab, setTab] = useState<(typeof tabs)[number]>('가게 현황');
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scale = Math.min((width - insets.left - insets.right) / 844,
    (height - insets.top - insets.bottom) / 390);
  const { buy, prompt } = useCheckout(save);
  const { busy, error } = useGame();
  const [message, setMessage] = useState('');
  const slots = slotLayout(save.equipment).length;
  const [grill, setGrill] = useState<typeof fishGrill | typeof flowerGrill>(
    save.productId === 'gukhwappang' ? flowerGrill : fishGrill);
  const remaining = save.cash - grill.price;
  const current = stallAt(save.stallLevel);
  const free = current.maxCookingEquipment - usedSpace(save.equipment);
  const next = stalls.at(save.stallLevel);
  const equipmentAd = offer(save, 'equipment', grill.price);
  const now = dailyExpenses(save);
  const recent = recentBusiness(save);
  const upcoming = stages.find(s => s.min > save.fame.score);
  const metric = (value: number | undefined, unit: string) => value === undefined ? '기록 없음' : value.toFixed(1) + unit;
  const history = [
    ...save.expansions.map(e => ({ key: 'expansion-' + e.id, day: e.day,
      label: 'Lv.' + e.from + ' → Lv.' + e.to + ' 확장', cost: e.cost, part: undefined })),
    ...save.equipment.filter(e => e.transaction).map(e => ({ key: 'equipment-' + e.id, day: e.day,
      label: equipmentTypes[e.type].name + ' ' + e.position + ' 설치', cost: e.price, part: e.type })),
  ].sort((a, b) => b.day - a.day);
  const stage = stageAt(save.fame.score);
  const reviewEquipment = async () => {
    if (useGame.getState().save !== save) return;
    const quote = equipmentQuote(save, grill.type);
    setMessage('');
    if (await buy({ target: 'equipment', quote })) {
      setMessage(quote.position + '번 ' + grill.name + ' 설치 완료');
    }
  };
  const forecast = forecastShift(save);
  const text = (value: ReactNode, size = 14, bold = false, color = ink, fit = false) =>
    <Text adjustsFontSizeToFit={fit} numberOfLines={1} style={{ flexShrink: 1, includeFontPadding: false,
      fontFamily: bold ? 'MarketBold' : undefined, fontSize: size * scale, color }}>{value}</Text>;
  const icon = (source: number, size = 22) =>
    <Image accessible={false} source={source} resizeMode="contain" style={{ width: size * scale, height: size * scale }} />;
  const label = (title: string, source?: number, size = 17) =>
    <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 6 * scale }}>
      {source && icon(source)}{text(title, size, true)}
    </View>;
  const valueRow = (title: string, value: string, size = 15, color = ink, source?: number) =>
    <View style={[row, { gap: 5 * scale }]}>
      {source ? label(title, source, 16) : text(title, 14, size > 16, muted)}
      {text(value, size, true, color, true)}
    </View>;
  const rule = <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: '#b88b54' }} />;
  const action = (title: string, press: () => void, disabled = false) =>
    <Pressable accessibilityRole="button" disabled={disabled} onPress={press}
      style={{ height: 30 * scale, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 * scale }}>
      {({ pressed }) => <>
        <Face source={disabled ? art.prep_start_button_disabled :
          pressed ? art.prep_start_button_pressed : art.prep_start_button} />
        {text(title, 16, true, cream, true)}
      </>}
    </Pressable>;
  const recordTile = {
    borderWidth: StyleSheet.hairlineWidth, borderColor: '#bd955f',
    borderRadius: 7 * scale, backgroundColor: '#f7e5c0',
  };
  const recordMetric = (title: string, value: string, source: number, ratio?: number) =>
    <View style={[recordTile, { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: 8 * scale, gap: 7 * scale }]}>
      {icon(source, 29)}
      <View style={{ flex: 1, minWidth: 0 }}>
        {text(title, 13, true, muted, true)}
        <View style={[row, { gap: 5 * scale }]}>
          {text(value, 19, true, ink, true)}
          {ratio !== undefined && <View style={{ width: '51%', marginRight: 3 * scale }}>
            <Gauge ratio={ratio} height={6 * scale} completion />
          </View>}
        </View>
      </View>
    </View>;
  const card = (children: ReactNode, flex = 1) =>
    <View style={{ flex, minWidth: 0, minHeight: 0, padding: 14 * scale, gap: 5 * scale }}>
      <PanelFace scale={scale} />{children}
    </View>;
  return <Modal transparent supportedOrientations={['landscape-left', 'landscape-right']}
    onRequestClose={() => { if (!busy) close(); }}>
    <View style={{ flex: 1, backgroundColor: '#261b28' }}>
      <Image source={art.service_alley} resizeMode="cover" style={cover} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#160f2877' }]} />
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 750 * scale, height: 369 * scale, paddingHorizontal: 23 * scale,
          paddingTop: 11 * scale, paddingBottom: 21 * scale }}>
          <PanelFace scale={scale} outer />
          <View style={{ height: 34 * scale, width: 288 * scale, alignSelf: 'center' }}>
            <Face source={art.prep_header} />
            <View style={{ flex: 1, flexDirection: 'row', gap: 12 * scale, justifyContent: 'center', alignItems: 'center' }}>
              {icon(art.prep_icon_stall, 25)}{text('가게 관리', 23, true, cream)}
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="닫기" disabled={busy} onPress={close}
            hitSlop={6} style={{ position: 'absolute', right: 17 * scale, top: 12 * scale, width: 29 * scale,
              height: 27 * scale, alignItems: 'center', justifyContent: 'center' }}>
            <Face source={busy ? art.prep_start_button_disabled : art.prep_start_button} />
            {text('×', 23, true, cream)}
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 6 * scale, marginTop: 11 * scale, marginBottom: 7 * scale }}>
            {tabs.map(name => <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: name === tab }}
              onPress={() => setTab(name)} style={{ flex: 1, height: 32 * scale, alignItems: 'center', justifyContent: 'center' }}>
              <Face source={name === tab ? art.prep_stall_management_button : art.prep_menu_button_default} />
              {text(name, 17, name === tab, name === tab ? ink : muted)}
            </Pressable>)}
          </View>
          {(error || message) && <View accessibilityLiveRegion="polite" style={{ position: 'absolute',
            zIndex: 1, bottom: 3 * scale, alignSelf: 'center', maxWidth: '88%', paddingHorizontal: 9 * scale,
            backgroundColor: '#f8deaf', borderRadius: 6 * scale }}>
            {text(error || message, 12, true, error ? red : ink)}
          </View>}
          {tab === '가게 현황' && <View style={{ flex: 1, flexDirection: 'row', gap: 8 * scale }}>
            {card(<>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * scale }}>
                <View style={{ width: 46 * scale, height: 22 * scale, alignItems: 'center', justifyContent: 'center' }}>
                  <Face source={art.prep_level_tag} />{text('Lv.' + current.level, 14, true)}
                </View>
                {text(save.character.shop || current.name, 21, true)}
              </View>
              <View style={{ flex: 1, minHeight: 0, overflow: 'hidden', borderRadius: 5 * scale, marginVertical: 3 * scale }}>
                <Image source={art.service_alley} resizeMode="cover" style={cover} />
                <Image source={stallArt[current.level] ?? art.prep_stall_lv1} resizeMode="contain"
                  style={{ width: '100%', height: '100%' }} />
              </View>
              {fameEnabled && <>
                {valueRow('현재 유명세', stage.name + ' · ' + save.fame.score + '점', 15, ink, art.prep_icon_fame)}
                {valueRow('최고 유명세', stageAt(save.fame.peak).name + ' · ' + save.fame.peak + '점', 14)}
                {rule}
                {valueRow(upcoming ? '다음 단계 진행도' : '최고 단계 달성',
                  upcoming ? (save.fame.score - stage.min) + ' / ' + (upcoming.min - stage.min) : stage.name, 13)}
                <Gauge height={9 * scale} ratio={upcoming ?
                  (save.fame.score - stage.min) / (upcoming.min - stage.min) : 1} />
              </>}
            </>, 346)}
            {card(<View style={{ flex: 1, justifyContent: 'space-between' }}>
              {valueRow('보유 자금', won(save.cash), 27, ink, art.prep_icon_cash)}
              {rule}
              {valueRow('하루 필수 지출', won(now.total), 22, red)}
              {valueRow('생활비', won(now.living))}
              {valueRow('가게 유지비', won(now.upkeep))}
              {valueRow('예상 직원 급여', won(now.employeeWages))}
              {rule}
              {valueRow('예상 방문객', forecast.visitors + '명', 24, ink, art.prep_icon_visitors)}
              {valueRow('수요 배율', influx(save).multiplier.toFixed(2) + '배', 20)}
            </View>, 350)}
          </View>}
          {tab === '확장 및 장비' && <View style={{ flex: 1, flexDirection: 'row', gap: 8 * scale }}>
            {card(<>
              {label('가게 확장', art.prep_icon_stall)}
              {next ? <>
                <View style={[row, { justifyContent: 'space-around' }]}>
                  {text('Lv.' + current.level, 23, true)}{text('→', 19, true, muted)}
                  {text('Lv.' + next.level, 23, true, '#796027')}
                </View>
                {rule}
                <View style={{ flex: 1, justifyContent: 'space-evenly' }}>
                  {[
                    ['조리기구 한도', current.maxCookingEquipment + '대', next.maxCookingEquipment + '대'],
                    ['대기 인원', current.maxQueueSize + '명', next.maxQueueSize + '명'],
                    ['재료 보관 용량', baseStorageKg * current.storageMultiplier + 'kg', baseStorageKg * next.storageMultiplier + 'kg'],
                    ['유지비', won(now.upkeep), won(next.upkeep)],
                    ['수요 배율', current.influx.toFixed(2) + '배', next.influx.toFixed(2) + '배'],
                    ['직원 고용 한도', (staffEnabled ? current.maxEmployees : 0) + '명', (staffEnabled ? next.maxEmployees : 0) + '명'],
                  ].map(([title, before, result]) => <View key={title} style={row}>
                    <View style={{ flex: 1 }}>{text(title, 13, false, muted)}</View>
                    <View style={{ flexDirection: 'row', width: '58%', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ width: '39%', alignItems: 'flex-end' }}>{text(before, 14)}</View>
                      {text('→', 13, false, muted)}
                      <View style={{ width: '42%', alignItems: 'flex-end' }}>{text(result, 14, true)}</View>
                    </View>
                  </View>)}
                </View>
                {rule}
                {valueRow('확장 비용', won(next.cost), 20, red)}
                {action('확장 검토', async () => {
                  if (useGame.getState().save !== save) return;
                  setMessage('');
                  if (await buy({ target: 'expansion', from: current.level, to: next.level })) {
                    setMessage('Lv.' + next.level + ' ' + next.name + ' 확장 완료');
                  }
                }, busy)}
              </> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 9 * scale }}>
                {text('Lv.' + current.level + ' ' + current.name, 22, true)}
                {text('최대 규모에 도달했습니다.', 16)}
              </View>}
            </>, 346)}
            {card(<>
              <View style={row}>
                {label('조리기구 관리')}
                {text('설치 ' + save.equipment.length + ' / ' + current.maxCookingEquipment + '대', 14, true, muted)}
              </View>
              <View style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}
                onLayout={event => setEquipmentPageHeight(event.nativeEvent.layout.height)}>
                <ScrollView testID="stall-equipment-list" pagingEnabled bounces={false} style={{ flex: 1 }}>
                  {equipmentPageHeight > 0 && save.equipment.map(item => {
                    const type = equipmentTypes[item.type];
                    return <View key={item.id} style={{ height: equipmentPageHeight, paddingBottom: 4 * scale }}>
                      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center',
                        padding: 6 * scale, gap: 8 * scale }}>
                        <PanelFace scale={scale} />
                        <View style={{ width: '50%', height: '100%' }}><EquipmentArt type={item.type} /></View>
                        <View style={{ flex: 1, gap: 4 * scale }}>
                          {text(type.name + ' ' + item.position, 16, true)}
                          {text('제조 칸 ' + type.slots + '개', 13, false, muted)}
                        </View>
                      </View>
                    </View>;
                  })}
                </ScrollView>
              </View>
              {valueRow('빈 설치 공간', free + '대')}
              {valueRow('총 제조 칸 수', slots + '개', 18)}
              {rule}
              {save.foodProgress?.unlocked.includes('gukhwappang') && <View style={{ flexDirection: 'row', gap: 6 }}>
                {[fishGrill, flowerGrill].map(device => <Pressable key={device.type} style={{ flex: 1, alignItems: 'center' }}
                  accessibilityRole="button" accessibilityState={{ selected: grill === device }} onPress={() => setGrill(device)}>
                  {text(device.name, 14, true, grill === device ? '#a52a16' : muted)}
                </Pressable>)}
              </View>}
              {valueRow('추가 장비 비용', won(grill.price), 17)}
              {action(free < grill.space ? '설치 공간 부족' : remaining < 0 && equipmentAd === undefined
                ? '구매 자금 부족' : grill.name + ' 구매 검토', reviewEquipment,
              busy || free < grill.space || (remaining < 0 && equipmentAd === undefined))}
            </>, 350)}
          </View>}
          {tab === '경영 기록' && <View style={{ flex: 1, gap: 8 * scale }}>
            {card(<>
              <View style={row}>
                {label('최근 7일 경영 실적')}
                {text(recent.days + '일 기록 기준', 14, false, muted)}
              </View>
              {recent.days ? <View style={{ flexDirection: 'row', flex: 1, gap: 10 * scale, marginTop: 2 * scale }}>
                <View style={[recordTile, { flex: 0.91, justifyContent: 'space-evenly', paddingHorizontal: 14 * scale,
                  backgroundColor: '#eed2a5' }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * scale }}>
                    {icon(recent.profit === undefined || recent.profit === 0 ? art.prep_icon_normal
                      : recent.profit < 0 ? art.prep_icon_loss : art.prep_icon_profit, 25)}
                    {text('평균 순이익', 15, true, muted)}
                  </View>
                  <View style={{ alignItems: 'center' }}>
                    {text(recent.profit === undefined ? '기록 없음' : won(Math.round(recent.profit)),
                      30, true, (recent.profit ?? 0) < 0 ? red : ink, true)}
                  </View>
                </View>
                <View style={{ flex: 1, gap: 2 * scale }}>
                  {recordMetric('평균 발주액', recent.spending === undefined ? '기록 없음' : won(Math.round(recent.spending)), orderIcon)}
                  {recordMetric('평균 판매량', metric(recent.sold, '개'), salesIcon)}
                </View>
                <View style={{ flex: 1, gap: 2 * scale }}>
                  {recordMetric('평균 방문객', metric(recent.visits, '명'), art.prep_icon_visitors)}
                  {recordMetric('주문 완료율', metric(recent.completion, '%'), completionIcon,
                    recent.completion === undefined ? undefined : recent.completion / 100)}
                </View>
              </View> : text('아직 영업 기록이 없습니다.', 15, false, muted)}
            </>, 1.13)}
            {card(<>
              {label('투자 이력')}{rule}
              {history.length ? <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 4 * scale }}>
                {history.map(entry => <View key={entry.key} style={[recordTile, row, { minHeight: 33 * scale,
                  gap: 9 * scale, paddingHorizontal: 8 * scale }]}>
                  <View style={{ width: 66 * scale, height: 24 * scale, alignItems: 'center', justifyContent: 'center' }}>
                    {entry.part ? <EquipmentArt type={entry.part} /> : icon(art.prep_icon_stall, 24)}
                  </View>
                  <View style={{ width: 54 * scale }}>{text(entry.day + '일차', 14, false, muted)}</View>
                  <View style={{ flex: 1 }}>{text(entry.label, 16, true)}</View>
                  {text(won(-entry.cost), 17, true, red)}
                </View>)}
              </ScrollView> : text('투자 이력이 없습니다.', 15, false, muted)}
            </>, 1)}
          </View>}
        </View>
      </SafeAreaView>
    </View>
    {prompt}
  </Modal>;
}
