import { useContext, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Art, rect, type Rect } from './ScaledArt';
import { Box, center, Label, MaterialScale, row } from './MaterialLayout';
import { equipmentTypes } from '../config/equipment';
import { equipmentImage } from './ShopScene';
import type { FoodId } from '../config/foods';

export function deviceFor(food: FoodId) {
  const device = Object.values(equipmentTypes).find(item => item.foodId === food);
  return device && { name: device.name, image: equipmentImage[device.type] };
}

export function Caption({ at, children, size, color, lines = 1 }: {
  at: Rect; children: ReactNode; size?: number; color?: string; lines?: number;
}) {
  return <Box at={at} style={center}>
    <Label numberOfLines={lines} size={size} color={color} style={{ textAlign: 'center' }}>{children}</Label>
  </Box>;
}

// Source dimensions are pixels. Insets are in design points at 3x.
export function Frame({ at, source, slice, children, onPress, label, disabled, selected }: {
  at: Rect; source: number; slice: [number, number, number, number?]; children?: ReactNode;
  onPress?(): void; label?: string; disabled?: boolean; selected?: boolean;
}) {
  const s = useContext(MaterialScale);
  const [w,h,x,y=x] = slice;
  const ratio = Math.min(1, at[2]/(2*x), at[3]/(2*y));
  const body = <>
    <Art box={[0,0,at[2],at[3]]} source={source} scale={s} caps={[w,h,x*3,x*ratio,y*3,y*ratio]} overlap={0.45} />
    {children}
  </>;
  const style = [rect(at,s), row, center, { gap: 4*s }];
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [...style, { opacity: pressed ? 0.8 : 1 }]}>{body}</Pressable>
    : <View style={style}>{body}</View>;
}
