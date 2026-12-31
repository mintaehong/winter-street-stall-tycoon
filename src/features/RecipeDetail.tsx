import { Fragment, useRef, useState } from 'react';
import { Image } from '../components/GameImage';
import { Box, center, green, Label, pale, Picture, red } from '../components/MaterialLayout';
import { collectionArt as a, foodPictures, recipePictures } from '../components/collectionArt';
import { Caption, deviceFor, Frame } from '../components/CollectionLayout';
import { Icon } from '../components/ShopScene';
import { hoursArt } from '../components/hoursArt';
import { itemArt } from '../components/itemArt';
import { materialArt as m } from '../components/materialArt';
import { overviewArt } from '../components/overviewArt';
import { priceArt } from '../components/priceArt';
import { shopArt as shop } from '../components/shopArt';
import { won } from '../components/ui';
import { foods, type FoodId } from '../config/foods';
import { discounted, discountRates } from '../config/items';
import { balance } from '../config/balance';
import { isRoast, rawFor, isHiddenRecipe, recipes, type RecipeId } from '../config/progression';
import { initialFoodProgress } from '../engine/foods';
import { offer, type AdResult } from '../engine/items';
import { baseSales, masteryProgress, recipeState } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { TestAd } from './Rewards';

const number = (v: number) => v.toLocaleString('ko-KR');
const clamp = (n: number) => Math.max(0, Math.min(1,n));

function Gauge({ x, y, w, fraction }: { x: number; y: number; w: number; fraction: number }) {
  return <Box at={[x,y,w,13]}>
    <Frame at={[0,0,w,13]} source={shop.fame_track} slice={[1140,42,6]} />
    {fraction > 0 && <Box at={[0,0,w*clamp(fraction),13]} style={{ overflow: 'hidden' }}>
      <Frame at={[0,0,w,13]} source={shop.fame_fill} slice={[1140,42,6]} />
    </Box>}
  </Box>;
}

export function FoodDetail({ save, food }: { save: Save; food: FoodId }) {
  const { name, unlock: condition } = foods[food];
  const unlock = save.foodProgress?.unlocked.includes(food) ? null : condition;
  const device = deviceFor(food);
  const value = unlock?.value((save.foodProgress ?? initialFoodProgress()).achievements) ?? 0;
  const target = unlock?.target ?? 0;
  const fraction = target > 0 ? clamp(value/target) : 0;
  const remaining = number(target-value) + (unlock?.unit ?? '');
  const sales = food === 'gukhwappang';
  const object = name + ((name.charCodeAt(name.length-1) - 0xac00) % 28 ? '을' : '를');
  return <>
    <Icon source={foodPictures[food]} at={[488,102,119,92]} />
    <Caption at={[610,105,167,42]} size={22}>{name}</Caption>
    <Frame at={[641,150,108,25]} source={a.badge_locked} slice={[324,75,12,11]}>
      {unlock && <Picture source={shop.lock} w={17} />}<Label>{unlock ? '미해금' : '해금 완료'}</Label>
    </Frame>
    <Frame at={[469,200,324,113]} source={hoursArt.hours_summary} slice={[1272,192,10]}>
      {unlock ? <>
        {sales && <Icon at={[16,9,40,23]} source={foodPictures.fish} />}
        <Caption at={[55,6,224,27]} size={15}>{unlock.description}</Caption>
        {target > 0 && <>
          <Box at={[17,34,220,21]} style={{justifyContent:'center'}}>
            <Label size={15}>{number(value)} / {number(target)}{unlock.unit}</Label>
          </Box>
          <Caption at={[263,34,50,21]} size={16} color={red}>{Math.floor(fraction*100)}%</Caption>
          <Gauge x={16} y={57} w={292} fraction={fraction} />
        </>}
        <Caption at={[12,73,300,18]} size={14} color={red}>{unlock.remaining(remaining)}</Caption>
        <Caption at={[12,91,300,18]}>{object} 해금할 수 있어요!</Caption>
      </> : <Label size={16}>레시피를 준비하고 있어요.</Label>}
    </Frame>
    {device && <Icon source={device.image} at={[474,322,109,45]} />}
    <Caption at={device ? [587,317,207,50] : [470,317,320,50]} lines={2} size={12}>
      {device ? '가게 관리에서 '+device.name+'을 구매하면\n'+name+'을 만들 수 있어요.' : '아직 판매할 수 없는 음식이에요.'}
    </Caption>
  </>;
}

