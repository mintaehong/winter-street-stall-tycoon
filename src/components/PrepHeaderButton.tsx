import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Art } from './ScaledArt';
import { landscapeArt } from './landscapeArt';

export function PrepHeaderButton({ label, accessibilityLabel = label, weight, compact, onPress, icon, accessory }: {
  label: string;
  accessibilityLabel?: string;
  weight: number;
  compact: boolean;
  onPress(): void;
  icon: ReactNode;
  accessory?: ReactNode;
}) {
  const [width, setWidth] = useState(0);
  return <Pressable onLayout={event => setWidth(event.nativeEvent.layout.width)} accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
    style={({ pressed }) => [styles.button, { flex: weight, opacity: pressed ? 0.8 : 1 }]}>
    <Art source={landscapeArt.title_button_small} box={[0, 2, width, 40]} scale={1} caps={[360, 144, 57, 16]} overlap={0.5} />
    <View pointerEvents="none" style={[styles.content, { paddingHorizontal: compact ? 3 : 5 }]}>
      {icon}
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, { fontSize: compact ? 11 : 15 }]}>{label}</Text>
      {accessory}
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { height: 44, overflow: 'visible' },
  content: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingBottom: 2 },
  label: { flexShrink: 1, includeFontPadding: false, color: '#39170c', fontFamily: 'MarketBold' },
});
