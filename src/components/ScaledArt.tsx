import { Image } from './GameImage';
import { View } from 'react-native';

export type Rect = [number, number, number, number];

export function rect([x, y, width, height]: Rect, scale: number) {
  return { position: 'absolute' as const, left: x * scale, top: y * scale, width: width * scale, height: height * scale };
}

// Place shared icons by their visible bounds, excluding transparent padding.
export function iconBox([x, y, width, height]: Rect, canvas: [number, number], [left, top, artWidth, artHeight]: Rect): Rect {
  const fit = Math.min(width / artWidth, height / artHeight);
  return [
    x + (width - artWidth * fit) / 2 - left * fit,
    y + (height - artHeight * fit) / 2 - top * fit,
    canvas[0] * fit,
    canvas[1] * fit,
  ];
}

function slices(length: number, sourceLength: number, sourceCap: number, cap: number, overlap: number, farSource = sourceCap, farCap = cap) {
  const fit = Math.min(1, length / (cap + farCap || 1));
  const targetEdges = [0, cap * fit, length - farCap * fit, length] as const;
  const sourceEdges = [0, sourceCap, sourceLength - farSource, sourceLength] as const;
  return ([0, 1, 2] as const).map(index => {
    const start = targetEdges[index];
    const sourceStart = sourceEdges[index];
    const size = targetEdges[index + 1]! - start;
    const ratio = size / (sourceEdges[index + 1]! - sourceStart);
    // Extend toward the next slice to cover fractional-pixel gaps at the joins.
    const bleed = size > 0 ? Math.min(overlap, length - start - size) : 0;
    return { start, size: size + bleed, imageSize: sourceLength * ratio, offset: -sourceStart * ratio };
  });
}

// Clip the same source regions on native and web to keep the corners proportional.
export function Art({ source, box, scale, caps, tintColor, overlap = 0 }: {
  source: number; box: Rect; scale: number; caps?: [number, number, number, number, number?, number?]; tintColor?: string; overlap?: number;
}) {
  const bounds = rect(box, scale);
  if (!caps) return <Image accessible={false} source={source} resizeMode="contain" fadeDuration={0} style={bounds} />;
  const [width, height, sourceCap, displayCap, sourceY = sourceCap, displayY = displayCap] = caps;
  return <NineSlice source={source} bounds={bounds} tintColor={tintColor} overlap={overlap}
    spec={[width,height,sourceCap,sourceY,sourceCap,sourceY]} edges={[displayCap*scale,displayY*scale,displayCap*scale,displayY*scale]} />;
}

export function NineSlice({ source, bounds, spec, edges, tintColor, overlap = 0.35 }: {
  source: number; bounds: ReturnType<typeof rect>; tintColor?: string; overlap?: number;
  spec: readonly [number,number,number,number,number,number]; edges: [number,number,number,number];
}) {
  const [width,height,left,top,right,bottom] = spec;
  const columns = slices(bounds.width,width,left,edges[0],overlap,right,edges[2]);
  const rows = slices(bounds.height,height,top,edges[1],overlap,bottom,edges[3]);
  return <View pointerEvents="none" style={bounds}>
    {rows.flatMap((row, y) => columns.map((column, x) => row.size > 0 && column.size > 0 &&
      <View key={y * 3 + x} style={[rect([column.start, row.start, column.size, row.size], 1), { overflow: 'hidden' }]}>
        <Image accessible={false} source={source} fadeDuration={0} resizeMode="stretch"
          style={[rect([column.offset, row.offset, column.imageSize, row.imageSize], 1), { tintColor }]} />
      </View>
    ))}
  </View>;
}

