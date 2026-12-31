import { FoodUnlockNotice } from './FoodUnlockNotice';
import { useScreenReady } from '../components/GameImage';
import { serviceImages } from '../components/screenArtwork';
import { salesAssets } from '../components/SalesWindow';
import { itemIcons } from '../components/ItemIcon';
import { itemArt } from '../components/itemArt';
import { shopArt } from '../components/shopArt';
import { staffArt } from '../components/staffArt';
import { preloadArtwork, useArtwork } from '../hooks/useArtwork';
import { roasterArt } from '../components/roasterArt';
import { flowerGrillArt, flowerProduct, flowerStages } from '../components/flowerArt';
import { Phone, phoneImages } from './Phone';
import { preloadForecast } from './TodayForecast';
import { YesterdayBusiness, preloadYesterday } from './YesterdayBusiness';
import { useEffect, useState } from 'react';
import { PrepDashboard, type PrepPanel } from './PrepDashboard';
import { PrepEditor, preloadPrepEditors } from './PrepEditor';
import { forecastShift } from '../engine/game';
import type { Save } from '../types/game';
import { IngredientShop, preloadIngredientShop } from './IngredientShop';
import { TitleCollectionPanel } from './ProgressionPanel';
import { preloadRecipePanel, RecipePanel } from './RecipePanel';
import { SellingMenu, preloadSellingMenu } from './SellingMenu';

const panelImages: Partial<Record<PrepPanel, number[]>> = {
  phone: phoneImages,
  manager: [...salesAssets, ...Object.values(shopArt)],
  staff: [...salesAssets, ...Object.values(staffArt)],
  items: [...salesAssets, ...Object.values(itemArt), ...Object.values(itemIcons)],
};
const empty: number[] = [];

export function Prep({ save, onTitle }: { save: Save; onTitle: () => void }) {
  const [requested, setPanel] = useState<PrepPanel | null>(null);
  const panelReady = useArtwork(requested ? panelImages[requested] ?? empty : empty);
  const panel = panelReady ? requested : null;
  const visible = useScreenReady();
  const forecast = forecastShift(save);
  const hasRoast = save.foodProgress?.unlocked.includes('roastedSweetPotato');
  useEffect(() => { if (hasRoast) void preloadArtwork(Object.values(roasterArt)); }, [hasRoast]);
  const hasFlower = save.foodProgress?.unlocked.includes('gukhwappang');
  useEffect(() => {
    if (hasFlower) void preloadArtwork([flowerGrillArt, flowerProduct, ...Object.values(flowerStages)]);
  }, [hasFlower]);

  useEffect(() => {
    if (!visible) return;
    // Start likely destinations first. Opening a panel can jump ahead of this queue.
    let cancelled = false;
    async function warmPanels() {
      for (const load of [() => preloadArtwork(serviceImages), preloadIngredientShop, preloadSellingMenu,
        preloadPrepEditors, preloadForecast, preloadRecipePanel, preloadYesterday]) {
        if (cancelled) return;
        await load();
      }
    }
    void warmPanels();
    return () => { cancelled = true; };
  }, [visible]);

  const closePanel = () => setPanel(null);
  return <>{!panel && <FoodUnlockNotice />}<PrepDashboard save={save} forecast={forecast} panel={panel} select={setPanel} close={closePanel} onTitle={onTitle} details={<>
    {panel === 'phone' && <Phone save={save} close={closePanel} />}
    {panel === 'forecastOrder' && <IngredientShop save={save} onClose={() => setPanel('forecast')} />}
    {panel === 'ingredients' && <IngredientShop save={save} onClose={closePanel} />}
    {panel === 'selling' && <SellingMenu save={save} close={closePanel} />}
    {panel === 'recipes' && <RecipePanel save={save} close={closePanel} />}
    {panel === 'collection' && <TitleCollectionPanel close={closePanel} />}
    {panel === 'yesterday' && <YesterdayBusiness save={save} close={closePanel} />}
    {(panel === 'prices' || panel === 'bundle' || panel === 'hours') &&
      <PrepEditor key={panel} kind={panel} save={save} close={closePanel} />}
  </>} /></>;
}
