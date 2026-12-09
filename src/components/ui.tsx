import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ReactNode } from 'react';
import { pochaArt } from './pochaArt';

export const colors = {
  background: '#161422', panel: '#262135', line: '#51415a', cream: '#fff1dd',
  muted: '#c7afbe', gold: '#ffc364', ink: '#30190f', red: '#ffac99', green: '#bfe58b',
};
export const won = (amount: number) => amount.toLocaleString('ko-KR') + '원';
export const time = (minutes: number) =>
  String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(Math.floor(minutes % 60)).padStart(2, '0');

export function Screen({ children, play = false }: { children: ReactNode; play?: boolean }) {
  return <SafeAreaView style={styles.safe}>
    <ScrollView contentContainerStyle={[styles.screen, play && styles.play]} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  </SafeAreaView>;
}

export function Scene({ children, tall = false }: { children?: ReactNode; tall?: boolean }) {
  return <ImageBackground source={pochaArt.scene} resizeMode="cover"
    style={[styles.scene, tall && styles.tall]} imageStyle={styles.art}>
    {children}
  </ImageBackground>;
}

export function Button({ children, onPress, disabled = false, secondary = false, label, compact = false }:
  { children: ReactNode; onPress: () => void; disabled?: boolean; secondary?: boolean; label?: string; compact?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
    disabled={disabled} onPress={onPress} style={({ pressed }) => [
      styles.button, secondary && styles.secondary, compact && styles.compact, disabled && styles.disabled, pressed && styles.pressed,
    ]}>
    <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{children}</Text>
  </Pressable>;
}

export function Heading({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>;
}

export function Note({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <Text accessibilityLiveRegion={error ? 'polite' : 'none'} style={[styles.note, error && styles.error]}>{children}</Text>;
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  screen: { width: '100%', maxWidth: 510, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 15, gap: 12 },
  play: { paddingHorizontal: 8, paddingVertical: 6, gap: 0 },
  scene: { minHeight: 154, justifyContent: 'flex-end', padding: 12, backgroundColor: '#302849' },
  tall: { minHeight: 380 },
  art: { width: '100%', height: '100%', borderRadius: 8 },
  heading: { fontSize: 26, fontWeight: '900', color: colors.cream },
  note: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  error: { color: colors.red },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  button: { backgroundColor: colors.gold, minHeight: 48, paddingHorizontal: 12, paddingVertical: 9,
    alignItems: 'center', justifyContent: 'center', borderRadius: 7, borderBottomWidth: 3, borderColor: '#b46537' },
  secondary: { backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderBottomWidth: 2 },
  compact: { minWidth: 46, minHeight: 44 },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8, transform: [{ translateY: 1 }] },
  buttonText: { color: colors.ink, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  secondaryText: { color: colors.cream },
});
