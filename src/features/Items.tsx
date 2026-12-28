import { effects, names, description, count, type Kind } from './itemDetails';
import { useContext, useState } from 'react';
import { Text } from 'react-native';
import { bundleArt } from '../components/bundleArt';
import { Caption, Divider, ItemDialog, itemType } from '../components/ItemDialog';
import { ItemIcon, itemIcons } from '../components/ItemIcon';
import { itemArt as art } from '../components/itemArt';
import { materialArt as a } from '../components/materialArt';
import { nameOf } from '../components/materialProduct';
import { Box, Control, Label, MaterialScale, Picture, center, row, pale, red, green } from '../components/MaterialLayout';
import { SalesWindow } from '../components/SalesWindow';
import { won } from '../components/ui';
import { fameEnabled } from '../config/fame';
import { itemIds, items, type Item } from '../config/items';
import { operatingYear, totalOperatingDays, winterDate, winterDay } from '../engine/calendar';
import { itemDaysLeft, preservationTargets } from '../engine/items';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { AttendanceBoard, useAttendanceDate } from './AttendanceBoard';

const tabs = ['보관함', '아이템 상점', '출석 보상'] as const;
const unavailable = (id: Kind) => id === 'fame' && !fameEnabled;

function InventoryCard({ save, id, index, select }: { save: Save; id: Kind; index: number; select(id: Item): void }) {
  const s = useContext(MaterialScale);
  const quantity = count(save,id);
  const active = id !== 'grant' && itemDaysLeft(save,id);
  const empty = id === 'preserve' && !preservationTargets(save).length;
  const disabled = !quantity || unavailable(id) || empty;
  return <Box at={[30+392*(index%2), index < 2 ? 89 : 223,390,index < 2 ? 132 : 124]} source={art.inventory_card}>
    <Box at={id === 'fame' ? [47,88,69,12] : [40,95,79,12]} source={art.display_shadow} />
    <Box at={[40,22,84,82]} style={center}><ItemIcon id={id} size={82*s} /></Box>
    <Caption weight="extra" at={[158,14,157,28]} align="left" size={17}>{names[id]}</Caption>
    <Box at={[316,17,57,26]} source={quantity ? art.owned : art.owned_zero} style={center}>
      <Label size={15}>{quantity}개</Label>
    </Box>
    <Divider at={[158,49,213,0.8]} />
    <Caption at={[158,54,221,23]} align="left" size={14}>{description(id)}</Caption>
    {id === 'grant' ? <>
      <Box at={[181,85,22,23]} source={art.lock_condition} />
      <Caption weight="body" at={[206,83,168,25]} size={13}>폐업 위기 시 사용 가능</Caption>
    </> : active ? <>
      <Box at={[194,80,178,33]} source={art.status_active} />
      <Box at={[202,85,29,22]} source={art.check_active} />
      <Caption at={[234,80,134,32]} size={14} color={green}>적용 중 · {active}일 남음</Caption>
    </> : <>
      {empty && quantity > 0 && <Caption at={[150,84,124,35]} size={13} color={red}>연장 대상 없음</Caption>}
      <Control expandTouch at={[276,index < 2 ? 84 : 78,101,39]} label={names[id]+' 사용'} disabled={disabled}
        source={disabled ? a.button_order_disabled : a.button_order} sliced={[774,171,84,19]} onPress={() => select(id)}>
        <Label style={itemType.extra} color={pale} size={unavailable(id) ? 13 : 18}>{unavailable(id) ? '유명세 비활성' : '사용'}</Label>
      </Control>
    </>}
  </Box>;
}

