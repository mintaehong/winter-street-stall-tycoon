import { useScreenReady } from './GameImage';
import { memo, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NineSlice, rect } from './ScaledArt';
import { phoneArt, phoneSlices } from './phoneArt';

export const Skin = memo(function Skin({ name, tintColor }: { name: keyof typeof phoneSlices; tintColor?: string }) {
  const [{ width, height }, measure] = useState({ width: 0, height: 0 });
  const spec = phoneSlices[name];
  const [, , l,t,r,b] = spec;
  const scale = Math.min(1/3, width/(l+r+1), height/(t+b+1));
  return <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={({ nativeEvent: { layout } }) => measure(layout)}>
    {width > 0 && height > 0 && <NineSlice source={phoneArt[name]} spec={spec} tintColor={tintColor}
      bounds={rect([0,0,width,height],1)} edges={[l*scale,t*scale,r*scale,b*scale]} />}
  </View>;
});

export function PhoneFocus() {
  const ready = useScreenReady();
  const [visible, show] = useState(true);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => show(false), 700);
    return () => clearTimeout(timer);
  }, [ready]);
  return visible ? <Skin name="focus" /> : null;
}
