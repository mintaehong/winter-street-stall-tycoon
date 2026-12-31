import { useContext, useState } from 'react';
import { View } from 'react-native';
import { Box, Control, Label, MaterialList, MaterialScale, center, pale, row } from '../components/MaterialLayout';
import { Caption, Icon, ShopPanel, ShopScene, equipmentImage } from '../components/ShopScene';
import type { Rect } from '../components/ScaledArt';
import { shopArt as a } from '../components/shopArt';
import { materialArt as m } from '../components/materialArt';
import { hoursArt as h } from '../components/hoursArt';
import { overviewArt as o } from '../components/overviewArt';
import { priceArt } from '../components/priceArt';
import { won } from '../components/ui';
import { equipmentTypes, usedSpace } from '../config/equipment';
import { foods } from '../config/foods';
import { discounted, discountRates } from '../config/items';
import { staffEnabled } from '../config/staff';
import { baseStorageKg, stallAt, stalls } from '../config/stalls';
import { dailyExpenses, equipmentQuote, expansionPreview } from '../engine/economy';
import { isFoodUnlocked } from '../engine/foods';
import { offer, quotePrice, type Purchase } from '../engine/items';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { TestAd } from './Rewards';

const red = '#B62818';
const green = '#287521';
type Props = { save: Save };
type Checkout = Props & { done(message?: string): void };
type Order = Extract<Purchase, { target: 'equipment'|'expansion' }>;

export function Effects({ save, at, changedOnly }: Props & { at: Rect; changedOnly?: boolean }) {
  const s = useContext(MaterialScale);
  const current = stallAt(save.stallLevel);
  const next = stalls.at(save.stallLevel) ?? current;
  const rows = ([
    [a.grill,'조리기구 한도',current.maxCookingEquipment,next.maxCookingEquipment,'대'],
    [o.icon_prep_visitors,'최대 대기 인원',current.maxQueueSize,next.maxQueueSize,'명'],
    [a.storage,'재료 보관 용량',baseStorageKg*current.storageMultiplier,baseStorageKg*next.storageMultiplier,'kg'],
    [o.icon_forecast,'수요 배율',current.influx,next.influx,'배'],
    [a.staff,'직원 고용 한도',staffEnabled ? current.maxEmployees : 0,staffEnabled ? next.maxEmployees : 0,'명'],
    [priceArt.icon_coin_pouch,'하루 유지비',current.upkeep,next.upkeep,'원'],
  ] as const).filter(([, ,before,after]) => !changedOnly || before !== after);
  const height = at[3]/rows.length;
  return <Box at={at}>{rows.map(([source,title,before,after,unit],i) => {
    const muted = before === after && current !== next ? '#826C59' : undefined;
    const format = (n: number) => unit === '원' ? won(n) : (unit === '배' ? n.toFixed(2) : n)+unit;
    return <Box key={title} at={[0,height*i,at[2],height]} style={{ ...row, borderBottomWidth: changedOnly ? 0 : s,
      borderColor: '#edc18c', paddingHorizontal: (changedOnly ? 0 : 14)*s }}>
      <View style={{ width: (changedOnly ? 34 : 54)*s }}><Icon source={source} at={[0,-height/2,33,height]} /></View>
      <Label size={changedOnly ? 12 : 13} style={{ flex: 1 }}>{title}</Label>
      {current !== next && <>
        <Label color={muted} style={{ width: (changedOnly ? 58 : 66)*s, textAlign: 'right' }}>{format(before)}</Label>
        <Label color={muted} style={{ width: (changedOnly ? 20 : 30)*s, textAlign: 'center' }}>→</Label>
      </>}
      <Label size={14} style={{ width: (changedOnly ? 62 : 70)*s }} color={before === after ? muted : unit === '원' ? red : '#287521'}>{format(after)}</Label>
    </Box>;
  })}</Box>;
}

