import { useContext, useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import { Box, MaterialScale } from '../components/MaterialLayout';
import { Art, rect, type Rect } from '../components/ScaledArt';
import { Caption, Panel, brown, green, ink, red, themes } from '../components/StatLayout';
import { developmentArt as d } from '../components/developmentArt';
import { materialArt } from '../components/materialArt';
import { overviewArt } from '../components/overviewArt';
import { statArt as a } from '../components/statArt';
import { won } from '../components/ui';
import { growthCaps, statKeys, statLabels, type Stat } from '../config/balance';
import ui from '../config/developmentText.json';
import { activities, developmentRule } from '../config/selfDevelopment';
import type { Save } from '../types/game';
import { StatHeader } from './StatDetails';
import { activityEffects, activityPreview, chanceProgress } from './developmentDisplay';

export const book = overviewArt.icon_self_development;
export const signed = (cash: number) => (cash > 0 ? '+' : '−') + won(Math.abs(cash));
const completed = '#786554';
export const cream = '#fff8e5';

export function ActivityIcon({ stat, x, y }: { stat: Stat; x: number; y: number }) {
  const scale = useContext(MaterialScale);
  return <Box at={[x,y,50,50]} style={{ backgroundColor: themes[stat][1]+'5E', borderRadius: 25*scale }}>
    <Art source={themes[stat][4]} box={[1,1,48,48]} scale={scale} />
  </Box>;
}

export function Badge({ at, text, income = false }: { at: Rect; text: string; income?: boolean }) {
  const scale = useContext(MaterialScale);
  return <>
    <Art box={at} source={income ? a.guaranteed : a.max_badge} scale={scale} overlap={0.4}
      caps={income ? [216,60,27,8] : [132,63,33,11,27,8]} />
    <Caption at={at} size={11} color={income ? cream : ink}>{text}</Caption>
  </>;
}

export function Action({ at, label, onPress, cancel, disabled }: {
  at: Rect; label: string; onPress?(): void; cancel?: boolean; disabled?: boolean;
}) {
  const scale = useContext(MaterialScale);
  const h = at[3];
  const body = <>
    <Art box={[0,0,at[2],h]} scale={scale} overlap={0.4}
      source={cancel ? materialArt.button_secondary : disabled ? materialArt.button_order_disabled : a.button_order}
      caps={cancel ? [357,96,36,12] : [774,171,105,35*h/57,54,18*h/57]} />
    <Caption at={[0,-1,at[2],h]} size={onPress ? 16 : 13} color={cancel ? ink : cream}>{label}</Caption>
  </>;
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    hitSlop={{ top: 10, bottom: 10, left: 3, right: 3 }} onPress={onPress}
    style={({pressed})=>[rect(at,scale),{opacity:pressed ? 0.8 : 1}]}>{body}</Pressable> : <Box at={at}>{body}</Box>;
}

export function Effect({ effect, at }: { effect: ReturnType<typeof activityEffects>[number]; at: Rect }) {
  const w = at[2], h = at[3];
  // In two-column summaries, state the hourly unit once to keep both numbers legible.
  const hourly = effect.before.endsWith('/시간') && effect.after.endsWith('/시간');
  const format = (value: string) => hourly ? value.replace('/시간','') : value;
  return <Box at={at}>
    <Caption at={[0,0,w*0.36,h]} size={12} color={brown}>{hourly ? '시간당 '+effect.label : effect.label}</Caption>
    <Caption at={[w*0.37,0,w*0.26,h]} size={12}>{format(effect.before)}</Caption>
    <Caption at={[w*0.63,0,w*0.1,h]} size={14} color={brown}>→</Caption>
    <Caption at={[w*0.73,0,w*0.27,h]} size={12} color={green}>{format(effect.after)}</Caption>
  </Box>;
}

function Card({ save, stat, index, choose, reduced }: {
  save: Save; stat: Stat; index: number; choose(stat: Stat): void; reduced: boolean;
}) {
  const scale = useContext(MaterialScale);
  const [zoom] = useState(()=>new Animated.Value(1));
  const { name, cash } = activities[stat];
  const { before, after, done, ready, reward, missing, issue } = activityPreview(save,stat);
  const effect = activityEffects(save,stat,before,after)[0];
  const income = cash > 0;
  const button = done ? ui.done : missing ? ui.missing.replace('{amount}',missing.toLocaleString('ko-KR')) : ui.select;
  function animate(toValue: number) {
    if (!reduced) Animated.timing(zoom,{toValue,duration:80,useNativeDriver:true}).start();
  }
  return <Pressable accessibilityRole="button" accessibilityLabel={name+' '+button} disabled={!!issue}
    accessibilityState={{disabled:!!issue}} onPress={()=>choose(stat)}
    onPressIn={()=>animate(0.97)} onPressOut={()=>animate(1)}
    style={rect([57+246*(index%3),99+125*Math.floor(index/3),238,120],scale)}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{transform:[{scale:zoom}]}]}>
      <Panel at={[0,0,238,120]} source={a.list_panel} />
      <ActivityIcon stat={stat} x={15} y={7} />
      <Caption at={[72,7,Math.min(reward ? 65 : 84,name.length*15),25]} size={16} color={themes[stat][0]}>{name}</Caption>
      {done ? <Badge at={[179,10,42,18]} text={ui.max} /> : ready ? <>
        {reward && <Art source={a.infinity} box={[140,13,18,12]} scale={scale} />}
        <Badge at={[161,10,60,18]} text={ui.maxReady} />
      </> : income && <Badge at={[178,10,43,18]} text={ui.income} income />}
      <Caption at={[72,31,Math.min(60,statLabels[stat].length*13),26]} size={13}>{statLabels[stat]}</Caption>
      {done ? <Caption at={[139,29,83,30]} size={19}>{before+' / '+growthCaps[stat]}</Caption> : <>
        <Caption at={[136,30,28,28]} size={18}>{before}</Caption>
        <Caption at={[165,30,26,28]} size={18} color={brown}>→</Caption>
        <Caption at={[190,27,32,32]} size={23} color={green}>{after}</Caption>
      </>}
      <Box at={[14,58,210,0.8]} style={{backgroundColor:'#e4b37b'}} />
      {done && stat === 'capital' ? <Caption at={[14,60,210,23]} size={13} color={completed}>
        {statLabels.capital+' '+ui.done}
      </Caption> : effect ? <Effect at={[11,60,216,23]} effect={effect} /> : <>
        <Caption at={[14,60,75,23]} color={brown}>{income ? ui.pay : statLabels[stat]}</Caption>
        <Caption at={[115,60,106,23]} color={done || !income ? brown : green}>{income && !done ? ui.timing : ui.unchanged}</Caption>
      </>}
      <Box at={[13,89,18,18]} source={a.icon_prep_cash} style={{opacity:done ? 0.55 : 1}} />
      <Caption at={[31,84,87,29]} size={14} color={done ? completed : income ? green : red}>{signed(cash)}</Caption>
      <Action at={[121,84,104,29]} label={missing ? '' : button} disabled={!!issue} />
      {!!missing && <Box at={[124,86,98,22]} source={d.shortfall_inset}>
        <Caption at={[3,0,92,22]} size={12} color={red}>{button}</Caption>
      </Box>}
    </Animated.View>
  </Pressable>;
}