function Payment({ save, id, price }: { save: Save; id: RecipeId; price: number }) {
  const [watching, watch] = useState<Save>();
  const [failed, fail] = useState(false);
  const pending = useRef(false);
  const { busy, checkout, error } = useGame();
  const adPrice = discounted(price,'recipe');
  const available = offer(save,'recipe',price) !== undefined;
  const pay = async (result: AdResult | 'normal') => {
    if (pending.current || busy) return;
    watch(undefined);
    fail(result === 'failed');
    if (result === 'declined' || result === 'failed') return;
    const expected = result === 'normal' ? save : watching;
    if (!expected) return;
    pending.current = true;
    try { await checkout(expected,{ target: 'recipe', id },result); }
    finally { pending.current = false; }
  };
  return <>
    {[false,true].map(ad => {
      const cost = ad ? adPrice : price;
      const balance = save.cash-cost;
      const disabled = balance < 0 || (ad && !available);
      const source = ad ? disabled ? m.button_order_disabled : m.button_order : disabled ? shop.pay_normal_disabled : shop.pay_normal;
      const label = ad ? '광고 보고 구매' : '일반 구매';
      const y = ad ? 305 : 243;
      const message = ad && failed ? '광고 시청 실패 · 결제되지 않았어요.' : balance < 0 ? won(-balance)+' 부족'
        : disabled ? '오늘은 광고 할인이 없어요.' : '구매 후 잔액 '+won(balance);
      return <Fragment key={label}>
        <Frame at={[470,y,322,ad ? 42 : 40]} source={source} slice={ad ? [774,171,35,18] : [792,132,27,15]}
          disabled={disabled || busy || !!watching} label={label+' '+won(cost)} onPress={() => ad ? watch(save) : void pay('normal')}>
          {ad && <Icon at={[16,12,16,17]} source={shop.play} />}
          <Caption at={[ad ? 30 : 5,0,ad ? 127 : 150,39]} color={ad ? pale : undefined} size={ad ? 15 : 17}>{label}</Caption>
          <Box at={[159,7,0.8,25]} style={{ backgroundColor: '#88380955' }} />
          <Caption at={[165,0,151,39]} size={17} color={ad ? pale : red}>{won(cost)}</Caption>
        </Frame>
        <Caption at={[470,y+41,322,18]} size={12} color={disabled || (failed && ad) ? red : ad ? green : undefined}>{message}</Caption>
      </Fragment>;
    })}
    <Box at={[706,294,81,20]} source={shop.discount} style={center}><Label size={11}>{discountRates.recipe}% 할인</Label></Box>
    {watching && <TestAd done={pay} />}
    {error && <Box at={[470,282,322,22]} style={{ ...center, backgroundColor:'#ffe8c8' }}><Label color={red}>{error}</Label></Box>}
  </>;
}

function Goal({ save, id, owned }: { save: Save; id: RecipeId; owned: boolean }) {
  const { product, unlock } = recipes[id];
  if (owned || unlock.kind !== 'mastery') return <Frame at={[469,307,324,57]} source={hoursArt.hours_summary} slice={[1272,192,10]}>
    <Picture w={21} source={owned ? itemArt.stamp_claimed : shop.lock} />
    <Label size={15} color={owned ? green : undefined}>{owned ? '보유 완료' : unlock.kind === 'event' ? unlock.requirement : '조리기구 설치 필요'}</Label>
  </Frame>;
  const value = Math.min(unlock.count,isRoast(id) ? baseSales(save,id) : masteryProgress(save,unlock.metric,undefined,product));
  const name = isRoast(id) ? recipes[rawFor(id)].ingredient : foods[product].name;
  const label = name + (unlock.metric === 'sold' ? ' 누적 판매' : unlock.metric === 'owner' ? ' 직접 제조 성공' : ' 최고 품질 제조');
  if (id === 'roastBrulee') return <Frame at={[469,307,324,57]} source={hoursArt.hours_summary} slice={[1272,192,10]}>
    <Caption at={[5,5,314,22]}>{label} {value} / {unlock.count}개</Caption>
    <Caption at={[5,28,314,22]}>군고구마 전체 판매 {masteryProgress(save,'sold',undefined,product)} / {balance.roast.bruleeSales}개</Caption>
  </Frame>;
  const alternative = 'alternativeMade' in unlock ? unlock.alternativeMade : 0;
  const made = alternative ? Math.min(alternative, masteryProgress(save,'made')) : 0;
  return <Frame at={[469,307,324,57]} source={hoursArt.hours_summary} slice={[1272,192,10]}>
    <Icon at={[12,7,18,18]} source={shop.lock} />
    <Caption at={[31,4,165,23]} size={14}>{label}</Caption>
    <Caption at={[194,4,124,23]} size={14} color={red}>{number(value)} / {number(unlock.count)}개</Caption>
    {alternative > 0 && <Caption at={[10,24,304,16]} size={12}>또는 정상 이상 제조 {number(made)} / {number(alternative)}개</Caption>}
    <Gauge x={13} y={alternative ? 41 : 32} w={298} fraction={Math.max(value/unlock.count, alternative ? made/alternative : 0)} />
  </Frame>;
}

