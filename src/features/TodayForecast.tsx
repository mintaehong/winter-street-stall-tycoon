import { useContext } from 'react';
import { Modal, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image, ImageScreen } from '../components/GameImage';
import { preloadArtwork, useArtwork } from '../hooks/useArtwork';
import { forecastArt as a, forecastWeather } from '../components/forecastArt';
import { boxes as b } from '../components/forecastLayout';
import { color as c, sizePx as font } from '../components/forecastTheme.json';
import { Action, Gauge, Label, Panel, Rule, gradient } from '../components/ForecastParts';
import { Box, MaterialScale } from '../components/MaterialLayout';
import { Art, type Rect } from '../components/ScaledArt';
import { bagCount, nameOf, pack } from '../components/materialProduct';
import { promotionPercent, won } from '../components/ui';
import { todayPromotion } from '../engine/bundlePromotion';
import { forecastRemark } from '../engine/forecastRemark';
import { winterDate } from '../engine/calendar';
import { preview } from '../engine/energy';
import { currentWeather, type forecastShift } from '../engine/game';
import type { Save } from '../types/game';
import { gaugeRatio, tone, type forecastShortages } from './forecastDisplay';

const artwork = [...Object.values(a), ...Object.values(forecastWeather)];
export const preloadForecast = () => preloadArtwork(artwork);
type Props = {
  save: Save; forecast: ReturnType<typeof forecastShift>; demand: number;
  shortages: ReturnType<typeof forecastShortages>; order(): void; close(): void;
};
const colors = { profit: c.green, loss: c.red, neutral: c.neutral };
const points = (value: number) => Number(Math.max(0,value).toFixed(2)) + '점';

function Header({ save }: Pick<Props,'save'>) {
  const k = useContext(MaterialScale);
  return <>
    {[b.datePanel,b.cashPanel].map(box => <Art key={box[0]} source={a.status_panel} box={box}
      scale={k} caps={[738,102,36,36]} overlap={.4} />)}
    <Art source={a.icon_prep_calendar} box={b.icon_prep_calendar} scale={k} />
    <Label at={[240,24,300,100]} size={38} align="center">{winterDate(save.day)}</Label>
    <Rule x={562} y={42} length={63} vertical />
    <Art source={forecastWeather[save.weather ?? 'clear']} box={b.weather} scale={k} />
    <Label at={[672,24,147,100]} size={38} align="center">{currentWeather(save).label}</Label>
    <Box at={b.material_sign} source={a.material_sign} />
    <Label at={[1000,6,532,116]} size={font.pageTitle} tint="#fff" align="center">오늘의 예상 영업</Label>
    <Art source={a.icon_prep_cash} box={b.icon_prep_cash} scale={k} />
    <Label at={[1834,24,150,100]} size={37}>보유 자금</Label>
    <Label at={[1986,24,237,100]} size={48} tint={c.red} align="right">{won(save.cash)}</Label>
  </>;
}

