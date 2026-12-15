import { ReviewMenu } from './ReviewMenu';
import { stages, fameEnabled } from '../config/fame';
import { influx, stageAt } from '../engine/fame';
import { slotLayout } from '../config/equipment';
import { StallManager } from './StallManager';
import { Records } from './Report';
import { completedDays, durationLabel, totalOperatingDays, winterDate } from '../engine/calendar';
import type { ReactNode } from 'react';
import { pochaArt } from '../components/pochaArt';
import { useFonts } from 'expo-font';
import { stallAt, baseStorageKg } from '../config/stalls';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, ImageBackground } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, colors, Heading, Note, time, won } from '../components/ui';
import { currentWeather, getBundles, shiftDuration, type forecastShift } from '../engine/game';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { recipeState } from '../engine/progression';
import { recipes } from '../config/progression';
import { prepArt } from './prepLayout';

const titles = {
  yesterday: '어제의 장사', prices: '판매 가격', bundle: '묶음 판매',
  hours: '영업시간', forecast: '오늘의 예상 영업', menu: '설정', manager: '가게 관리', review: '개발 검수',
};
export type PrepPanel = keyof typeof titles | 'ingredients' | 'recipes' | 'collection';

const fonts = { PrepBold: require('../../assets/pocha/common/fonts/NanumSquareRoundB.ttf') };
const menu = [
  ['ingredients', '재료 · 재고', prepArt.icon_sales_basket],
  ['prices', '판매 가격', prepArt.icon_coin_gold],
  ['bundle', '묶음 판매', prepArt.icon_leftover_box],
  ['hours', '영업시간', prepArt.icon_footer_clock],
  ['recipes', '레시피', pochaArt.fish.cooked],
  ['collection', '칭호 도감', prepArt.icon_visitors],
  ['yesterday', '어제의 장사', prepArt.icon_receipt],
  ['menu', '설정', prepArt.icon_gear],
] as const;

