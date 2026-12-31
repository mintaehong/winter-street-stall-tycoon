import { FoodUnlockNotice } from './FoodUnlockNotice';
import { useContext, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Box, Control, Label, MaterialScale, center, pale, row } from '../components/MaterialLayout';
import { SalesWindow } from '../components/SalesWindow';
import { Caption, Icon, ShopPanel, ShopScene, equipmentImage } from '../components/ShopScene';
import { Art, rect } from '../components/ScaledArt';
import { shopArt as a } from '../components/shopArt';
import { materialArt as m } from '../components/materialArt';
import { hoursArt as h } from '../components/hoursArt';
import { overviewArt as o } from '../components/overviewArt';
import { landscapeArt } from '../components/landscapeArt';
import { priceArt } from '../components/priceArt';
import { won } from '../components/ui';
import { equipmentTypes, slotLayout, usedSpace } from '../config/equipment';
import { fameEnabled, stages } from '../config/fame';
import { staffEnabled } from '../config/staff';
import { baseStorageKg, stallAt, stalls } from '../config/stalls';
import { dailyExpenses } from '../engine/economy';
import { stageAt, influx } from '../engine/fame';
import { forecastShift } from '../engine/game';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { ShopHistory } from './ShopHistory';
import { Effects, EquipmentShop, ExpansionDialog } from './ShopPurchase';

const tabs = ['가게 현황', '확장 및 장비', '경영 기록'] as const;
const red = '#B62818';
type Props = { save: Save };

export function StallManager({ save, close }: Props & { close(): void }) {
  const [tab,setTab] = useState<typeof tabs[number]>(tabs[0]);
  const [screen,setScreen] = useState<'main'|'equipment'|'expansion'>('main');
  const [message,setMessage] = useState('');
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 2200);
    return () => clearTimeout(timer);
  }, [message]);
  const busy = useGame(state => state.busy);
  const error = useGame(state => state.error);
  const main = (notice = '') => { setScreen('main'); setMessage(notice); };
  const expand = () => { setMessage(''); setScreen('expansion'); };
  const shop = () => { setMessage(''); setScreen('equipment'); };
  return <SalesWindow overlay={<FoodUnlockNotice />} contentWidth={792} save={save} title={screen === 'equipment' ? '조리기구 상점' : '가게 관리'}
    busy={busy} close={screen === 'main' ? close : () => main()}>
    {s => <>
      {screen === 'equipment' ? <EquipmentShop save={save} expand={expand} done={main} /> : <>
        {tabs.map((name,i) => {
          const selected = name === tab;
          const width = [272,244,260][i]!;
          return <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected }}
            hitSlop={{ top: 4, bottom: 5 }} onPress={() => { setTab(name); setMessage(''); }}
            style={[rect([[34,306,550][i]!,53,width,35],s),center]}>
            <Art source={selected ? o.prep_tab_selected : o.prep_tab_default} scale={s}
              box={[0,0,width,35]} caps={[306,114,43,11]} overlap={0.5} />
            <Label size={17} color={selected ? pale : '#49230F'}>{name}</Label>
          </Pressable>;
        })}
        {tab === tabs[0] ? <Overview save={save} /> : tab === tabs[1] ?
          <Expansion save={save} shop={shop} expand={expand} /> : <ShopHistory save={save} />}
        {screen === 'expansion' && <ExpansionDialog save={save} done={main} />}
      </>}
      {(error || message) && <Box at={[286,10,269,34]} source={m.status_panel} style={center}>
        <Label accessibilityLiveRegion="polite" color={red}>{error || message}</Label>
      </Box>}
    </>}
  </SalesWindow>;
}

