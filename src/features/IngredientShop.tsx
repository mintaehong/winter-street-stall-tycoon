import { PhoneFocus } from '../components/PhoneSkin';
import { useContext, useState } from 'react';
import { useArtwork, preloadArtwork } from '../hooks/useArtwork';
import { Image, ImageScreen } from '../components/GameImage';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { materialArt as a } from '../components/materialArt';
import { Box, Control, Label, MaterialList, MaterialScale, Picture, center, green, pale, red, row } from '../components/MaterialLayout';
import { bagCount, nameOf, pack } from '../components/materialProduct';
import { recipeIcons } from '../components/recipeNavigation';
import { productArt } from '../components/productArt';
import { recipePackAssets } from '../components/recipeArt';
import { won } from '../components/ui';
import { packSize, balance, ingredientKeys, ingredientLabels, type Ingredient } from '../config/balance';
import { foods } from '../config/foods';
import { recipeMaterials, fillingFor, recipes, type RecipeId } from '../config/progression';
import { packageKg, storage, ingredientOrderCost, ingredientPrices, ingredientWeek, stockLots } from '../engine/game';
import { materialsFor, recipeState } from '../engine/progression';
import { delayed } from '../engine/events';
import { canExtend, offer } from '../engine/items';
import { useGame } from '../stores/game';
import type { IngredientLot, IngredientOrder, Save } from '../types/game';
import { MaterialDiscount, type MaterialQuote } from './MaterialDiscount';
import { CrisisButton } from './Rewards';

const artwork = [...Object.values(a), recipeIcons.beans, recipeIcons.cream, ...recipePackAssets, ...Object.values(productArt)];
export function preloadIngredientShop() {
  return preloadArtwork(artwork);
}

const dishes: Partial<Record<RecipeId, number>> = {
  beans: a.fish_bean, cream: a.fish_custard, flowerBeans: a.flower_bean, flowerCream: a.flower_custard,
};
const filters = ['all', 'fish', 'gukhwappang', 'roastedSweetPotato'] as const;
const { shelfLifeDays, orderUnit } = balance.fish;
const kg = (value: number) => Number(value.toFixed(2)) + 'kg';
const emptyOrder = (): IngredientOrder => ({});
const tabs = ['재료 주문', '보유 재고'] as const;
const separator = { borderBottomWidth: 1, borderColor: '#dba766' };

export function IngredientShop({ save, onClose, focus }: { save: Save; focus?: Ingredient; onClose: () => void }) {
  const artReady = useArtwork(artwork);
  const [scale, setScale] = useState(0);
  if (!artReady) return null;
  return <Modal supportedOrientations={['landscape-left', 'landscape-right']} animationType="fade"
    onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
    <ImageScreen layoutReady={scale > 0}><SafeAreaProvider style={{ backgroundColor: '#203f65' }}>
      <Image source={a.winter_street} resizeMode="cover" fadeDuration={0} style={{ width: '100%', height: '100%', position: 'absolute' }} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={[center, { flex: 1 }]} accessibilityViewIsModal onLayout={({ nativeEvent: { layout } }) =>
          setScale(Math.min(layout.width/769, layout.height/390))}>
          {scale > 0 && <MaterialScale.Provider value={scale}>
            <Shop focus={focus} save={save} onClose={onClose} />
          </MaterialScale.Provider>}
        </View>
      </SafeAreaView>
    </SafeAreaProvider></ImageScreen>
  </Modal>;
}