function Payments({ save, order, done, full = false }: Checkout & { order: Order; full?: boolean }) {
  const s = useContext(MaterialScale);
  const [watching,setWatching] = useState(false);
  const [failed,setFailed] = useState(false);
  const busy = useGame(state => state.busy);
  const checkout = useGame(state => state.checkout);
  const expansion = order.target === 'expansion';
  const preview = expansion ? expansionPreview(save) : undefined;
  const required = preview?.expenses.total ?? dailyExpenses(save).total;
  const price = quotePrice(save,order);
  const cost = discounted(price,order.target);
  const action = expansion ? '확장' : '구매';
  const pay = async (result: 'normal'|'completed') => {
    setFailed(false);
    if (await checkout(save,order,result)) {
      done(order.target === 'expansion' ? 'Lv.'+order.to+' 확장 완료'
        : order.quote.position+'번 '+equipmentTypes[order.quote.type].name+' 설치 완료');
    }
  };
  const method = (ad: boolean, at: Rect) => {
    const amount = ad ? cost : price;
    const balance = save.cash-amount;
    const available = !ad || offer(save,order.target,price) !== undefined;
    const disabled = busy || full || balance < 0 || !available;
    const warning = balance < 0 ? won(amount-save.cash)+' 부족' : balance < required ? '필수 지출 부족'
      : preview && balance < preview.reserve ? '운영 예비금 부족' : '';
    if (!available && balance >= 0 && !full) {
      return <Caption at={at} source={a.price}>오늘은 이 장비의 광고 할인이 없어요</Caption>;
    }
    const label = (ad ? '광고 보고 ' : '일반 ')+action;
    const [x,y,w,height] = at;
    return <>
      <Control at={at} disabled={disabled} label={label} onPress={() => ad ? setWatching(true) : void pay('normal')}
        sliced={ad ? [774,171,55,17] : [792,132,54,17]}
        source={ad ? disabled ? m.button_order_disabled : m.button_order : disabled ? a.pay_normal_disabled : a.pay_normal}>
        {ad && <Icon source={a.play} at={[15,(height-22)/2,22,22]} />}
        <Box at={[ad ? 39 : 8,0,w/2-(ad ? 39 : 8),height]} style={center}>
          <Label size={ad ? 17 : 20} color={ad ? pale : undefined}>{label}</Label>
        </Box>
        <Box at={[w/2,height/4,w/2-6,height/2]} style={{ ...center, borderLeftWidth: s, borderColor: '#df9543' }}>
          <Label size={20} color={ad ? pale : red}>{won(amount)}</Label>
        </Box>
      </Control>
      {ad && <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0 }}>
        <Caption at={[x+w-85,y-10,81,23]} size={13} source={a.discount}>{discountRates[order.target]}% 할인</Caption>
      </View>}
      <Box at={[x,y+height,w,expansion ? 25 : 20]} style={{ ...row,...center, gap: 4*s, paddingRight: ad || expansion ? 0 : 36*s }}>
        {balance >= 0 && <Label size={13} color={ad ? green : undefined}>{action} 후 잔액 {won(balance)}</Label>}
        {!!warning && <>
          <View style={{ width: 15*s, height: 15*s }}><Icon source={o.icon_prep_warning} at={[0,0,15,15]} /></View>
          <Label size={balance < 0 ? 14 : 12} color={red}>{warning}</Label>
        </>}
      </Box>
    </>;
  };
  return <>
    {method(false,expansion ? [422,180,307,53] : [468,247,334,44])}
    {method(true,expansion ? [422,274,310,54] : [468,312,334,48])}
    {watching && <TestAd done={result => {
      setWatching(false);
      setFailed(result === 'failed');
      if (result === 'completed') void pay(result);
    }} />}
    {failed && <Caption at={[299,10,249,34]} source={m.status_panel} color={red}>광고 시청 실패 · 결제되지 않았습니다</Caption>}
  </>;
}

export function ExpansionDialog({ save, done }: Checkout) {
  const s = useContext(MaterialScale);
  const busy = useGame(state => state.busy);
  const next = stalls.at(save.stallLevel);
  if (!next) return null;
  return <View accessibilityViewIsModal style={{ position: 'absolute', left: 0, top: 0, width: 844*s, height: 390*s }}
    onStartShouldSetResponder={() => true}>
    <Box at={[-844,-390,2532,1170]} style={{ backgroundColor: 'rgba(0,0,0,0.56)' }} />
    <Box at={[96,56,657,316]} source={a.overlay} />
    <Box at={[406,79,1,270]} style={{ backgroundColor: '#dfaa72' }} />
    <Box at={[309,9,224,66]} source={m.material_sign} />
    <Caption at={[337,11,168,50]} size={22} color={pale}>가게 확장</Caption>
    <Control at={[702,37,42,42]} source={m.close} label="확장 취소" disabled={busy} onPress={() => done()} />
    <Caption at={[193,76,140,27]} size={16} source={a.fame_badge}>Lv.{save.stallLevel} → Lv.{next.level}</Caption>
    <ShopScene save={save} level={next.level} at={[138,106,257,114]} />
    <Icon source={a.sparkle} at={[138,90,23,23]} /><Icon source={a.sparkle} at={[371,88,23,23]} />
    <Effects save={save} at={[124,227,268,125]} changedOnly />
    {([[o.icon_prep_cash,'보유 자금',save.cash],[o.icon_prep_cash,'확장 비용',next.cost],
      [priceArt.icon_price_tag,'광고 할인',discounted(next.cost,'expansion')-next.cost]] as const)
      .map(([source,title,value],i) => <Box key={title} at={[430,78+i*31,293,31]} style={{ ...row, paddingLeft: 42*s,
        paddingRight: 9*s, borderBottomWidth: i===2 ? 0 : s, borderColor: '#e9bb87' }}>
        <Icon source={source} at={[5,1,30,28]} />
        <Label size={16} style={{ flex: 1 }}>{title}</Label><Label size={18} color={i===2 ? green : red}>{won(value)}</Label>
      </Box>)}
    <Payments order={{ target: 'expansion', from: save.stallLevel, to: next.level }} save={save} done={done} />
  </View>;
}