export function DevelopmentBoard({save,close,choose,bounce,reduced,notice}: {
  save: Save; close(): void; choose(stat: Stat): void; bounce: boolean; reduced: boolean; notice: string;
}) {
  const { count, filled, complete, days } = chanceProgress(save);
  const { interval, growth } = developmentRule;
  const [zoom] = useState(()=>new Animated.Value(1));
  useEffect(()=>{
    if (!bounce || reduced) return;
    const anim = Animated.sequence([1.2,1].map(toValue=>Animated.timing(zoom,{toValue,duration:170,useNativeDriver:true})));
    anim.start();
    return ()=>anim.stop();
  },[bounce,reduced,zoom]);
  return <>
    <StatHeader title={ui.title} save={save} close={close} />
    <Panel at={[57,48,730,46]} source={a.status_panel} />
    <Box at={[72,52,36,36]}><Animated.View style={{flex:1,transform:[{scale:zoom}]}}>
      <Box at={[0,0,36,36]} source={book} />
    </Animated.View></Box>
    <Caption at={[111,49,92,42]} size={14}>{ui.chance}</Caption>
    <Box at={[203,49,46,42]}><Animated.View style={{flex:1,transform:[{scale:zoom}]}}>
      <Caption at={[0,0,46,42]} size={21} color={count ? green : red}>{count+'회'}</Caption>
    </Animated.View></Box>
    <Box at={[255,56,1,30]} style={{backgroundColor:'#e4b37b'}} />
    <Caption at={[267,49,complete ? 150 : 95,42]} size={14}>{complete ? ui.all : ui.next}</Caption>
    {!complete && <Caption at={[364,49,46,42]} size={18} color={days<=3 ? red : brown}>{days+'일'}</Caption>}
    {Array.from({length:interval},(_,i)=><Box key={i} at={[429+18*i,63,15,15]} source={i<filled?a.step_capital:a.step_empty} />)}
    <Caption at={[685,50,89,40]} size={14}>{filled+' / '+interval+'일'}</Caption>
    {statKeys.map((stat,index)=><Card key={stat} {...{stat,index,save,choose,reduced}} />)}
    <Panel at={[57,349,730,29]} source={a.status_panel} />
    <Box at={[82,355,17,17]} source={a.info} />
    {notice || !count ? <Caption at={[104,349,649,29]} size={13} color={red}>
      {notice || (complete ? ui.exhausted : ui.empty.replace('{days}',String(days)))}
    </Caption> : <>
      <Caption at={[102,349,301,29]}>{ui.hint.replace('{interval}',String(interval))}</Caption>
      <Box at={[407,356,1,15]} style={{backgroundColor:'#e4b37b'}} />
      <Caption at={[414,349,352,29]}>{ui.growthHint.replace('{growth}',String(growth))}</Caption>
    </>}
  </>;
}
