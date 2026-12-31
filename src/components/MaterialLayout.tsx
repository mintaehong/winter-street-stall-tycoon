import { createContext, useRef, useContext, useState, type ReactNode } from 'react';
import { Image } from './GameImage';
import { Pressable, ScrollView, StyleSheet, Text, View, type TextProps, type ViewStyle } from 'react-native';
import { Art, rect, type Rect } from './ScaledArt';
import { materialArt as a } from './materialArt';

export const MaterialScale = createContext(1);
export const red = '#a02515', green = '#28641a', pale = '#fff8e5';
export const row = { flexDirection: 'row', alignItems: 'center' } as const;
export const center = { alignItems: 'center', justifyContent: 'center' } as const;

export function Box({ at, source, style, children }: {
  at: Rect; source?: number; style?: ViewStyle; children?: ReactNode;
}) {
  const s = useContext(MaterialScale);
  return <View style={[rect(at, s), style]}>
    {source && <Image accessible={false} fadeDuration={0} source={source} resizeMode="stretch" style={styles.fill} />}
    {children}
  </View>;
}

export function Picture({ source, w, h = w }: { source: number; w: number; h?: number }) {
  const s = useContext(MaterialScale);
  return <Image accessible={false} source={source} fadeDuration={0} resizeMode="contain" style={{ width: w*s, height: h*s }} />;
}

export function Label({ size = 13, color = '#421e10', plain, style, ...props }: TextProps & {
  size?: number; color?: string; plain?: boolean;
}) {
  const s = useContext(MaterialScale);
  return <Text numberOfLines={1} adjustsFontSizeToFit {...props}
    style={[{ fontFamily: plain ? 'MarketRegular' : 'MarketBold', includeFontPadding: false,
      fontSize: size*s, color, flexShrink: 1, letterSpacing: -0.25*s }, style]} />;
}

export function Control({ at, source, onPress, disabled, selected, label, children, sliced, expandTouch }: {
  at: Rect; source: number; onPress(): void; disabled?: boolean; selected?: boolean;
  label: string; children?: ReactNode; expandTouch?: boolean; sliced?: [number, number] | [number, number, number, number];
}) {
  const s = useContext(MaterialScale);
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    accessibilityState={{ disabled, selected }} onPress={onPress} hitSlop={expandTouch ? {
      top: Math.max(0, (44-at[3]*s)/2), bottom: Math.max(0, (44-at[3]*s)/2),
      left: Math.max(0, (44-at[2]*s)/2), right: Math.max(0, (44-at[2]*s)/2),
    } : 2}
    style={({ pressed }) => [rect(at, s), row, center, { opacity: pressed ? 0.78 : 1, gap: 3*s }]}>
    {sliced ? <Art source={source} box={[0, 0, at[2], at[3]]} scale={s} caps={sliced.length === 4 ? sliced : [...sliced, 36, 12]} overlap={0.4} />
      : <Image accessible={false} fadeDuration={0} source={source} resizeMode="stretch" style={styles.fill} />}
    {children}
  </Pressable>;
}

// Keep the scrollbar outside the scrollable content so it never obscures a control.
export function MaterialList({ at, children, bar = 5, initialY = 0 }: { initialY?: number; at: Rect; children: ReactNode; bar?: number }) {
  const s = useContext(MaterialScale);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const start = useRef(initialY);
  const [content, setContent] = useState(0);
  const [offset, setOffset] = useState(0);
  const height = at[3]*s;
  const overflow = content - height;
  const thumb = Math.min(height, Math.max(Math.min(26*s, height/2), height*height/Math.max(1, content)));
  const top = overflow > 0 ? Math.min(1, Math.max(0, offset/overflow))*(height-thumb) : 0;
  return <Box at={at}>
    <ScrollView ref={list} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" style={{ flex: 1 }} nestedScrollEnabled showsVerticalScrollIndicator={false}
      onContentSizeChange={(_, h) => {
        setContent(h);
        if (start.current > 0 && h > height) {
          list.current?.scrollTo({y: Math.min(h-height,start.current*s),animated:false});
          start.current = 0;
        }
      }} scrollEventThrottle={16}
      onScroll={event => setOffset(event.nativeEvent.contentOffset.y)}>
      {children}
    </ScrollView>
    {overflow > 1 && <View pointerEvents="none" style={{ position: 'absolute', left: '100%', marginLeft: 2*s }}>
      <Art source={a.scroll_track} box={[0, 0, bar, at[3]]} scale={s} caps={[24, 720, 11, bar/2]} />
      <Art source={a.scroll_thumb} box={[0, top/s, bar, thumb/s]} scale={s} caps={[24, 90, 11, bar/2]} />
    </View>}
  </Box>;
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
});
