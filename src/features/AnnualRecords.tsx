import { useContext, useState, type ReactNode } from 'react';
import { StyleSheet, View, type TextProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image, ImageScreen } from '../components/GameImage';
import { Box, Control, Label, MaterialList, MaterialScale, Picture, center, row } from '../components/MaterialLayout';
import type { Rect } from '../components/ScaledArt';
import { materialArt as art } from '../components/materialArt';
import { menuArt } from '../components/sellingMenuArt';
import { overviewArt as prep } from '../components/overviewArt';
import { priceArt } from '../components/priceArt';
import { recipeArt } from '../components/recipeArt';
import { productArt } from '../components/productArt';
import { shopArt } from '../components/shopArt';
import { statArt } from '../components/statArt';
import { titleArt } from '../components/titleArt';
import { balance } from '../config/balance';
import { recipes, titles } from '../config/progression';
import type { Save } from '../types/game';
import { annualDisplay, type AnnualSummary } from './annualDisplay';

const medals = [
  require('../../assets/pocha/reports/records/rank_medal_gold.png'),
  require('../../assets/pocha/reports/records/rank_medal_silver.png'),
  require('../../assets/pocha/reports/records/rank_medal_bronze.png'),
];
const ink = '#482311', green = '#176829', red = '#B52E17', neutral = '#71665C';
const format = (value: number | undefined, unit: string) =>
  value === undefined ? '–' : value.toLocaleString('ko-KR') + unit;

function Text({ size = 13, color = ink, style, ...props }: TextProps & {size?: number; color?: string}) {
  const s = useContext(MaterialScale);
  return <Label allowFontScaling={false} size={Math.max(size, 9.5/s)} color={color}
    style={[{fontFamily: 'ItemExtraBold'}, style]} {...props} />;
}

function Divider() {
  const s = useContext(MaterialScale);
  return <View style={{...row, justifyContent:'space-between'}}>
    {Array.from({length: 36}, (_, i) => <View key={i} style={{height:s, width:3*s, backgroundColor:'#e6ae72'}} />)}
  </View>;
}

function Panel({ at, title, icon, children }: { at: Rect; title?: string; icon?: number; children: ReactNode }) {
  const s = useContext(MaterialScale);
  return <Box at={at} style={{borderRadius: 12*s, backgroundColor: '#51210E', padding: 2*s}}>
    <View style={{flex: 1, borderRadius: 10*s, borderWidth: 2*s, borderColor: '#fff9ec',
      backgroundColor: '#ffebcb', experimental_backgroundImage: 'linear-gradient(to bottom, #FFF2D9, #FFE2BA)',
      paddingHorizontal: 10*s}}>
      {title && <>
        <View style={{...row, height: 36*s, gap: 6*s}}>
          <Picture source={icon!} w={22} /><Text size={15.5}>{title}</Text>
        </View>
        <Divider />
      </>}
      {children}
    </View>
  </Box>;
}

function Finances({ r, cost }: {r: AnnualSummary; cost?: number}) {
  const s = useContext(MaterialScale);
  const profit = r.profit;
  const [color, bg, border, icon] = profit === undefined || profit === 0
    ? [neutral, '#F0E9DE', '#c5b7a6', undefined] as const
    : profit > 0 ? [green, '#e2f7ba', '#97b94d', prep.icon_prep_profit] as const
      : [red, '#ffe1d9', '#dc8975', prep.icon_prep_warning] as const;
  function amount(label: string, value: number | undefined, tint: string, highlight = false) {
    const money = highlight && value ? (value > 0 ? '+' : '−') + format(Math.abs(value), '원') : format(value, '원');
    const stack = money.length > (highlight ? 13 : 15);
    return <View style={[{height: (highlight ? 48 : 34)*s, paddingHorizontal: 4*s,
      justifyContent: stack ? 'center' : 'space-between'}, !stack && row,
      highlight && {backgroundColor: bg, borderColor: border, borderWidth: s, borderRadius: 8*s}]}>
      <View style={{...row, gap: 3*s}}>
        {highlight && icon && !stack && <Picture source={icon} w={17} />}
        <Text size={stack ? 11 : 14} color={highlight ? tint : ink}>{label}</Text>
      </View>
      <Text size={stack ? (highlight ? 17 : 13) : highlight ? 21 : 16}
        color={value === undefined ? neutral : tint} style={{textAlign:'right'}}>{money}</Text>
    </View>;
  }
  return <Panel at={[45,187,233,179]} title="경영 실적" icon={priceArt.icon_coin_pouch}>
    <View style={{marginTop: 5*s}}>
      {amount('총매출', r.revenue, green)}
      {amount('총비용', cost, red)}
      {amount('순이익', profit, color, true)}
    </View>
  </Panel>;
}

