import { createContext, useContext, useState, type ReactNode } from 'react';
import { Image } from '../components/GameImage';
import { Modal, Pressable, Text, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { landscapeArt as art } from '../components/landscapeArt';

const Scale = createContext(1);
export const ink = '#59371f', muted = '#856245', red = '#a83c2a', green = '#42743d';
export const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { justifyContent: 'center', alignItems: 'center' } as const;

function Face({ source, cap }: { source: number; cap: number }) {
  const edge = cap * useContext(Scale) / 3;
  return <Image source={source} resizeMode="stretch" accessible={false}
    capInsets={{ left: edge, right: edge, top: edge, bottom: edge }}
    style={{ position: 'absolute', width: '100%', height: '100%', left: 0, top: 0 }} />;
}

export function Label({ children, size = 16, color = ink, strike = false }:
  { children: ReactNode; size?: number; color?: string; strike?: boolean }) {
  const s = useContext(Scale);
  return <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: 'MarketBold', color, fontSize: size*s,
    maxWidth: '100%', includeFontPadding: false, textDecorationLine: strike ? 'line-through' : 'none' }}>{children}</Text>;
}

export function Card({ children, height }: { children: ReactNode; height: number }) {
  const s = useContext(Scale);
  return <View style={[row, { height: height*s }]}>
    <Face source={art.prep_menu_button_default} cap={27} />
    <View style={[row, { flex: 1, paddingHorizontal: 13*s, gap: 9*s }]}>{children}</View>
  </View>;
}

export function Action({ children, onPress, secondary, disabled, style, label, size, height = 43 }:
  { children: string; onPress(): void; secondary?: boolean; disabled?: boolean; style?: ViewStyle;
    label?: string; size?: number; height?: number }) {
  const s = useContext(Scale);
  return <Pressable accessibilityRole="button" accessibilityLabel={label ?? children} disabled={disabled}
    hitSlop={{ top: Math.max(0, (44-height*s)/2), bottom: Math.max(0, (44-height*s)/2) }}
    onPress={onPress} style={({ pressed }) => [center, { height: height*s, opacity: disabled ? .5 : pressed ? .78 : 1 }, style]}>
    <Face source={secondary ? disabled ? art.prep_menu_button_disabled : art.prep_menu_button_default
      : disabled ? art.prep_start_button_disabled : art.prep_start_button} cap={secondary ? 26 : 38} />
    <View style={{ maxWidth: '94%' }}>
      <Label color={secondary ? ink : '#fff0d1'} size={size ?? (secondary ? 16 : 18)}>{children}</Label>
    </View>
  </Pressable>;
}

export function Panel({ title, width, height, dismiss, close, children, error, shade = '8f' }:
  { title: string; width: number; height: number; dismiss(): void; close?: boolean; error?: string | null;
    children(s: number): ReactNode; shade?: string }) {
  const [s, scale] = useState(0);
  return <Modal transparent supportedOrientations={['landscape-left','landscape-right']} onRequestClose={dismiss}>
    <SafeAreaView style={{ flex: 1, backgroundColor: '#19141e'+shade }}>
      <View style={[center, { flex: 1 }]} onLayout={({nativeEvent: {layout}}) =>
        scale(Math.min((layout.width-12)/width, (layout.height-8)/height, 1.5))}>
        {s > 0 && <Scale.Provider value={s}>
          <View style={{ width: width*s, height: height*s, shadowColor: '#190c07', shadowRadius: 10,
            shadowOpacity: .5, shadowOffset: { width: 0, height: 5 } }}>
            <Face source={art.prep_forecast_ledger} cap={61} />
            <View style={{ marginTop: 12*s, marginHorizontal: 22*s }}>
              <View style={[center,{ alignSelf: 'center', width: 302*s, height: 39*s }]}>
                <Face source={art.prep_header} cap={27} />
                <Label color="#fff0d1" size={22}>{title}</Label>
              </View>
              {close && <Action label="닫기" height={32} size={23} style={{position:'absolute', right:-5*s, top:3*s, width:32*s}} onPress={dismiss}>×</Action>}
              {children(s)}
            </View>
          </View>
          {!!error && <View accessibilityRole="alert" style={{position:'absolute', top:0, backgroundColor:'#762921', padding:6, borderRadius:8}}>
            <Label color="#fff0d1" size={14}>{error}</Label>
          </View>}
        </Scale.Provider>}
      </View>
    </SafeAreaView>
  </Modal>;
}
