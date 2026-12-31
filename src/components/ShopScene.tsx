import { materialArt } from './materialArt';
import { useContext } from 'react';
import { Image } from './GameImage';
import { View } from 'react-native';
import { roasterArt } from './roasterArt';
import type { equipmentTypes } from '../config/equipment';
import { recipeState } from '../engine/progression';
import type { Save } from '../types/game';
import { Art, rect, type Rect } from './ScaledArt';
import { Box, Label, MaterialScale, center } from './MaterialLayout';
import { dishes } from './sellingMenuArt';
import { shopArt as a } from './shopArt';

export const equipmentImage = {
  sweet_potato_roaster: roasterArt.base, bungeoppang_grill: a.grill_fish, gukhwappang_grill: a.grill_flower,
} satisfies Record<keyof typeof equipmentTypes, number>;

export function Icon({ source, at }: { source: number; at: Rect }) {
  return <Art source={source} box={at} scale={useContext(MaterialScale)} />;
}

export function ShopPanel({ at, source }: { at: Rect; source: number }) {
  return <Art source={source} box={at} scale={useContext(MaterialScale)}
    caps={source === materialArt.list_panel ? [1467,999,42,12] : [831,1002,42,12]} overlap={0.5} />;
}

export function Caption({ at, children, size = 14, color = '#49230F', source, align = 'center' }: {
  at: Rect; children: React.ReactNode; size?: number; color?: string; source?: number; align?: 'left'|'center'|'right';
}) {
  return <Box at={at} source={source} style={center}>
    <Label color={color} size={size} style={{ width: '100%', textAlign: align }}>{children}</Label>
  </Box>;
}

// Positions are relative to the lamps and counter on each empty stall.
export function ShopScene({ save, level = save.stallLevel, at, scale, showFullMenu }: {
  save: Save; level?: number; at: Rect; scale?: number; showFullMenu?: boolean;
}) {
  const context = useContext(MaterialScale);
  const wide = level > 1;
  const menu = recipeState(save).active;
  const [,,w,h] = at;
  const layer = (source: number, x: number, y: number, width: number, height: number,
    resizeMode: 'stretch' | 'contain' = 'stretch') =>
    <Image accessible={false} source={source} fadeDuration={0} resizeMode={resizeMode}
      style={rect([x*w,y*h,width*w,height*h],scale ?? context)} />;
  return <View pointerEvents="none" style={rect(at,scale ?? context)}>
    {layer(wide ? a.stall_lv2 : a.stall_lv1,0,0,1,1)}
    {(wide ? [0.215,0.365,0.52,0.68] : [0.345,0.655]).map(x =>
      <View key={x}>{layer(a.light,x-0.085,0.26,0.17,0.26)}</View>)}
    {menu.length > 0 && [0,1,2].map(i => {
      const x = (wide ? 0.15 : 0.19) + i*0.194;
      const y = wide ? 0.565 : 0.656;
      // Spread the active recipes across three trays, filling sparse trays with a second serving.
      const items = showFullMenu ? menu.filter((_,index) => index%3 === i) : [];
      const first = items[0] ?? menu[i % menu.length]!;
      const servings = items.length > 1 ? items : [first,first];
      return <View key={i}>
        {layer(a.tray,x,y-0.03,0.19,0.044)}
        {servings.map((id,j) => {
          const compact = servings.length > 2;
          const width = compact ? 0.092 : 0.113;
          const height = compact ? 0.09 : 0.104+j*0.008;
          const left = x+0.004+j*(0.187-width)/(servings.length-1);
          return <View key={j}>{layer(dishes[id],left,y-height-0.011,width,height,'contain')}</View>;
        })}
        {layer(a.steam,x+0.05,y-0.235,0.09,0.13)}
      </View>;
    })}
  </View>;
}
