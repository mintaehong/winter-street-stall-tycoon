import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Art, rect, type Rect } from '../components/ScaledArt';
import { StatIcon } from '../components/StatIcon';
import { landscapeArt as art } from '../components/landscapeArt';
import { won } from '../components/ui';
import { abilityMetrics, effectSummaries } from './abilityEffects';
import { defaultInitialLimits, growthCaps, statLabels, type Stat } from '../config/balance';
import { naturalGrowth as rule } from '../config/naturalGrowth';
import type { Save } from '../types/game';

const order: Stat[] = ['looks', 'capital', 'luck', 'personality', 'cooking', 'stamina'];
const [start, short, medium, long] = rule.looksHours;
const [[few, satisfied], [many, happy]] = rule.service;
const customerCondition = (count: number, score: number) => '구매 손님 ' + count + '명 · 평균 만족도 ' + score + ' 이상';
const normalClosing = [
  '판매 실적이 있는 정상 영업일에만 적용됩니다.',
  '휴무 및 강제 마감 시 성장하지 않습니다.',
];
const conditions: Record<Stat, { heading: string; rows: string[]; description?: string; notice?: string[] }> = {
  looks: {
    heading: '영업시간',
    description: '적절한 영업시간과 충분한 휴식을 통해 외모를 관리할 수 있습니다.',
    rows: [start + '~' + short + '시간 영업', short + '시간 초과 ~ ' + medium + '시간', medium + '시간 초과 ~ ' + long + '시간'],
    notice: normalClosing,
  },
  capital: { heading: '순이익', rows: [...rule.profit].reverse().map(profit => '영업 순이익 ' + won(profit) + ' 이상') },
  luck: { heading: '이벤트', rows: ['당일 신규 랜덤 이벤트 발생'] },
  personality: { heading: '고객 및 만족도', rows: ['보통 조건 + 신규 단골', customerCondition(many, happy), customerCondition(few, satisfied)] },
  cooking: {
    heading: '제조 성공',
    rows: [...rule.production].reverse().map(count => '직접 제조 성공 ' + count + '개 이상'),
    notice: ['직접 제조 성공률 ' + rule.successRate * 100 + '% 이상이어야 적용됩니다.'],
  },
  stamina: { heading: '영업시간', rows: [...rule.staminaHours].reverse().map(hours => hours + '시간 이상 영업'), notice: normalClosing },
};

const ink = '#4c2d1b';
const muted = '#65462e';
const light = '#fff4da';
const frameCaps: [number, number, number, number] = [900, 396, 61, 20];
const cardCaps: [number, number, number, number] = [492, 90, 32, 10.5];
const gaugeCaps: [number, number, number, number] = [720, 30, 12, 4];
const levels = ['높음', '보통', '낮음'];
const signed = (value: number) => (value < 0 ? '' : '+') + value;

function Gauge({ box, scale, ratio, brown }: { box: Rect; scale: number; ratio: number; brown?: boolean }) {
  const [x, y, width, height] = box;
  return <>
    <Art source={art.prep_survival_gauge_empty} box={box} scale={scale} caps={gaugeCaps} />
    {ratio > 0 && <Art source={art.prep_survival_gauge_filled} box={[x, y, width * ratio, height]}
      scale={scale} caps={gaugeCaps} tintColor={brown ? '#a9723f' : undefined} />}
  </>;
}

function Caption({ box, scale, size, color = ink, align = 'left', lines = 1, children }: {
  box: Rect; scale: number; size: number; color?: string; align?: 'center' | 'left' | 'right'; lines?: number; children: string;
}) {
  return <View style={[rect(box, scale), styles.middle]}>
    <Text numberOfLines={lines} adjustsFontSizeToFit allowFontScaling={false}
      style={{ fontFamily: 'MarketBold', color, fontSize: size * scale, textAlign: align }}>{children}</Text>
  </View>;
}