function Shop({ save, onClose, focus }: { save: Save; focus?: Ingredient; onClose: () => void }) {
  const s = useContext(MaterialScale);
  const [quote,setQuote] = useState<MaterialQuote>();
  const { busy, error, checkout } = useGame();
  const [tab, setTab] = useState<typeof tabs[number]>('재료 주문');
  const [filter, setFilter] = useState<typeof filters[number]>('all');
  const [cart, setCart] = useState(emptyOrder);
  const [receipt, setReceipt] = useState('');
  const [detail, setDetail] = useState<Ingredient>();
  const shopping = tab === tabs[0];
  const { active, unlocked } = recipeState(save);
  const ids = [...new Set([...active, ...unlocked])];
  const availableKeys = materialsFor(ids);
  const count = (id: Ingredient) => save.ingredients[id] ?? 0;
  const keys = shopping ? availableKeys : [...new Set([...availableKeys, ...ingredientKeys.filter(id => count(id) > 0)])];
  const matching = (key: typeof filter) => {
    if (key === 'all') return keys;
    const materials = materialsFor(ids.filter(recipe => recipes[recipe].product === key));
    return keys.filter(id => materials.includes(id));
  };
  // Keep each batter with its fillings, listing shared ingredients only once.
  const selectedKeys = matching(filter);
  const visible = [...new Set([...ids.flatMap(id => materialsFor([id])), ...keys])]
    .filter(id => selectedKeys.includes(id));
  const short = materialsFor(active).filter(id => count(id) < orderUnit);
  const lots = stockLots(save);
  const prices = ingredientPrices(save);
  const orderTotal = ingredientOrderCost(save, cart);
  const ordered = availableKeys.filter(id => cart[id]);
  const orderCount = ordered.reduce((sum, id) => sum + cart[id]!, 0);
  const space = storage(save, cart);
  const { remaining } = space;
  const shortCash = orderTotal > save.cash;
  const adPrice = offer(save, 'ingredients', orderTotal);
  const canOrder = remaining >= 0 && !busy && orderCount > 0 && (!shortCash || adPrice !== undefined) &&
    !availableKeys.some(id => cart[id] && delayed(save, id));

  function adjust(ingredient: Ingredient, delta: number) {
    setReceipt('');
    setCart(previous => ({ ...previous, [ingredient]: Math.max(0, (previous[ingredient] ?? 0) + delta) }));
  }

  async function purchase() {
    if (!canOrder || quote) return;
    if (adPrice !== undefined) {
      setQuote({ save, order: cart, price: orderTotal, cost: adPrice });
      return;
    }
    finish(await checkout(save,{ target: 'ingredients', order: cart },'normal'));
  }

  function finish(paid: boolean) {
    setQuote(undefined);
    if (paid) {
      setCart(emptyOrder());
      setReceipt(bagCount(orderCount) + ' · ' + won(save.cash - useGame.getState().save!.cash) + ' 결제 완료');
    }
  }

  function shopForShortages() {
    setReceipt('');
    setCart(previous => {
      const next = { ...previous };
      for (const ingredient of short) if (!delayed(save, ingredient)) next[ingredient] = Math.max(next[ingredient] ?? 0, 1);
      return next;
    });
    setFilter('all');
    setTab('재료 주문');
  }

  const cash = won(save.cash);
  const disabled = shopping && !canOrder;
  const action = shopping ? adPrice !== undefined && canOrder ? '광고 할인 · 주문하기' : '주문하기'
    : short.length ? '부족한 재료 주문하기' : '재료 주문 열기';
  const support = <CrisisButton save={save} trigger={(open, pending) =>
    <Control label="재료 보존" at={shopping ? [672,274,120,32] : [703,278,91,35]} source={a.button_secondary}
      sliced={[357,96]} disabled={pending} onPress={open}>
      <Picture source={a.icon_bundle} w={21} /><Label>재료 보존</Label>
    </Control>} />;

  // The 844pt artwork includes 38pt of side bleed on either side of the safe content.
  return <View style={{ width: 844*s, height: 390*s }}>
    <Box at={[44,9,246,34]} source={a.status_panel} style={{ ...row, ...center, gap: 8*s }}>
      <Picture source={a.icon_prep_calendar} w={24} />
      <Label size={15}>겨울 {save.day}일차</Label>
      <View style={{ height: 16*s, width: s, backgroundColor: '#c67d40' }} />
      <Label size={13}>재료 시세 · {ingredientWeek(save.day)}주차</Label>
    </Box>
    <Box at={[321,0,197,48]} source={a.material_sign} style={{ ...center, paddingBottom: 6*s }}>
      <Label accessibilityRole="header" accessibilityLabel="재료 주문 · 보유 재고" color={pale} size={21}>재료 및 재고</Label>
    </Box>
    <Box at={[538,9,222,34]} source={a.status_panel}>
      <Box at={[11,0,86,33]} style={{ ...row, gap: 5*s }}>
        <Picture source={a.icon_prep_cash} w={23} />
        <Label size={14}>보유 자금</Label>
      </Box>
      <Box at={[99,0,110,33]} style={{ justifyContent: 'center' }}>
        <Label color={red} size={Math.min(16, 156/cash.length)} style={{ textAlign: 'right' }}>{cash}</Label>
      </Box>
    </Box>
    <Control at={[767,8,36,36]} label="닫기" source={a.close} onPress={onClose} />
    <Box at={[38,52,489,333]} source={a.list_panel} />
    {tabs.map((name, i) => <Control key={name} label={name} selected={tab === name}
      source={tab === name ? a.tab_active : a.tab_idle} at={i ? [295,59,225,34] : [45,59,250,34]}
      onPress={() => { setTab(name); setDetail(undefined); }}>
      {/* The idle PNG is missing part of its lower-left rim. Mirror the intact end. */}
      {tab !== name && <View pointerEvents="none" style={{ position: 'absolute', left: 0, width: 13*s,
        height: 34*s, overflow: 'hidden', transform: [{ scaleX: -1 }] }}>
        <Image source={a.tab_idle} fadeDuration={0} resizeMode="stretch" accessible={false}
          style={{ position: 'absolute', right: 0, width: (i ? 225 : 250)*s, height: 34*s }} />
      </View>}
      <Label size={18} color={tab === name ? pale : undefined}>{name}</Label>
    </Control>)}
    {filters.map((key, i) => {
      const label = key === 'all' ? '전체' : foods[key].name;
      const inactive = !matching(key).length;
      return <Control key={key} at={[56+i*114,98,108,28]} source={filter === key ? a.filter_active : a.filter_idle}
        disabled={inactive} label={label} selected={filter === key} onPress={() => { setFilter(key); setDetail(undefined); }}>
        <Label size={15} color={inactive ? '#997759' : undefined}>{label}</Label>
      </Control>;
    })}
    <Box at={[45,131,464,246]} style={{ backgroundColor: '#ffeacd', borderRadius: 8*s, borderWidth: s, borderColor: '#db9d5d' }} />
    <MaterialList key={tab + filter} at={[46,132,462,244]} bar={8} initialY={focus && shopping && filter === 'all' ? visible.indexOf(focus)*61 : 0}>
      {visible.map((id, index) => {
        const purchaseLot = packSize(id);
        const held = count(id);
        const qty = cart[id] ?? 0;
        const previous = save.previousMarketPrices?.[id];
        const change = previous === undefined ? 0 : Math.round((prices[id]-previous)*purchaseLot);
        const cost = ingredientOrderCost(save, { [id]: 1 });
        const discount = Math.round(prices[id]*purchaseLot) - cost;
        const late = delayed(save, id);
        const increase = busy || late;
        const decrease = busy || !qty;
        const missing = short.includes(id);
        const deadlines = expiryGroups(lots[id]);
        const expanded = !shopping && detail === id;
        return <View key={id} style={{ ...(index < visible.length-1 && separator), marginHorizontal: 3*s, height: (61 + (expanded ? deadlines.length*22 : 0))*s }}>
          <Box at={[10,3,60,54]} style={center}><Picture source={pack(id)} w={60} h={54} /></Box>
          <Box at={[86,0,144,60]} style={{ justifyContent: 'center', gap: 2*s }}>
            <View style={row}>
              <Label size={shopping ? 15 : 16} numberOfLines={2}>{nameOf(id)}</Label>
              {shopping && missing && <View style={{ marginLeft: 4*s }}>
                <Picture source={a.badge_shortage} w={36} h={17} />
                <View style={[StyleSheet.absoluteFill,center]}><Label size={10} color={pale}>부족</Label></View>
              </View>}
            </View>
            <Label plain size={shopping ? 12 : 13} testID={id+'-stock'}>보유 {kg(packageKg(id)*held/purchaseLot)} · {held}개분</Label>
            {shopping && <Label plain size={11} color="#64412b">{packageKg(id)}kg / {purchaseLot}개분 · 유통기한 {shelfLifeDays[id]}일</Label>}
          </Box>
          <Box at={[231,10,1,40]} style={{ backgroundColor: '#dc914a' }} />
          {shopping ? <>
            <Box at={[235,0,92,60]} style={center}>
              <Label size={16} color={late ? red : undefined}>{late ? '배송 지연' : won(cost)}</Label>
              <Label size={11} color={discount > 0 || change < 0 ? green : change > 0 ? red : '#64412b'}>
                {discount > 0 ? won(discount)+' 할인' : change ? (change > 0 ? '▲ ' : '▼ ')+won(Math.abs(change)) : previous === undefined ? '첫 주 기준가' : '지난주와 동일'}
              </Label>
            </Box>
            <Control at={[334,14,34,32]} label={ingredientLabels[id]+' 주문 수량 줄이기'} disabled={decrease}
              source={decrease ? a.quantity_minus_disabled : a.quantity_minus} onPress={() => adjust(id,-1)} />
            <Box at={[372,15,43,31]} source={a.quantity_field} style={center}><Label size={16}>{qty}</Label></Box>
            <Control at={[419,14,34,32]} label={ingredientLabels[id]+' 주문 수량 늘리기'} disabled={increase}
              source={increase ? a.quantity_plus_disabled : a.quantity_plus} onPress={() => adjust(id,1)} />
          </> : <Expiry deadlines={deadlines} day={save.day} missing={missing} expanded={expanded}
            toggle={() => setDetail(expanded ? undefined : id)} />}
          {shopping && filter === 'all' && focus === id && <PhoneFocus />}
        </View>;
      })}
    </MaterialList>
    <Box at={[530,52,277,334]} source={a.summary_panel} />
    <Box at={[535,57,266,33]} style={{ ...row, paddingHorizontal: 10*s, gap: 7*s, backgroundColor: '#ffca86',
      borderTopLeftRadius: 12*s, borderTopRightRadius: 12*s }}>
      <Picture source={shopping ? a.icon_cart : a.icon_prep_inventory} w={32} h={26} />
      <Label size={18}>{shopping ? '장바구니' : '재고 현황'}</Label>
      {shopping && <Label style={styles.right}>총 {bagCount(orderCount)}</Label>}
    </Box>
    <Capacity space={space} shopping={shopping} />
    {shopping ? <>
      <MaterialList at={[541,91,250,68]}>
        {!ordered.length && <View style={{ ...center, height: 66*s, gap: 4*s }}>
          {!receipt && <View style={{ opacity: 0.38 }}><Picture source={a.icon_cart} w={26} h={21} /></View>}
          <Label plain color="#64412b">{receipt || '주문할 재료를 담아 주세요.'}</Label>
        </View>}
        {ordered.map(id => <View key={id} style={{ ...row, ...separator, height: 32*s, gap: 4*s }}>
          <Picture source={pack(id)} w={24} h={22} />
          <Label size={12} style={{ width: 103*s }}>{nameOf(id)}</Label>
          <Label size={12}>{bagCount(cart[id] ?? 0)}</Label>
          <Label style={styles.right}>{won(ingredientOrderCost(save,{ [id]: cart[id] }))}</Label>
        </View>)}
      </MaterialList>
      <Box at={[540,212,257,28]} style={{ ...row, paddingHorizontal: 8*s, borderRadius: 6*s, backgroundColor: '#ffe290' }}>
        <Label size={15}>총 주문 금액</Label><Label size={17} color={red} style={styles.right}>{won(orderTotal)}</Label>
      </Box>
      <Box at={[540,242,257,26]} style={{ ...row, paddingHorizontal: 8*s }}>
        <Label size={14}>주문 후 잔액</Label><Label size={16} color={shortCash ? red : green} style={styles.right}>{won(save.cash-orderTotal)}</Label>
      </Box>
      {adPrice !== undefined && canOrder ?
        <Control label="광고 할인" at={[544,274,119,32]} source={a.button_secondary} onPress={() => void purchase()}>
          <Picture source={a.icon_ad_play} w={17} h={21} />
          <Label size={11}>광고 할인 {won(adPrice)}</Label>
        </Control> :
        <Box at={[542,270,canExtend(save) ? 125 : 253,41]} style={center}>
          <Label size={12} numberOfLines={2} accessibilityLiveRegion="polite" color={error || remaining < 0 || shortCash ? red : '#64412b'}>
            {error || (remaining < 0 ? '보관 용량 '+kg(-remaining)+' 초과' : shortCash ? '자금 '+won(orderTotal-save.cash)+' 부족'
              : remaining === 0 ? '보관 한도 도달' : '남은 용량 '+kg(remaining))}
          </Label>
        </Box>}
    </> : <Inventory save={save} short={short} active={active} />}
    {support}
    <Control at={shopping ? [540,317,258,57] : [540,324,258,50]} label={action} disabled={disabled}
      onPress={shopping ? () => void purchase() : shopForShortages} sliced={[774,171]}
      source={disabled ? a.button_order_disabled : a.button_order}>
      <Label size={22} color={pale} style={styles.action}>{action}</Label>
    </Control>
    {quote && <MaterialDiscount quote={quote} finish={finish} />}
  </View>;
}

