import { useContext, useState, type ReactNode } from 'react';
import { Image, ImageScreen } from './GameImage';
import { Modal, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Box, Control, Label, MaterialScale, Picture, center, pale, red, row } from './MaterialLayout';
import { Art } from './ScaledArt';
import { materialArt as a } from './materialArt';
import { dishes, weatherIcons } from './sellingMenuArt';
import { won } from './ui';
import { winterDay } from '../engine/calendar';
import { currentWeather } from '../engine/game';
import type { Save } from '../types/game';

export const salesAssets = [...Object.values(dishes), ...Object.values(weatherIcons),
  a.winter_street, a.material_sign, a.status_panel, a.close, a.list_panel, a.summary_panel,
  a.filter_active, a.filter_idle, a.scroll_track, a.scroll_thumb, a.button_secondary,
  a.button_order, a.button_order_disabled, a.icon_prep_calendar, a.icon_prep_cash];
export const filters = ['all', 'fish', 'gukhwappang', 'roastedSweetPotato'] as const;

type Props = { save: Save | null; close(): void; wideTitle?: boolean; compactHeader?: boolean; title: ReactNode; busy: boolean };

export function SalesWindow({ save, close, busy, title, children, overlay, wideTitle, compactHeader, contentWidth = 769 }: Props & {
  children: (scale: number) => ReactNode; overlay?: ReactNode; contentWidth?: number;
}) {
  const [s, setScale] = useState(0);
  return <Modal supportedOrientations={['landscape-left', 'landscape-right']} statusBarTranslucent navigationBarTranslucent
    onRequestClose={() => { if (!busy) close(); }}>
    <ImageScreen layoutReady={s > 0}><SafeAreaProvider style={{ backgroundColor: '#203f65' }}>
      <Image source={a.winter_street} resizeMode="cover" fadeDuration={0}
        style={{ position: 'absolute', width: '100%', height: '100%' }} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={[center, { flex: 1 }]} onLayout={({ nativeEvent: { layout } }) =>
          setScale(Math.min(layout.width/contentWidth, layout.height/390))}>
          {s > 0 && <MaterialScale.Provider value={s}>
            <View style={{ width: 844*s, height: 390*s }}>
              <MenuHeader compactHeader={compactHeader} wideTitle={wideTitle} title={title} save={save} close={close} busy={busy} />
              {children(s)}
            </View>
          </MaterialScale.Provider>}
        </View>
      </SafeAreaView>
      {overlay}
    </SafeAreaProvider></ImageScreen>
  </Modal>;
}

function MenuHeader({ save, close, busy, title, wideTitle, compactHeader }: Props) {
  const s = useContext(MaterialScale);
  const cash = save ? won(save.cash) : '—';
  return <>
    {save && <Box at={compactHeader ? [48,10,234,33] : [44,9,246,34]} source={compactHeader ? undefined : a.status_panel} style={{ ...row, ...center, gap: 8*s }}>
      {compactHeader && <Art source={a.status_panel} box={[0,0,234,33]} scale={s} caps={[738,102,39,13]} overlap={0.45} />}
      <Picture source={a.icon_prep_calendar} w={25} />
      <Label size={15}>겨울 {winterDay(save.day)}일차</Label>
      <View style={{ width: s, height: 16*s, backgroundColor: '#d98f4a' }} />
      <Picture source={weatherIcons[save.weather ?? 'clear']} w={28} h={25} />
      <Label size={15}>{currentWeather(save).label}</Label>
    </Box>}
    <Box at={compactHeader ? [320,2,204,45] : wideTitle ? [296,1,252,48] : [320,0,197,48]} source={a.material_sign} style={{ ...center, paddingBottom: 6*s }}>
      <Label accessibilityRole="header" color={pale} size={wideTitle ? 16 : 20} style={wideTitle ? { maxWidth: 190*s } : undefined}>{title}</Label>
    </Box>
    {save && <Box at={[551,10,compactHeader ? 199 : 202,33]} source={compactHeader ? undefined : a.status_panel}>
      {compactHeader && <Art source={a.status_panel} box={[0,0,199,33]} scale={s} caps={[738,102,39,13]} overlap={0.45} />}
      <Box at={[10,0,79,33]} style={{ ...row, gap: 4*s }}>
        <Picture source={a.icon_prep_cash} w={24} /><Label>보유 자금</Label>
      </Box>
      <Box at={[89,3,104,26]} style={{ justifyContent: 'center' }}>
        <Label size={Math.min(16, 150/cash.length)} color={red} style={{ textAlign: 'right' }}>{cash}</Label>
      </Box>
    </Box>}
    <Control at={compactHeader ? [761,9,35,35] : [767,8,36,36]} source={a.close} expandTouch label="닫기" disabled={busy} onPress={close} />
  </>;
}