function Close({ x, y, scale, close }: { x: number; y: number; scale: number; close: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={close}
    hitSlop={8 * scale} style={rect([x, y, 28, 28], scale)}>
    <Art source={art.prep_start_button} box={[0, 0, 28, 28]} scale={scale} caps={[492, 186, 38, 9]} />
    <Caption box={[0, 0, 28, 27]} scale={scale} size={24} color={light} align="center">×</Caption>
  </Pressable>;
}

function StatCard({ stat, save, index, scale, open }: {
  stat: Stat; save: Save; index: number; scale: number; open: () => void;
}) {
  const initial = (save.career?.initialStats ?? save.character.stats)[stat];
  const current = save.currentStats[stat];
  const cap = growthCaps[stat];
  const maxed = current >= cap;
  const limit = (save.initialLimits ?? defaultInitialLimits)[stat];
  const expanded = limit > defaultInitialLimits[stat];
  const natural = save.growthCounts?.[stat] ?? 0;
  const selfDevelopment = save.development?.records.filter(record => record.stat === stat).length ?? 0;
  return <View style={rect([68 + index % 3 * 239, 63 + Math.floor(index / 3) * 153, 230, 145], scale)}>
    <Art source={art.prep_menu_button_default} box={[0, 0, 230, 145]} scale={scale} caps={cardCaps} />
    {maxed && <View pointerEvents="none" style={[rect([5, 5, 220, 135], scale), {
      borderWidth: 1.2 * scale, borderRadius: 8 * scale, borderColor: '#ca942e',
    }]} />}
    <StatIcon stat={stat} box={[13, 6, 30, 29]} scale={scale} />
    <Caption box={[47, 7, 106, 26]} scale={scale} size={16.6}>{statLabels[stat]}</Caption>
    {maxed && <View style={[rect([160, 11, 57, 18], scale), styles.badge]}>
      <Caption box={[0, 0, 57, 18]} scale={scale} size={11.1} align="center">{cap + ' 달성'}</Caption>
    </View>}
    <View style={[rect([14, 29, 141, 34], scale), styles.baseline]}>
      <Text allowFontScaling={false} style={[styles.value, { fontSize: 30 * scale, color: maxed ? '#7d4a22' : ink }]}>
        {current}<Text style={{ fontSize: 13.5 * scale, color: '#8a6a4b' }}>{' / ' + cap}</Text>
      </Text>
    </View>
    <Caption box={[148, 31, 68, 15]} scale={scale} size={10.6} color={muted} align="right">전체 성장</Caption>
    <Caption box={[148, 44, 68, 19]} scale={scale} size={16} color="#52713b" align="right">{signed(current - initial)}</Caption>
    <Gauge box={[14, 64, 202, 8]} scale={scale} ratio={Math.max(0, Math.min(1, current / cap))} brown={!maxed} />
    <Caption box={[14, 74, 202, 19]} scale={scale} size={11.9} color={muted}>
      {'초기 ' + initial + '  ·  자연 ' + signed(natural) + '  ·  자기계발 ' + signed(selfDevelopment)}
    </Caption>
    <View style={[rect([14, 94, 202, 0.67], scale), styles.divider]} />
    <Caption box={[14, 96, 139, 18]} scale={scale} size={12.3} color={muted}>다음 회차 배분 상한</Caption>
    {expanded ? <View style={[rect([155, 97, 62, 16], scale), styles.badge]}>
      <Caption box={[0, 0, 62, 16]} scale={scale} size={11.7} align="center">{limit + ' · 확장'}</Caption>
    </View> : <Caption box={[155, 96, 61, 18]} scale={scale} size={14} align="right">{String(limit)}</Caption>}
    <Pressable accessibilityRole="button" accessibilityLabel={statLabels[stat] + ' 효과 및 성장 조건'} onPress={open}
      hitSlop={{ top: 2 * scale, bottom: 3 * scale, left: 4 * scale, right: 4 * scale }}
      style={({ pressed }) => [rect([13, 117, 204, 22], scale), styles.condition, { opacity: pressed ? 0.8 : 1 }]}>
      <Caption box={[0, 0, 204, 22]} scale={scale} size={12.7} align="center">효과 및 성장 조건  ›</Caption>
    </Pressable>
  </View>;
}

function GrowthConditions({ stat, save, scale, close }: { stat: Stat; save: Save; scale: number; close: () => void }) {
  const { heading, rows, description, notice } = conditions[stat];
  const metrics = abilityMetrics(save, stat).map(({ label, value }) => label + ' ' + value);
  const metricLines = [metrics.slice(0, 2).join(' · '), metrics.slice(2).join(' · ')].filter(Boolean);
  return <>
    <View style={[rect([121, 29, 602, 342], scale), styles.shadow]} />
    <Art source={art.prep_forecast_ledger} box={[121, 16, 602, 356]} scale={scale} caps={frameCaps} />
    <Art source={art.prep_header} box={[203, 28, 438, 43]} scale={scale} caps={[642, 114, 30, 10]} />
    <Art source={art.prep_menu_button_default} box={[214, 34, 34, 31]} scale={scale} caps={cardCaps} />
    <StatIcon stat={stat} box={[216, 35, 30, 29]} scale={scale} />
    <Caption box={[251, 28, 378, 43]} scale={scale} size={20} color={light} align="center">{statLabels[stat] + ' · 효과 및 성장 조건'}</Caption>
    <Close x={680} y={30} scale={scale} close={close} />
    <View style={[rect([143, 76, 558, 49], scale), styles.notice]} />
    <View style={[rect([446, 82, 0.67, 37], scale), styles.divider]} />
    <Caption box={[155, 79, 280, 16]} scale={scale} size={11.5} color={muted}>능력치 효과</Caption>
    <Caption box={[155, 94, 280, 25]} scale={scale} size={13.2} lines={2}>{effectSummaries[stat]}</Caption>
    <Caption box={[459, 79, 229, 16]} scale={scale} size={11.5} color={muted}>현재 적용 효과</Caption>
    {metricLines.map((line, index) =>
      <Caption key={line} box={[459, metricLines.length === 1 ? 94 : 93 + index * 13, 229, metricLines.length === 1 ? 25 : 14]}
        scale={scale} size={metricLines.length === 1 ? 14 : 11.8} color="#52713b" align="right">{line}</Caption>
    )}
    {description && <Caption box={[145, 126, 550, 21]} scale={scale} size={12.5} color={muted}>{description}</Caption>}
    <Art source={art.prep_menu_button_default} box={[143, 149, 558, 93]} scale={scale} caps={cardCaps} />
    <Caption box={[159, 150, 310, 20]} scale={scale} size={11.5} color={muted}>{heading}</Caption>
    <Caption box={[620, 150, 65, 20]} scale={scale} size={11.5} color={muted} align="right">성장 가능성</Caption>
    <View style={[rect([158, 169, 528, 0.67], scale), styles.divider]} />
    {rows.map((condition, index) => {
      const y = rows.length === 1 ? 201 : 177 + index * 24;
      return <View key={condition} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Caption box={[159, y - 8, 310, 24]} scale={scale} size={14.2} lines={2}>{condition}</Caption>
        <Gauge box={[482, y, 140, 8]} scale={scale} ratio={(3 - index) / 3} />
        <Caption box={[628, y - 8, 56, 24]} scale={scale} size={14} align="right">{levels[index]!}</Caption>
        {index < rows.length - 1 && <View style={[rect([158, y + 17, 528, 0.67], scale), styles.divider]} />}
      </View>;
    })}
    {notice && <View style={[rect([143, 247, 558, 41], scale), styles.notice]}>
      <Art source={art.prep_icon_warning} box={[11, 6, 28, 28]} scale={scale} />
      <Caption box={[48, notice.length === 1 ? 10 : 1, 494, 20]} scale={scale} size={13.1}>{notice[0]!}</Caption>
      {notice[1] && <Caption box={[48, 18, 494, 20]} scale={scale} size={12.8} color="#a05235">{notice[1]}</Caption>}
    </View>}
    <Caption box={[145, 290, 554, 18]} scale={scale} size={12.6} color={muted}>현재 능력치가 높을수록 자연 성장 확률이 감소합니다.</Caption>
    <Caption box={[145, 306, 554, 16]} scale={scale} size={11.5} color={muted}>성장 가능성은 상대적인 수준이며 실제 확률(%)을 뜻하지 않습니다.</Caption>
    <Pressable accessibilityRole="button" onPress={close} hitSlop={{ top: 3, bottom: 6, left: 6, right: 6 }}
      style={rect([294, 329, 256, 30], scale)}>
      <Art source={art.prep_start_button} box={[0, 0, 256, 30]} scale={scale} caps={[492, 186, 38, 10]} />
      <Caption box={[0, 0, 256, 30]} scale={scale} size={16} color={light} align="center">확인</Caption>
    </Pressable>
  </>;
}

export function StatDetails({ save, close }: { save: Save; close: () => void }) {
  const [selected, select] = useState<Stat>();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const scale = Math.min((width - inset.left - inset.right) / 844, (height - inset.top - inset.bottom) / 390);
  const closeConditions = () => select(undefined);
  return <Modal transparent supportedOrientations={['landscape-left', 'landscape-right']} onRequestClose={selected ? closeConditions : close} animationType="fade">
    <View style={[styles.backdrop, { paddingTop: inset.top, paddingBottom: inset.bottom, paddingLeft: inset.left, paddingRight: inset.right }]}>
      <View style={{ width: 844 * scale, height: 390 * scale }} accessibilityViewIsModal>
        <View pointerEvents={selected ? 'none' : 'auto'} accessibilityElementsHidden={!!selected}
          importantForAccessibility={selected ? 'no-hide-descendants' : 'auto'} aria-hidden={!!selected} style={StyleSheet.absoluteFill}>
          <View style={[rect([48, 15, 748, 367], scale), styles.shadow]} />
          <Art source={art.prep_forecast_ledger} box={[47, 9, 750, 371]} scale={scale} caps={frameCaps} />
          <Art source={art.prep_header} box={[271, 19, 302, 35]} scale={scale} caps={[642, 114, 30, 9]} />
          <Caption box={[271, 19, 302, 35]} scale={scale} size={23} color={light} align="center">능력치 상세</Caption>
          <Close x={751} y={24} scale={scale} close={close} />
          {order.map((stat, index) => <StatCard key={stat} stat={stat} save={save} index={index} scale={scale} open={() => select(stat)} />)}
        </View>
        {!!selected && <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
          <View style={styles.shade} />
          <GrowthConditions stat={selected} save={save} scale={scale} close={closeConditions} />
        </View>}
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1a121c89' },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: '#19121583' },
  shadow: { borderRadius: 13, backgroundColor: '#120a08', boxShadow: '0 3px 7px #120a08d2' },
  middle: { justifyContent: 'center' },
  baseline: { justifyContent: 'flex-end' },
  value: { fontFamily: 'MarketBold' },
  divider: { backgroundColor: '#c29a69' },
  badge: { borderWidth: StyleSheet.hairlineWidth, borderColor: '#bd8b38', backgroundColor: '#f5d18a', borderRadius: 4 },
  condition: { borderWidth: StyleSheet.hairlineWidth, borderColor: '#a87541', backgroundColor: '#e2bd81', borderRadius: 5, boxShadow: '0 2px #8a5b35' },
  notice: { borderWidth: StyleSheet.hairlineWidth, borderColor: '#bd945d', backgroundColor: '#ecd0a3', borderRadius: 7 },
});