function Ledger({ save, forecast: f }: Pick<Props,'save'|'forecast'>) {
  const k = useContext(MaterialScale);
  const state = tone(f.profit);
  const delta = f.closingCash-save.cash;
  const expired = save.expiredIngredients?.cost ?? 0;
  const costs: [string,number][] = [['예상 재료비',f.ingredientCost],['생활비',f.expenses.living],['가게 유지비',f.expenses.upkeep]];
  if (f.expenses.employeeWages) costs.push(['직원 급여',f.expenses.employeeWages]);
  if (expired) costs.push(['만료 재료비',expired]);
  const step = 186/costs.length;
  const border = { profit: '#9bb551', loss: '#dc8871', neutral: '#b9a696' }[state];
  const signed = (n: number) => (n > 0 ? '+' : '') + won(n || 0);
  const note = delta === 0 ? '보유 자금은 그대로예요.' :
    '그래서 보유 자금은 '+won(Math.abs(delta))+(delta > 0 ? ' 늘어요.' : ' 줄어요.');
  return <>
    <Panel at={b.ledger} />
    <Art source={a.icon_self_development} box={b.icon_self_development} scale={k} />
    <Label at={[266,168,685,80]} size={font.panelTitle}>오늘의 예상 손익</Label>
    <Rule x={180} y={258} length={810} />
    {([['예상 매출',f.revenue], ...costs] as [string,number][]).map(([name,value], i) => {
      const y = 299+i*step-step/2;
      return <View key={name} style={StyleSheet.absoluteFill}>
        <Label at={[192,y,340,step]} size={Math.min(font.ledger,step*.85)}>{name}</Label>
        <Label at={[540,y,440,step]} size={Math.min(i ? font.cost : font.revenue,step*.85)}
          align="right" tint={i ? c.red : c.green}>{i ? won(-value || 0) : signed(value)}</Label>
      </View>;
    })}
    <Rule x={180} y={527} length={810} />
    <Label at={[192,530,340,74]} size={font.ledger}>예상 총비용</Label>
    <Label at={[540,530,440,74]} size={font.cost} align="right" tint={c.red}>{won(Math.abs(f.revenue-f.profit))}</Label>
    <Box at={b.profit} style={{ ...gradient(state), borderColor: border, borderWidth: 3*k, borderRadius: 24*k }} />
    {f.profit !== 0 && <Art source={f.profit > 0 ? a.icon_prep_profit : a.icon_prep_warning} box={b.profitIcon} scale={k} />}
    <Label at={[287,610,240,124]} size={44} tint={colors[state]}>예상 순이익</Label>
    <Label at={[532,610,434,124]} size={font.profit} align="right" tint={colors[state]}>{signed(f.profit)}</Label>
    <Label at={[194,750,350,52]} size={35} tint={c.brown}>현재 보유 자금</Label>
    <Label at={[622,750,354,52]} size={35} align="right" tint={c.brown}>예상 마감 후 자금</Label>
    <Label at={[194,797,350,68]} size={font.cash}>{won(save.cash)}</Label>
    <Label at={[545,794,74,68]} size={48} align="center" tint={c.brown}>→</Label>
    <Label at={[622,797,354,68]} size={font.closing} align="right" tint={colors[tone(delta)]}>{won(f.closingCash)}</Label>
    <Rule x={180} y={873} length={810} />
    <Art source={a.info} box={b.info} scale={k} />
    <Label at={[257,886,714,47]} size={font.note} tint={c.brown}>구매한 재료비는 다시 빼지 않아요.</Label>
    <Label at={[257,931,714,47]} size={font.note} tint={c.brown}>{note}</Label>
  </>;
}

function Outlook({ forecast: f, demand, power, limited, bonus }: Pick<Props,'forecast'|'demand'> & {
  power: ReturnType<typeof preview>; limited: boolean; bonus: number;
}) {
  const k = useContext(MaterialScale);
  const deficit = Number(Math.max(0,power.cost-power.start).toFixed(2));
  const end = deficit > 0 ? 0 : power.end;
  function metric(key: 'icon_prep_visitors'|'icon_sales_menu'|'icon_prep_energy', title: string, value: string, warn = false) {
    const left = b[key][0]+124;
    return <>
      <Art source={a[key]} box={b[key]} scale={k} />
      <Label at={[left,256,268,51]} size={font.metricLabel} tint={c.brown}>{title}</Label>
      <Label at={[left,304,268,65]} size={font.metricValue} tint={warn ? c.red : c.ink}>{value}</Label>
    </>;
  }
  return <>
    <Panel at={b.forecast} />
    <Art source={a.icon_forecast} box={b.icon_forecast} scale={k} />
    <Label at={[1184,168,408,80]} size={font.panelTitle}>오늘의 영업 전망</Label>
    {bonus > 0 && <Label at={[1600,180,386,50]} size={33} tint={c.green}>{'할인 입소문 +'+promotionPercent(bonus)}</Label>}
    <Art source={limited ? a.icon_prep_warning : a.icon_success} box={b.availability} scale={k} />
    <Label at={[2070,174,280,64]} size={36} tint={limited ? c.red : c.green}>
      {power.blocked ? '개점 불가' : limited ? '예정 시간 영업 제한' : '예정 시간 영업 가능'}
    </Label>
    {metric('icon_prep_visitors','예상 방문 손님',f.visitors+'명')}
    <Rule x={1498} y={268} length={90} vertical />
    {metric('icon_sales_menu','예상 주문 수량',demand+'개')}
    <Rule x={1924} y={268} length={90} vertical />
    {metric('icon_prep_energy',limited ? '예정 시간 필요 체력' : '예상 소모 체력',points(power.cost),limited)}
    <Rule x={1106} y={380} length={1240} />
    <Label at={[1106,392,365,68]} size={font.energy}>{'개점 체력 '+points(power.start)}</Label>
    <Label at={[1490,388,80,68]} size={42} tint={c.brown} align="center">→</Label>
    <Label at={[1574,392,472,68]} size={font.energy} tint={limited ? c.red : c.green} align="right">
      {'예상 마감 '+(limited ? '' : '체력 ')+points(end)+(deficit > 0 ? ' · '+points(deficit)+' 부족' : '')}
    </Label>
    <Gauge at={b.energyGauge} limited={limited} ratio={gaugeRatio(end,power.max)} />
    <Label at={[2070,401,270,58]} size={33} align="right" tint={c.brown}>내일 같은 시각</Label>
    <Label at={[2070,454,270,52]} size={35} align="right" tint={c.green}>{'+'+points(power.nextRecovery)+' 회복'}</Label>
  </>;
}

