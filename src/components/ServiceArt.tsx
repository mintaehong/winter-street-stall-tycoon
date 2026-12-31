import { memo } from 'react';
import { Image } from './GameImage';
import { StyleSheet, View, type ViewStyle } from 'react-native';

const stall = require('../../assets/pocha/service/stall/stall_structure_asset_sheet.png');
const grill = require('../../assets/pocha/service/equipment/counter_grill_asset_sheet.png');
const shelf = require('../../assets/pocha/service/inventory/ingredient_stock_asset_sheet.png');
export const serviceSheets = [stall, grill, shelf];

// Source, x, y, width, height in the supplied 1448 × 1086 atlases.
const frames = {
  canopy: [stall, 172, 7, 1106, 326],
  posts: [stall, 89, 348, 1268, 453],
  lights: [stall, 184, 834, 1072, 252],
  counter: [grill, 61, 135, 1325, 310],
  edge: [grill, 26, 470, 1399, 108],
  grill: [grill, 16, 600, 944, 470],
  heat: [grill, 958, 810, 466, 269],
  tray: [shelf, 82, 135, 454, 561],
  shelf: [shelf, 607, 30, 733, 651],
  paper: [shelf, 269, 709, 913, 169],
  sell: [shelf, 29, 901, 453, 163],
  pressed: [shelf, 500, 901, 449, 163],
  disabled: [shelf, 969, 901, 453, 163],
} as const;

export const ServiceArt = memo(function ServiceArt({ part, style }: {
  part: keyof typeof frames; style?: ViewStyle;
}) {
  const [source, x, y, w, h] = frames[part];
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, style]}>
    <Image accessible={false} source={source} fadeDuration={0} resizeMode="stretch" style={{
      position: 'absolute', left: `${-100 * x / w}%`, top: `${-100 * y / h}%`,
      width: `${144800 / w}%`, height: `${108600 / h}%`,
    }} />
  </View>;
});