function Ranking({ top, past }: Pick<ReturnType<typeof annualDisplay>, 'top'> & { past: boolean }) {
  const s = useContext(MaterialScale);
  return <Panel at={[286,187,271,179]} title="인기 메뉴 TOP 3" icon={prep.icon_prep_fame}>
    {!top?.length ? <View style={{flex:1,...center}}><Text>{!top ? '–' : past ? '이 해에 판매한 메뉴가 없어요.' : '아직 판매한 메뉴가 없어요.'}</Text></View>
      : top.map(({id, sold}, index) => <View key={id}>
        <View style={{...row, height: 42*s, gap: 5*s}}>
          <View style={{marginTop: 4*s}}><Picture source={medals[index]!} w={25.33} h={29.33} /></View>
          <Picture source={productArt[id] ?? art.icon_cart} w={47} h={33} />
          <Text numberOfLines={2} style={{flex:1}}>{recipes[id].name.replace(/^(.{6,}) (\S+)$/, '$1\n$2')}</Text>
          <Text size={14} style={{maxWidth:'32%',textAlign:'right'}}>{format(sold,'개')}</Text>
        </View>
        {index < top.length - 1 && <Divider />}
      </View>)}
  </Panel>;
}

function Growth({r, past}: {r: AnnualSummary; past: boolean}) {
  const s = useContext(MaterialScale);
  const foods = (r.recipes ?? []).map(id => ({id, name: recipes[id].name,
    icon: id === 'injeolmi' ? recipeArt(id)!.cut : productArt[id] ?? art.icon_cart}));
  const awards = (r.titles ?? []).map(id => ({id, name: titles[id].name, icon: titleArt[id]}));
  const count = foods.length + awards.length;
  const overflow = count > 3;
  function heading(name: string, n: number, unit: string) {
    return <View style={{...row, height: 24*s, justifyContent:'space-between', width: overflow ? '49%' : '100%'}}>
      <Text size={overflow ? 12 : 13} color="#844320">{name}</Text>
      <View style={{...center, width:(overflow ? 32 : 41)*s, height:18*s, backgroundColor:'#ffe098',
        borderColor:'#f2b34f', borderWidth:s, borderRadius:10*s}}>
        <Text size={12} color="#844320">{format(r.tracked ? n : undefined,unit)}</Text>
      </View>
    </View>;
  }
  const items = (list: typeof foods | typeof awards) => list.map(item =>
    <View key={item.id} style={{...row, minHeight: (overflow ? 28 : 25)*s, gap: 8*s}}>
      <Picture source={item.icon} w={34} h={23} />
      <Text numberOfLines={2}>{item.name}</Text>
    </View>);
  const first = heading('신규 레시피',foods.length,'종');
  const second = heading('획득 칭호',awards.length,'개');
  return <Panel at={[565,187,234,179]} title="성장 기록" icon={menuArt.icon_recipe_book}>
    {overflow ? <>
      <View style={{...row,justifyContent:'space-between'}}>{first}{second}</View>
      <MaterialList at={[10,62,198,107]} bar={4}>
        {items(foods)}
        {!!foods.length && !!awards.length && <Divider />}
        {items(awards)}
      </MaterialList>
    </> : <>
      {first}{items(foods)}<Divider />{second}{items(awards)}
      {!count && r.tracked && <View style={{flex:1,...center}}>
        <Text numberOfLines={2} style={{textAlign:'center'}}>{past ? '이 해에 새로 얻은 레시피나\n칭호가 없어요.' : '올해 새로 얻은 레시피나 칭호가\n아직 없어요.'}</Text>
      </View>}
    </>}
  </Panel>;
}

type Props = {save: Save; year: number; r: AnnualSummary; select(year: number): void; close(): void};