function Overview({ save }: Props) {
  const s = useContext(MaterialScale);
  const current = stallAt(save.stallLevel);
  const now = dailyExpenses(save);
  const score = save.fame.score;
  const upcoming = stages.find(stage => stage.min > score);
  const gender = save.character.gender ?? 'male';
  const ownerHeight = 163*540/(gender === 'female' ? 444 : 514);
  const ownerWidth = ownerHeight*480/540;
  const limit = staffEnabled ? current.maxEmployees : 0;
  const capacity = [
    [a.grill,'조리기구',save.equipment.length+' / '+current.maxCookingEquipment+'대'],
    [a.staff,'직원',limit ? (save.employees?.length ?? 0)+' / '+limit+'명' : '고용 불가'],
    [o.icon_prep_visitors,'최대 대기 인원',current.maxQueueSize+'명'],
    [a.storage,'재료 보관 한도',baseStorageKg*current.storageMultiplier+'kg'],
  ] as const;
  return <>
    <ShopScene save={save} showFullMenu at={[94,93,326,215]} />
    <Icon source={landscapeArt[`setup_character_${gender}`]}
      at={[107-ownerWidth/2,308-ownerHeight*(gender === 'female' ? 497 : 527)/540,ownerWidth,ownerHeight]} />
    <Box source={o.prep_stall_sign} at={[145,100,234,61]} />
    <Caption source={o.prep_stall_level_badge} at={[157,121,47,24]}>Lv.{current.level}</Caption>
    <Caption at={[207,116,152,32]} size={20} color={pale}>{save.character.shop || current.name}</Caption>
    <ShopPanel at={[32,312,418,75]} source={m.list_panel} />
    {fameEnabled ? <>
      <Icon source={o.icon_prep_fame} at={[46,316,31,26]} />
      <Caption at={[80,317,66,24]} size={16}>유명세</Caption>
      <Caption at={[152,318,103,22]} source={a.fame_badge}>{stageAt(score).name}</Caption>
      <Caption at={[266,317,164,24]} size={16} align="right">{score} / {upcoming?.min ?? '최고 등급'}</Caption>
      <Box at={[49,346,383,15]} source={a.fame_track}>
        <View style={{ width: 383*s*(upcoming ? score/upcoming.min : 1), height: 15*s, overflow: 'hidden' }}>
          <Box at={[0,0,383,15]} source={a.fame_fill} />
        </View>
      </Box>
      <Caption at={[55,363,373,18]} size={13}>최고 유명세　{stageAt(save.fame.peak).name} · {save.fame.peak}점</Caption>
    </> : <Caption at={[50,320,380,56]} size={19}>Lv.{current.level}　{current.name}</Caption>}
    <ShopPanel at={[455,93,357,294]} source={m.summary_panel} />
    <Box at={[465,98,339,25]} source={h.hours_header} style={{ ...row, paddingHorizontal: 10*s }}>
      <Icon source={priceArt.icon_coin_pouch} at={[5,-2,33,29]} />
      <Label size={16} style={{ flex: 1, marginLeft: 32*s }}>하루 필수 지출</Label>
      <Label size={19} color={red}>{won(now.total)}</Label>
    </Box>
    {([['생활비',now.living],['가게 유지비',now.upkeep],['예상 직원 급여',now.employeeWages]] as const)
      .map(([title,value],i) => <Box key={title} at={[482,124+19*i,307,19]} style={{ ...row, justifyContent: 'space-between',
        borderBottomWidth: i === 2 ? 0 : s, borderColor: '#ebc192' }}>
        <Label>{title}</Label><Label size={14}>{won(value)}</Label>
      </Box>)}
    <Box at={[465,186,339,25]} source={h.hours_header} />
    <Icon source={a.shop} at={[472,184,32,28]} />
    <Caption at={[508,186,110,25]} align="left" size={16}>가게 규모</Caption>
    {capacity.map(([source,title,value],i) => <Box key={title} at={[465+i%2*169,212+Math.floor(i/2)*42,169,42]}
      style={{ borderColor: '#e6b381', borderLeftWidth: i%2*s, borderTopWidth: i>=2 ? s : 0 }}>
      <Icon source={source} at={[5,3,71,36]} />
      <Caption at={[81,2,86,17]} align="left" size={12}>{title}</Caption>
      <Caption at={[81,19,86,20]} align="left" color={value === '고용 불가' ? '#826C59' : undefined}>{value}</Caption>
    </Box>)}
    <Box at={[465,300,339,77]} source={h.hours_summary} />
    <Icon source={o.icon_prep_visitors} at={[472,301,30,24]} />
    <Caption at={[506,301,100,24]} align="left" size={16}>예상 수요</Caption>
    <Icon source={h.customers} at={[475,328,109,43]} />
    {[['예상 방문객',forecastShift(save).visitors+'명'],['수요 배율',influx(save).multiplier.toFixed(2)+'배']]
      .map(([title,value],i) => <Box key={title} at={[584+i*109,327,109,44]} style={{ borderLeftWidth: i*s, borderColor: '#e1a25c' }}>
        <Caption at={[0,0,109,18]} size={13}>{title}</Caption>
        <Caption at={[0,17,109,27]} size={22} color={red}>{value}</Caption>
      </Box>)}
  </>;
}

