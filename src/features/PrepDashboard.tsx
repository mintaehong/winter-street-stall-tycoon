import { StallManager } from './StallManager';
import { Records } from './Report';
import { completedDays, durationLabel, totalOperatingDays, winterDate } from '../engine/calendar';
import type { ReactNode } from 'react';
import { useAssets } from 'expo-asset';
import { useFonts } from 'expo-font';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, colors, Heading, Note, time, won } from '../components/ui';
import { currentWeather, getBundles, shiftDuration, type forecastShift } from '../engine/game';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { recipeState } from '../engine/progression';
import { recipes } from '../config/progression';
import { contentHeight, contentLayers, designWidth, footerHeight, footerLayers, prepArt, prepTargets,
  type PrepAsset, type PrepLayer, type PrepValue, type Rect } from './prepLayout';

const titles = {
  yesterday: '어제의 장사', prices: '판매 가격', bundle: '묶음 판매',
  hours: '영업시간', forecast: '오늘의 예상 영업', menu: '설정',
};
export type PrepPanel = keyof typeof titles | 'ingredients' | 'recipes' | 'collection';

const fonts = { PrepBold: require('../../assets/pocha/ui003/fonts/NanumSquareRoundB.ttf') };
const artwork = Object.values(prepArt);
const weatherIcons = {
  clear: 'icon_weather_clear', lightSnow: 'icon_weather_light_snow', blizzard: 'icon_weather_blizzard',
} as const satisfies Record<NonNullable<Save['weather']>, PrepAsset>;

const contentTargets = [
  ['menu', titles.menu, prepTargets.settings],
  ['yesterday', titles.yesterday, prepTargets.yesterday_detail],
  ['ingredients', '재료 주문 · 보유 재고', prepTargets.ingredients],
  ['prices', titles.prices, prepTargets.price],
  ['bundle', titles.bundle, prepTargets.bundle],
  ['hours', titles.hours, prepTargets.hours],
  ['forecast', '예상 영업 상세보기', prepTargets.forecast_detail],
] as const;

function position([x, y, width, height]: Rect, scale: number) {
  return { left: x * scale, top: y * scale, width: width * scale, height: height * scale };
}