export function RecipeDetail({ save, id }: { save: Save; id: RecipeId }) {
  const { name, product, unlock, cost, price, demand } = recipes[id];
  const owned = recipeState(save).unlocked.includes(id);
  const installed = save.equipment.some(e => e.foodId === product);
  const buy = !owned && installed && unlock.kind === 'purchase';
  if (!owned && isHiddenRecipe(id)) return <>
    <Silhouette id={id} />
    <Caption at={[485,246,290,40]} size={22}>???</Caption>
    <Caption at={[485,285,290,36]} size={16}>히든 레시피</Caption>
  </>;
  const kind = isHiddenRecipe(id) ? '히든 레시피' : unlock.kind === 'purchase' ? '구매 해금'
    : unlock.kind === 'event' ? (owned ? '이벤트 획득' : '이벤트 해금')
    : unlock.kind === 'basic' ? '기본 레시피' : unlock.metric === 'sold' ? '판매 실적 해금' : '제조 실적 해금';
  const metrics = [
    [priceArt.icon_cost,'개당 기준 원가',won(cost)], [priceArt.icon_revenue,'기본 판매가',won(price)],
    [priceArt.icon_coin_pouch,'개당 마진',won(price-cost)], isRoast(id) ? [overviewArt.icon_forecast,'기본 원물',recipes[rawFor(id)].ingredient]
      : [overviewArt.icon_forecast,'수요 지수',String(demand)],
  ] as const;
  return <>
    <Icon source={recipePictures[id]} at={buy ? [480,100,112,69] : [472,104,145,91]} />
    <Caption at={buy ? [597,101,188,35] : [618,110,170,45]} size={18}>{name}</Caption>
    <Frame at={buy ? [644,137,94,21] : [650,153,108,24]} source={owned ? a.badge_owned : a.badge_acquisition}
      slice={owned ? [150,57,9,8] : [324,72,12,11]}>
      <Label color={owned ? green : '#724025'}>{kind}</Label>
    </Frame>
    <Box at={[475,buy ? 173 : 201,313,0.75]} style={{backgroundColor:'#ddab72'}} />
    <Box at={[630,buy ? 179 : 210,0.75,buy ? 60 : 88]} style={{backgroundColor:'#ddab72'}} />
    {metrics.map(([icon,label,value],i) => <Box key={label} at={[474+i%2*160,(buy ? 177 : 206)+Math.floor(i/2)*(buy ? 34 : 50),156,buy ? 32 : 46]}>
      <Icon at={buy ? [1,6,23,20] : [2,6,36,33]} source={icon} />
      <Box at={buy ? [26,0,i === 0 ? 76 : 68,32] : [46,1,107,20]} style={{ justifyContent:'center' }}>
        <Label color="#724025" size={buy ? 11.3 : 11.8}>{label}</Label>
      </Box>
      <Box at={buy ? [i === 0 ? 102 : 94,0,i === 0 ? 47 : 55,32] : [46,20,107,25]} style={{justifyContent:'center'}}>
        <Label size={buy ? 13.5 : 17} color={i===2 ? green : undefined} style={{textAlign: buy ? 'right' : 'left'}}>{value}</Label>
      </Box>
    </Box>)}
    {buy ? <Payment key={id} save={save} id={id} price={unlock.cost} /> : <Goal save={save} id={id} owned={owned} />}
  </>;
}

export function Silhouette({ id, small }: { id: RecipeId; small?: boolean }) {
  return <Box at={small ? [15,6,96,57] : [544,125,174,115]} style={center}>
    <Image accessible={false} source={foodPictures[recipes[id].product]} resizeMode="contain" style={{ width:'100%', height:'100%', tintColor:'#765644' }} />
    <Box at={small ? [40,17,15,22] : [74,38,26,38]} source={a.hidden_question} />
  </Box>;
}
