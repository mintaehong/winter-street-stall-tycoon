import { Image } from './GameImage';
import { StyleSheet, Text, View } from 'react-native';
import { remarkText } from '../engine/ownerRemark';
import type { Result, Save } from '../types/game';
import { yesterdayArt as art } from './yesterdayArt';
import { art as report } from './reportArt';

export function OwnerRemark({ save, result, size = 14 }: { save: Save; result: Result; size?: number }) {
  return <View style={[s.card, { minHeight: size * 5.6 }]}>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image accessible={false} source={art.advice_frame} resizeMode="stretch"
        capInsets={{ top: 10, bottom: 10, left: 10, right: 10 }} style={s.frame} />
    </View>
    <Image accessible={false} source={art.owner} resizeMode="contain" style={{ width: size * 6, height: size * 5 }} />
    <View style={{ flex: 1 }}>
      <View style={s.heading}>
        <Image accessible={false} source={report.receipt_icon} resizeMode="contain" style={{ width: size, height: size }} />
        <Text style={[s.text, { fontSize: size, color: '#fff7db' }]}>사장님의 한마디</Text>
      </View>
      <Text style={[s.text, { fontSize: size, lineHeight: Math.ceil(size * 1.35), marginTop: 3 }]}>
        {remarkText(save, result)}
      </Text>
    </View>
  </View>;
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', flexGrow: 1, paddingHorizontal: 12, paddingVertical: 7, gap: 4 },
  frame: { width: '100%', height: '100%' },
  heading: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 4, backgroundColor: '#86421e',
    borderRadius: 6, paddingVertical: 2, paddingHorizontal: 6 },
  text: { fontFamily: 'MarketBold', color: '#502914', includeFontPadding: false, flexShrink: 1 },
});