export function PrepDashboard({ save, forecast, panel, select, close, onTitle, details }:
  { save: Save; forecast: ReturnType<typeof forecastShift>; panel: PrepPanel | null; select: (panel: PrepPanel) => void;
    close: () => void; onTitle: () => void; details: ReactNode }) {
  const { busy, start, error } = useGame();
  const [loaded] = useFonts(fonts);
  const yesterday = save.history.at(-1);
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
  return <SafeAreaView style={styles.safe}>
    <ImageBackground imageStyle={{ width: '100%', height: '100%' }} source={pochaArt.scene} style={{ flex: 1 }}>
      <Image source={pochaArt.owner} resizeMode="contain" style={{ position: 'absolute', width: '55%', height: '60%', top: 0, right: 0 }} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', padding: 10 }}>
        <View style={styles.summary}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
            <Text style={styles.date}>{winterDate(save.day)}</Text>
            <Text accessibilityLabel={'오늘 날씨 · ' + currentWeather(save).label} style={styles.date}>{currentWeather(save).label}</Text>
          </View>
          <Text accessibilityRole="header" accessibilityLabel="영업 준비" style={styles.shop}>Lv.{save.stallLevel}  {save.character.shop}</Text>
          <Text style={styles.cash}>{won(save.cash)}</Text>
          {fameEnabled && <Note>유명세 {growth.score} · {stageAt(growth.score).name} · {next ? '다음 단계까지 ' + (next.min - growth.score) + '점' : '최고 단계'}</Note>}
          <Note>대기 {stallAt(save.stallLevel).maxQueueSize}명 · 재료 보관 {baseStorageKg * stallAt(save.stallLevel).storageMultiplier}kg</Note>
          <Note>필수 지출 {won(forecast.expenses.total)} · 생활비 {won(forecast.expenses.living)} · 유지비 {won(forecast.expenses.upkeep)}</Note>
          <Pressable accessibilityRole="button" accessibilityLabel="예상 영업 상세보기" onPress={() => select('forecast')} style={styles.forecast}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
              <Text style={styles.date}>예상 방문 {forecast.visitors}명 · 매출</Text>
              <Text style={styles.date}>{won(forecast.revenue)}</Text>
            </View>
            <Text style={styles.date}>예상 순이익 {won(forecast.profit)}  〉</Text>
          </Pressable>
          {shortage && <Note error>재료 부족 · {missing.join(', ')}</Note>}
          {forecast.profit < 0 && <Note error>오늘은 적자가 예상됩니다.</Note>}
          {forecast.expectedUnpaid > 0 && <Note error>폐업 위험 · 예상 부족액 {won(forecast.expectedUnpaid)}</Note>}
          <Note>완료 {completedDays(save)} / {totalOperatingDays}일 · 영업 {realDuration}</Note>
          {error && <Note error>{error}</Note>}
        </View>
      </ScrollView>
    </ImageBackground>
    <View style={{ flex: 1.1, padding: 9, gap: 6 }}>
      <ScrollView contentContainerStyle={styles.grid}>
        {menu.map(([key, label, image]) => {
          const disabled = key === 'yesterday' && !yesterday;
          return <Pressable key={key} accessibilityRole="button"
            accessibilityLabel={key === 'ingredients' ? '재료 주문 · 보유 재고' : key === 'recipes' ? '레시피 관리' : label} disabled={disabled}
            onPress={() => select(key)} style={({ pressed }) => [styles.tile, { opacity: disabled ? 0.55 : pressed ? 0.8 : 1 }]}>
            <Image source={image} resizeMode="contain" style={{ width: '23%', height: 36 }} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, loaded && { fontFamily: 'PrepBold' }]}>{label}</Text>
              {key === 'bundle' && <Text>등록 {getBundles(save.schedule).length}종</Text>}
              {key === 'ingredients' && <Text>반죽 {save.ingredients.batter}개</Text>}
              {key === 'yesterday' && yesterday && <Text>{won(yesterday.profit)}</Text>}
              {key === 'hours' && <Text>{opening}–{closing}</Text>}
            </View>
          </Pressable>;
        })}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {__DEV__ && <Button secondary onPress={() => select('manager')}>가게 관리</Button>}
        <View style={{ flex: 1 }}><Button disabled={busy} onPress={start}>영업 시작</Button></View>
      </View>
    </View>
    {panel === 'manager' && __DEV__ ? <StallManager save={save} close={close} /> : panel === 'ingredients' || panel === 'hours' || panel === 'prices' || panel === 'bundle' || panel === 'recipes' || panel === 'collection'
      ? details : panel && <Modal supportedOrientations={['landscape-left', 'landscape-right']} transparent animationType="fade" onRequestClose={close}>
      <SafeAreaView style={styles.overlay}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <View style={styles.between}>
            <Heading>{titles[panel]}</Heading>
            <Button compact secondary label="닫기" onPress={close}>×</Button>
          </View>
          <ScrollView style={styles.dialogScroll} contentContainerStyle={styles.dialogBody} keyboardShouldPersistTaps="handled">
            {panel === 'forecast' && fameEnabled && <>
              <Note>일반 방문 수요 · 규모 ×{growth.size} · 유명세 ×{growth.fame} · 적용 ×{Number(growth.multiplier.toFixed(3))}</Note>
              <Note>틀 {save.equipment.length}대 · 동시에 {slots}개 제조 · 최대 대기 {stallAt(save.stallLevel).maxQueueSize}명</Note>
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
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, flexDirection: 'row', backgroundColor: '#3b2023' },
  summary: { padding: 12, gap: 4, borderRadius: 12, backgroundColor: '#201528ea' },
  date: { color: colors.cream, fontSize: 14, fontWeight: '700' },
  shop: { color: colors.cream, fontSize: 21, fontWeight: '900' },
  cash: { color: colors.gold, fontWeight: '900', fontSize: 24 },
  forecast: { paddingVertical: 7, gap: 3, borderTopWidth: 1, borderColor: colors.line },
  grid: { flexDirection: 'row', flexWrap: 'wrap', flexGrow: 1, alignContent: 'stretch', justifyContent: 'space-between', rowGap: 5 },
  tile: { width: '49%', minHeight: 52, flexDirection: 'row', alignItems: 'center', padding: 5, gap: 5,
    backgroundColor: '#ffdfad', borderRadius: 9, borderWidth: 2, borderColor: '#ad6539' },
  label: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overlay: { flex: 1, backgroundColor: '#140e18bd', justifyContent: 'center', padding: 14 },
  dialog: { width: '100%', maxWidth: 850, maxHeight: '92%', alignSelf: 'center', borderWidth: 2,
    borderColor: '#a76337', backgroundColor: '#262135', borderRadius: 13, padding: 12, gap: 9 },
  dialogScroll: { flexGrow: 0, flexShrink: 1 },
  dialogBody: { gap: 8 },
});
