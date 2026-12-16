import { KeyboardAvoidingView, Platform, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ReactNode } from 'react';
import { pochaArt } from './pochaArt';

export const colors = {
  background: '#161422', panel: '#262135', line: '#51415a', cream: '#fff1dd',
  muted: '#c7afbe', gold: '#ffc364', ink: '#30190f', red: '#ffac99', green: '#bfe58b',
};
export const promotionPercent = (bonus: number) => bonus > 0 && bonus < 0.001
  ? '0.1% 미만' : Number((bonus * 100).toFixed(1)) + '%';
export const won = (amount: number) => amount.toLocaleString('ko-KR') + '원';
export const time = (minutes: number) =>
  String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(Math.floor(minutes % 60)).padStart(2, '0');

export function Split({ left, children, ratio = 1 }: { left: ReactNode; children: ReactNode; ratio?: number }) {
  return <SafeAreaView style={styles.safe}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, flexDirection: 'row', width: '100%', maxWidth: 1200, alignSelf: 'center' }}>
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" style={{ flex: ratio }}
        contentContainerStyle={{ flexGrow: 1, gap: 10, padding: 10, justifyContent: 'center' }}>{left}</ScrollView>
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, gap: 10, padding: 12, justifyContent: 'center' }}>{children}</ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function Screen({ children, play = false }: { children: ReactNode; play?: boolean }) {
  return <SafeAreaView style={styles.safe}>
    {play ? children : <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>}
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
  scene: { minHeight: 154, justifyContent: 'flex-end', padding: 12, backgroundColor: '#302849' },
  tall: { flexGrow: 1, minHeight: 210 },
  art: { width: '100%', height: '100%', borderRadius: 8 },
  heading: { fontSize: 26, fontWeight: '900', color: colors.cream },
  note: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  error: { color: colors.red },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  button: { backgroundColor: colors.gold, minHeight: 48, paddingHorizontal: 12, paddingVertical: 9,
    alignItems: 'center', justifyContent: 'center', borderRadius: 7, borderBottomWidth: 3, borderColor: '#b46537' },
  secondary: { backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderBottomWidth: 2 },
  compact: { minWidth: 46, minHeight: 44 },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8, transform: [{ translateY: 1 }] },
  buttonText: { color: colors.ink, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  secondaryText: { color: colors.cream },
});
