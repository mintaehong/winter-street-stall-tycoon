import { useContext, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Box, MaterialList, MaterialScale } from '../components/MaterialLayout';
import { Caption, Icon, ShopPanel, ShopScene, equipmentImage } from '../components/ShopScene';
import { rect } from '../components/ScaledArt';
import { hoursArt as h } from '../components/hoursArt';
import { materialArt as m } from '../components/materialArt';
import { overviewArt as o } from '../components/overviewArt';
import { priceArt } from '../components/priceArt';
import { shopArt as a } from '../components/shopArt';
import { won } from '../components/ui';
import { equipmentTypes } from '../config/equipment';
import { winterDate, winterDay } from '../engine/calendar';
import { recentBusiness, recentDays } from '../engine/report';
import type { Save } from '../types/game';

const red = '#B62818';
const green = '#287521';
const signed = (n: number) => (n > 0 ? '+' : '')+won(Math.round(n));

function ProfitChart({ save }: { save: Save }) {
  const s = useContext(MaterialScale);
  const days = recentDays(save);
  const [selected,select] = useState(() => days.at(-1)?.day);
  const values = days.map(d => d.profit);
  const pos = Math.max(0,...values);
  const neg = Math.max(0,...values.map(n => -n));
  // Leave room under negative bars for the bed, and above positive bars for the tooltip.
  const bottom = days.some(d => d.energy?.rest) ? 255 : 269;
  const scale = Math.min(0.0035/1.5,(bottom-201)/(pos+neg || 1),54/(pos || 1));
  const zero = Math.min(253.33,bottom-neg*scale);
  return <>
    <Box at={[42,177,425,111]} style={{ backgroundColor: '#FFEAC8', borderRadius: 9*s }} />
    {[198,221,244].map(y => <Box key={y} at={[79,y,374,1]}
      style={{ borderTopWidth: s, borderStyle: 'dashed', borderColor: '#dbb57787' }} />)}
    <Box at={[79,zero,374,1.33]} style={{ backgroundColor: '#915C32' }} />
    <Caption at={[44,zero-8,33,16]} size={11}>0원</Caption>
    {days.map((d,i) => {
      const x = days.length === 7 ? (161+i*78.5)/1.5 : 79+(i+0.5)*374/days.length;
      const rest = !!d.energy?.rest;
      const active = d.day === selected;
      const loss = d.profit < 0;
      const height = Math.abs(values[i]!)*scale;
      const y = zero-(loss ? 0 : height);
      const text = signed(d.profit);
      const width = Math.max(74,text.length*7.5+10);
      const color = loss ? '#B53624' : '#3C831F';
      const gradient = loss ? '#FFAB78 0%, #FF7450 45%, #F4523D 100%'
        : active ? '#A8E559 0%, #69C239 45%, #429524 100%' : '#B9E974 0%, #75C84A 45%, #52A834 100%';
      return <View key={d.day} pointerEvents="box-none" style={{ ...rect([0,0,844,390],s), zIndex: active ? 1 : 0 }}>
        {active && <Box at={[x-27,181,54,106]} style={{ backgroundColor: '#FFD9574A', borderRadius: 9*s }} />}
        {height > 0 && <Box at={[x-15.33,y,30.66,height]} style={{ borderRadius: Math.min(height/2,3.3)*s,
          backgroundColor: loss ? '#FF7450' : '#75C84A', backgroundImage: 'linear-gradient(180deg, '+gradient+')',
          borderWidth: Math.min(height/2,0.85)*s, borderColor: loss ? '#C84A2E' : '#408B22', overflow: 'hidden' }}>
          <Box at={[1,1,27,2]} style={{ backgroundColor: '#ffffff7a' }} />
        </Box>}
        {rest && <Icon source={o.icon_rest} at={[x-7.5,257,15,15]} />}
        <Caption at={[x-24,272,48,18]} size={12}>{winterDay(d.day)}일</Caption>
        {active && <View pointerEvents="none">
          <Box at={[Math.max(46,Math.min(463-width,x-width/2)),y-22,width,18]}
            style={{ backgroundColor: color, borderRadius: 8*s }}>
            <Caption at={[3,0,width-6,18]} color="white" size={11}>{text}</Caption>
          </Box>
          <Box at={[x-4,y-4,8,4]} style={{ borderTopWidth: 4*s, borderLeftWidth: 4*s, borderRightWidth: 4*s,
            borderColor: 'transparent', borderTopColor: color }} />
        </View>}
        <Pressable accessibilityRole="button" accessibilityLabel={winterDate(d.day)+(rest ? ' 휴무' : '')+' 순이익 '+text}
          accessibilityState={{ selected: active }} onPress={() => select(d.day)}
          style={rect([x-26,178,52,111],s)} />
      </View>;
    })}
  </>;
}