function Shop({ save }: { save: Save }) {
  const shop = save.support?.shop;
  const { buyItem, busy } = useGame();
  if (!shop) return null;
  const left = shop.refresh - save.day;
  return <>
    <Box at={[30,89,784,36]} source={art.notice_strip} />
    <Box at={[51,94,27,26]} source={a.icon_prep_calendar} />
    {shop.refresh <= totalOperatingDays ? <>
      <Caption at={[83,92,220,28]} size={16}>상품 교체까지 <Text style={{color:left <= 3 ? red : undefined}}>{left}일</Text></Caption>
      <Divider at={[329,98,1,18]} />
      <Caption weight="body" at={[342,92,264,28]} size={15}>{winterDate(shop.refresh).replace(' · ',' ')} 교체 예정</Caption>
    </> : <Caption weight="body" at={[83,92,280,28]} size={16}>이번 회차 마지막 판매 기간</Caption>}
    <Box at={[659,94,141,26]} source={art.owned} style={center}><Label size={14}>상품별 1회 구매</Label></Box>
    {shop.goods.map((id,index) => {
      const item = items[id];
      const quantity = count(save,id);
      const shortage = item.price-save.cash;
      const reason = shop.sold?.includes(id) ? '구매 완료' : unavailable(id) ? '유명세 비활성' : shortage > 0 ? won(shortage)+' 부족' : '';
      return <Box key={id} at={[30+392*index,128,390,220]} source={art.shop_card}>
        <Caption weight="extra" at={[59,5,235,33]} size={21}>{item.name}</Caption>
        <Box at={[295,11,82,25]} source={quantity ? art.owned : art.owned_zero} style={center}>
          <Label>보유 {quantity}개</Label>
        </Box>
        <Divider at={[22,42,346,0.8]} />
        <Box at={[155,104,80,11]} source={art.display_shadow} />
        <Box at={[154,51,82,63]} style={center}><Picture source={itemIcons[id]} w={82} h={63} /></Box>
        <Caption at={id === 'preserve' ? [5,121,380,21] : [5,121,380,43]} size={16}>{description(id)}</Caption>
        {id === 'preserve' && <Caption weight="body" at={[5,142,380,22]} size={15}>사용 즉시 적용</Caption>}
        <Control expandTouch at={[35,169,321,41]} label={item.name+' '+(reason || won(item.price)+' 구매')} disabled={busy || !!reason}
          onPress={() => void buyItem(id)} source={reason ? a.button_order_disabled : a.button_order} sliced={[774,171,42,13]}>
          {reason ? <Label style={itemType.extra} size={18} color={pale}>{reason}</Label> : <>
            <Box at={[34,7,28,27]} source={a.icon_prep_cash} />
            <Caption at={[64,0,101,40]} size={19} color={pale}>{won(item.price)}</Caption>
            <Divider at={[173,10,1,20]} />
            <Caption weight="extra" at={[176,0,138,40]} size={18} color={pale}>구매하기</Caption>
          </>}
        </Control>
      </Box>;
    })}
  </>;
}

