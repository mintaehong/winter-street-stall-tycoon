import { useContext, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Caption, Divider, ItemDialog } from '../components/ItemDialog';
import { Box, Control, Label, MaterialList, MaterialScale, Picture, center, green, pale, red, row } from '../components/MaterialLayout';
import { itemArt } from '../components/itemArt';
import { hoursArt } from '../components/hoursArt';
import { materialArt as a } from '../components/materialArt';
import { nameOf, pack } from '../components/materialProduct';
import { overviewArt } from '../components/overviewArt';
import { shopArt } from '../components/shopArt';
import { won } from '../components/ui';
import { ingredientKeys } from '../config/balance';
import { discountRates } from '../config/items';
import { ingredientOrderCost } from '../engine/game';
import { offer, type AdResult } from '../engine/items';
import { useGame } from '../stores/game';
import type { IngredientOrder, Save } from '../types/game';
import { TestAd } from './Rewards';

export type MaterialQuote = { save: Save; order: IngredientOrder; price: number; cost: number };

function Products({ save,order }: MaterialQuote) {
  const s = useContext(MaterialScale);
  const ids = ingredientKeys.filter(id => order[id]);
  const total = ids.reduce((sum,id) => sum+order[id]!,0);
  return <>
    <Box at={[114,95,270,38]} source={hoursArt.hours_header} />
    <Box at={[125,99,38,30]} source={a.icon_cart} />
    <Caption weight="extra" at={[164,95,99,37]} size={19}>주문 내역</Caption>
    <Caption at={[284,95,89,37]} size={16}>총 {total}봉</Caption>
    <MaterialList at={[115,140,266,204]}>
      {ids.map((id,i) => <View key={id} style={{height:(i===ids.length-1 ? 99 : 105)*s}}>
        <Box at={[13,5,98,89]} style={center}><Picture source={pack(id)} w={98} h={89} /></Box>
        <Caption at={[123,10,140,40]} size={19} align="left" lines={2}>{nameOf(id)}</Caption>
        <Caption weight="body" at={[123,51,40,25]} size={16} align="left">{order[id]}봉</Caption>
        <Caption at={[165,51,94,25]} size={17} align="right">{won(ingredientOrderCost(save,{[id]:order[id]}))}</Caption>
        {i < ids.length-1 && <Divider at={[3,100,260,1]} />}
      </View>)}
    </MaterialList>
    <Divider at={[393,89,0.8,256]} />
  </>;
}

function Payment({ ad, amount, cash, locked, press }: {
  ad?: boolean; amount: number; cash: number; locked: boolean; press(): void;
}) {
  const left = cash-amount;
  const disabled = locked || left < 0;
  const title = ad ? '광고 보고 주문' : '바로 주문';
  const source = ad ? disabled ? a.button_order_disabled : a.button_order :
    disabled ? shopArt.pay_normal_disabled : shopArt.pay_normal;
  return <>
    <Control expandTouch at={ad ? [405,269,317,51] : [405,185,317,47]} source={source} disabled={disabled} label={title} onPress={press}>
      {ad && <Box at={[21,12,24,24]} source={shopArt.play} />}
      <Caption weight="extra" at={ad ? [46,0,143,49] : [2,0,159,45]} size={ad ? 17 : 19} color={ad ? pale : undefined}>{title}</Caption>
      <Divider at={[ad ? 190 : 161,12,1,23]} />
      <Caption weight="extra" at={ad ? [192,0,124,49] : [162,0,153,45]} size={20} color={ad ? pale : red}>{won(amount)}</Caption>
    </Control>
    {ad && <Box at={[639,255,81,25]} source={shopArt.discount} style={center}><Label>{discountRates.ingredients}% 할인</Label></Box>}
    <Box at={[405,ad ? 321 : 233,317,23]} style={{...row,...center}}>
      {left < 0 ? <><Picture source={overviewArt.icon_prep_warning} w={18} /><Label size={14} color={red}> {won(-left)} 부족</Label></> :
        <Label size={14}>주문 후 잔액 <Text style={{color:ad ? green : undefined}}>{won(left)}</Text></Label>}
    </Box>
  </>;
}

export function MaterialDiscount({ quote, finish }: { quote: MaterialQuote; finish(paid: boolean): void }) {
  const { save,order,price,cost } = quote;
  const { busy,checkout } = useGame();
  const [watch,setWatch] = useState(false);
  const [failure,setFailure] = useState(false);
  // Invalidate previous callbacks synchronously, including callbacks from a cancelled viewing.
  const attempt = useRef(0);
  const token = attempt.current;
  const locked = busy || watch;
  function dismiss() {
    if (busy) return;
    attempt.current++;
    if (watch) setWatch(false);
    else finish(false);
  }
  async function pay(result: AdResult | 'normal') {
    if (attempt.current !== token || busy) return;
    attempt.current++;
    setWatch(false);
    setFailure(result === 'failed');
    if (result === 'failed' || result === 'declined') return;
    // The store also checks save identity and revalidates the entire order before committing.
    if (ingredientOrderCost(save,order) !== price || (result === 'completed' && offer(save,'ingredients',price) !== cost)) {
      finish(false);
      return;
    }
    finish(await checkout(save,{target:'ingredients',order},result));
  }
  return <ItemDialog wide title="재료 주문 확인" close={dismiss}>
    <Control expandTouch at={[685,48,40,39]} source={a.close} label="주문 확인 닫기" disabled={locked} onPress={dismiss} />
    <Products {...quote} />
    {['보유 자금','주문 금액','광고 시청 할인'].map((label,i) => <Box key={label} at={[414,93+30*i,298,28]}>
      <Box at={[0,1,34,26]} style={center}><Picture source={i===2 ? itemArt.discount_tag : a.icon_prep_cash} w={34} h={26} /></Box>
      <Caption weight="body" at={[41,0,136,26]} size={16} align="left">{label}</Caption>
      <Caption at={[164,0,128,26]} size={17} align="right" color={i===2 ? green : red}>
        {i===2 ? '−'+won(price-cost) : won(i ? price : save.cash)}
      </Caption>
      {i<2 && <Divider at={[0,27,298,0.6]} />}
    </Box>)}
    <Payment cash={save.cash} amount={price} locked={locked} press={() => void pay('normal')} />
    <Payment ad cash={save.cash} amount={cost} locked={locked} press={() => {
      if (attempt.current !== token) return;
      attempt.current++;
      setFailure(false);
      setWatch(true);
    }} />
    {failure && <Caption at={[405,342,317,17]} size={12} color={red}>광고 시청 실패 · 결제되지 않았어요.</Caption>}
    {watch && <TestAd done={pay} />}
  </ItemDialog>;
}