function expiryGroups(lots: IngredientLot[] = []) {
  const totals = new Map<number, number>();
  for (const { usableThrough, quantity } of lots) {
    if (quantity > 0) totals.set(usableThrough, (totals.get(usableThrough) ?? 0) + quantity);
  }
  return [...totals].sort(([a],[b]) => a-b);
}

function Expiry({ deadlines, day, missing, expanded, toggle }: {
  deadlines: [number,number][]; day: number; missing: boolean; expanded: boolean; toggle(): void;
}) {
  const s = useContext(MaterialScale);
  const first = deadlines[0]?.[0];
  const days = first === undefined ? 0 : first-day+1;
  const [badge, label, color] = missing ? [a.badge_shortage,'부족',pale] : !days ? [a.badge_empty,'재고 없음',undefined]
    : days <= 2 ? [a.badge_expiry,days === 1 ? '오늘 만료' : '만료 임박',undefined] : [a.badge_normal,'정상',pale];
  return <>
    {deadlines.length > 1 ?
      <Control at={[245,15,107,30]} source={a.button_secondary} sliced={[357,96]}
        label={'기한 '+deadlines.length+'건'} onPress={toggle}>
        <Label size={15}>기한 {deadlines.length}건 {expanded ? '⌃' : '›'}</Label>
      </Control> :
      <Box at={[244,4,114,52]} style={{ ...center, gap: 2*s }}>
        <View style={{ ...row, gap: 5*s }}><Picture source={a.icon_prep_calendar} w={21} /><Label>유통기한</Label></View>
        <Label plain size={14}>{days === 1 ? '오늘까지' : days ? days+'일 남음' : '보유분 없음'}</Label>
      </Box>}
    <Box at={[367,17,80,26]} source={badge} style={center}>
      {badge === a.badge_normal && <Image source={badge} fadeDuration={0} accessible={false} resizeMode="stretch"
        style={{ position: 'absolute', width: '100%', height: '100%', tintColor: '#88877a', opacity: 0.26 }} />}
      <Label size={14} color={color}>{label}</Label>
    </Box>
    {expanded && deadlines.map(([until, qty], index) =>
      <Box key={until} at={[16,60+22*index,424,21]} style={{ ...row, backgroundColor: '#ffdaab', paddingHorizontal: 10*s }}>
        <Label size={12} color={until === day ? red : undefined}>겨울 {until}일차까지{until === day ? ' · 오늘 만료' : ''}</Label>
        <Label size={12} style={styles.right}>{qty}개분</Label>
      </Box>)}
  </>;
}