export function EquipmentShop({ save, expand, done }: Checkout & { expand(): void }) {
  const s = useContext(MaterialScale);
  const devices = Object.values(equipmentTypes).filter(d => isFoodUnlocked(d.foodId,save.foodProgress));
  const cardScale = devices.length === 1 ? 1.25 : 1;
  const left = devices.length === 1 ? (390/cardScale-191)/2 : 0;
  const top = devices.length <= 2 ? (314/cardScale-155)/2 : 0;
  const [device,select] = useState(devices.find(d => d.foodId === save.productId) ?? devices[0]!);
  const count = (type: typeof device.type) => save.equipment.filter(item => item.type === type).length;
  const installed = usedSpace(save.equipment);
  const max = stallAt(save.stallLevel).maxCookingEquipment;
  const full = installed+device.space > max;
  const next = stalls.at(save.stallLevel);
  return <>
    <ShopPanel at={[32,52,421,335]} source={m.list_panel} />
    <ShopPanel at={[456,52,356,335]} source={m.summary_panel} />
    <MaterialList at={[42,64,390,314]} bar={9}>
      <View style={{ height: Math.max(314,Math.ceil(devices.length/2)*157)*s }}>
        <MaterialScale.Provider value={s*cardScale}>
          {devices.map((item,i) => {
            const selected = item === device;
            return <Control key={item.type} at={[left+i%2*195,top+Math.floor(i/2)*157,191,155]} selected={selected}
              label={item.name} onPress={() => select(item)} source={selected ? a.card_selected : a.card}>
              <Box at={[7,7,177,25]} source={h.hours_header} />
              {selected && <Icon source={a.selected_check} at={[6,6,26,26]} />}
              <Caption at={[32,7,82,25]} size={15}>{item.name}</Caption>
              <Caption at={[114,9,66,21]} source={a.price} size={12}>보유 {count(item.type)}대</Caption>
              <Icon source={equipmentImage[item.type]} at={[6,38,178,76]} />
              <Box at={[5,119,181,30]} source={selected ? h.hours_summary : a.price} />
              <Icon source={o.icon_prep_cash} at={[30,122,28,24]} />
              <Caption at={[60,119,106,30]} color={red} size={17}>{won(item.price)}</Caption>
            </Control>;
          })}
        </MaterialScale.Provider>
      </View>
    </MaterialList>
    <Box at={[470,60,326,31]} source={h.hours_header} />
    <Caption at={[486,60,190,31]} align="left" size={19}>{device.name}</Caption>
    <Caption at={[715,63,78,25]} source={a.price}>보유 {count(device.type)}대</Caption>
    <Icon source={equipmentImage[device.type]} at={full ? [522,92,222,73] : [502,96,260,99]} />
    <Icon source={a.sparkle} at={[481,97,20,20]} />
    <Icon source={a.sparkle} at={[774,143,18,18]} />
    {full && <>
      <Caption at={[470,165,next ? 197 : 326,29]} color={red}>설치 공간이 부족해요</Caption>
      {next && <Control at={[667,161,128,34]} source={a.pay_normal} label="가게 확장" onPress={expand}>
        <Label>가게 확장</Label>
      </Control>}
    </>}
    <Caption at={[469,196,99,22]} source={h.hours_header} size={12}>제조 가능 음식</Caption>
    <Caption at={[577,196,125,22]} align="left">{foods[device.foodId].name}</Caption>
    <Caption at={[469,221,81,22]} source={h.hours_header} size={12}>제조 칸 수</Caption>
    <Caption at={[551,221,78,22]} size={13}>{device.rule === 'drawer' ? '4칸 (최대 12개)' : device.slots+'칸 (2×'+device.slots/2+')'}</Caption>
    <Caption at={[634,221,104,22]} size={12} source={h.hours_header}>전체 설치 현황</Caption>
    <Caption at={[741,221,58,22]}>{installed}/{max}대</Caption>
    <Payments key={device.type} save={save} order={{ target: 'equipment', quote: equipmentQuote(save,device.type) }}
      done={done} full={full} />
  </>;
}
