import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Paper, ink, red, tone } from '../components/Ledger';
import { art } from '../components/reportArt';
import { landscapeArt as prep } from '../components/landscapeArt';
import { totalOperatingDays } from '../engine/calendar';
import type { Save } from '../types/game';
import { promotionPercent, won } from '../components/ui';
import { balance } from '../config/balance';
import type { bundleChoicePreview } from '../engine/game';

type SetFigures = {
  choices: ReturnType<typeof bundleChoicePreview>;
  eligible: boolean;
  missing: string[];
  count: number; subtotal: number; price: number; cost: number;
};
export function BundleLedger({ save, figures, message, small }: {
  save: Save;
  figures: SetFigures | null; message: string; small: boolean;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const opening = Animated.timing(opacity, { toValue: 1, duration: 270, useNativeDriver: true });
    opening.start();
    return () => opening.stop();
  }, [opacity]);
  const { fontScale } = useWindowDimensions();
  const size = small ? 11 : 13;
  const numberSize = small ? 15 : 19;
  const cap = promotionPercent(balance.fish.mixedBundle.wordOfMouth.cap);
  const finalDay = save.day >= totalOperatingDays;
  const choice = figures?.choices.find(row => row.id === 'resident' && row.pieces === 3);
  const profit = figures ? figures.price - figures.cost : 0;
  const reduction = figures ? figures.subtotal - figures.price : 0;
  const rows = figures ? [
    ['최종 묶음 판매가', figures.price, prep.prep_icon_cash, ink],
    ['세트당 이익 (재료비 차감)', profit, art.profit_icon, tone(profit)],
    ['할인으로 줄어든 이익', -reduction, require('../../assets/pocha/preparation/popups/icon_price_tag.png'), reduction ? red : ink],
  ] as const : [];
  const label = (children: ReactNode, color = ink, fontSize = size) =>
    <Text adjustsFontSizeToFit numberOfLines={1} style={[ui.text, { color, fontSize }]}>{children}</Text>;
  const icon = (source: number) => <Image source={source} resizeMode="contain" style={{ width: size + 6, height: size + 6 }} />;
  const bars = <View style={{ flexDirection: 'row', gap: 1, alignItems: 'flex-end' }}>
    {[7, 11, 15].map(height => <View key={height} style={{ height, width: 5, backgroundColor: '#ffbf42', borderRadius: 2, borderWidth: 1, borderColor: '#995512' }} />)}
  </View>;
  const header = (benefits: boolean) => <View style={ui.header}>
    {benefits ? bars : icon(prep.prep_icon_cash)}
    {label(benefits ? '판매 혜택' : '판매 수익', 'white', size + 2)}
    <View style={{ flex: 1 }} />
    {benefits && label('3개 구매 예정 주민 기준', '#fff1ce', size - 2)}
  </View>;
  const probability = (value: number, after: boolean) => <View style={{ alignItems: 'center', gap: 1 }}>
    <View style={{ backgroundColor: after ? '#438130' : 'transparent', borderRadius: 8, paddingHorizontal: 7 }}>
      {label(after ? '할인 후' : '할인 전', after ? 'white' : '#714423', small ? 9 : 10)}
    </View>
    <View style={{ backgroundColor: after ? '#d6e990' : 'transparent', borderRadius: 16, paddingHorizontal: small ? 4 : 9 }}>
      {label((value * 100).toFixed(1) + '%', after ? '#235c15' : ink, numberSize)}
    </View>
  </View>;
  return <Animated.View style={{ flex: 1, opacity }}>
    <Paper kind="bundle_ledger" style={{ flex: 1, paddingHorizontal: small ? 13 : 19, paddingBottom: small ? 9 : 13 }}>
      <View style={ui.title}>{bars}{label('묶음 판매 손익 장부', ink, size + 3)}</View>
      <ScrollView contentContainerStyle={{ flexGrow: 1, minHeight: (small ? 96 : 113) * Math.max(1, fontScale) }}>
        <View style={{ flex: 1, flexDirection: 'row', gap: small ? 5 : 10 }}>
          <View style={[ui.column, { flex: 1.06 }]}>
            {header(true)}
            {choice && figures ? <>
              <View style={[ui.line, { flex: 1.35 }]}>
                <View style={ui.name}>{icon(prep.prep_icon_visitors)}{label('묶음 구매 확률')}</View>
                {probability(choice.base, false)}
                {label('➜', '#97501a', size + 4)}
                {probability(choice.current, true)}
              </View>
              <View style={ui.line}>
                <View style={ui.name}>{icon(art.visitors_icon)}{label('내일 신규 방문 수요')}</View>
                {label(finalDay ? '마지막 날' : figures.eligible ? '최대 +' + cap : '효과 없음',
                  figures.eligible && !finalDay ? '#236344' : ink, numberSize - 1)}
              </View>
              <View style={[ui.line, { flex: .65, backgroundColor: '#f7d69888' }]}>
                {label(message || (small ? '입소문은 실제 할인 판매에 따라 결정돼요.' : 'ⓘ  입소문 효과는 실제 할인 판매 실적에 따라 정해져요.'), message ? red : '#734426', small ? 9 : 10)}
                {figures.missing.length > 0 && <View style={{ backgroundColor: '#ffc38b', paddingHorizontal: 5, borderRadius: 5, flexShrink: 1 }}>
                  {label('재료 부족 · ' + figures.missing.join(', '), red, small ? 9 : 10)}
                </View>}
              </View>
            </> : <View style={ui.empty}>{label(message || '구성을 확인해 주세요', red)}</View>}
          </View>
          <View style={{ width: 1, backgroundColor: '#c48c55' }} />
          <View style={ui.column}>
            {header(false)}
            {rows.map(([name, amount, source, color], index) => <View key={name} style={[ui.line, index === 1 && ui.total]}>
              <View style={ui.name}>{icon(source)}{label(name)}</View>
              {label(won(amount || 0), color, numberSize)}
            </View>)}
            {!figures && <View style={ui.empty}>{label('—')}</View>}
          </View>
        </View>
      </ScrollView>
    </Paper>
  </Animated.View>;
}

const ui = StyleSheet.create({
  text: { fontFamily: 'PriceBold', includeFontPadding: false, flexShrink: 1 },
  title: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 8,
    paddingHorizontal: 28, paddingVertical: 2, borderWidth: 1, borderColor: '#b16b25', backgroundColor: '#ffe8bd', marginBottom: 3 },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#862c15', borderRadius: 10, paddingHorizontal: 10, gap: 5, paddingVertical: 1 },
  column: { flex: 1, gap: 2, borderRadius: 10, backgroundColor: '#fff1cf' },
  line: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 3,
    paddingHorizontal: 7, borderRadius: 8, backgroundColor: '#ffe6b8' },
  name: { flex: 1, flexDirection: 'row', gap: 4, alignItems: 'center' },
  total: { backgroundColor: '#ffdf76' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