function Capacity({ space, shopping }: { space: ReturnType<typeof storage>; shopping: boolean }) {
  const s = useContext(MaterialScale);
  const { used, ordered, max } = space;
  const extra = shopping ? ordered : 0;
  const ratio = (value: number) => max ? value/max*100 : 0;
  const total = used+extra;
  const y = shopping ? 161 : 91;
  return <>
    <Box at={[546,y,246,24]} style={row}>
      <Label size={14}>{extra ? '주문 후 보관량' : '보관 용량'}</Label>
      <Label size={14} plain color={total > max ? red : undefined} style={styles.right}>{kg(total)} / {kg(max)}</Label>
    </Box>
    <Box at={[545,y+26,212,13]} source={a.capacity_track}>
      <View style={{ ...row, flex: 1, margin: 1.5*s, borderRadius: 6*s, overflow: 'hidden' }}>
        <View style={{ height: '100%', width: `${Math.min(100,ratio(used))}%`, backgroundColor: '#75af32' }} />
        <View style={{ height: '100%', width: `${Math.min(100,ratio(extra))}%`, backgroundColor: '#ffac17' }} />
      </View>
    </Box>
    <Box at={[758,y+22,37,21]} style={center}><Label size={13} color={total > max ? red : undefined}>{Math.round(ratio(total))}%</Label></Box>
  </>;
}

