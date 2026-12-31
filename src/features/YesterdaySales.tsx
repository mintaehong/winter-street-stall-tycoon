import { useContext, useState } from 'react';
import { View } from 'react-native';
import { Caption, Frame } from '../components/CollectionLayout';
import { Box, Control, Label, MaterialList, MaterialScale, pale } from '../components/MaterialLayout';
import { JournalBar } from '../components/JournalBar';
import { Icon } from '../components/ShopScene';
import { journalArt as a } from '../components/yesterdayArt';
import { materialArt as m } from '../components/materialArt';
import { itemArt } from '../components/itemArt';
import { hoursArt } from '../components/hoursArt';
import { recipePictures } from '../components/collectionArt';
import { recipes } from '../config/progression';
import { menuSales } from '../engine/yesterday';
import { won } from '../components/ui';
import type { Result } from '../types/game';

const brown = '#7b411e', red = '#ac321c';
const medals = [a.medal_gold,a.medal_silver,a.medal_bronze];

function SalesRow({ row, index }: { row: ReturnType<typeof menuSales>[number]; index: number }) {
  const medal = medals[index];
  const name = recipes[row.id].name;
  const split = name.lastIndexOf(' ');
  const label = name.length > 8 && split > 0 ? name.slice(0,split)+'\n'+name.slice(split+1) : name;
  return <Box at={[0,index*49,554,44]} source={index === 0 ? a.row_first : a.row}>
    {medal && <Icon at={[13,5,30,34]} source={medal} />}
    <Caption at={[7,medal ? 8 : 11,42,22]} size={14} color={medal ? '#462211' : brown}>{index+1}</Caption>
    <Icon at={[56,3,62,38]} source={recipePictures[row.id]} />
    <Box at={[127,1,95,42]} style={{justifyContent:'center'}}>
      <Label size={13.4} numberOfLines={2}>{label}</Label>
    </Box>
    <Right x={221} w={46} size={14}>{row.quantity.toLocaleString('ko-KR')}개</Right>
    <Box at={[292,17,101,10]} source={a.track} />
    {row.share != null && <JournalBar at={[292,17,101,10]} source={a.fill} ratio={row.share} />}
    <Right x={396} w={48} size={12.5} color={brown}>{row.share == null ? '—' : (row.share*100).toFixed(1)+'%'}</Right>
    <Right x={448} w={91} size={14}>{row.revenue == null ? '미집계' : won(row.revenue)}</Right>
  </Box>;
}

function Right({ x, w, size, color, children }: {
  x: number; w: number; size: number; color?: string; children: React.ReactNode;
}) {
  return <Box at={[x,0,w,44]} style={{justifyContent:'center'}}>
    <Label size={size} color={color} style={{textAlign:'right',fontVariant:['tabular-nums']}}>{children}</Label>
  </Box>;
}

export function YesterdaySales({ result, close }: { result: Result; close(): void }) {
  const s = useContext(MaterialScale);
  const [sort, setSort] = useState<'quantity'|'revenue'>('quantity');
  const rows = menuSales(result,sort);
  const shrink = Math.max(0,4-Math.max(1,rows.length))*49;
  const y = shrink/2;
  return <View accessibilityViewIsModal onAccessibilityEscape={close} style={{width:844*s,height:390*s}}>
    <Frame at={[127,30+y,590,343-shrink]} source={itemArt.dialog_frame} slice={[1152,942,34]} />
    <Box at={[278,5+y,288,56]} source={itemArt.title_ribbon} />
    <Icon at={[322,13+y,30,30]} source={m.icon_cart} />
    <Caption at={[352,10+y,176,36]} size={19} color={pale}>메뉴별 판매 실적</Caption>
    <Control at={[675,24+y,34,34]} source={m.close} label="메뉴별 판매 실적 닫기" expandTouch onPress={close} />
    <Frame at={[145,65+y,365,35]} source={hoursArt.hours_summary} slice={[1272,192,10]}>
      <Icon at={[9,6,22,22]} source={m.icon_cart} />
      <Caption at={[32,0,68,35]} size={13}>총 판매 수량</Caption>
      <Caption at={[100,0,60,35]} size={16} color={red}>{result.sold.toLocaleString('ko-KR')}개</Caption>
      <Box at={[163,7,1,21]} source={a.divider} />
      <Icon at={[173,6,23,23]} source={m.icon_prep_cash} />
      <Caption at={[198,0,46,35]} size={13}>총매출</Caption>
      <Caption at={[245,0,112,35]} size={16} color={red}>{won(result.revenue)}</Caption>
    </Frame>
    {(['quantity','revenue'] as const).map((key,i) => {
      const active = key === sort;
      const name = i ? '매출순' : '판매량순';
      return <Frame key={key} at={[521+92*i,67+y,87-i,32]} label={name} selected={active}
        onPress={() => setSort(key)} source={active ? m.filter_active : m.filter_idle} slice={[active ? 342 : 333,84,10]}>
        <Label>{name}</Label>
      </Frame>;
    })}
    {([['순위',173],['메뉴명',283],['판매 수량',389],[sort === 'quantity' ? '판매량 비중' : '매출 비중',514],['실제 매출',645]] as const)
      .map(([name,x]) => <Caption key={x} at={[x-49,102+y,98,25]} size={12} color={brown}>{name}</Caption>)}
    {rows.length ? <MaterialList key={sort} at={[145,127+y,554,191-shrink]} bar={4}>
      <View style={{height:(rows.length*49-5)*s}}>
        {rows.map((row,index) => <SalesRow key={row.id} row={row} index={index} />)}
      </View>
    </MaterialList> : <Caption at={[145,127+y,554,44]} color={brown}>메뉴별 판매 기록이 없어요.</Caption>}
    <Frame at={[324,323-y,196,39]} label="확인" onPress={close} source={m.button_order} slice={[774,171,35,18]}>
      <Label size={17} color={pale}>확인</Label>
    </Frame>
  </View>;
}
