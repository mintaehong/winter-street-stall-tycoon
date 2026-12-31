import { useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from '../components/GameImage';
import { forecastArt as a } from '../components/forecastArt';
import { journalArt as j } from '../components/yesterdayArt';
import { materialArt } from '../components/materialArt';
import { menuArt } from '../components/sellingMenuArt';
import { statArt } from '../components/statArt';
import { itemIcons } from '../components/ItemIcon';
import { recipePictures } from '../components/collectionArt';
import { promotionPercent, won } from '../components/ui';
import { recipes } from '../config/progression';
import { statLabels, type Stat } from '../config/balance';
import { fameEnabled } from '../config/fame';
import { winterDate } from '../engine/calendar';
import { rates } from '../engine/energy';
import { remarkText } from '../engine/ownerRemark';
import { StatIcon } from '../components/StatIcon';
import { Action, Label, Panel } from './RewardPanel';
import { useGame } from '../stores/game';
import type { Result, Save } from '../types/game';

const departed = require('../../assets/pocha/reports/daily/departed.png');
const crown = require('../../assets/pocha/reports/daily/fame.png');
const maleJoy = require('../../assets/pocha/reports/daily/owner_male_joy.png');
export const settlementImages = [departed,crown,maleJoy,materialArt.filter_idle,menuArt.icon_recipe_book,
  statArt.icon_prep_visitors,itemIcons.sns,j.panel_even,j.panel_loss,j.loss_coins,j.badge_loss,j.bubble,
  a.winter_street,a.material_sign,a.status_panel,a.icon_prep_calendar,a.button_order,a.icon_cart,
  a.icon_prep_cash,a.icon_prep_profit,a.icon_forecast,a.icon_prep_inventory,a.icon_success,a.icon_prep_warning,
  j.moon_pillow,a.icon_prep_energy,a.msg,a.owner_female_thinking,a.owner_male_thinking,a.owner_female_joy,
  a.owner_female_tired,a.owner_male_tired];
const green = '#23682C', red = '#B52D16', brown = '#794328', ink = '#472514', neutral = '#726352';
const signed = (n: number) => (n > 0 ? '+' : '') + n;
const tone = (n: number) => n > 0 ? green : n < 0 ? red : neutral;
const gradient = (top: string, bottom: string) => ({
  backgroundColor: bottom, backgroundImage: 'linear-gradient(180deg, '+top+', '+bottom+')',
});

type Props = {
  save: Save; result: Result; busy: boolean; error: string | null;
  title(): void; proceed(): void; label: string;
};

// Work in the handoff's 3x coordinates, reserving independent 44pt controls above and below the body.
function useClosingLayout() {
  const window = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const width = Math.min(1100,window.width-inset.left-inset.right);
  const height = Math.min(window.height-inset.top-inset.bottom,width*.6);
  const small = width <= 700 || height <= 340;
  const pick = (normal: number, compact: number) => small ? compact : normal;
  const edge = Math.max(44,height*pick(.148,.15));
  const margin = Math.max(0,(width-height*pick(1.88,1.66))/2);
  const x = (width-2*margin)/pick(2200,1596);
  const y = (height-2*edge-6)/pick(824,650);
  const k = Math.min(x,y);
  const frame = (left: number, top: number, w: number, h: number)=>
    ({position:'absolute' as const,left:left*x,top:top*y,width:w*x,height:h*y});
  const image = (source: number, left: number, top: number, w: number, h: number, stretch = false) =>
    <Image accessible={false} source={source} resizeMode={stretch?'stretch':'contain'}
      style={frame(left,top,w,h)} />;
  const text = (value: string, left: number, center: number, w: number, size: number, color = ink,
    textAlign: 'left'|'right'|'center' = 'left') =>
    <View style={{...frame(left,center-size*.7,w,size*1.4),justifyContent:'center'}}>
      <Text adjustsFontSizeToFit allowFontScaling={false} numberOfLines={1} style={{fontFamily:'ItemExtraBold',
        color,fontSize:size*k,letterSpacing:-k,textAlign,includeFontPadding:false,fontVariant:['tabular-nums']}}>{value}</Text>
    </View>;
  const rule = (left: number, top: number, length: number, vertical = false) =>
    <View style={{...frame(left,top,vertical?3:length,vertical?length:3),overflow:'hidden'}}>
      <View style={vertical ? {flex:1,backgroundColor:'#D2A771'} :
        {height:20*k,borderWidth:3*k,borderColor:'#D2A771',borderStyle:'dashed'}} />
    </View>;
  const paper = (w: number,h: number) => <>
    <View style={{...frame(0,8,w,h),borderRadius:36*k,backgroundColor:'#40190080'}} />
    <View style={{...frame(0,0,w,h),...gradient('#FFF2D9','#FFE3BC'),borderRadius:36*k,borderWidth:6*k,borderColor:'#4C230E'}}>
      <View style={{flex:1,borderWidth:5*k,borderColor:'#fffbea',borderRadius:30*k}}>
        <View style={{flex:1,borderWidth:2*k,borderColor:'#eec18a',borderRadius:25*k}} />
      </View>
    </View>
  </>;
  return {width,height,inset,margin,edge,x,y,k,small,pick,frame,image,text,rule,paper};
}
type Layout = ReturnType<typeof useClosingLayout>;

function Ledger({layout, r}: {layout: Layout; r: Result}) {
  const {pick:p,k,frame,image,text,rule,paper} = layout;
  const costs = r.ingredientCost + (r.expiredIngredientCost ?? 0);
  const rows: [string, number | undefined][] = [
    ['총매출', r.revenue], ['재료비 및 손실', -costs], ['영업이익', r.operatingProfit ?? r.revenue - costs],
    ['생활비', -r.living], ['가게 유지비', r.upkeep === undefined ? undefined : -r.upkeep],
  ];
  if (r.expenses?.employeeWages) rows.push(['직원 급여', -r.expenses.employeeWages]);
  const centers = layout.small ? rows.length === 6 ? [116,166,220,274,323,372] : [120,180,244,308,368]
    : rows.length === 6 ? [142,202,267,333,393,453] : [153,220,301,383,450];
  const net = r.profit, badge = net > 0 ? '흑자' : net < 0 ? '적자' : '손익분기';
  const nw = p(797,578), nh = p(185,139), bw = net ? p(125,107) : p(204,158);
  const cash = won(r.cash || 0), long = cash.length > p(10,9), stacked = cash.length > 13;
  return <View style={frame(0,0,p(867,638),p(824,650))}>
    {paper(p(867,638),p(824,650))}
    {image(menuArt.icon_recipe_book,p(47,35),p(24,20),p(70,57),p(62,50))}
    {text('오늘의 장부',p(136,107),p(56,46),450,p(47,39))}
    {rule(p(42,32),p(106,86),p(783,574))}
    {rows.map(([name,value],i) => {
      const op = i===2, center = centers[i]!;
      return <View key={name} style={StyleSheet.absoluteFill}>
        {op && <View style={{...frame(p(42,32),center-p(31,25),p(783,574),p(62,50)),
          ...gradient('#FFDFAB','#FFDC9E'),borderRadius:12*k}} />}
        {op && rule(p(42,32),center-p(31,25),p(783,574))}
        {text(name,p(65,47),center,p(290,220),op?p(43,35):p(40,33))}
        {text(value===undefined?'—':won(value||0),p(365,273),center,p(434,316),p(op?46:44,36),
          op && value ? tone(value) : (value??0)<0 ? red : ink,'right')}
      </View>;
    })}
    <View style={frame(p(35,30),p(504,408),nw,nh)}>
      {net>0 ? <View style={{...StyleSheet.absoluteFill,...gradient('#F4FFDC','#DCF4AE'),
        borderRadius:24*k,borderWidth:3*k,borderColor:'#9DB655'}} /> : image(net<0?j.panel_loss:j.panel_even,0,0,nw,nh,true)}
      {net<0 ? image(j.loss_coins,p(34,22),p(23,17),p(141,103),p(139,104))
        : <View style={{...frame(p(36,22),net?p(52,38):p(36,22),p(128,98),p(116,95)),isolation:'isolate'}}>
          {net===0 && <Image source={a.icon_prep_cash} resizeMode="contain" accessible={false}
            style={{width:'100%',height:'100%',tintColor:'#8D7762'}} />}
          <View style={[StyleSheet.absoluteFill,net===0 && {mixBlendMode:'luminosity'}]}>
            {image(a.icon_prep_cash,0,0,p(128,98),p(116,95))}
          </View>
        </View>}
      {net>0 && image(a.icon_prep_profit,p(91,60),6,p(88,68),p(88,68))}
      {text('오늘의 순이익',p(209,141),p(45,37),p(290,221),p(44,35),net?ink:neutral)}
      <View style={{...frame(p(507,371),p(16,14),bw,p(57,46)),borderRadius:30*k,backgroundColor:tone(net)}}>
        {net<0 && image(j.badge_loss,0,0,bw,p(57,46),true)}
        {text(badge,0,p(28,23),bw,p(36,30),'#fffaf0','center')}
      </View>
      {text((net>0?'+':'')+won(net||0),p(184,132),p(124,92),p(570,423),p(82,61),tone(net),'right')}
    </View>
    {image(a.icon_prep_cash,p(54,38),p(711,571),long?p(55,46):p(75,52),p(71,52))}
    {text('마감 후 보유 자금',long?p(114,90):p(143,100),stacked?p(719,573):p(747,598),p(300,217),p(39,30))}
    {text(cash,stacked?135:long?p(418,309):p(449,320),stacked?p(773,620):p(747,598),
      stacked?p(662,460):long?p(379,286):p(348,275),stacked?p(44,35):p(56,42),ink,'right')}
  </View>;
}

function Performance({layout,save,r}: {layout: Layout; save: Save; r: Result}) {
  const {pick:p,k,frame,image,text,rule,paper} = layout;
  const fame = fameEnabled ? r.fame?.delta : undefined;
  const metrics: [number,string,string,number,string?][] = [
    [a.icon_cart,'판매량',r.sold+'개',p(101,67)],
    [statArt.icon_prep_visitors,'구매 손님',r.buyers+'명',p(496,344)],
    [departed,'놓친 손님',r.lost+'명',p(910,643),r.lost>0?'#A94B19':ink],
    [a.icon_prep_inventory,'폐기량',r.waste+'개',p(213,143),r.waste>0?'#A94B19':ink],
    [crown,'유명세',fame===undefined?'—':String(fame),p(814,571),fame && fame<0?red:ink],
  ];
  const e = r.energy;
  const capacity = rates(r.naturalGrowth?.find(roll=>roll.stat==='stamina')?.before ?? save.currentStats.stamina).max;
  const valid = Number.isFinite(capacity) && capacity>0;
  const ratio = e && valid ? Math.min(1,Math.max(0,e.remaining/capacity)) : 0;
  const normal = e?.status==='정상 마감';
  const width = p(1309,940);
  return <>
    <View style={frame(p(891,656),0,width,p(418,306))}>
      {paper(width,p(418,306))}
      {image(a.icon_forecast,p(44,34),p(22,20),p(64,50),p(65,50))}
      {text('영업 성과',p(129,106),p(56,46),400,p(47,39))}
      {rule(40,p(106,86),width-80)}
      {rule(40,p(259,195),width-80)}
      {rule(p(445,319),p(132,103),p(102,76),true)}
      {rule(p(859,613),p(132,103),p(102,76),true)}
      {rule(width/2,p(280,208),p(102,72),true)}
      {metrics.map(([icon,name,value,left,color],i)=>{
        const top = i<3?p(135,106):p(281,212);
        const size = p(45,33);
        return <View key={name} style={frame(left,top,p(332,244),p(100,70))}>
          {image(icon,0,0,p(106,76),p(100,70))}
          {i===3 && <View style={{...frame(p(82,58),p(62,43),size,size),borderRadius:size*k,
            backgroundColor:'#C43C20',borderWidth:3*k,borderColor:'white',alignItems:'center',justifyContent:'center'}}>
            {['45deg','-45deg'].map(rotate=><View key={rotate} style={{position:'absolute',backgroundColor:'white',
              width:size*.65*k,height:5*k,borderRadius:3*k,transform:[{rotate}]}} />)}
          </View>}
          {text(name,p(131,91),p(17,11),p(201,153),p(38,31),brown)}
          {text(value,p(131,91),p(78,58),p(201,153),p(54,42),color)}
        </View>;
      })}
    </View>
    <View style={frame(p(891,656),p(441,322),width,p(178,140))}>
      {paper(width,p(178,140))}
      {image(normal?a.icon_success:e?.rest?j.moon_pillow:a.icon_prep_warning,p(67,49),p(48,38),p(83,63),p(83,63))}
      {text('마감 상태',p(178,135),p(56,45),200,p(36,30),brown)}
      {text(e?.status??'영업 마감',p(178,135),p(117,91),p(284,196),p(49,38),normal?green:e?.rest?brown:red)}
      {rule(p(481,345),p(31,25),p(116,90),true)}
      {image(a.icon_prep_energy,p(535,380),p(22,20),p(59,50),p(68,54))}
      {text('체력',p(609,439),p(56,47),130,p(41,33))}
      {text(e?e.remaining.toFixed(1)+' / '+(valid?capacity:'—'):'—',p(760,570),p(56,47),p(473,311),p(46,37),ink,'right')}
      <View style={{...frame(p(540,389),p(104,84),p(696,495),p(40,31)),borderRadius:24*k,overflow:'hidden',
        borderWidth:3*k,borderColor:'#B48146',backgroundColor:'#E5C69A'}}>
        <View style={{...gradient('#B9E659','#75B630'),width:`${ratio*100}%`,height:'100%',borderRadius:24*k}} />
      </View>
    </View>
  </>;
}

function Notice({layout,save,r,growth,more}: {
  layout: Layout; save: Save; r: Result; growth: NonNullable<Result['naturalGrowth']>; more(): void;
}) {
  const {pick:p,k,frame,image,text,rule,paper} = layout;
  const female = save.character.gender==='female';
  const promo = r.bundlePromotion;
  const bonus = promo?.complete && !promo.closed && promo.targetDay===r.day+1 ? promo.multiplierBonus : 0;
  const events: [number,string,string][] = [];
  if (bonus>0) events.push([itemIcons.sns,'내일 입소문','+'+promotionPercent(bonus)]);
  for (const id of r.unlockedRecipes??[]) events.push([recipePictures[id],recipes[id].name,'레시피 획득']);
  // Keep the full growth dialog for growth-only days. Mixed days page through each group separately.
  const [page,setPage] = useState(0);
  const growthPages = events.length ? Math.ceil(growth.length/2) : Number(growth.length>0);
  const pages = growthPages + Math.ceil(events.length/2);
  const growing = page < growthPages;
  const start = (page-growthPages)*2;
  const current = growing ? [] : events.slice(start,start+2);
  const event = current[0];
  const advice = pages===0;
  const tired = r.energy?.status==='체력 소진 강제 마감';
  const portrait = tired ? (female?a.owner_female_tired:a.owner_male_tired)
    : advice ? (female?a.owner_female_thinking:a.owner_male_thinking) : (female?a.owner_female_joy:maleJoy);
  const w = p(1309,940), h = p(182,172);
  const pair = current.length===2;
  const hidden = pages===1 && growth.length>2;
  const slot = hidden?p(211,137):p(274,178);
  const counter = (page+1)+' / '+pages+' ›';
  const offset = tired ? p(220,160) : 0;
  const available = w-offset;
  return <View style={frame(p(891,656),p(642,478),w,h)}>
    {paper(w,h)}
    {pair ? <>
      {text('특별 성과',offset+45,42,300,p(42,36),brown)}
      {rule(offset+40,74,available-80)}
      {rule(offset+available*.445,90,56,true)}
      {current.map(([icon,name,value],i)=>{
        const left = i?available*.465:45*available/w;
        const size = p(41,32);
        const fit = available/w;
        return <View key={name} style={frame(offset+left,84,available/2,68)}>
          {image(icon,0,0,(i?p(108,85):p(84,66))*fit,65)}
          {text(name,(i?p(120,94):p(96,73))*fit,32,(i?p(266,167):p(222,163))*fit,size)}
          {text(value,(i?p(396,268):p(325,242))*fit,32,(i?p(216,166):p(175,122))*fit,size,green)}
        </View>;
      })}
      {pages>1 && text(counter,w-245,42,195,36,brown,'right')}
    </> : <>
      {image(j.bubble,p(224,155),19,p(1057,766),h-41,true)}
      {advice ? <>
        {image(a.msg,p(283,206),34,p(50,41),p(46,38))}
        {text('사장님의 한마디',p(348,258),p(56,52),500,p(35,30),'#9E4D11')}
        {text(remarkText(save,r),p(285,207),p(116,107),p(957,683),p(44,35))}
      </> : <>
        {image(event?.[0] ?? a.icon_prep_profit,p(287,210),p(41,44),p(96,65),p(98,75))}
        {text(growing?'오늘의 성장':'특별 성과',p(393,284),pages>1?h/2-22:h/2,p(247,181),p(42,34),brown)}
        {pages>1 && text(counter,p(393,284),h/2+27,p(247,181),p(36,31),brown,'center')}
        {rule(p(652,473),h/2-38,76,true)}
        {!event ? <>
          {growth.slice(page*2,page*2+2).map(({stat,before,after},i)=>{
            const left = p(683,490)+slot*i;
            return <View key={stat} style={frame(left,0,slot,h)}>
              {text(statLabels[stat],0,h/2,slot*.61,p(44,34),ink,'center')}
              {text(signed(after-before),slot*.61,h/2,slot*.36,p(51,38),green)}
            </View>;
          })}
          {hidden && <Pressable accessibilityRole="button" accessibilityLabel="오늘의 성장 전체 보기"
            style={frame(w-p(214,175),0,p(180,145),h)} onPress={more}>
            {text('외 '+(growth.length-2)+'종 ›',0,h/2,p(180,145),p(40,31),brown,'center')}
          </Pressable>}
        </> : <>
          {text(event[1],p(686,498),h/2,p(284,188),p(44,34),ink,'center')}
          {text(event[2],p(982,696),h/2,p(268,196),p(51,38),green,'center')}
        </>}
      </>}
    </>}
    {(!pair || tired) && <View style={{...frame(10,-21,p(241,182),h+13),overflow:'hidden'}}>
      {image(portrait,0,0,p(241,182),advice||tired?p(299,225):p(280,212))}
    </View>}
    {pages>1 && <Pressable accessibilityRole="button"
      accessibilityLabel={growing?'오늘의 성장':'특별 성과'}
      accessibilityValue={{text: (page+1)+' / '+pages}} accessibilityHint="다음 페이지 보기"
      style={StyleSheet.absoluteFill} onPress={()=>setPage(index=>(index+1)%pages)} />}
  </View>;
}
export function Settlement({ save, result: r, busy, error, title, proceed, label }: Props) {
  const [showGrowth, setShowGrowth] = useState(false);
  const [rewardDismissed, setRewardDismissed] = useState(false);
  const titlePending = useGame(state => state.newTitles.length > 0);
  const growth = (r.naturalGrowth ?? []).filter(roll => roll.success && roll.after > roll.before);
  const rewards: string[] = [];
  if (save.initialLimitAwards?.cooking === r.day && growth.some(roll => roll.stat === 'cooking' && roll.after === 20))
    rewards.push('제조 실력 20 달성 · 초기 배분 상한 +1');
  if (save.development?.granted && save.development.lastDay === r.day && save.development.available > 0)
    rewards.push('자기계발 기회 +1 획득');
  const growthEntry = (stat: Stat, gain: number, iconSize: number, caption: ReactNode) =>
    <View key={stat} style={s.row} accessibilityLabel={statLabels[stat] + ' ' + signed(gain)}>
      <View style={{ width: iconSize, height: iconSize }}>
        <StatIcon stat={stat} box={[0, 0, iconSize, iconSize]} scale={1} />
      </View>
      {caption}
    </View>;
  const layout = useClosingLayout();
  const {pick:p,x,y,k,margin,edge,width,height,inset,image,text,frame} = layout;
  const right = p(2200,1596);
  const back = p(270,234), next = p(670,550) * (save.endReason==='bankrupt' ? 1.1 : 1);
  const lastPress = useRef(-Infinity);
  function navigate(action: ()=>void) {
    const now = Date.now();
    if (busy || now-lastPress.current<500) return;
    lastPress.current = now;
    action();
  }
  const button = (name: string, w: number, h: number, onPress: ()=>void, isBack = false) =>
    <Pressable accessibilityRole="button" accessibilityLabel={name} disabled={busy} onPress={()=>navigate(onPress)}
      style={({pressed})=>({position:'absolute',left:(isBack?right-w:(right-w)/2)*x,
        top:isBack?0:height-edge,width:w*x,height:edge,justifyContent:'center',opacity:busy ? .55 : pressed ? .8 : 1})}>
      <View pointerEvents="none" style={{height:h*y}}>
        {image(isBack?materialArt.filter_idle:a.button_order,0,0,w,h,true)}
        {isBack && <View style={{...frame(50,h/2-4,38,8),backgroundColor:brown,borderRadius:4*k}}>
          <View style={{position:'absolute',left:1,top:-12*k,width:31*k,height:31*k,
            borderLeftWidth:8*k,borderBottomWidth:8*k,borderColor:brown,transform:[{rotate:'45deg'}]}} />
        </View>}
        {isBack ? text(name,91,h/2,w-120,p(42,36),ink,'center')
          : text(name,36,h/2-5,w-72,p(54,44),'#fffaf0','center')}
      </View>
    </Pressable>;
  return <View style={s.root}>
    <Image source={a.winter_street} resizeMode="cover" blurRadius={2} style={{position:'absolute',width:'100%',height:'100%'}} />
    <View style={[StyleSheet.absoluteFill,{backgroundColor:'#16152345'}]} />
    <View style={{flex:1,alignItems:'center',justifyContent:'center',marginLeft:inset.left,marginRight:inset.right,
      marginTop:inset.top,marginBottom:inset.bottom}}>
      <View style={{width:width-2*margin,height}}>
        <View style={{top:(edge-p(150,115)*y)/2}}>
          {image(a.material_sign,p(715,500),0,p(770,596),p(150,115),true)}
          {text('오늘의 장사 마감',right/2-290,p(67,51),580,p(55,44),'#fffaf0','center')}
          {image(a.status_panel,0,p(26,15),p(482,389),p(102,87),true)}
          {image(a.icon_prep_calendar,p(33,27),p(43,29),p(66,56),p(65,55))}
          {text(winterDate(r.day),p(125,100),p(77,58),p(333,266),p(43,35))}
        </View>
        {button('타이틀',back,p(103,90),title,true)}
        <View style={{position:'absolute',top:edge+2,left:0,right:0,bottom:edge+4}}>
          <Ledger layout={layout} r={r} />
          <Performance layout={layout} r={r} save={save} />
          <Notice key={r.day} layout={layout} r={r} save={save} growth={growth} more={()=>setShowGrowth(true)} />
        </View>
        {button(label,next,p(121,102),proceed)}
        {error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      </View>
    </View>
    {showGrowth && <Panel title="오늘의 성장" width={392} height={113 + growth.length * 24}
      dismiss={() => setShowGrowth(false)} close>
      {scale => <View style={{ alignItems: 'center', paddingTop: 8 * scale, gap: 4 * scale }}>
        {growth.map(roll => growthEntry(roll.stat, roll.after - roll.before, 20 * scale,
          <Label color={green}>{statLabels[roll.stat]} {signed(roll.after - roll.before)}</Label>))}
        <Action height={32} style={{ width: 140 * scale }} onPress={() => setShowGrowth(false)}>확인</Action>
      </View>}
    </Panel>}
    {!titlePending && !rewardDismissed && rewards.length > 0 && <Panel title="특별 보상" width={392}
      height={130 + rewards.length * 22} dismiss={() => setRewardDismissed(true)}>
      {scale => <View accessibilityRole="alert" style={{ alignItems: 'center', paddingTop: 10 * scale, gap: 6 * scale }}>
        {rewards.map(reward => <Label key={reward} color={green}>{reward}</Label>)}
        <Action height={34} style={{ width: 140 * scale }} onPress={() => setRewardDismissed(true)}>확인</Action>
      </View>}
    </Panel>}
  </View>;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#141524' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  error: { position: 'absolute', bottom: 8, left: '2%', width: '29%', color: 'white', backgroundColor: '#702f23', fontSize: 12 },
});
