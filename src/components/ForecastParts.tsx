import { useContext } from 'react';
import { Pressable, Text, View, type ViewStyle } from 'react-native';
import { Art, rect, type Rect } from './ScaledArt';
import { Box, MaterialScale } from './MaterialLayout';
import { boxes, actionBounds, type ForecastAction } from './forecastLayout';
import { forecastArt as art } from './forecastArt';
import { color, gradientTopBottom as gradients } from './forecastTheme.json';

export function Label({ at, size, children, tint = color.ink, align = 'left', lines = 1 }: {
  at: Rect; size: number; children: string; tint?: string; align?: 'left' | 'center' | 'right'; lines?: number;
}) {
  const k = useContext(MaterialScale);
  return <Box at={at} style={{ justifyContent: 'center' }}>
    <Text allowFontScaling={false} adjustsFontSizeToFit numberOfLines={lines}
      style={{ color: tint, fontFamily: 'ItemExtraBold', fontSize: size*k, letterSpacing: -1.3*k,
        includeFontPadding: false, textAlign: align, fontVariant: ['tabular-nums'] }}>{children}</Text>
  </Box>;
}

export function gradient(name: keyof typeof gradients): ViewStyle {
  const [top, bottom] = gradients[name];
  return { backgroundColor: bottom, backgroundImage: 'linear-gradient(180deg, '+top+', '+bottom+')' };
}

export function Panel({ at }: { at: Rect }) {
  const k = useContext(MaterialScale);
  return <>
    <Box at={[at[0],at[1]+8,at[2],at[3]]} style={{ borderRadius: 36*k, backgroundColor: '#4019007a' }} />
    <Box at={at} style={{ ...gradient('paper'), borderRadius: 36*k, borderWidth: 6*k, borderColor: color.panelBorder }}>
      <View style={{ flex: 1, borderRadius: 30*k, borderWidth: 4*k, borderColor: '#fff9df' }}>
        <View style={{ flex: 1, margin: 2*k, borderRadius: 24*k, borderWidth: 2*k, borderColor: '#eec18a' }} />
      </View>
    </Box>
  </>;
}

export function Rule({ x, y, length, vertical = false }: { x: number; y: number; length: number; vertical?: boolean }) {
  const k = useContext(MaterialScale);
  return <Box at={[x,y,vertical ? 2.8 : length,vertical ? length : 2.8]} style={vertical
    ? { backgroundColor: color.rule }
    : { borderTopWidth: 2.8*k, borderColor: color.rule, borderStyle: 'dashed' }} />;
}

export function Gauge({ at, ratio, limited, shortage }: {
  at: Rect; ratio: number; limited?: boolean; shortage?: boolean;
}) {
  const k = useContext(MaterialScale);
  return <Box at={at} style={{ overflow: 'hidden', borderRadius: at[3]*k/2,
    ...(shortage ? gradient('shortfall') : { backgroundColor: limited ? color.emptyEnergy : color.track }),
    borderWidth: 2.6*k, borderColor: limited ? '#D55C3A' : shortage ? '#ca721d' : '#b48146' }}>
    {ratio > 0 && <View style={{ ...gradient('fill'), height: '100%', width: `${ratio*100}%`,
      borderRadius: shortage ? 0 : at[3]*k/2 }} />}
  </Box>;
}

export function Action({ kind, onPress }: { kind: ForecastAction; onPress(): void }) {
  const k = useContext(MaterialScale);
  const [,,w,h] = boxes[kind];
  const { target, image } = actionBounds(kind,k);
  const label = { close: '닫기', confirm: '확인', order: '재료 주문하기' }[kind];
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({pressed}) => ({ ...rect(target,1), opacity: pressed ? .75 : 1 })}>
    <View pointerEvents="none" style={rect(image,1)}>
      {kind === 'close' ? <Art source={art.close} box={[0,0,w,h]} scale={k} /> : <>
        <Art source={art.button_order} scale={k} box={[0,0,w,h]} caps={[774,171,36,36,0,0]} overlap={.4} />
        {kind === 'order' && <Art source={art.icon_cart} scale={k} box={[44,18,70,64]} />}
        <Label at={kind === 'order' ? [120,0,350,h] : [0,0,w,h]} size={kind === 'order' ? 42 : 50}
          tint="#fff" align="center">{label}</Label>
      </>}
    </View>
  </Pressable>;
}
