import { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import { Art, type Rect } from './ScaledArt';
import { Box, Control, Label, MaterialScale } from './MaterialLayout';
import { statArt as a } from './statArt';
import { growthCaps, type Stat } from '../config/balance';

export const themes = {
  looks: ['#AA305D','#FFAFCC',a.icon_stat_appearance,a.step_appearance,a.activity_salon,a.max_appearance],
  capital: ['#905100','#FFF393',a.icon_stat_capital,a.step_capital,a.activity_part_time,a.max_capital],
  luck: ['#37701E','#C2EF75',a.icon_stat_luck,a.step_luck,a.activity_wish,a.max_luck],
  personality: ['#AF4517','#FFD089',a.icon_stat_personality,a.step_personality,a.activity_service,a.max_personality],
  cooking: ['#703716','#E6AC6D',a.icon_stat_manufacturing,a.step_manufacturing,a.activity_cooking,a.max_manufacturing],
  stamina: ['#245C98','#9DDFFC',a.icon_stat_stamina,a.step_stamina,a.activity_exercise,a.max_stamina],
} as const;
export const ink = '#462211', brown = '#7B411E', green = '#286921', red = '#AC321C', gold = '#B44208';

export function Caption({ at, children, size = 12, color = ink, lines = 1 }: {
  at: Rect; children: string | number; size?: number; color?: string; lines?: number;
}) {
  const scale = useContext(MaterialScale);
  return <Box at={at} style={{ justifyContent: 'center' }}>
    <Label size={size} color={color} numberOfLines={lines} allowFontScaling={false}
      style={{ textAlign: 'center', lineHeight: size*1.25*scale }}>{children}</Label>
  </Box>;
}

export function Panel({ at, source }: { at: Rect; source: number }) {
  const scale = useContext(MaterialScale);
  const caps: Rect = source === a.dialog_frame ? [1152,942,102,34] :
    source === a.list_panel ? [1467,999,54,18] : source === a.hours_summary ? [1272,192,30,10] : [738,102,60,20];
  return <Art source={source} box={at} scale={scale} overlap={0.4}
    caps={source === a.status_panel ? [...caps,30,10] : caps} />;
}

export function Confirm({ at, close }: { at: Rect; close(): void }) {
  return <Control at={at} source={a.button_order} label="확인" expandTouch onPress={close}>
    <Label size={17} color="#FFF7DD">확인</Label>
  </Control>;
}

export function Steps({ stat, value, mode }: { stat: Stat; value: number; mode: 'card'|'detail'|'max' }) {
  const [x,y,pitch,width] = mode === 'card' ? [13,54,10.65,9.05] : mode === 'detail' ? [190,104,8.05,6.7] : [278,207,14.5,12];
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>{Array.from({length:growthCaps[stat]}, (_,i) =>
    <Box key={i} at={[x+i*pitch,y,width,11]} source={i >= value ? a.step_empty :
      mode === 'max' && i === growthCaps[stat]-1 ? a.step_max : themes[stat][3]} />)}</View>;
}
