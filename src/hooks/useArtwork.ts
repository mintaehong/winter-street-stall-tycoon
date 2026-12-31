import { useEffect, useState } from 'react';
import { Image, Platform } from 'react-native';
import { Asset } from 'expo-asset';

type Artwork = readonly number[];
const ready = new Set<number>();
const pending = new Map<number, Promise<void>>();

async function prepare(source: number) {
  if (Platform.OS === 'web') {
    const image = new window.Image();
    image.src = Asset.fromModule(source).uri;
    if (image.decode) await image.decode();
    else await Image.prefetch(image.src);
  } else {
    const uri = Image.resolveAssetSource(source)?.uri;
    if (uri && /^https?:/.test(uri)) {
      if (!await Image.prefetch(uri)) return;
    } else {
      await Asset.fromModule(source).downloadAsync();
    }
  }
  ready.add(source);
}

function load(source: number) {
  if (ready.has(source)) return;
  const current = pending.get(source);
  if (current) return current;
  const task = prepare(source).catch(() => {
    // Let Image try normally, and retry the preload on a later visit.
  }).finally(() => pending.delete(source));
  pending.set(source, task);
  return task;
}

export async function preloadArtwork(images: Artwork) {
  await Promise.all(images.map(load));
}

// Pass a stable, module-level list. A warm screen can render on its first commit.
export function useArtwork(images: Artwork) {
  const [finished, finish] = useState<Artwork>();
  const loaded = finished === images || images.every(source => ready.has(source));
  useEffect(() => {
    if (loaded) return;
    let active = true;
    const done = () => { if (active) finish(images); };
    const timeout = setTimeout(done, 2500);
    void preloadArtwork(images).then(done);
    return () => { active = false; clearTimeout(timeout); };
  }, [images, loaded]);
  return loaded;
}