function Inventory({ save, short, active }: { save: Save; short: Ingredient[]; active: RecipeId[] }) {
  const s = useContext(MaterialScale);
  const lots = stockLots(save);
  const count = (id: Ingredient) => save.ingredients[id] ?? 0;
  const today = ingredientKeys.flatMap(id => {
    const amount = expiryGroups(lots[id]).find(([date]) => date === save.day)?.[1];
    return amount ? [nameOf(id)+' '+amount+'개분'] : [];
  });
  const expired = save.expiredIngredients;
  const hasSupport = canExtend(save);
  const large = active.length <= 2;
  const [expanded, setExpanded] = useState('');
  // A shared raw variety may also be sold plain, without any topping.
  const shared = materialsFor(active).flatMap(id => {
    const related = active.filter(r => !!recipeMaterials(r)[id]);
    if (related.length < 2) return [];
    const others = materialsFor(related).filter(other => other !== id);
    const limit = related.some(r => materialsFor([r]).length === 1) ? count(id) : Math.min(count(id), others.reduce((sum, other) => sum + count(other), 0));
    return [{ id, limit, menus: related.length, filling: fillingFor(related[0]!) === id }];
  }).sort((a,b) => Number(b.limit > 0)-Number(a.limit > 0) || Number(b.filling)-Number(a.filling) || a.menus-b.menus);
  const messages = [
    ...(short.length ? [{ label: '부족한 재료', text: short.map(nameOf).join(', '), source: a.badge_shortage }] : []),
    ...(today.length ? [{ label: '오늘 만료', text: today.join(', '), source: a.badge_expiry }] : []),
    ...(expired ? [{ label: '폐기 완료', text: ingredientKeys.filter(id => expired.quantities[id])
      .map(id => nameOf(id)+' '+expired.quantities[id]+'개분').join(', '), source: a.badge_empty }] : []),
  ];
  const noticeHeight = messages.length > 1 || expanded ? 54 : hasSupport ? 42 : 32;
  const noticeTop = 293 - noticeHeight/2;
  const recipesView = active.map(id => {
    const qty = Math.min(...materialsFor([id]).map(count));
    const icon = large && (id === 'beans' || id === 'cream')
      ? recipeIcons[id] : dishes[id] ?? productArt[id];
    return <View key={id} style={{ width: 118*s, height: (large ? 74 : 37)*s, ...center, flexDirection: large ? 'column' : 'row' }}>
      {!large && <Box at={[0,0,118,37]} source={a.recipe_card} />}
      <Picture source={icon} w={large ? 83 : 42} h={large ? 51 : 30} />
      <View style={{ ...center, width: (large ? 118 : 72)*s, flexDirection: large ? 'row' : 'column', gap: large ? 3*s : 0 }}>
        {large && <Box at={[0,0,118,22]} source={a.recipe_card} />}
        <Label numberOfLines={large ? 1 : 2} size={recipes[id].name.length > 7 ? 9 : large ? 12 : 11}
          style={{ textAlign: 'center', paddingVertical: large ? 3*s : 0 }}>{recipes[id].name}</Label>
        <Label size={large ? 13 : 12} color={qty ? green : red}>{qty}개</Label>
      </View>
    </View>;
  });
  return <>
    <Box at={[541,137,254,1]} style={{ backgroundColor: '#dba766' }} />
    <Box at={[544,138,249,23]} style={row}>
      <Label size={15}>현재 제조 가능 수량</Label>
      {!large && <Label style={styles.right}>총 {active.length}종</Label>}
    </Box>
    <MaterialList at={[544,162,242,76]}>
      <View style={{ ...row, justifyContent: 'center', flexWrap: 'wrap', columnGap: 4*s, rowGap: 2*s }}>{recipesView}</View>
    </MaterialList>
    <MaterialList at={[543,240,247,24]} bar={4}>
      {shared.length ? shared.map(({ id, limit, menus }) =>
        <View key={id} style={{ ...center, height: 24*s }}>
          <Label size={11.5}>{nameOf(id)} 공유 · {menus}개 메뉴 합쳐 최대 {limit}개</Label>
        </View>) : <View style={{ ...center, height: 24*s }}><Label plain size={12}>현재 보유 재료 기준이에요.</Label></View>}
    </MaterialList>
    <Box at={[538,noticeTop,262,noticeHeight]} style={{ backgroundColor: '#ffd6ae', borderRadius: 9*s }} />
    <MaterialList at={[543,noticeTop+3,hasSupport ? 152 : 245,noticeHeight-6]}>
      {messages.length ? messages.map(({ label, text, source }) => {
        const entries = text.split(', ');
        const summary = entries.length > 1 && text.length > (hasSupport ? 7 : 16);
        const collapse = summary && expanded !== label;
        return <Pressable key={label} disabled={!summary} accessibilityRole={summary ? 'button' : undefined}
          accessibilityLabel={label+' '+text} onPress={() => setExpanded(collapse ? label : '')}
          style={{ ...row, minHeight: (messages.length === 1 ? noticeHeight-6 : 24)*s, gap: 4*s }}>
          <View style={{ width: 71*s, height: 20*s, ...center }}>
            <Box at={[0,0,71,20]} source={source} />
            <Label size={11} color={source === a.badge_shortage ? pale : undefined}>{label}</Label>
          </View>
          <Label size={11} numberOfLines={0} style={{ flex: 1 }}>
            {collapse ? entries[0]+' 외 '+(entries.length-1)+'종 ›' : text}
          </Label>
        </Pressable>;
      }) : <View style={{ ...center, height: (noticeHeight-6)*s }}><Label color={green}>보유 재료 충분</Label></View>}
    </MaterialList>
  </>;
}

const styles = StyleSheet.create({
  right: { flex: 1, textAlign: 'right' },
  action: { textShadowColor: '#802414', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2, paddingBottom: 3 },
});