function UseDialog({ id, save, dismiss }: { id: Item; save: Save; dismiss(): void }) {
  const { busy, useItem: consume, error } = useGame();
  const quantity = count(save,id);
  const last = Math.min(totalOperatingDays,save.day+items[id].days-1);
  const days = last-save.day+1;
  const across = operatingYear(last) !== operatingYear(save.day);
  const range = across
    ? winterDate(save.day).replace(' · ',' ')+'차 ~ '+winterDate(last).replace(' · ',' ')+'차'
    : '겨울 '+winterDay(save.day)+'일차'+(days > 1 ? ' ~ '+winterDay(last)+'일차' : '');
  const targets = id === 'preserve' ? preservationTargets(save) : undefined;
  const disabled = busy || !quantity || unavailable(id) || !!itemDaysLeft(save,id) || targets?.length === 0;
  const wide = across || !!targets;
  const expanded = targets && targets.length > 4;
  const offset = expanded ? 30 : 0;
  return <ItemDialog title="아이템 사용" close={() => { if (!busy) dismiss(); }}>
    <Box at={[391,136-offset,62,10]} source={art.display_shadow} />
    <Box at={[390,81,64,65-offset]}><Picture source={itemIcons[id]} w={64} h={65-offset} /></Box>
    <Caption weight="extra" at={[238,149-offset,368,32]} size={22}>{names[id]}</Caption>
    <Caption at={[238,178-offset,368,29]} size={19} color={red}>{effects[id]}</Caption>
    <Box at={wide ? [248,207-offset,348,48+offset] : [299,209,246,45]} source={art.effect_strip} />
    {targets ? <>
      <Caption at={[252,210-offset,340,19]} size={14}>연장 대상 {targets.length}종</Caption>
      <Caption weight="body" at={[255,228-offset,334,24+offset]} size={expanded ? 11 : 14} lines={expanded ? 4 : 1}>
        {targets.map(nameOf).join(' · ') || '연장 대상 없음'}
      </Caption>
    </> : <Caption at={across ? [255,207,334,48] : [304,209,236,45]} size={across ? 14 : 16}>
      {range} ({days}일간)
    </Caption>}
    <Caption at={[238,256,368,21]} size={15}>보유 수량　 {quantity}개 → {quantity-1}개</Caption>
    <Caption weight="body" at={[238,281,368,24]} size={14} color={error ? red : undefined}>
      {error || '지금 사용하시겠어요?'}
    </Caption>
    <Control expandTouch at={[266,310,141,41]} source={a.button_secondary} label="취소" disabled={busy} onPress={dismiss}><Label size={19}>취소</Label></Control>
    <Control expandTouch at={[416,310,162,41]} source={disabled ? a.button_order_disabled : a.button_order} label="사용하기" disabled={disabled}
      onPress={async () => { if (await consume(id)) dismiss(); }}><Label style={itemType.extra} size={19} color={pale}>사용하기</Label></Control>
  </ItemDialog>;
}

export function Items({ save, close }: { save: Save; close(): void }) {
  const [tab,setTab] = useState<typeof tabs[number]>('보관함');
  const [selected,select] = useState<Item>();
  const [locked,lock] = useState(false);
  const { busy,error } = useGame();
  const date = useAttendanceDate();
  const store = tab === '아이템 상점';
  return <SalesWindow save={save} title={<Text style={itemType.extra}>아이템</Text>} close={close} busy={busy || locked || !!selected} contentWidth={804}>
    {s => <>
      {tabs.map((name,i) => <Control expandTouch key={name} at={[[32,297,547][i]!,50,i===1 ? 250 : 265,34]}
        label={name} selected={tab===name} disabled={busy || locked} source={tab===name ? a.tab_active : a.tab_idle}
        onPress={() => setTab(name)}>
        <Label size={17} color={tab===name ? pale : undefined}>{name}</Label>
      </Control>)}
      {tab !== '출석 보상' && (save.attendance?.date ?? '') < date &&
        <Box at={[786,51,16,16]} source={art.notification_dot} />}
      {tab === '출석 보상' ? <AttendanceBoard save={save} date={date} lock={lock} locked={locked} /> : <>
        {store ? <Shop save={save} /> : [...itemIds,'grant' as const].map((id,i) =>
          <InventoryCard key={id} save={save} id={id} index={i} select={select} />)}
        <Box at={[22,351,800,30]} source={art.notice_strip}>
          <Box at={[14,0,772,30]} style={{ ...row, ...center, gap: 7*s }}>
            <Picture source={bundleArt.icon_info} w={21} />
            <Label style={itemType.note} size={Math.max(13,10/s)} color={error ? red : undefined}>{error || (store ?
              '구매한 아이템은 보관함에서 사용할 수 있어요.' :
              '상점에서 구매한 아이템이 먼저 사용돼요.　 |　 출석으로 받은 아이템은 다음 도전에도 유지돼요.')}</Label>
          </Box>
        </Box>
      </>}
      {selected && <UseDialog save={save} id={selected} dismiss={() => select(undefined)} />}
    </>}
  </SalesWindow>;
}
