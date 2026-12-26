import { Asset } from 'expo-asset';
import { flowerGrillArt, flowerProduct, flowerStages } from '../components/flowerArt';
import { Phone } from './Phone';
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

export function Prep({ save, onTitle }: { save: Save; onTitle: () => void }) {
  const [panel, setPanel] = useState<PrepPanel | null>(null);
  const forecast = forecastShift(save);
  const hasFlower = save.foodProgress?.unlocked.includes('gukhwappang');
  useEffect(() => {
    if (hasFlower) void Asset.loadAsync([flowerGrillArt, flowerProduct, ...Object.values(flowerStages)]).catch(() => {});
  }, [hasFlower]);

  useEffect(() => {
    void preloadForecast().catch(() => {});
    void preloadYesterday().catch(() => {});
    void preloadIngredientShop().catch(() => {});
    void preloadSellingMenu().catch(() => {});
    void preloadRecipePanel().catch(() => {});
    void preloadPrepEditors().catch(() => {});
  }, []);

  const closePanel = () => setPanel(null);
  return <PrepDashboard save={save} forecast={forecast} panel={panel} select={setPanel} close={closePanel} onTitle={onTitle} details={<>
    {panel === 'phone' && <Phone save={save} close={closePanel} />}
    {panel === 'forecastOrder' && <IngredientShop save={save} onClose={() => setPanel('forecast')} />}
    {panel === 'ingredients' && <IngredientShop save={save} onClose={closePanel} />}
    {panel === 'selling' && <SellingMenu save={save} close={closePanel} />}
    {panel === 'recipes' && <RecipePanel save={save} close={closePanel} />}
    {panel === 'collection' && <TitleCollectionPanel close={closePanel} />}
    {panel === 'yesterday' && <YesterdayBusiness save={save} close={closePanel} />}
    {(panel === 'prices' || panel === 'bundle' || panel === 'hours') &&
      <PrepEditor key={panel} kind={panel} save={save} close={closePanel} />}
  </>} />;
}
