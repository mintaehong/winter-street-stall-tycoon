import { useEffect, useState } from 'react';
import { Animated, Modal, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Box, MaterialScale, Picture, center } from '../components/MaterialLayout';
import { Caption, Confirm, Panel, Steps, brown, gold, green, themes } from '../components/StatLayout';
import { rect } from '../components/ScaledArt';
import { statArt as a } from '../components/statArt';
import ui from '../config/developmentText.json';
import { statLabels } from '../config/balance';
import type { StatChange } from '../engine/statChanges';
import { useGame } from '../stores/game';

export function StatGrowth({ change, paid = 0 }: {change: StatChange; paid?: number}) {
  const { width,height } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const scale = Math.min((width-safe.left-safe.right)/844,(height-safe.top-safe.bottom)/390);
  const dismiss = useGame(s=>s.dismissChange);
  const {stat,before,after,oldLimit,limit,max} = change;
  const reward = limit>oldLimit;
  const paymentHeight = max && stat === 'capital' && paid > 0 ? 28 : 0;
  const offset = ((reward ? 0 : 49.5) - paymentHeight/2) * scale;
  const fit = paymentHeight && reward ? 390/(390+paymentHeight) : 1;
  const [time] = useState(()=>new Animated.Value(0));
  const duration = max ? reward?1200:1000 : 850;
  useEffect(()=>{
    const anim = Animated.timing(time,{toValue:duration,duration,easing:t=>t,useNativeDriver:false});
    anim.start(({finished})=>{ if(finished&&!max) dismiss(change); });
    return ()=>anim.stop();
  },[time,change,dismiss,max,duration]);
  const fade = (start:number,end:number)=>time.interpolate({inputRange:[start,end],outputRange:[0,1],extrapolate:'clamp'});
  const name = statLabels[stat];
  const close = ()=>dismiss(change);
  return <MaterialScale.Provider value={scale}>
    <View style={[StyleSheet.absoluteFill,center,{backgroundColor:max?'#100D13A3':'transparent',
      paddingLeft:safe.left,paddingRight:safe.right,paddingTop:safe.top,paddingBottom:safe.bottom}]}
      pointerEvents={max?'auto':'none'} accessibilityViewIsModal={max}>
      <Animated.View style={{width:844*scale,height:390*scale,transform:[{scale:max?time.interpolate({
        inputRange:[0,150,300],outputRange:[0.85,1.02,1],extrapolate:'clamp'}):1}]}}>
        {!max ? <Box at={[295,155,254,80]}>
          <Panel at={[0,0,254,80]} source={a.list_panel} />
          <Animated.View style={{height:0,transform:[{scale:time.interpolate({inputRange:[200,300,400],outputRange:[1,1.12,1],extrapolate:'clamp'})}]}}>
            <Caption at={[0,10,254,35]} size={18} color={themes[stat][0]}>{name+'  '+before+' → '+after}</Caption>
          </Animated.View>
          <Steps stat={stat} value={before} mode="card" />
          <Animated.View style={{overflow:'hidden',height:70*scale,width:time.interpolate({inputRange:[0,300],
            outputRange:[(13+before*10.65)*scale,(13+after*10.65)*scale],extrapolate:'clamp'})}}>
            <Steps stat={stat} value={after} mode="card" />
          </Animated.View>
        </Box> : <View style={[StyleSheet.absoluteFill,{top:offset, bottom:-paymentHeight*scale/2, transform:[{scale:fit}]}]}>
          <Panel at={[212,33,420,(reward?345:246)+paymentHeight]} source={a.dialog_frame} />
          <Animated.View style={[StyleSheet.absoluteFill,{opacity:fade(650,850)}]}>
            <Box at={[224,39,396,131]} source={a.sunburst} />
            <Box at={[318,54,208,96]} source={a.gold_laurel} />
            {[284,307,524,549].map((x,i)=><Box key={x} at={[x,i%2?107:81,14,19]} source={a.sparkle} />)}
          </Animated.View>
          <Box at={[232,4,380,63]} source={a.gold_ribbon} />
          <Animated.View style={[StyleSheet.absoluteFill,{opacity:fade(650,850)}]}>
            {[276,568].map(x=><Box key={x} at={[x-15,23,30,30]} source={a.gold_star} />)}
          </Animated.View>
          <Caption at={[302,8,240,37]} size={21}>최대 성장 달성!</Caption>
          <Animated.View style={[rect([371,49,102,102],scale),{opacity:fade(150,300)}]}>
            <Picture source={themes[stat][5]} w={102} />
          </Animated.View>
          <Caption at={[295,151,254,26]} size={17}>{name}</Caption>
          <Caption at={[343,175,57,26]} size={18} color={brown}>{before+' →'}</Caption>
          <Steps stat={stat} value={before} mode="max" />
          <Animated.View style={[StyleSheet.absoluteFill,{opacity:fade(300,500)}]}>
            <Caption at={[400,169,44,36]} size={28} color={brown}>{after}</Caption>
            <Box at={[553.5,207,12,11]} source={a.step_max} />
            <Box at={[557,196,15,19]} source={a.sparkle} />
          </Animated.View>
          <Animated.View style={[rect([448,178,44,21],scale),{opacity:fade(500,650)}]}>
            <Box at={[0,0,44,21]} source={a.max_badge} />
            <Caption at={[0,0,44,21]}>MAX</Caption>
          </Animated.View>
          {!!paymentHeight && <Box at={[267,221,310,28]}>
            <Box at={[42,4,20,20]} source={a.icon_prep_cash} />
            <Caption at={[66,0,205,28]} size={15} color={green}>
              {ui.paid.replace('{amount}',paid.toLocaleString('ko-KR'))}
            </Caption>
          </Box>}
          <View style={[StyleSheet.absoluteFill,{top:paymentHeight*scale}]}>
            {reward && <>
              <Panel at={[230,226,384,93]} source={a.hours_summary} />
              <Box at={[369,233,30,18]} source={a.infinity} />
              <Caption at={[400,229,84,26]} size={16.5} color={brown}>영구 성장!</Caption>
              <Caption at={[268,253,184,27]} size={15}>다음 회차 초기 배분 상한</Caption>
              <Caption at={[452,253,61,27]} size={20} color={brown}>{oldLimit+' →'}</Caption>
              <Animated.View style={[StyleSheet.absoluteFill,{opacity:fade(850,1050)}]}>
                <Caption at={[515,246,44,38]} size={29} color={gold}>{limit}</Caption>
                <Caption at={[242,281,360,35]} size={13} lines={2}>{'다음 도전부터 '+name+'에\n최대 '+limit+'포인트까지 배분할 수 있어요!'}</Caption>
              </Animated.View>
            </>}
            <Confirm at={[321,reward?325:226,202,39]} close={close} />
          </View>
        </View>}
      </Animated.View>
    </View>
  </MaterialScale.Provider>;
}

export function SettlementGrowth({change}:{change:StatChange}) {
  return change.max ? <Modal transparent supportedOrientations={['landscape-left','landscape-right']}
    onRequestClose={()=>useGame.getState().dismissChange(change)}><StatGrowth change={change} /></Modal> : <StatGrowth change={change} />;
}
