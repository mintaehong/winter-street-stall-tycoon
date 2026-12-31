import { useContext } from 'react';
import { Box, MaterialScale } from './MaterialLayout';
import { Art, type Rect } from './ScaledArt';

// Preserve both rounded ends. For a sliver shorter than the caps, clip instead.
export function JournalBar({ at, source, ratio }: { at: Rect; source: number; ratio: number }) {
  const scale = useContext(MaterialScale);
  const [x,y,w,h] = at;
  const width = Math.max(0,Math.min(1,ratio))*w;
  if (!width) return null;
  return <Box at={[x,y,width,h]} style={{overflow:'hidden'}}>
    <Art source={source} scale={scale} box={[0,0,Math.max(h,width),h]}
      caps={[3*w,3*h,1.5*h,h/2,1,1/3]} overlap={0.25} />
  </Box>;
}
