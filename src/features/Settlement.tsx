import { useState, type ReactNode } from 'react';
import { statLabels, type Stat } from '../config/balance';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { landscapeArt as art } from '../components/landscapeArt';
import { won } from '../components/ui';
import { fameEnabled } from '../config/fame';
import { winterDate } from '../engine/calendar';
import { rates } from '../engine/energy';
import { remarkText } from '../engine/ownerRemark';
import { Art } from '../components/ScaledArt';
import { StatIcon } from '../components/StatIcon';
import { Action, Label, Panel } from './RewardPanel';
import { useGame } from '../stores/game';
import type { Result, Save } from '../types/game';

const background = require('../../assets/pocha/reports/daily/bg_preparation.png');
const missed = require('../../assets/pocha/reports/daily/icon_daily_settlement_missed_customers.png');
const cooked = require('../../assets/pocha/food/bungeoppang/fish_cooked.png');
const burnt = require('../../assets/pocha/food/bungeoppang/fish_burnt.png');
const green = '#285A32', red = '#8E4834', brown = '#69401F', ink = '#573923';
const signed = (n: number) => (n > 0 ? '+' : '') + n;
const money = (n: number) => (n > 0 ? '+' : '') + won(n);
const tone = (n: number) => n > 0 ? green : n < 0 ? red : brown;

type Props = {
  save: Save; result: Result; busy: boolean; error: string | null;
  title(): void; proceed(): void; label: string;
};