export function AnnualRecords({save, year, r, select, close}: Props) {
  const [s, scale] = useState(0);
  const {absent, partial, top, cost} = annualDisplay(save,year,r);
  const past = year < save.year;
  const summary = [
    [prep.icon_prep_calendar,'영업일',format(r.days,'일')],
    [statArt.icon_prep_visitors,'방문 손님',format(r.visits,'명')],
    [art.icon_cart,'총 판매량',format(r.sold,'개')],
  ] as const;
  return <ImageScreen layoutReady={s > 0}>
    <Image source={art.winter_street} style={{position:'absolute',width:'100%',height:'100%'}} resizeMode="cover" />
    <View style={[StyleSheet.absoluteFill,{backgroundColor:'rgba(16,16,44,0.26)'}]} />
    <SafeAreaView style={{flex:1}}>
      <View style={{flex:1,...center}} onLayout={({nativeEvent:{layout}}) =>
        scale(Math.min(layout.width/844,layout.height/390))}>
        {s > 0 && <MaterialScale.Provider value={s}>
          <View style={{width:844*s,height:390*s}}>
            <Box at={[45,14,137,34]} source={art.status_panel} style={center}>
              <View style={{...row, ...center, gap:7*s, width:107*s}}>
                <Picture source={statArt.stall} w={28} />
                <Text size={15} adjustsFontSizeToFit={false} ellipsizeMode="tail">{save.character.shop}</Text>
              </View>
            </Box>
            <Box at={[291,4,262,52]} source={art.material_sign} style={{...center,paddingBottom:6*s}}>
              <Text size={18} color="#fff9ed">연차별 경영 기록</Text>
            </Box>
            <Control at={[763,12,36,36]} source={art.close} onPress={close} label="닫기" expandTouch />
            {Array.from({length:balance.run.years},(_,i) => {
              const n = i+1, locked = n > save.year, selected = n === year;
              const active = n === save.year && save.phase === 'prep';
              return <Control key={n} at={[45+i*152,63,146,40]} selected={selected} disabled={locked}
                source={selected ? art.filter_active : art.filter_idle} onPress={() => select(n)} expandTouch
                label={n+'년 차'+(active ? ' 진행 중' : '')}>
                {locked && <View style={{...StyleSheet.absoluteFill,borderRadius:10*s,backgroundColor:'#E2D1B8',
                  borderWidth:2*s,borderColor:'#bb926d'}} />}
                {locked && <Picture source={shopArt.lock} w={19} />}
                <Text size={16} color={locked ? neutral : ink}>{n}년 차</Text>
                {active && <View style={{...center,marginLeft:8*s,width:58*s,height:22*s,borderRadius:12*s,backgroundColor:'#167664'}}>
                  <Text size={11} color="white">진행 중</Text>
                </View>}
              </Control>;
            })}
            {r.days === 0 || absent ? <Panel at={[45,111,754,255]}>
              <View style={{flex:1, ...center, gap:9*s}}>
                <Picture source={menuArt.icon_recipe_book} w={96} h={76} />
                <Text size={18}>{absent ? '이 해에는 남아 있는 영업 기록이 없어요.' : '아직 영업 기록이 없어요.'}</Text>
                {!absent && <Text size={14} color="#844320">장사를 시작하면 이곳에 기록이 쌓여요.</Text>}
              </View>
            </Panel> : <>
              <Panel at={[45,111,754,66]}>
                <View style={{...row,flex:1,marginHorizontal:-14*s}}>
                  {summary.map(([icon,label,value],i) => <View key={label} style={{...row,...center,flex:1,
                    gap:15*s,height:42*s,borderLeftWidth:i ? s : 0,borderColor:'#d5995c'}}>
                    <Picture source={icon} w={40} />
                    <View style={{maxWidth:'65%'}}>
                      <Text color="#844320">{label}</Text>
                      <Text size={22}>{value}</Text>
                    </View>
                  </View>)}
                </View>
              </Panel>
              <Finances r={r} cost={cost} />
              <Ranking top={top} past={past} />
              <Growth key={year} r={r} past={past} />
              {partial && <Box at={[45,366,754,24]} style={center}>
                <Text color="white">기록이 남아 있는 항목만 보여드려요.</Text>
              </Box>}
            </>}
          </View>
        </MaterialScale.Provider>}
      </View>
    </SafeAreaView>
  </ImageScreen>;
}