function Expansion({ save, shop, expand }: Props & { shop(): void; expand(): void }) {
  const s = useContext(MaterialScale);
  const current = stallAt(save.stallLevel);
  const next = stalls.at(save.stallLevel);
  const max = current.maxCookingEquipment;
  const count = usedSpace(save.equipment);
  const slots = stalls.at(-1)!.maxCookingEquipment;
  return <>
    <ShopPanel at={[32,93,423,294]} source={m.list_panel} />
    <ShopPanel at={[459,93,351,294]} source={m.summary_panel} />
    <Caption at={[next ? 79 : 193,99,95,22]} source={a.fame_badge}>현재 Lv.{current.level}</Caption>
    <ShopScene save={save} at={next ? [54,122,136,95] : [141,122,200,95]} />
    {next && <>
      <Icon source={a.arrow} at={[191,150,35,35]} />
      <Caption at={[277,99,105,22]} source={a.fame_badge}>확장 후 Lv.{next.level}</Caption>
      <ShopScene save={save} level={next.level} at={[225,120,212,99]} />
      <Icon source={a.sparkle} at={[222,107,18,18]} /><Icon source={a.sparkle} at={[406,106,21,21]} />
    </>}
    <Effects save={save} at={[49,219,385,122]} />
    {next ? <>
      <Box at={[47,344,126,35]} source={h.hours_summary} />
      <Icon source={o.icon_prep_cash} at={[54,348,32,26]} />
      <Caption at={[88,344,79,35]} size={16}>확장 비용</Caption>
      <Caption at={[176,344,113,35]} size={18} color={red}>{won(next.cost)}</Caption>
      <Control at={[293,344,149,35]} label="가게 확장" source={m.button_order} onPress={expand}>
        <Label size={18} color={pale}>가게 확장</Label>
      </Control>
    </> : <Caption at={[50,344,385,35]} size={16}>최대 규모에 도달했습니다.</Caption>}
    <Box at={[470,99,330,28]} source={h.hours_header} />
    <Icon source={a.grill} at={[477,99,38,26]} />
    <Caption at={[518,99,145,28]} size={16} align="left">조리기구 관리</Caption>
    <Caption at={[660,99,131,28]} size={16} align="right">설치 {count}/{max}대</Caption>
    <Box at={[470,132,330,144]}>
      <ScrollView testID="stall-equipment-list" style={{ flex: 1 }} bounces={false}>
        {Array.from({ length: slots },(_,i) => {
          const item = save.equipment.find(e => e.position === i+1);
          if (item) {
            const device = equipmentTypes[item.type];
            return <View key={i} style={{ height: 95*s }}>
              <Art source={a.card} scale={s} box={[0,0,330,91]} caps={[573,453,36,12]} overlap={0.5} />
              <Icon source={equipmentImage[item.type]} at={[5,2,207,87]} />
              <Caption at={[212,15,115,30]} size={16}>{device.name} {item.position}호</Caption>
              <Caption at={[217,48,105,26]} source={a.price}>제조 칸 {device.slots}개</Caption>
            </View>;
          }
          const locked = i >= max;
          const label = locked ? 'Lv.'+stalls.find(t => t.maxCookingEquipment > i)!.level+' 확장 시 설치 가능' : '빈 설치 공간';
          return <View key={i} style={{ height: 48*s }}>
            <Control at={[0,0,330,44]} disabled={locked} label={label} onPress={shop} source={locked ? a.locked : a.empty}>
              <Icon source={locked ? a.lock : a.plus} at={[locked ? 65 : 88,8,28,28]} />
              <Label style={{ marginLeft: 30*s }}>{label}</Label>
            </Control>
          </View>;
        })}
      </ScrollView>
    </Box>
    <Box at={[470,281,330,55]} source={h.hours_summary}>
      {['총 제조 칸 수','빈 설치 공간'].map((title,i) => <Box key={title} at={[165*i,5,165,45]}
        style={{ ...center, borderLeftWidth: i*s, borderColor: '#de9545' }}>
        <Label size={14}>{title}</Label>
        <Label size={23} color={red}>{i ? max-count+'대' : slotLayout(save.equipment).length+'개'}</Label>
      </Box>)}
    </Box>
    <Control at={[470,342,330,38]} source={m.button_order} sliced={[774,171,56,17]} label="조리기구 구매" onPress={shop}>
      <Label size={19} color={pale}>조리기구 구매</Label>
    </Control>
  </>;
}