export function Settlement({ save, result: r, busy, error, title, proceed, label }: Props) {
  const [showGrowth, setShowGrowth] = useState(false);
  const [rewardDismissed, setRewardDismissed] = useState(false);
  const titlePending = useGame(state => state.newTitles.length > 0);
  const window = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const w = Math.min(1100, window.width - inset.left - inset.right);
  const h = Math.min(window.height - inset.top - inset.bottom, w * 0.59);
  const small = w <= 700 || h <= 340;
  const x = w / (small ? 568 : 844), y = h / (small ? 320 : 390);
  const scale = Math.min(x, y);
  const size = (normal: number, compact: number) => (small ? compact : normal) * scale;
  type Frame = [number, number, number, number];
  function frame(normal: Frame, compact: Frame) {
    const [left, top, width, height] = small ? compact : normal;
    return { position: 'absolute' as const, left: left * x, top: top * y, width: width * x, height: height * y };
  }
  // Yoga can resolve percentage sizes against the padded content box.
  // Pin a padding-free layer to all four edges before sizing the image.
  const paper = (source = art.prep_forecast_ledger) =>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image accessible={false} source={source} resizeMode="stretch" style={s.paper} />
    </View>;
  const icon = (source: number, width: number) =>
    <Image accessible={false} source={source} resizeMode="contain" style={{ width, height: width }} />;
  const text = (value: string, fontSize: number, color = ink, right = false) =>
    <Text adjustsFontSizeToFit numberOfLines={1} allowFontScaling={false}
      style={{ fontFamily: 'MarketBold', fontSize, color, includeFontPadding: false,
        flexShrink: 1, textAlign: right ? 'right' : 'center', fontVariant: ['tabular-nums'] }}>{value}</Text>;

  // React Native Web does not shrink single-line amounts automatically.
  const amountSize = (value: string, preferred: number, width: number) =>
    Math.min(preferred, width / (value.length * 0.67 + 0.5));
  // The parchment stops above the snowy wooden base. Insets follow the
  // stretched artwork on each axis, independently of the font scale.
  const summaryInset = small ? 24 : 37;
  const summaryWidth = ((small ? 242 : 375) - 2 * summaryInset) * x;
  const cashText = won(r.cash);
  const cashWidth = summaryWidth - size(28,20) - 9 * size(14,11.5) - 8;
  const stacked = amountSize(cashText, size(24,17), cashWidth) < 11 * scale;
  const ledgerWidth = (small ? 138 : 205) * x;
  const profit = r.profit;
  const badge = profit > 0 ? ['흑자', '#E0E7C5', '#9CAA79'] as const
    : profit < 0 ? ['적자', '#F1D9CB', '#B77861'] as const : ['손익분기', '#EFDEC0', '#BC925F'] as const;
  const costs = r.ingredientCost + (r.expiredIngredientCost ?? 0);
  const rows: [string, number | undefined][] = [
    ['총매출', r.revenue], ['재료비 및 손실', -costs], ['영업이익', r.operatingProfit ?? r.revenue - costs],
    ['생활비', -r.living], ['가게 유지비', r.upkeep === undefined ? undefined : -r.upkeep],
  ];
  const fame = fameEnabled ? r.fame?.delta : undefined;
  if (r.expenses?.employeeWages) rows.push(['직원 급여', -r.expenses.employeeWages]);
  const cards: [number, string, string, string][] = [
    [cooked, '판매량', r.sold + '개', ink], [art.prep_icon_visitors, '구매 손님', r.buyers + '명', ink],
    [missed, '놓친 손님', r.lost + '명', red], [burnt, '폐기량', r.waste + '개', red],
    [art.prep_icon_fame, '유명세', fame === undefined ? '—' : signed(fame), tone(fame ?? 0)],
  ];
  const growth = (r.naturalGrowth ?? []).filter(roll => roll.success && roll.after > roll.before);
  const visibleGrowth = growth.slice(0, growth.length > 2 && small ? 1 : 2);
  const hiddenGrowth = growth.length - visibleGrowth.length;
  const advice = growth.length === 0 ? remarkText(save, r) : '';
  const statusInset = small ? 19 : 28;
  const adviceWidth = ((small ? 242 : 375) - 2 * statusInset) * x;
  const adviceUnits = advice.replace(/[ -~]/g, '').length + advice.replace(/[^ -~]/g, '').length * 0.5;
  const rewards: string[] = [];
  if (save.initialLimitAwards?.cooking === r.day && growth.some(roll => roll.stat === 'cooking' && roll.after === 20))
    rewards.push('제조 실력 20 달성 · 초기 배분 상한 +1');
  if (save.development?.granted && save.development.lastDay === r.day && save.development.available > 0)
    rewards.push('자기계발 기회 +1 획득');

  const energy = r.energy;
  const staminaAtClosing = r.naturalGrowth?.find(roll => roll.stat === 'stamina')?.before ?? save.currentStats.stamina;
  const capacity = rates(staminaAtClosing).max;
  const gaugeWidth = size(90,46);
  const gaugeHeight = size(8,6);
  const fill = energy ? gaugeWidth * Math.max(0, Math.min(1, energy.remaining / capacity)) : 0;
  const gaugeCaps: [number, number, number, number] = [720, 30, 12, 4];
  const growthEntry = (stat: Stat, gain: number, iconSize: number, caption: ReactNode) =>
    <View key={stat} style={s.row} accessibilityLabel={statLabels[stat] + ' ' + signed(gain)}>
      <View style={{ width: iconSize, height: iconSize }}>
        <StatIcon stat={stat} box={[0, 0, iconSize, iconSize]} scale={1} />
      </View>
      {caption}
    </View>;
  const hit = (height: number) => {
    const gap = Math.max(0, (44 - height * y) / 2);
    return { top: gap, bottom: gap };
  };
  return <View style={s.root}>
    <Image source={background} resizeMode="cover" style={s.fill} />
    <View pointerEvents="none" style={[s.fill, {
      backgroundImage: 'linear-gradient(180deg, rgba(20,21,36,0.24) 0%, rgba(20,21,36,0) 34%, rgba(34,27,37,0.2) 100%)',
    }]} />
    <View style={[s.center, { flex: 1, marginLeft: inset.left, marginRight: inset.right,
      marginTop: inset.top, marginBottom: inset.bottom }]}>
      <View style={{ width: w, height: h }}>
        <View style={[frame([247,6,350,43], [154,5,260,33]), s.center]}>
          {paper(art.prep_header)}
          {text(winterDate(r.day) + ' 장사 마감', size(20,15), '#FFF4DF')}
        </View>
        <Pressable accessibilityRole="button" onPress={title} hitSlop={hit(small ? 33 : 35)}
          style={[frame([17,10,79,35], [12,5,64,33]), s.center]}>
          {({ pressed }) => <>{paper(pressed ? art.prep_menu_button_pressed : art.prep_menu_button_default)}
            {text('타이틀', size(12.5,11))}</>}
        </Pressable>
        <View style={[frame([18,55,375,142], [12,43,242,119]), { paddingHorizontal: summaryInset * x,
          paddingTop: (small ? 13 : 16) * y, paddingBottom: (small ? 19 : 23) * y }]}>
          {paper()}
          <View style={s.row}>
            {text('오늘의 순이익', size(16,13))}
            <View style={{ backgroundColor: badge[1], borderColor: badge[2], borderWidth: 1, borderRadius: 6,
              paddingHorizontal: 7 * scale, paddingVertical: 2 * scale }}>
              {text(badge[0], size(12,10.5), tone(profit))}
            </View>
          </View>
          <View style={[s.center, { flex: 1 }]}>{text(money(profit), amountSize(money(profit), size(35,26), summaryWidth), tone(profit))}</View>
          <View style={[s.row, s.rule, { height: size(35,30) }]}>
            {icon(art.prep_icon_cash, size(28,20))}
            {!stacked && text('마감 후 보유 자금', size(14,11.5))}
            <View style={s.amount}>
              {stacked && text('마감 후 보유 자금', size(12,10))}
              {text(cashText, amountSize(cashText, stacked ? size(18,14) : size(24,17),
                stacked ? (small ? 174 : 275) * x : cashWidth), brown, true)}
            </View>
          </View>
        </View>
        <View style={[frame([18,201,375,56], [12,167,242,49]), { paddingHorizontal: statusInset * x,
          paddingTop: (small ? 4 : 5) * y, paddingBottom: (small ? 8 : 10) * y }]}>
          {paper()}
          <View style={[s.row, { flex: 1 }]}>
            {text(energy?.status ?? '영업 마감', size(13,10.5), energy?.status === '정상 마감' ? green : ink)}
            {energy && <View style={s.row}>
              {text('체력', size(12.5,10))}
              <View style={{ width: gaugeWidth, height: gaugeHeight }}>
                <Art source={art.prep_survival_gauge_empty} box={[0, 0, gaugeWidth, gaugeHeight]} scale={1} caps={gaugeCaps} />
                {fill > 0 && <Art source={art.prep_survival_gauge_filled} box={[0, 0, fill, gaugeHeight]} scale={1} caps={gaugeCaps} />}
              </View>
              {text(energy.remaining.toFixed(1) + ' / ' + capacity, size(12.5,10))}
            </View>}
          </View>
          <View style={[s.row, s.rule, { flex: 1, justifyContent: 'flex-start', gap: size(10,5) }]}>
            {growth.length === 0 ? text(advice, Math.min(size(12,10.5), adviceWidth / Math.max(1, adviceUnits))) : <>
              {text('오늘의 성장', size(12.5,10))}
              {visibleGrowth.map(roll =>
                growthEntry(roll.stat, roll.after - roll.before, size(17,13),
                  text(statLabels[roll.stat] + ' ' + signed(roll.after - roll.before), size(12.5,10), green)))}
              {hiddenGrowth > 0 && <Pressable accessibilityRole="button" onPress={() => setShowGrowth(true)}
                hitSlop={{ top: 8, bottom: 8 }} style={({ pressed }) => ({ marginLeft: 'auto', opacity: pressed ? 0.65 : 1 })}>
                {text('외 ' + hiddenGrowth + '종 ›', size(12.5,10), brown)}
              </Pressable>}
            </>}
          </View>
        </View>
        <View style={[frame([402,55,425,202], [262,43,294,173]), { paddingHorizontal: (small ? 29 : 41) * x,
          paddingTop: (small ? 14 : 17) * y, paddingBottom: (small ? 27 : 32) * y }]}>
          {paper()}
          <View style={[s.row, { justifyContent: 'flex-start', height: size(25,22) }]}>
            {icon(art.prep_icon_yesterday, size(24,20))}{text('오늘의 장부', size(17,14))}
          </View>
          {rows.map(([name, value], i) => <View key={name} style={[s.row, { flex: 1 }, (i === 0 || i === 2) && s.rule]}>
            {text(name, size(14.5,11.5))}
            {text(value === undefined ? '—' : won(value || 0), amountSize(won(value || 0), size(15,12.5), ledgerWidth), (value ?? 0) < 0 ? red : ink, true)}
          </View>)}
          <View style={[s.rule, { paddingTop: 5 * scale }]}>
            <View style={[s.row, { height: size(27,23), paddingHorizontal: 9 * scale }]}>
              {paper(art.prep_profit_strip)}
              {text('순이익', size(15.5,13), tone(profit))}
              {text(money(profit), amountSize(money(profit), size(18,15), ledgerWidth), tone(profit), true)}
            </View>
          </View>
        </View>
        {cards.map(([image, name, value, color], i) =>
          <View key={name} style={[frame([18+i*163,263,157,60], [12+i*110,222,104,42]),
            { flexDirection: 'row', alignItems: 'center', paddingHorizontal: (small ? 8 : 13) * x, paddingTop: (small ? 12 : 17) * y,
              paddingBottom: (small ? 4 : 6) * y, gap: size(8,5) }]}>
            {paper(art.prep_date_frame)}
            {icon(image, size(image === missed ? 35 : 32,23))}
            <View style={{ flex: 1, alignItems: 'flex-start' }}>
              {text(name, size(12.5,10))}{text(value, size(18,13), color)}
            </View>
          </View>)}
        <Pressable accessibilityRole="button" disabled={busy} onPress={proceed} hitSlop={hit(small ? 44 : 48)}
          style={[frame([291,332,262,48], [188,269,192,44]), s.center, { paddingHorizontal: 15 * scale }]}>
          {({ pressed }) => <>{paper(busy ? art.prep_start_button_disabled : pressed ? art.prep_start_button_pressed : art.prep_start_button)}
            {text(label, size(18,15.5), '#FFF4D9')}</>}
        </Pressable>
        {error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      </View>
    </View>
    {showGrowth && <Panel title="오늘의 성장" width={392} height={113 + growth.length * 24}
      dismiss={() => setShowGrowth(false)} close>
      {scale => <View style={{ alignItems: 'center', paddingTop: 8 * scale, gap: 4 * scale }}>
        {growth.map(roll => growthEntry(roll.stat, roll.after - roll.before, 20 * scale,
          <Label color={green}>{statLabels[roll.stat]} {signed(roll.after - roll.before)}</Label>))}
        <Action height={32} style={{ width: 140 * scale }} onPress={() => setShowGrowth(false)}>확인</Action>
      </View>}
    </Panel>}
    {!titlePending && !rewardDismissed && rewards.length > 0 && <Panel title="특별 보상" width={392}
      height={130 + rewards.length * 22} dismiss={() => setRewardDismissed(true)}>
      {scale => <View accessibilityRole="alert" style={{ alignItems: 'center', paddingTop: 10 * scale, gap: 6 * scale }}>
        {rewards.map(reward => <Label key={reward} color={green}>{reward}</Label>)}
        <Action height={34} style={{ width: 140 * scale }} onPress={() => setRewardDismissed(true)}>확인</Action>
      </View>}
    </Panel>}
  </View>;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#141524' },
  paper: { width: '100%', height: '100%' },
  fill: { position: 'absolute', width: '100%', height: '100%', top: 0, left: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  rule: { borderTopWidth: 0.65, borderColor: '#BD8B56' },
  amount: { flex: 1, alignItems: 'flex-end' },
  error: { position: 'absolute', bottom: 8, left: '2%', width: '29%', color: 'white', backgroundColor: '#702f23', fontSize: 12 },
});
