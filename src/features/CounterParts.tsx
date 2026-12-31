import { useRef, type ReactNode } from 'react';
import { movedBeyondTap } from './serviceLayout';
import { type GestureResponderEvent, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { Image } from '../components/GameImage';

export const brown = '#49220f', gold = '#ffe24b', teal = '#00776c';
export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  paper: {
    backgroundColor: '#fff3d9', borderRadius: 10, borderColor: '#813b17', borderWidth: 1.4,
    borderBottomWidth: 2.5, justifyContent: 'center', alignItems: 'center'
  },
  plaque: { backgroundColor: '#56230e', borderRadius: 8, paddingHorizontal: 3, alignItems: 'center' },
  icon: { width: '100%', height: '100%', position: 'absolute' },
  mark: {
    position: 'absolute', right: 0, bottom: 0, width: 22, height: 22, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'white'
  },
});
export function Label({ children, size, color = brown, style }: {
  children: ReactNode; size: number; color?: string; style?: TextStyle;
}) {
  return <Text allowFontScaling={false} adjustsFontSizeToFit numberOfLines={1}
    style={[{ fontFamily: 'MarketBold', color, fontSize: size, textAlign: 'center', flexShrink: 1 }, style]}>{children}</Text>;
}
export function Art({ source }: { source: number }) {
  return <Image pointerEvents="none" source={source} resizeMode="stretch" style={styles.icon} />;
}

// Begin on touch-down, before ScrollView's delayed onPressIn. Consume once.
export function useTapGuard() {
  const pending = useRef<{ key: string; x: number; y: number } | undefined>(undefined);
  function cancel() { pending.current = undefined; }
  function begin(key: string, { nativeEvent: e }: GestureResponderEvent) {
    pending.current = { key, x: e.pageX, y: e.pageY };
  }
  function move({ nativeEvent: e }: GestureResponderEvent) {
    const start = pending.current;
    if (start && movedBeyondTap(e.pageX - start.x, e.pageY - start.y)) cancel();
  }
  function take() { const key = pending.current?.key; cancel(); return key; }
  return { begin, move, cancel, take };
}
