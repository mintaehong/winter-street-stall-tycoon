import { staffArt } from '../components/staffArt';
import { shopArt } from '../components/shopArt';
import { HoursEditor, hoursAssets } from './HoursEditor';
import { PriceEditor, priceAssets } from './PriceEditor';
import { BundleEditor, bundleAssets } from './BundleEditor';
import { preloadArtwork } from '../hooks/useArtwork';
import type { Save } from '../types/game';
type Editor = 'hours' | 'prices' | 'bundle';
export function preloadPrepEditors() {
  return preloadArtwork([...new Set([...hoursAssets, ...priceAssets, ...bundleAssets, ...Object.values(shopArt), ...Object.values(staffArt)])]);
}

export function PrepEditor({ kind, save, close }: { kind: Editor; save: Save; close: () => void }) {
  if (kind === 'hours') return <HoursEditor save={save} close={close} />;
  if (kind === 'prices') return <PriceEditor save={save} close={close} />;
  return <BundleEditor save={save} close={close} />;
}
