import { useState, type ReactNode } from 'react';
import { Modal, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Box, Label, MaterialScale, center, pale } from './MaterialLayout';
import { Art, type Rect } from './ScaledArt';
import { itemArt as art } from './itemArt';

// The bundled round family has separate Bold and ExtraBold faces, but no 500/600.
export const itemType = {
  extra: { fontFamily: 'ItemExtraBold' },
  bold: { fontFamily: 'MarketBold' },
  body: { fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif', fontWeight: '600' },
  note: { fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif', fontWeight: '500' },
} as const;

export function Caption({ weight = 'bold', at, children, size, color, align = 'center', lines = 1 }: {
  weight?: keyof typeof itemType; at: Rect; children: ReactNode; size: number; color?: string; align?: 'center'|'left'|'right'; lines?: number;
}) {
  return <Box at={at} style={{ justifyContent: 'center' }}>
    <Label size={size} color={color} numberOfLines={lines} style={{ ...itemType[weight], textAlign: align, ...(color === pale && {
      textShadowColor: '#801709', textShadowRadius: 2, textShadowOffset: {width:0,height:1},
    }) }}>{children}</Label>
  </Box>;
}

export function Divider({ at }: { at: Rect }) {
  return <Box at={at} style={{ backgroundColor: '#cc945c' }} />;
}

export function ItemDialog({ title, close, children, wide, gift, hire }: {
  title: string; close(): void; children: ReactNode; wide?: boolean; gift?: boolean; hire?: boolean;
}) {
  const [scale, setScale] = useState(0);
  return <Modal transparent supportedOrientations={['landscape-left','landscape-right']} onRequestClose={close}>
    <SafeAreaView style={{ flex: 1, backgroundColor: hire ? 'rgba(15,9,7,0.64)' : 'rgba(0,0,0,0.64)' }}>
      <View style={[center, { flex: 1 }]} onLayout={({nativeEvent:{layout}}) =>
        setScale(Math.min(layout.width/844, layout.height/390))}>
        {scale > 0 && <MaterialScale.Provider value={scale}>
          <View style={{ width: 844*scale, height: 390*scale }}>
            <Art source={art.dialog_frame} scale={scale} caps={[1152,942,90,30]} overlap={0.4}
              box={hire ? [193,47,458,318] : wide ? [99,55,644,310] : [230,53,384,314]} />
            <Box source={art.title_ribbon} at={hire ? [303,23,238,56] : wide ? [259,26,327,65] : [283,25,278,65]} />
            {gift && <Box source={art.gift_title} at={[337,31,40,35]} />}
            <Caption weight="extra" at={hire ? [324,22,196,40] : gift ? [378,28,148,40] : [305,28,234,40]} color={pale} size={hire ? 21 : wide ? 25 : 26}>{title}</Caption>
            {children}
          </View>
        </MaterialScale.Provider>}
      </View>
    </SafeAreaView>
  </Modal>;
}
