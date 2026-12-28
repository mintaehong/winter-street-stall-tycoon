import { useContext } from 'react';
import { MaterialScale, Box } from './MaterialLayout';
import { Art } from './ScaledArt';
import { bundleArt as art } from './bundleArt';
import { dishes } from './sellingMenuArt';
import { recipeIds } from '../config/progression';
import type { Bundle } from '../types/game';
import packing from '../../assets/pocha/preparation/bundle/packing.json';

const slots: number[][][] = [[], [[153,121,234,160]], packing.slots[4].slice(2),
  packing.slots[3], packing.slots[4], packing.slots[5], packing.slots[6]];
const bows = [art.bow_red, art.bow_blue, art.bow_purple];

export function BundlePack({ bundle, index, preview = false }: { bundle: Bundle; index: number; preview?: boolean }) {
  const width = preview ? 132 : 180;
  const scale = useContext(MaterialScale)*width/540;
  const items = recipeIds.flatMap(id => Array.from({ length: Math.min(6, bundle[id] ?? 0) }, () => id)).slice(0, 6);
  const layer = (source: number, [x,y,w,h]: number[], key?: number, zoom = 1) =>
    <Art key={key} source={source} scale={scale}
      box={[x! - w!*(zoom-1)/2, y! - h!*(zoom-1)/2, w!*zoom, h!*zoom]} />;
  const foodZoom = items.length >= 5 ? 1.08 : 1.10;
  const stamp = index % bows.length === 0;
  return <Box at={preview ? [490,53,width,91] : [33,15,width,124]}>
    {layer(art.tray_back, packing.back)}
    {items.map((id, i) => layer(dishes[id], slots[items.length]![i]!, i, foodZoom))}
    {layer(art.tray_front, packing.front)}
    {stamp && layer(art.stamp, packing.stamp)}
    {layer(bows[index % bows.length]!, stamp ? [205,235,130,80] : packing.bow)}
  </Box>;
}