export function ShopHistory({ save }: { save: Save }) {
  const s = useContext(MaterialScale);
  const recent = recentBusiness(save);
  const history = [
    ...save.expansions.map(e => ({ id: 'expansion-'+e.id, day: e.day, cost: e.cost, level: e.to,
      label: 'Lv.'+e.to+' 가게 확장', image: undefined })),
    ...save.equipment.filter(e => e.transaction).map(e => ({ id: 'equipment-'+e.id, day: e.day, cost: e.price,
      label: equipmentTypes[e.type].name+' 구매', image: equipmentImage[e.type], level: undefined })),
  ].reverse().sort((a,b) => b.day-a.day);
  const metric = (n: number | undefined, unit: string) => n === undefined ? '기록 없음'
    : unit === '원' ? won(Math.round(n)) : Number(n.toFixed(1))+unit;
  const metrics = [
    [a.box,'평균 발주액',metric(recent.spending,'원')],
    [a.guests,'평균 방문객',metric(recent.visits,'명')],
    [a.basket,'평균 판매량',metric(recent.sold,'개')],
    [a.check,'주문 완료율',metric(recent.completion,'%')],
  ] as const;
  return <>
    <ShopPanel at={[32,93,444,294]} source={m.list_panel} />
    <ShopPanel at={[479,93,334,294]} source={m.summary_panel} />
    <Box at={[42,99,423,31]} source={h.hours_header} />
    <Icon source={priceArt.icon_forecast_book} at={[81,94,72,39]} />
    <Caption at={[155,99,229,31]} size={18}>최근 {recent.days || 7}일 경영 실적</Caption>
    <Box at={[84,135,348,36]} source={a.price} />
    <Icon source={priceArt.icon_coin_pouch} at={[107,131,55,40]} />
    <Caption at={[164,135,105,36]} size={17}>평균 순이익</Caption>
    <Caption at={[269,135,154,36]} size={23} color={(recent.profit ?? 0)<0 ? red : green}>
      {recent.profit === undefined ? '기록 없음' : signed(recent.profit)}
    </Caption>
    {recent.days ? <ProfitChart save={save} /> : <Caption at={[42,177,425,111]}>아직 영업 기록이 없습니다.</Caption>}
    <Box at={[42,293,424,82]} source={h.hours_summary} />
    {metrics.map(([image,title,value],i) => <Box key={title} at={[47+i%2*207,297+Math.floor(i/2)*37,207,37]}
      style={{ borderColor: '#dc964c', borderLeftWidth: i%2*s, borderTopWidth: i>=2 ? s : 0 }}>
      <Icon source={image} at={[4,1,49,34]} />
      <Caption at={[54,0,69,37]} size={12}>{title}</Caption>
      <Caption at={[124,0,76,37]} size={15} align="right">{value}</Caption>
    </Box>)}
    <Box at={[489,99,313,31]} source={h.hours_header} />
    <Icon source={a.investment} at={[522,99,55,34]} />
    <Caption at={[581,99,124,31]} size={19}>투자 이력</Caption>
    <Box at={[490,135,312,39]} source={h.hours_summary} />
    <Icon source={o.icon_prep_cash} at={[503,139,34,30]} />
    <Caption at={[539,135,111,39]} size={15}>누적 투자 금액</Caption>
    <Caption at={[651,135,142,39]} size={21} color={red}>{won(history.reduce((sum,e) => sum+e.cost,0))}</Caption>
    {history.length ? <MaterialList at={[489,183,313,188]}>
      {history.map(entry => <View key={entry.id} style={{ height: 95*s, borderBottomWidth: s, borderColor: '#ebbb82' }}>
        {entry.level ? <ShopScene save={save} level={entry.level} at={[8,5,157,81]} />
          : <Icon source={entry.image} at={[8,12,156,64]} />}
        <Caption at={[174,6,136,20]} size={12} source={a.price}>{winterDate(entry.day)}</Caption>
        <Caption at={[172,26,140,26]} size={16}>{entry.label}</Caption>
        <Caption at={[174,52,136,26]} size={17} color={red} source={a.price}>{won(entry.cost)}</Caption>
      </View>)}
    </MaterialList> : <>
      <Icon source={priceArt.icon_coin_pouch} at={[621,217,48,48]} />
      <Caption at={[489,272,313,23]} size={16}>아직 투자 이력이 없어요</Caption>
      <Caption at={[489,301,313,17]} size={12} color="#826C59">가게를 확장하거나 조리기구를 구매하면</Caption>
      <Caption at={[489,318,313,17]} size={12} color="#826C59">이곳에 기록돼요.</Caption>
    </>}
  </>;
}