function Supplies({ shortages, order, demand, forecast }: Omit<Props,'save'|'close'>) {
  const k = useContext(MaterialScale);
  const gap = Math.max(0,demand-forecast.sold);
  const [first,second] = shortages;
  const pair = shortages.length === 2;
  const warning = { backgroundColor: c.warning, borderWidth: 2.8*k, borderColor: '#eb9a59', borderRadius: 24*k };
  function item({id,bags}: NonNullable<typeof first>, box: Rect, textBox: Rect, suffix = '') {
    return <>
      <Art source={pack(id) ?? a.icon_prep_inventory} box={box} scale={k} />
      <Label at={textBox} lines={2} size={pair ? font.packPair : font.shortage} tint={c.red}>
        {(id === 'batter' ? '반죽' : nameOf(id))+' '+bagCount(bags)+suffix}
      </Label>
    </>;
  }
  return <>
    <Panel at={b.materials} />
    <Art source={a.icon_prep_inventory} box={b.icon_prep_inventory} scale={k} />
    <Label at={[1184,579,350,76]} size={font.panelTitle}>재료 준비 현황</Label>
    <Label at={[1536,580,242,76]} size={37} align="right">{'예상 수요 '+demand+'개'}</Label>
    <Label at={[1106,662,475,64]} size={font.stock} tint={c.green}>{'현재 재료 기준 예상 판매 '+forecast.sold+'개'}</Label>
    {gap > 0 && <Label at={[1584,662,194,64]} size={font.shortage} align="right" tint={c.red}>{gap+'개 부족'}</Label>}
    <Gauge at={b.stockGauge} ratio={gaugeRatio(forecast.sold,demand)} shortage={gap > 0} />
    <Rule x={1810} y={592} length={202} vertical />
    {!first && !gap ? <>
      <Box at={b.enough} style={{ ...gradient('profit'), borderWidth: 3*k, borderColor: '#9bb551', borderRadius: 28*k }} />
      <Art source={a.icon_success} box={b.icon_success} scale={k} />
      <Label at={[2042,614,260,78]} size={42} tint={c.green}>재료 충분</Label>
      <Label at={[1860,696,478,68]} size={34} tint={c.green} align="center">예상 수요만큼 준비됐어요.</Label>
    </> : <>
      <Box at={pair ? b.pair : second ? b.summary : b.single} style={warning} />
      {first && second && pair ? <>
        <Label at={[1850,580,498,42]} size={30} align="center" tint={c.red}>추가 필요 수량</Label>
        {item(first,b.pairPack1,[1930,615,162,76])}
        {item(second,b.pairPack2,[2175,615,172,76])}
      </> : first ? item(first,b.singlePack,[1970,588,370,104],
        second ? ' 외 '+(shortages.length-1)+'종 부족' : ' 추가 필요') :
        <Label at={b.single} size={34} align="center" tint={c.red}>주문 구성에 필요한 재료 부족</Label>}
      <Action kind="order" onPress={order} />
    </>}
  </>;
}

