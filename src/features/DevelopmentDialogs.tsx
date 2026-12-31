import { useContext, useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { Box, MaterialScale } from '../components/MaterialLayout';
import { Art, rect, type Rect } from '../components/ScaledArt';
import { Caption, Panel, brown, green, ink, red, themes } from '../components/StatLayout';
import { developmentArt as d, scenes } from '../components/developmentArt';
import { overviewArt } from '../components/overviewArt';
import { statArt as a } from '../components/statArt';
import { titleCollectionArt } from '../components/titleArt';
import { won } from '../components/ui';
import { growthCaps, statLabels, type Stat } from '../config/balance';
import ui from '../config/developmentText.json';
import { activities } from '../config/selfDevelopment';
import { forecastShift } from '../engine/game';
import type { StatChange } from '../engine/statChanges';
import type { Save } from '../types/game';
import { Action, ActivityIcon, Badge, Effect, book, cream, signed } from './DevelopmentBoard';
import { activityEffects, activityPreview, activityResult } from './developmentDisplay';

function Ribbon({ y, title }: { y: number; title: string }) {
  const scale = useContext(MaterialScale);
  return <>
    <Art box={[283,y-26,278,58]} source={a.red_ribbon} scale={scale} />
    <Caption at={[320,y-15,204,36]} size={18} color={cream}>{title}</Caption>
  </>;
}

export function DevelopmentConfirm({ save, stat, close, execute, busy, safeHeight }: {
  safeHeight: number;
  save: Save; stat: Stat; close(): void; execute(): void; busy: boolean;
}) {
  const scale = useContext(MaterialScale);
  const { before, after, ready, reward } = activityPreview(save,stat);
  const effects = activityEffects(save,stat,before,after);
  const { name, cash } = activities[stat];
  const count = save.development!.available;
  const balance = save.cash + cash;
  const unpaid = forecastShift({...save,cash:balance}).expectedUnpaid > 0;
  const staminaMax = stat === 'stamina' && ready;
  const columns = effects.length > 2 ? 2 : 1;
  const rows = Math.max(1,Math.ceil(effects.length/columns) + Number(staminaMax));
  const extra = (rows-1)*19;
  const height = 275 + (reward ? 62 : 0) + extra + (unpaid ? 28 : 0);
  const y = (390+26-height)/2;
  const body = y+extra;
  const buttons = y+height-49;
  const label = statLabels[stat];
  // Keep the entire dialog in bounds even with three stamina rows and a payment warning.
  const fit = Math.min(1, safeHeight / (scale * (height + 26 + 8)));
  return <Animated.View style={[StyleSheet.absoluteFill,{transform:[{scale:fit}]}]}>
    <Panel at={[204,y,436,height]} source={a.dialog_frame} />
    <Ribbon y={y} title={ui.confirm} />
    <Art source={d.summary_panel} box={[226,y+33,392,92+extra]} caps={[1176,276,36,12]} scale={scale} overlap={0.4} />
    <ActivityIcon x={241} y={y+38} stat={stat} />
    <Caption at={[297,y+39,95,26]} size={16} color={themes[stat][0]}>{name}</Caption>
    <Caption at={[297,y+63,95,23]} size={13}>{label}</Caption>
    <Caption at={[417,y+41,48,44]} size={22}>{before}</Caption>
    <Caption at={[466,y+41,42,44]} size={22} color={brown}>→</Caption>
    <Caption at={[509,y+41,51,44]} size={27} color={green}>{after}</Caption>
    {ready && <Badge at={[560,y+52,50,22]} text={ui.max} />}
    <Box at={[239,y+93,366,0.8]} style={{backgroundColor:'#e4b37b'}} />
    {cash>0 ? <>
      <Badge at={[298,y+99,47,20]} income text={ui.income} />
      <Caption at={[348,y+96,205,26]} size={14} color={green}>{ui.immediate}</Caption>
    </> : <>
      {staminaMax && <Caption at={[237,y+95,370,21]} color={green} size={13}>{ui.staminaMax.replace('{max}',String(after))}</Caption>}
      {columns === 2 && <Box at={[421.5,y+99+19*Number(staminaMax),1,39]} style={{backgroundColor:'#e4b37b'}} />}
      {effects.map((effect,i)=><Effect key={effect.label} effect={effect}
        at={[232+(i%columns)*196,y+100+19*(Math.floor(i/columns)+Number(staminaMax)),columns===2?184:380,19]} />)}
      {!effects.length && !staminaMax && <Caption at={[232,y+97,380,24]}>{ui.unchanged}</Caption>}
    </>}
    {[cash>0 ? ui.pay : ui.cost,ui.cash,ui.chance].map((text,i)=>{
      const top = body+[130,161,188][i]!;
      return <Box key={text} at={[242,top,360,26]}>
        <Box at={[0,3,20,20]} source={i===2?book:a.icon_prep_cash} />
        <Caption at={[23,0,86,26]} size={13}>{text}</Caption>
        {i===0 ? <>
          <Caption at={[215,0,145,26]} size={17} color={cash>0?green:red}>{signed(cash)}</Caption>
          <Box at={[0,27,360,0.8]} style={{backgroundColor:'#e4b37b'}} />
        </> : <>
          <Caption at={[112,0,112,26]} size={14} color={brown}>{i===1?won(save.cash):count+'회'}</Caption>
          <Caption at={[224,0,30,26]} size={16} color={brown}>→</Caption>
          <Caption at={[254,0,109,26]} size={15} color={i===2 && count===1?'#B45309':ink}>
            {i===1?won(balance):count-1+'회'}
          </Caption>
        </>}
      </Box>;
    })}
    {reward && <Box at={[226,body+218,392,62]} source={d.cap_preview}>
      <Box at={[13,10,23,12]} source={a.infinity} />
      <Caption at={[38,2,154,26]} size={13}>{ui.cap}</Caption>
      <Caption at={[215,2,83,26]} size={16}>{reward.oldLimit+'   →'}</Caption>
      <Caption at={[299,2,54,26]} size={20} color={brown}>{reward.limit}</Caption>
      <Caption at={[9,29,374,25]} size={13}>{ui.capHint.replace('{stat}',label).replace('{cap}',String(reward.limit))}</Caption>
    </Box>}
    {unpaid && <Box at={[226,buttons-32,392,26]}>
      <Art source={overviewArt.prep_warning_panel} box={[0,0,392,26]} scale={scale}
        caps={[783,153,48,8,48,8]} overlap={0.4} />
      <Box at={[46,4,17,17]} source={overviewArt.icon_prep_warning} />
      <Caption at={[67,0,280,24]} size={13} color={red}>{ui.unpaid}</Caption>
    </Box>}
    <Action at={[250,buttons,143,36]} cancel label={ui.cancel} onPress={close} disabled={busy} />
    <Action at={[405,buttons,189,36]} label={ui.execute} onPress={execute} disabled={busy} />
  </Animated.View>;
}

export function DevelopmentComplete({ save, change, close, reduced }: {
  save: Save; change: StatChange; close(): void; reduced: boolean;
}) {
  const scale = useContext(MaterialScale);
  const { stat, before, after } = change;
  const { paid, effect } = activityResult(save,change);
  const scene = scenes[stat];
  const gender = save.character.gender ?? 'male';
  const image = scene[gender];
  const illustration: Rect = stat === 'cooking' && gender === 'male' ? [360.5,66,113.8,111.2]
    : stat === 'capital' && gender === 'female' ? [370.2,69,113.7,107.9] : [363,66,118,112];
  const [time] = useState(()=>new Animated.Value(reduced?900:0));
  useEffect(()=>{
    if (reduced) { time.setValue(900); return; }
    const anim = Animated.timing(time,{toValue:900,duration:900,easing:t=>t,useNativeDriver:false});
    anim.start();
    return ()=>anim.stop();
  },[time,reduced]);
  const tween = (inputRange:number[],outputRange:number[])=>time.interpolate({inputRange,outputRange,extrapolate:'clamp'});
  const x = 273+15*(after-1);
  const shrink = paid || effect ? 0 : 40;
  return <>
    <Animated.View style={{position:'absolute',top:'-100%',left:'-100%',width:'300%',height:'300%',
      backgroundColor:'#100F1B',opacity:tween([0,150],[0,0.66])}} />
    <Animated.View style={[StyleSheet.absoluteFill,{top:shrink/2*scale,transform:[{scale:tween([0,75,150],[0.9,0.975,1])}]}]}>
      <Panel at={[230,32,384,345-shrink]} source={a.dialog_frame} />
      <Ribbon y={32} title={ui.finished} />
      <Art source={titleCollectionArt.soft_glow} box={[270,47,304,160]} scale={scale} />
      {[325,343,490,514].map((left,i)=><Art key={left} source={a.sparkle} box={[left,[145,81,72,136][i]!,13,16]} scale={scale} />)}
      <Animated.View style={[rect(illustration,scale),{transformOrigin:'bottom center',
        transform:[{scale:tween([100,260,350],[0.85,1.05,1])}]}]}>
        <Art source={image} box={[0,0,illustration[2],illustration[3]]} scale={scale} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill,{opacity:tween([200,400],[0,1])}]}>
        <Caption at={[247,186,350,24]} size={13} color={brown}>{'“'+scene.dialogue+'”'}</Caption>
      </Animated.View>
      <Caption at={[253,208,338,26]} size={16} color={themes[stat][0]}>{ui.result.replace('{activity}',activities[stat].name)}</Caption>
      <Caption at={[308,232,86,30]} size={16}>{statLabels[stat]}</Caption>
      <Caption at={[396,231,36,32]} size={21}>{before}</Caption>
      <Caption at={[432,231,32,32]} size={22} color={brown}>→</Caption>
      <Animated.View style={[rect([464,228,47,37],scale),{transform:[{scale:tween([450,550,650],[1,1.16,1])}]}]}>
        <Caption at={[0,0,47,37]} size={28} color={green}>{after}</Caption>
      </Animated.View>
      {Array.from({length:growthCaps[stat]},(_,i)=><Box key={i} at={[273+15*i,267,12,13]} source={i<before?themes[stat][3]:a.step_empty} />)}
      <Animated.View style={[rect([x,267,12,13],scale),{overflow:'hidden',width:tween([300,600],[0,12*scale])}]}>
        <Box at={[0,0,12,13]} source={themes[stat][3]} />
      </Animated.View>
      <Animated.View style={[rect([x-2.5,264,17,19],scale),{opacity:tween([550,700],[0,1])}]}>
        <Box at={[0,0,17,19]} source={d.growth_ring} />
        <Animated.View style={[rect([9,-10,11,13],scale),{transform:[{scale:tween([550,700,800],[0,1.2,0.75])}]}]}>
          <Box at={[0,0,11,13]} source={a.sparkle} />
        </Animated.View>
      </Animated.View>
      {!shrink && <Animated.View style={[rect([269,290,306,32],scale),{opacity:tween([650,900],[0,1])}]}>
        <Box at={[0,0,306,32]} source={d.result_panel} />
        {paid ? <>
          <Box at={[63,6,20,20]} source={a.icon_prep_cash} />
          <Caption at={[85,0,54,32]} size={14}>{ui.pay}</Caption>
          <Caption at={[140,0,116,32]} size={18} color={green}>{signed(paid)}</Caption>
        </> : effect && <Effect at={[8,0,290,32]} effect={effect} />}
      </Animated.View>}
      <Action at={[327,330-shrink,190,36]} label={ui.ok} onPress={close} />
    </Animated.View>
  </>;
}
