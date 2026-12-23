import { Image, View } from 'react-native';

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

function slices(length: number, sourceLength: number, sourceCap: number, cap: number, overlap: number) {
  const edge = Math.min(cap, length / 2);
  const targetEdges = [0, edge, length - edge, length] as const;
  const sourceEdges = [0, sourceCap, sourceLength - sourceCap, sourceLength] as const;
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
  source: number; box: Rect; scale: number; caps?: [number, number, number, number]; tintColor?: string; overlap?: number;
}) {
  const bounds = rect(box, scale);
  if (!caps) return <Image accessible={false} source={source} resizeMode="contain" fadeDuration={0} style={bounds} />;
  const [width, height, sourceCap, displayCap] = caps;
  const columns = slices(bounds.width, width, sourceCap, displayCap * scale, overlap);
  const rows = slices(bounds.height, height, sourceCap, displayCap * scale, overlap);
  return <View pointerEvents="none" style={bounds}>
    {rows.flatMap((row, y) => columns.map((column, x) => row.size > 0 && column.size > 0 &&
      <View key={y * 3 + x} style={[rect([column.start, row.start, column.size, row.size], 1), { overflow: 'hidden' }]}>
        <Image accessible={false} source={source} fadeDuration={0} resizeMode="stretch"
          style={[rect([column.offset, row.offset, column.imageSize, row.imageSize], 1), { tintColor }]} />
      </View>
    ))}
  </View>;
}