function Advice({ save, forecast: f, shortages, demand, limited, bonus }: Omit<Props,'order'|'close'> & {
  limited: boolean; bonus: number;
}) {
  const k = useContext(MaterialScale);
  const female = save.character.gender === 'female';
  const [first,second] = shortages;
  const shortage = first ? first.id === 'batter' ? '반죽' : nameOf(first.id) :
    f.sold < demand ? '주문 구성에 필요한 재료' : undefined;
  const expression = f.expectedUnpaid ? 'worried' : shortage ? 'thinking' :
    f.profit < 0 ? 'worried' : limited ? 'tired' : 'joy';
  const portrait = a[`owner_${female ? 'female' : 'male'}_${expression}`];
  const [x,y,w,h] = expression === 'thinking' || expression === 'tired' ? b.ownerTall : b.ownerShared;
  // The original male joy sprite includes 31px transparent padding on each side.
  let message = forecastRemark(f,save.schedule,shortage,bonus);
  if (f.expectedUnpaid) message = '폐업 위험 · '+won(f.expectedUnpaid)+' 부족! 자금부터 확인해야겠다.';
  else if (second) message = shortages.length > 2 ? '부족한 재료를 더 준비해야겠어.' :
    shortage+' · '+nameOf(second.id)+' 둘 다 챙겨야지!';
  else if (expression === 'tired') message = '체력이 모자라서 끝까지 장사하긴 어렵겠어.';
  return <>
    <Panel at={b.ownerPanel} />
    <Box at={[x,y,w,1003-y]} style={{ overflow: 'hidden' }}>
      <Art source={portrait} scale={k} box={!female && expression === 'joy' ? [-31*w/238,0,300*w/238,h] : [0,0,w,h]} />
    </Box>
    <Box at={b.bubble} style={{ backgroundColor: c.bubble, borderColor: c.bubbleBorder, borderWidth: 3.6*k, borderRadius: 30*k }} />
    {[c.bubbleBorder,c.bubble].map((tint,i) => <Box key={tint} at={[1302+i*8,915,0,0]} style={{
      borderRightWidth: 38*k, borderTopWidth: 19*k, borderBottomWidth: 19*k, borderColor: 'transparent', borderRightColor: tint,
    }} />)}
    <Art source={a.msg} box={b.msg} scale={k} />
    <Label at={[1422,878,880,46]} size={34} tint={c.gold}>사장님의 한마디</Label>
    <Label at={[1366,920,980,62]} size={font.dialogue} tint={f.expectedUnpaid ? c.red : c.ink}>{message}</Label>
  </>;
}

export function TodayForecast(props: Props) {
  const { save, forecast, demand, shortages, close } = props;
  const screen = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const width = screen.width-inset.left-inset.right;
  const height = screen.height-inset.top-inset.bottom;
  const k = Math.min(width/2532,height/1170);
  const power = preview(save);
  const limited = power.blocked || power.possibleHours < save.schedule.close-save.schedule.open;
  const bonus = todayPromotion(save)?.multiplierBonus ?? 0;
  if (!useArtwork(artwork)) return null;
  return <Modal supportedOrientations={['landscape-left','landscape-right']} onRequestClose={close}>
    <ImageScreen>
      <Image source={a.winter_street} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      <View style={[StyleSheet.absoluteFill,{ backgroundColor: '#10102c42' }]} />
      <View style={{ position:'absolute', left: inset.left+(width-2532*k)/2, top: inset.top+(height-1170*k)/2,
        width: 2532*k, height: 1170*k }}>
        <MaterialScale.Provider value={k}>
          <Header save={save} />
          <Ledger save={save} forecast={forecast} />
          <Outlook forecast={forecast} demand={demand} power={power} limited={limited} bonus={bonus} />
          <Supplies forecast={forecast} demand={demand} shortages={shortages} order={props.order} />
          <Advice save={save} forecast={forecast} demand={demand} shortages={shortages} limited={limited} bonus={bonus} />
          <Action kind="confirm" onPress={close} />
          <Action kind="close" onPress={close} />
        </MaterialScale.Provider>
      </View>
    </ImageScreen>
  </Modal>;
}
