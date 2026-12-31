import { useState, type ReactNode } from 'react';
import { Image } from './GameImage';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { art } from './reportArt';

export const ink = '#512B19', muted = '#805335', red = '#A73225', green = '#38642D', cream = '#FFF0C9';
export const line: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 5 };
export const spread: ViewStyle = { ...line, justifyContent: 'space-between', flexWrap: 'wrap' };
export const tone = (n?: number) => !n ? ink : n < 0 ? red : green;

export function Label({ children, size = 15, color = ink, center, regular, heading, label }:
  { children: ReactNode; size?: number; color?: string; center?: boolean; regular?: boolean; heading?: boolean; label?: string }) {
  return <Text accessibilityRole={heading ? 'header' : undefined} accessibilityLabel={label}
    style={{ fontFamily: regular ? 'MarketRegular' : 'MarketBold', fontSize: size, color, textAlign: center ? 'center' : 'left' }}>{children}</Text>;
}

export function Picture({ source, size = 32 }: { source: number; size?: number }) {
  return <Image source={source} resizeMode="contain" fadeDuration={0} style={{ width: size, height: size }} />;
}

// Logical source width, height and fixed edge widths from the 3x manifest.
const slices = {
  bundle_ledger: [780, 155, 145 / 3, 83 / 3, 34 / 3],
  year_end_report_frame: [366, 376, 15, 24, 30],
  summary_card: [350, 145, 12, 12, 12],
  button_primary: [350, 99, 15, 35 / 3, 35 / 3],
  button_secondary: [170, 54, 14, 12, 12],
} as const;

export function Paper({ kind = 'summary_card', style, children }:
  { kind?: keyof typeof slices; style?: ViewStyle; children: ReactNode }) {
  const [box, measure] = useState({ width: 0, height: 0 });
  const [w, h, side, top, bottom] = slices[kind];
  const { width, height } = box;
  const xs = [0, side, width - side, width], ys = [0, top, height - bottom, height];
  const sx = [0, side, w - side, w], sy = [0, top, h - bottom, h];
  return <View style={style} onLayout={({ nativeEvent: { layout } }) => measure(layout)}>
    {width > 0 && height > 0 && <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: 9 }, (_, i) => {
        const x = i % 3, y = Math.floor(i / 3);
        const left = xs[x]!, top = ys[y]!, dx = xs[x + 1]! - left, dy = ys[y + 1]! - top;
        const scaleX = dx / (sx[x + 1]! - sx[x]!), scaleY = dy / (sy[y + 1]! - sy[y]!);
        return <View key={i} style={{ position: 'absolute', left, top, width: dx, height: dy, overflow: 'hidden' }}>
          <Image source={art[kind]} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute',
            left: -sx[x]! * scaleX, top: -sy[y]! * scaleY, width: w * scaleX, height: h * scaleY }} />
        </View>;
      })}
    </View>}
    {children}
  </View>;
}

export function Action({ title, onPress, secondary, disabled }: { title: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityLabel={title} onPress={onPress}
    style={({ pressed }) => ({ flex: secondary ? 3 : 4, opacity: disabled ? 0.45 : pressed ? 0.9 : 1, transform: [{ translateY: pressed ? 1 : 0 }] })}>
    <Paper kind={secondary ? 'button_secondary' : 'button_primary'} style={{ minHeight: secondary ? 49 : 55, justifyContent: 'center' }}>
      <Label center size={19} color={secondary ? ink : cream}>{title}</Label>
    </Paper>
  </Pressable>;
}

export function Plate({ children }: { children: ReactNode }) {
  return <View style={{ width: 190, height: 48, alignSelf: 'center', justifyContent: 'center' }}>
    <Image source={art.title_plate} resizeMode="contain" style={{ position: 'absolute', width: 190, height: 48 }} />
    <Label center color={cream} size={17}>{children}</Label>
  </View>;
}

export function Fold({ title, hint, icon, expanded, toggle, children }: {
  title: string; hint: string; icon: number; expanded: boolean; toggle: () => void; children: ReactNode;
}) {
  return <View>
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded }} onPress={toggle}>
      <Paper style={{ ...line, minHeight: 52, paddingHorizontal: 13, paddingVertical: 8 }}>
        <Picture source={icon} />
        <View style={{ flex: 1 }}><Label size={16}>{title}</Label><Label regular size={12} color={muted}>{hint}</Label></View>
        <Picture source={expanded ? art.collapse_icon : art.expand_icon} size={24} />
      </Paper>
    </Pressable>
    {expanded && <View style={{ padding: 13, gap: 7 }}>{children}</View>}
  </View>;
}
