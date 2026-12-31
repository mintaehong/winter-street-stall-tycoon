import { useContext, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { AccessibilityInfo, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { preloadArtwork, useArtwork } from '../hooks/useArtwork';
import { Image, ImageScreen } from '../components/GameImage';
import { Box, center, Control, Label, MaterialScale, pale } from '../components/MaterialLayout';
import { Caption, Frame } from '../components/CollectionLayout';
import { JournalBar } from '../components/JournalBar';
import { rect } from '../components/ScaledArt';
import { Icon } from '../components/ShopScene';
import { collectionArt, recipePictures } from '../components/collectionArt';
import { itemIcons } from '../components/ItemIcon';
import { journalArt as a, yesterdayArt } from '../components/yesterdayArt';
import { landscapeArt } from '../components/landscapeArt';
import { hoursArt } from '../components/hoursArt';
import { itemArt } from '../components/itemArt';
import { materialArt as m } from '../components/materialArt';
import { overviewArt as o } from '../components/overviewArt';
import { shopArt } from '../components/shopArt';
import { menuArt } from '../components/sellingMenuArt';
import { priceArt } from '../components/priceArt';
import { promotionPercent, won } from '../components/ui';
import { winterDate } from '../engine/calendar';
import { todayPromotion } from '../engine/bundlePromotion';
import { remarkText } from '../engine/ownerRemark';
import { journalState, orderCompletion } from '../engine/yesterday';
import type { Result, Save } from '../types/game';
import { YesterdaySales } from './YesterdaySales';
import { YesterdayRest } from './YesterdayRest';

const colors = { green:'#286921', orange:'#c66b12', red:'#ac321c', gray:'#888078' };
const brown = '#7b411e';
const states = {
  profit: { name:'흑자', color:colors.green, panel:hoursArt.hours_summary, icon:a.profit_coins, owner:yesterdayArt.owner, female:a.owner_female_joy },
  loss: { name:'적자', color:colors.red, panel:a.panel_loss, icon:a.loss_coins, owner:a.owner_worried, female:a.owner_female_worried },
  rest: { name:'휴무', color:'#374f69', panel:a.panel_rest, icon:a.moon_pillow, owner:a.owner_rest, female:a.owner_female_rest },
  even: { name:'손익분기', color:'#806248', panel:a.panel_even, icon:m.icon_prep_cash, owner:landscapeArt.prep_owner_default, female:landscapeArt.setup_character_female },
};
const artwork = [...Object.values(a),...Object.values(recipePictures),yesterdayArt.owner,landscapeArt.prep_owner_default,
  landscapeArt.setup_character_female,m.winter_street,m.list_panel,m.status_panel,m.material_sign,m.close,m.icon_prep_cash,
  m.icon_prep_calendar,m.icon_cart,m.button_order,m.filter_active,m.filter_idle,m.scroll_thumb,m.scroll_track,collectionArt.tab_arrow,
  o.prep_stall_lv1,o.icon_prep_energy,o.icon_prep_visitors,o.icon_prep_inventory,o.icon_prep_warning,o.icon_prep_fame,
  o.icon_sales_menu,o.icon_bundle,o.icon_sales_price,itemIcons.grant,itemIcons.sns,itemArt.dialog_frame,itemArt.title_ribbon,
  itemArt.stamp_claimed,priceArt.icon_cost,priceArt.icon_revenue,priceArt.icon_coin_pouch,shopArt.fame_track,
  menuArt.icon_recipe_book,hoursArt.hours_summary];
export const preloadYesterday = () => preloadArtwork(artwork);

function Value({ x, y, width, text, size = 14, color }: {
  x: number; y: number; width: number; text?: string; size?: number; color?: string;
}) {
  return <Box at={[x,y-12,width,24]} style={{justifyContent:'center'}}>
    <Label size={size} color={text == null ? colors.gray : color}
      style={{textAlign:'right',fontVariant:['tabular-nums']}}>{text ?? '미집계'}</Label>
  </Box>;
}

function Ledger({ r }: { r: Result }) {
  const state = journalState(r);
  const { name, color, panel, icon } = states[state];
  const amount = (r.profit > 0 ? '+' : '')+won(r.profit);
  const even = state === 'even';
  const expenses = [
    [186,'매출',priceArt.icon_revenue,r.revenue],
    [218,'재료비',priceArt.icon_cost,r.ingredientCost+(r.expiredIngredientCost ?? 0)],
    [243,'생활비',priceArt.icon_coin_pouch,r.living],
    [268,'가게 유지비',o.prep_stall_lv1,r.upkeep ?? r.expenses?.upkeep],
    [293,'직원 급여',itemIcons.grant,r.expenses?.employeeWages],
    [328,'총지출',o.icon_sales_price,r.revenue-r.profit],
  ] as const;
  return <>
    <Frame at={[73,62,265,77]} source={panel} slice={state === 'profit' ? [1272,192,10] : [795,231,11]} />
    <Icon at={[80,70,80,60]} source={icon} />
    <Caption at={[157,69,even ? 95 : 119,26]} size={even ? 13 : 15}>어제의 순이익</Caption>
    <Box at={even ? [256,72,70,21] : [277,72,43,21]} source={a[`badge_${state}`]} style={center}>
      <Label size={12} color={pale}>{name}</Label>
    </Box>
    <Caption at={[157,91,174,42]} size={Math.min(30,290/amount.length)} color={color}>{amount}</Caption>
    <Icon at={[81,147,22,22]} source={menuArt.icon_recipe_book} />
    <Caption at={[106,145,65,26]} size={15}>손익 장부</Caption>
    <Box at={[185,158,141,1]} source={a.divider} />
    <Box at={[83,201,243,1]} source={a.divider} />
    <Box at={[74,311,263,34]} source={a.expense} />
    {expenses.map(([y,label,image,value]) => <Box key={label} at={[82,y-12,242,24]}>
      <Icon at={[0,1,22,22]} source={image} />
      <Box at={[30,0,79,24]} style={{justifyContent:'center'}}><Label>{label}</Label></Box>
      <Value x={104} y={12} width={138} size={y === 328 || y === 186 ? 16 : 14.5}
        text={value == null ? undefined : won(value)} color={y === 328 ? colors.red : undefined} />
    </Box>)}
  </>;
}

function Stats({ save, r, open, trigger }: {
  save: Save; r: Result; open(): void; trigger: RefObject<ComponentRef<typeof Pressable> | null>;
}) {
  const s = useContext(MaterialScale);
  const production = r.production && Object.values(r.production);
  const total = (key: 'made'|'failed') => production?.reduce((sum,row) => sum+row[key],0);
  const { ratio, tone } = orderCompletion(r);
  const bonus = todayPromotion(save)?.multiplierBonus;
  const delta = r.fame?.delta;
  const sold = r.sold > 0;
  const noBundles = r.traffic ? 0 : undefined;
  function metric(right: boolean, y: number, image: number, name: string, value: number | undefined, unit: string,
    color?: string, format?: (n: number) => string) {
    const arrow = sold && !right && y === 127;
    const left = right ? 571 : 362;
    const valueStart = name === '할인 금액' ? 95 : 130;
    return <Box at={[left,y-13,200,26]}>
      <Icon at={[5,2,22,22]} source={image} />
      <Box at={[32,0,101,26]} style={{justifyContent:'center'}}><Label size={12.5}>{name}</Label></Box>
      <Value x={valueStart} y={13} width={(arrow ? 172 : 188)-valueStart}
        text={value == null ? undefined : format ? format(value) : value.toLocaleString('ko-KR')+unit} color={color} />
      {arrow && <Icon at={[179,6,10,14]} source={collectionArt.tab_arrow} />}
    </Box>;
  }
  return <>
    {['제조 및 판매','손님 현황'].map((name,i) => <Box key={name} at={[362+209*i,61,200,24]} source={a.section} style={center}>
      <Label size={14}>{name}</Label>
    </Box>)}
    <Box at={[566,62,1,127]} source={a.divider} />
    <Box at={[566,218,1,52]} source={a.divider} />
    {metric(false,101,itemArt.stamp_claimed,'제조 성공',total('made'),'개')}
    {metric(false,127,m.icon_cart,'판매 수량',r.sold,'개')}
    {sold && <Pressable ref={trigger} accessibilityRole="button" accessibilityLabel={'판매 수량 '+r.sold+'개, 메뉴별 판매 실적'}
      onPress={open} style={({pressed}) => [rect([362,114,200,26],s),pressed && {backgroundColor:'#b65b1822'}]} />}
    {metric(false,153,o.icon_prep_inventory,'남은 음식',r.wasteBreakdown?.unsold,'개')}
    {metric(false,179,o.icon_prep_warning,'제조 실패',total('failed'),'개',total('failed') ? colors.red : undefined)}
    {metric(true,101,o.icon_prep_visitors,'방문 손님',r.visits,'명')}
    {metric(true,127,m.icon_prep_cash,'구매 손님',r.buyers,'명')}
    {metric(true,153,a.departed,'돌아간 손님',r.lost,'명',r.lost > 0 ? colors.red : undefined)}
    {metric(true,179,o.icon_sales_menu,'주문 완료율',ratio,'%',colors[tone],n => Math.round(n*100)+'%')}
    <Box at={[603,190,156,6]} source={ratio == null ? a.rate_gray : shopArt.fame_track} />
    {ratio != null && <JournalBar at={[603,190,156,6]} source={a[`rate_${tone}`]} ratio={ratio} />}
    {metric(false,231,o.icon_bundle,'묶음 판매',r.mixedSales?.bundles ?? noBundles,'건')}
    {metric(false,258,o.icon_sales_price,'할인 금액',r.mixedSales?.discount ?? noBundles,'원')}
    {metric(true,231,itemIcons.sns,'할인 입소문 효과',bonus,'',bonus ? colors.green : undefined,
      n => (n > 0 ? '+' : '')+promotionPercent(n))}
    {metric(true,258,o.icon_prep_fame,'유명세',delta,'점',delta ? delta > 0 ? colors.green : colors.red : undefined,
      n => (n > 0 ? '+' : '')+n+'점')}
  </>;
}

function Comment({ save, result }: { save: Save; result: Result }) {
  const state = journalState(result);
  const female = save.character.gender === 'female';
  const portrait = female ? states[state].female : states[state].owner;
  const message = state === 'rest' ? '어제 푹 쉬었으니 오늘은 힘내서 장사해 볼까?' : remarkText(save,result);
  const split = state === 'rest' ? message.indexOf(' 오늘은') : message.search(/[.!?…] /)+1;
  const second = split > 0 ? message.slice(split).trim() : '';
  return <>
    <Box at={[363,291,62,60]} style={{overflow:'hidden'}}>
      <Icon source={portrait} at={female && state === 'even' ? [-19,-11,100,112.5]
        : !female && state === 'profit' ? [-2,0,66,60] : [0,0,62,60]} />
    </Box>
    <Box at={[426,294,345,54]} source={a.bubble} />
    {second ? <>
      <Caption at={[445,300,318,22]} size={13.5} color={brown}>{message.slice(0,split).trim()}</Caption>
      <Caption at={[445,320,318,22]} size={13.5}>{second}</Caption>
    </> : <Caption at={[445,297,318,48]} size={13.5} lines={2} color={brown}>{message}</Caption>}
  </>;
}

export function YesterdayBusiness({ save, close }: { save: Save; close(): void }) {
  const [s, setScale] = useState(0);
  const [sales, setSales] = useState(false);
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  const last = save.history.at(-1);
  const result = last?.day === save.day-1 ? last : undefined;
  const dismiss = () => {
    setSales(false);
    requestAnimationFrame(() => {
      const node = trigger.current;
      if (!node) return;
      if (Platform.OS === 'web') node.focus();
      else AccessibilityInfo.sendAccessibilityEvent(node,'focus');
    });
  };
  if (!useArtwork(artwork)) return null;
  return <Modal supportedOrientations={['landscape-left','landscape-right']} statusBarTranslucent navigationBarTranslucent
    onRequestClose={sales ? dismiss : close}>
    <ImageScreen layoutReady={s > 0}>
      <SafeAreaProvider>
        <Image source={m.winter_street} resizeMode="cover" style={{position:"absolute",width:"100%",height:"100%"}} accessible={false} />
        <SafeAreaView style={{flex:1}}>
          <View style={[center,{flex:1}]} onLayout={({nativeEvent:{layout}}) => setScale(Math.min(layout.width/724,layout.height/390))}>
            {s > 0 && <MaterialScale.Provider value={s}>
              <View style={{width:844*s,height:390*s}} pointerEvents={sales ? 'none' : 'auto'}
                accessibilityElementsHidden={sales} importantForAccessibility={sales ? 'no-hide-descendants' : 'auto'}>
                <Frame at={[69,11,169,31]} source={m.status_panel} slice={[738,102,13]}>
                  <Icon at={[7,4,22,22]} source={m.icon_prep_calendar} />
                  <Caption at={[30,0,132,31]} size={14}>{winterDate(result?.day ?? save.day)}</Caption>
                </Frame>
                <Box at={[326,4,192,45]} source={m.material_sign} />
                <Caption at={[344,8,156,34]} size={18} color={pale}>어제의 장사</Caption>
                <Frame at={[542,11,187,31]} source={m.status_panel} slice={[738,102,13]}>
                  <Icon at={[9,4,22,22]} source={m.icon_prep_cash} />
                  <Caption at={[32,0,56,31]}>보유 자금</Caption>
                  <Value x={89} y={15.5} width={87} text={won(save.cash)} size={16} color={colors.red} />
                </Frame>
                <Control at={[740,10,34,33]} source={m.close} label="닫기" expandTouch onPress={close} />
                {result ? <>
                  <Frame at={[63,52,285,305]} source={m.list_panel} slice={[1467,999,18]} />
                  <Frame at={[352,52,429,151]} source={m.list_panel} slice={[1467,999,18]} />
                  <Frame at={[352,207,429,76]} source={m.list_panel} slice={[1467,999,18]} />
                  <Frame at={[352,287,429,70]} source={m.list_panel} slice={[1467,999,18]} />
                  <Ledger r={result} />
                  {result.energy?.rest ? <YesterdayRest save={save} energy={result.energy} />
                    : <Stats save={save} r={result} trigger={trigger} open={() => setSales(true)} />}
                  <Comment save={save} result={result} />
                </> : <Frame at={[63,52,718,305]} source={m.list_panel} slice={[1467,999,18]}>
                  <Icon at={[327,83,64,54]} source={menuArt.icon_recipe_book} />
                  <Caption at={[30,148,658,30]} size={20}>아직 영업 기록이 없어요.</Caption>
                  <Caption at={[30,183,658,26]} size={14} color={brown}>첫 장사를 마치면 여기에 기록됩니다.</Caption>
                </Frame>}
              </View>
              {sales && result && <View style={[StyleSheet.absoluteFill,center]}>
                <View style={{position:'absolute',width:'300%',height:'300%',backgroundColor:'#100c0da1'}} />
                <YesterdaySales result={result} close={dismiss} />
              </View>}
            </MaterialScale.Provider>}
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </ImageScreen>
  </Modal>;
}
