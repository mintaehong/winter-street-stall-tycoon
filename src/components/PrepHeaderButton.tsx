import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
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
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
    style={({ pressed }) => [styles.button, { flex: weight, opacity: pressed ? 0.8 : 1 }]}>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={landscapeArt.prep_menu_button_default} resizeMode="stretch" style={styles.frame} />
    </View>
    <View pointerEvents="none" style={[styles.content, { paddingHorizontal: compact ? 3 : 5 }]}>
      {icon}
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, { fontSize: compact ? 10 : 13 }]}>{label}</Text>
      {accessory}
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { height: 36 },
  content: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  frame: { width: '100%', height: '100%' },
  label: { flexShrink: 1, includeFontPadding: false, color: '#4a2516', fontFamily: 'MarketBold' },
});