export function PrepDashboard({ save, forecast, panel, select, close, onTitle, details }:
  { save: Save; forecast: ReturnType<typeof forecastShift>; panel: PrepPanel | null; select: (panel: PrepPanel) => void;
    close: () => void; onTitle: () => void; details: ReactNode }) {
  const { busy, start, error } = useGame();
  const { width } = useWindowDimensions();
  const [assets, assetError] = useAssets(artwork);
  const [fontsLoaded, fontError] = useFonts(fonts);
  const scale = Math.min(width, designWidth) / designWidth;
  const yesterday = save.history.at(-1);
  const realDuration = durationLabel(shiftDuration(save.schedule));
  const opening = time(save.schedule.open * 60);
  const closing = time(save.schedule.close * 60);
  const { active } = recipeState(save);
  const demand = active.reduce((sum, id) => sum + (forecast.demandByFlavor[id] ?? 0), 0);
  const shortage = forecast.sold < demand;
  const missing = [
    demand > save.ingredients.batter ? '반죽' : '',
    ...active.map(id => (forecast.demandByFlavor[id] ?? 0) > (save.ingredients[id] ?? 0) ? recipes[id].ingredient : ''),
  ].filter(Boolean);
  const affected = missing.length > 1 ? missing[0] + ' 외 ' + (missing.length - 1) + '종' : missing[0] ?? '재료';
  const states = { firstDay: !yesterday, history: !!yesterday, shortage };
  const values: Record<PrepValue, string> = {
    shop: save.character.shop,
    date: winterDate(save.day),
    cash: won(save.cash),
    weather: currentWeather(save).label,
    yesterdayRevenue: won(yesterday?.revenue ?? 0),
    yesterdayProfit: won(yesterday?.profit ?? 0),
    yesterdaySold: (yesterday?.sold ?? 0) + '개',
    leftoverLabel: yesterday?.wasteBreakdown ? '남은 완성품' : '폐기 및 실패',
    leftovers: (yesterday?.wasteBreakdown?.unsold ?? yesterday?.waste ?? 0) + '개',
    makeable: active.map(id => recipes[id].short + ' ' + Math.min(save.ingredients.batter, save.ingredients[id] ?? 0) + '개').join(' · '),
    cardWarning: missing.length > 1 ? '재료 부족 ' + missing.length + '종' : '재료 부족',
    bundles: '등록 ' + getBundles(save.schedule).length + '종',
    opening: opening + ' ~ ' + closing,
    forecastVisitors: forecast.visitors + '명',
    forecastSold: forecast.sold + '개',
    forecastRevenue: won(forecast.revenue),
    forecastProfit: won(forecast.profit),
    shortage: shortage ? affected + ' 부족 · 예상 수요의 ' + Math.round(forecast.sold / demand * 100) + '% 제조 가능'
      : '재료가 충분합니다',
    footerOpening: opening + '~' + closing,
  };

  const menuHeight = 48;
  function draw(layer: PrepLayer, index: number, shiftForecast = false) {
    if (layer.when && !states[layer.when]) return null;
    if ('asset' in layer) {
      const asset = layer.weatherIcon ? weatherIcons[save.weather ?? 'clear'] : layer.asset;
      const [x, y, w, h] = layer.rect;
      return <Image key={index} source={prepArt[asset]} resizeMode="stretch" fadeDuration={0} accessible={false}
        style={[styles.absolute, position([x, y + (shiftForecast && y >= 600 ? menuHeight : 0), w, h], scale)]} />;
    }
    const w = layer.width ?? (layer.align === 'start' ? designWidth - layer.x : layer.align === 'end' ? layer.x : 200);
    const x = layer.align === 'start' ? layer.x : layer.x - w / (layer.align === 'middle' ? 2 : 1);
    const color = layer.value === 'shortage' && !shortage ? '#4E733E'
      : layer.value === 'yesterdayProfit' && (yesterday?.profit ?? 0) < 0 ? '#B92D1D' : layer.color;
    return <Text key={index} numberOfLines={1} adjustsFontSizeToFit={layer.width !== undefined}
      minimumFontScale={0.73} accessibilityRole={layer.heading ? 'header' : undefined}
      accessibilityLabel={layer.heading ? '영업 준비' : layer.value === 'weather' ? '오늘 날씨 · ' + values.weather : undefined}
      style={[styles.absolute, styles.caption, {
        left: x * scale, top: (layer.y - layer.size * 0.83 + (shiftForecast && layer.y >= 600 ? menuHeight : 0)) * scale, width: w * scale,
        color, fontSize: layer.size * scale, lineHeight: layer.size * 1.18 * scale,
        textAlign: layer.align === 'middle' ? 'center' : layer.align === 'end' ? 'right' : 'left',
      }]}>{layer.value ? values[layer.value] : layer.label}</Text>;
  }

  if ((!assets && !assetError) || (!fontsLoaded && !fontError)) return <SafeAreaView style={styles.safe} />;
  const [startX, startY, startWidth, startHeight] = prepTargets.start;
  return <SafeAreaView style={styles.safe}>
    <View style={[styles.dashboard, { width: designWidth * scale }]}>
      <Image source={prepArt.prep_background} style={styles.background} resizeMode="cover" fadeDuration={0} accessible={false} />
      <ScrollView style={styles.scroll}>
        <View style={{ height: (contentHeight + menuHeight) * scale }}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {contentLayers.map((layer, index) => draw(layer, index, true))}
            {yesterday && <View style={[styles.divider, position([207, 220, 1, 43], scale)]} />}
            <View style={[styles.divider, position([172, 642 + menuHeight, 1, 49], scale)]} />
          </View>
          {contentTargets.map(([target, label, rect]) => <Pressable key={target} accessibilityRole="button" accessibilityLabel={label}
            disabled={target === 'yesterday' && !yesterday} onPress={() => select(target)}
            style={({ pressed }) => [styles.absolute,
              position(target === 'forecast' ? [rect[0], rect[1] + menuHeight, rect[2], rect[3]] : rect, scale),
              pressed && styles.pressed]} />)}
          <View style={[styles.absolute, styles.progressionRow, position([9, 603, 372, 44], scale)]}>
            <Pressable accessibilityRole="button" onPress={() => select('recipes')} style={styles.progressionButton}>
              <Text style={styles.progressionText}>레시피 관리</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => select('collection')} style={styles.progressionButton}>
              <Text style={styles.progressionText}>칭호 도감</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
      <View style={styles.expenses}>
        <Note>필수 지출 {won(forecast.expenses.total)} · 생활비 {won(forecast.expenses.living)} · 유지비 {won(forecast.expenses.upkeep)}</Note>
        {forecast.profit < 0 && <Note error>오늘은 적자가 예상됩니다.</Note>}
        {forecast.expectedUnpaid > 0 && <Note error>폐업 위험 · 예상 부족액 {won(forecast.expectedUnpaid)}</Note>}
      </View>
      <Text style={{ color: colors.cream, textAlign: 'center', padding: 4 }}>
        완료 {completedDays(save)} / {totalOperatingDays}일 · 예상 영업 {realDuration}
      </Text>
      <View style={{ height: footerHeight * scale }}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>{footerLayers.map((layer, index) => draw(layer, index))}</View>
        <Pressable accessibilityRole="button" accessibilityLabel="영업 시작" disabled={busy} onPress={start}
          style={({ pressed }) => [styles.absolute, position([startX, startY - contentHeight, startWidth, startHeight], scale),
            pressed && styles.pressed, busy && styles.disabled]} />
      </View>
      {error && <View style={styles.error}><Note error>{error}</Note></View>}
    </View>
    {panel === 'ingredients' || panel === 'hours' || panel === 'prices' || panel === 'bundle' || panel === 'recipes' || panel === 'collection'
      ? details : panel && <Modal transparent animationType="fade" onRequestClose={close}>
      <SafeAreaView style={styles.overlay}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <View style={styles.between}>
            <Heading>{titles[panel]}</Heading>
            <Button compact secondary label="닫기" onPress={close}>×</Button>
          </View>
          <ScrollView style={styles.dialogScroll} contentContainerStyle={styles.dialogBody} keyboardShouldPersistTaps="handled">
            {panel === 'menu' ? <><Button secondary onPress={onTitle}>타이틀</Button>
              {__DEV__ && <StallManager save={save} />}
              <Records save={save} /></> : details}
            {error && <Note error>{error}</Note>}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#211925', alignItems: 'center' },
  dashboard: { flex: 1, overflow: 'hidden', backgroundColor: '#2a1a25' },
  scroll: { flex: 1, minHeight: 0 },
  expenses: { alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4 },
  absolute: { position: 'absolute' },
  background: { position: 'absolute', width: '100%', height: '100%' },
  caption: { fontFamily: 'PrepBold', includeFontPadding: false },
  divider: { position: 'absolute', backgroundColor: '#C48B58' },
  pressed: { borderRadius: 7, backgroundColor: '#2b160f1a' },
  disabled: { borderRadius: 7, backgroundColor: '#2b160f80' },
  error: { position: 'absolute', left: 8, right: 8, bottom: 6, backgroundColor: '#262135', borderRadius: 6, padding: 4 },
  progressionRow: { flexDirection: 'row', gap: 6 },
  progressionButton: { flex: 1, minHeight: 44, borderRadius: 8, borderWidth: 2, borderColor: '#955b33',
    backgroundColor: '#ffdda4', justifyContent: 'center', alignItems: 'center' },
  progressionText: { color: '#4a2415', fontFamily: 'PrepBold', fontSize: 15 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overlay: { flex: 1, backgroundColor: '#140e18bd', justifyContent: 'center', padding: 14 },
  dialog: { width: '100%', maxWidth: 460, maxHeight: '92%', alignSelf: 'center', borderWidth: 2,
    borderColor: '#a76337', backgroundColor: '#262135', borderRadius: 13, padding: 12, gap: 9 },
  dialogScroll: { flexGrow: 0, flexShrink: 1 },
  dialogBody: { gap: 8 },
});
