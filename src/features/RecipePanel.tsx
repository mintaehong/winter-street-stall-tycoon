import { useContext, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { Image } from '../components/GameImage';
import { collectionArt as a, foodPictures, recipePictures } from '../components/collectionArt';
import { Caption, Frame } from '../components/CollectionLayout';
import { Box, center, green, Label, MaterialList, MaterialScale, pale, Picture, row } from '../components/MaterialLayout';
import { Icon } from '../components/ShopScene';
import { rect } from '../components/ScaledArt';
import { SalesWindow, salesAssets } from '../components/SalesWindow';
import { hoursArt } from '../components/hoursArt';
import { itemArt } from '../components/itemArt';
import { menuArt } from '../components/sellingMenuArt';
import { materialArt as m } from '../components/materialArt';
import { overviewArt } from '../components/overviewArt';
import { priceArt } from '../components/priceArt';
import { shopArt as shop } from '../components/shopArt';
import { foods, foodIds, type FoodId } from '../config/foods';
import { isHiddenRecipe, productRecipes, recipes, type RecipeId } from '../config/progression';
import { isFoodUnlocked } from '../engine/foods';
import { recipeState } from '../engine/progression';
import { useArtwork, preloadArtwork } from '../hooks/useArtwork';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { FoodUnlockNotice } from './FoodUnlockNotice';
import { FoodDetail, RecipeDetail, Silhouette } from './RecipeDetail';

const artwork = [...salesAssets, ...Object.values(a), ...Object.values(foodPictures), m.tab_active, m.tab_idle,
  hoursArt.hours_summary, itemArt.notification_dot, itemArt.title_ribbon, itemArt.dialog_frame, itemArt.stamp_claimed,
  menuArt.icon_recipe_book, overviewArt.icon_prep_fame, overviewArt.icon_forecast, priceArt.icon_cost,
  priceArt.icon_revenue, priceArt.icon_coin_pouch, shop.card, shop.card_selected, shop.selected_check, shop.lock,
  shop.grill_flower, shop.grill_fish, shop.pay_normal, shop.pay_normal_disabled, shop.discount, shop.play, shop.fame_fill, shop.fame_track];
export const preloadRecipePanel = () => preloadArtwork(artwork);
const filters = ['전체','보유','미해금'] as const;
const order: FoodId[] = ['fish','gukhwappang','roastedSweetPotato','hotteok','eomuk'];
const tabs = [...order,...foodIds.filter(id => !order.includes(id))];

function FoodTabs({ save, food, select }: { save: Save; food: FoodId; select(id: FoodId): void }) {
  const s = useContext(MaterialScale);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [x, setX] = useState(0);
  const max = Math.max(0,tabs.length*170-4-740);
  const move = (value: number) => scroll.current?.scrollTo({x:Math.max(0,Math.min(value,max))*s});
  const read = useGame(state => state.readFood);
  const unread = save.foodProgress?.unread;
  useEffect(() => {
    if (unread?.includes(food)) void read(food);
  }, [food, unread, read]);
  return <>
    <Box at={[42,50,740,40]}>
      <ScrollView ref={scroll} horizontal bounces={false} showsHorizontalScrollIndicator={false}
        onScroll={e => setX(e.nativeEvent.contentOffset.x/s)} scrollEventThrottle={16}>
        <View style={{width:(tabs.length*170-4)*s,height:40*s}}>
          {tabs.map((id,i) => {
            const selected = food === id;
            const locked = !isFoodUnlocked(id,save.foodProgress);
            const name = foods[id].name;
            return <Frame key={id} at={[i*170,3,166,37]} source={selected ? m.tab_active : m.tab_idle}
              slice={selected ? [750,102,13] : [675,102,13]} selected={selected}
              label={name+(locked ? ' 미해금' : '')} onPress={() => {
                select(id);
                move(Math.min(i*170,Math.max(x,i*170+166-740)));
              }}>
              <Picture source={id === 'gukhwappang' ? recipePictures.flowerCream : foodPictures[id]} w={48} h={30} />
              <Label size={16} color={selected ? pale : undefined}>{name}</Label>
              {locked && <Picture source={shop.lock} w={17} h={18} />}
              {unread?.includes(id) && <Icon source={itemArt.notification_dot} at={[152,-3,12,12]} />}
            </Frame>;
          })}
        </View>
      </ScrollView>
    </Box>
    {([-1,1] as const).map(dir => (dir < 0 ? x > 1 : max-x > 1) &&
      <View key={dir} pointerEvents="box-none" style={[rect([dir < 0 ? 20 : 748,53,56,37],s),{ transform:[{scaleX:dir}] }]}>
        <View pointerEvents="none" style={[rect([0,0,34,37],s),{
          backgroundImage:'linear-gradient(90deg, rgba(35,70,103,0) 0%, rgba(35,70,103,0.48) 60%, #234667 100%)',
        }]} />
        <Pressable accessibilityRole="button" accessibilityLabel={dir < 0 ? '이전 음식' : '다음 음식'}
          style={[rect([28,0,28,37],s),center]} hitSlop={4} onPress={() => move(x+dir*170)}>
          <Image accessible={false} source={a.tab_arrow} resizeMode="contain" style={{width:10*s,height:16*s,tintColor:pale}} />
        </Pressable>
      </View>)}
  </>;
}

function Card({ id, selected, locked, owned, selling, select, index }: {
  id: RecipeId; selected: boolean; locked: boolean; owned: boolean; selling: boolean; select(): void; index: number;
}) {
  const s = useContext(MaterialScale);
  const { unlock } = recipes[id];
  const hidden = !owned && isHiddenRecipe(id);
  const name = hidden ? '???' : recipes[id].name;
  const purchase = !locked && unlock.kind === 'purchase';
  const status = hidden ? '히든 레시피' : locked ? '잠금' : owned ? '보유' : purchase ? '구매 가능' : '조건 미달';
  const badge = hidden ? a.badge_hidden : locked ? undefined : owned ? a.badge_owned : purchase ? a.badge_purchase : a.badge_condition;
  return <Frame at={[index%3*131,Math.floor(index/3)*117,126,112]} source={selected ? shop.card_selected : shop.card}
    slice={[573,453,14]} label={name+' '+status+(selling ? ' 판매 중' : '')} selected={selected} disabled={locked} onPress={select}>
    {selected && <>
      <Box at={[0,0,126,112]} source={a.selection_ring} />
      <Icon at={[5,5,18,18]} source={shop.selected_check} />
    </>}
    {hidden ? <Silhouette id={id} small /> : <Box at={selling ? [16,11,91,54] : [15,6,96,57]} style={owned || Platform.OS === 'ios' ? {} : { filter: 'saturate(0.55)' }}>
      <Image source={recipePictures[id]} accessible={false} resizeMode="contain" style={{width:'100%',height:'100%'}} />
      {/* Expo Go on iOS can ignore saturate filters. Blend the same alpha mask at zero saturation. */}
      {!owned && Platform.OS === 'ios' && <Image accessible={false} source={recipePictures[id]} resizeMode="contain"
        style={{position:'absolute',width:'100%',height:'100%',tintColor:'#888888',mixBlendMode:'saturation',opacity:0.45}} />}
    </Box>}
    <Caption at={[4,64,118,21]} size={Math.min(13.5,125/name.length)}>{name}</Caption>
    <Box at={owned ? [38,87,50,19] : [24,87,78,19]} source={badge} style={{...row,...center,gap:3*s}}>
      {!hidden && !owned && <Picture source={purchase ? m.icon_prep_cash : shop.lock} w={15} />}
      <Label size={11.4} color={owned ? green : '#784322'}>{status}</Label>
    </Box>
    {selling && <Box at={[87,4,35,14]} style={{ ...center, borderRadius:7*s,backgroundColor:'#537332' }}>
      <Label color={pale} size={9}>판매 중</Label>
    </Box>}
  </Frame>;
}

export function RecipePanel({ save, close }: { save: Save; close(): void }) {
  const busy = useGame(state => state.busy);
  const ready = useArtwork(artwork);
  const [food, setFood] = useState<FoodId>('fish');
  const [filter, setFilter] = useState<typeof filters[number]>('전체');
  const [selection, select] = useState<RecipeId>();
  const state = recipeState(save);
  const ids = productRecipes(food);
  // Keep the undiscovered silhouette on the first spread of the book.
  const secret = ids.findIndex(id => isHiddenRecipe(id) && !state.unlocked.includes(id));
  if (secret > 5) ids.splice(5,0,...ids.splice(secret,1));
  const locked = !isFoodUnlocked(food,save.foodProgress);
  const installed = save.equipment.some(e => e.foodId === food);
  const owned = locked ? [] : ids.filter(id => state.unlocked.includes(id));
  const visible = locked || filter === '전체' ? ids : ids.filter(id => owned.includes(id) === (filter === '보유'));
  const current = selection && visible.includes(selection) ? selection : visible[0];
  if (!ready) return null;
  return <SalesWindow title="레시피 도감" save={save} busy={busy} close={close} overlay={<FoodUnlockNotice />}>
    {s => <>
      <FoodTabs save={save} food={food} select={id => {
        if (id !== food) { setFood(id); select(undefined); setFilter('전체'); }
      }} />
      <Frame at={[42,94,413,281]} source={m.list_panel} slice={[1467,999,17]} />
      <Frame at={[459,94,344,281]} source={m.summary_panel} slice={[831,1002,17]} />
      <Box at={[54,103,146,24]} style={{...row,gap:6*s}}>
        <Picture source={menuArt.icon_recipe_book} w={31} h={24} />
        <Label size={14}>수집</Label><Label size={14} color="#99360e">{owned.length} / {ids.length}종</Label>
        {!!ids.length && owned.length === ids.length && <Picture source={overviewArt.icon_prep_fame} w={18} />}
      </Box>
      {!locked && filters.map((name,i) => <Frame key={name} at={[202+81*i,102,77,27]} label={name}
        source={filter === name ? m.filter_active : m.filter_idle} slice={[filter === name ? 342 : 333,84,10]}
        selected={filter === name} onPress={() => { if (name !== filter) { setFilter(name); select(undefined); } }}>
        <Label size={12.8}>{name}</Label>
      </Frame>)}
      <MaterialList key={food+filter} at={[51,135,393,229]} bar={4}>
        <View style={{ height:Math.max(0,Math.ceil(visible.length/3)*117-5)*s }}>
          {visible.map((id,index) => <Card key={id} index={index} id={id} selected={!locked && installed && current === id}
            locked={locked || !installed} owned={owned.includes(id)} selling={state.active.includes(id)} select={() => select(id)} />)}
        </View>
      </MaterialList>
      {!visible.length && <Caption at={[53,205,390,48]} size={16}>{ids.length ? '해당하는 레시피가 없어요.' : '레시피를 준비하고 있어요.'}</Caption>}
      {locked || !ids.length ? <FoodDetail save={save} food={food} /> : !installed ?
        <Caption at={[475,180,310,75]} lines={2} size={16}>가게 관리에서 {foods[food].name} 조리기구를 설치하면 레시피를 이용할 수 있어요.</Caption>
        : current ? <RecipeDetail save={save} id={current} /> : <Caption at={[480,200,300,55]}>다른 필터를 선택해 주세요.</Caption>}
    </>}
  </SalesWindow>;
}
