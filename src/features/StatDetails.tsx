import { useContext, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from '../components/GameImage';
import { Box, Control, MaterialScale, Picture, center } from '../components/MaterialLayout';
import { rect, type Rect } from '../components/ScaledArt';
import { Caption, Confirm, Panel, Steps, brown, gold, green, ink, red, themes } from '../components/StatLayout';
import { statArt as a } from '../components/statArt';
import { landscapeArt } from '../components/landscapeArt';
import { overviewArt } from '../components/overviewArt';
import { won } from '../components/ui';
import { balance, defaultInitialLimits, growthCaps, statKeys, statLabels, type Stat } from '../config/balance';
import { activities, developmentRule } from '../config/selfDevelopment';
import { winterDate } from '../engine/calendar';
import type { Save } from '../types/game';
import { detailMetrics, effectSummaries } from './abilityEffects';
import { allocationDisplay } from './statDisplay';
import { StatConditions } from './StatConditions';

type Props = { stat: Stat; save: Save };
function Icon({ at, source }: { at: Rect; source: number }) {
  return <Box at={at} style={center}><Picture source={source} w={at[2]} h={at[3]} /></Box>;
}

function Summary({ stat, save, detail = false }: Props & { detail?: boolean }) {
  const [color, shine, icon] = themes[stat];
  const initial = (save.career?.initialStats ?? save.character.stats)[stat];
  const current = save.currentStats[stat];
  const natural = save.growthCounts?.[stat] ?? 0;
  const trained = save.development?.records.reduce((n,r) => n + (r.stat === stat ? r.after-r.before : 0), 0) ?? 0;
  const max = current >= growthCaps[stat];
  const x = detail ? 112 : 0;
  const row = detail ? 128 : 69;
  return <>
    <Box at={detail ? [125,69,52,52] : [12,8,42,42]} style={{backgroundColor:shine+'73',borderRadius:100}} />
    <Icon at={detail ? [124,68,54,54] : [13,9,40,40]} source={icon} />
    <Caption at={detail ? [185,71,78,26] : [56,8,statLabels[stat].length*14+6,22]} size={16} color={color}>{statLabels[stat]}</Caption>
    {!detail && <>
      <Caption at={[56,30,65,17]} size={11} color={brown}>이번 회차 성장</Caption>
      <Caption at={[120,30,26,17]} size={12} color={current>initial?green:ink}>{'+'+(current-initial)}</Caption>
    </>}
    {max && <Box at={detail ? [264,77,28,15] : [127,10,28,15]} source={a.max_badge}>
      <Caption at={[0,0,28,15]} size={9}>MAX</Caption>
    </Box>}
    <Caption at={detail ? [293,66,38,36] : [158,11,38,36]} size={28}>{current}</Caption>
    <Caption at={detail ? [330,78,31,21] : [195,22,30,21]} size={13} color={brown}>{'/ '+growthCaps[stat]}</Caption>
    <Steps stat={stat} value={current} mode={detail?'detail':'card'} />
    <Box at={[x+13,detail?123:88,detail?234:212,0.7]} style={{backgroundColor:'#D9AC77'}} />
    {['초기','자연 성장','자기계발'].map((label,i) => {
      const left = x + (detail ? [10,67,154] : [12,63,146])[i]!;
      const value = [initial,natural,trained][i]!;
      return <View key={label} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Caption at={[left,row,i?48:30,20]} size={11.5} color={brown}>{label}</Caption>
        <Caption at={[left+(i?48:30),row,25,20]} color={i && value>0?green:ink}>{i?'+'+value:value}</Caption>
      </View>;
    })}
  </>;
}

function StatCard({ stat, save, index, open }: Props & { index: number; open(): void }) {
  const scale = useContext(MaterialScale);
  const limit = (save.initialLimits ?? defaultInitialLimits)[stat];
  const earned = limit > defaultInitialLimits[stat];
  const max = save.currentStats[stat] >= growthCaps[stat];
  return <Pressable accessibilityRole="button" accessibilityLabel={statLabels[stat]+' '+save.currentStats[stat]+' · 효과 및 성장 조건'}
    onPress={open} style={({pressed})=>[rect([57+index%3*246,49+Math.floor(index/3)*150,238,145],scale),{opacity:pressed?0.8:1}]}>
    <Panel at={[0,0,238,145]} source={a.list_panel} />
    {max && <Box at={[0,0,238,145]} source={a.max_outline} />}
    <Summary stat={stat} save={save} />
    {earned && <Box at={[11,91,216,22]} source={a.cap_earned} />}
    <Icon at={[17,95,19,14]} source={a.infinity} />
    <Caption at={[39,91,105,22]}>다음 회차 배분 상한</Caption>
    <Caption at={[194,91,28,22]} size={15} color={earned?gold:ink}>{limit}</Caption>
    <Box at={[11,116,216,21]} source={a.entry} />
    <Caption at={[20,116,198,21]}>효과 및 성장 조건</Caption>
    <Icon at={[211,121,6,10]} source={a.tab_arrow} />
  </Pressable>;
}

function Detail({ stat, save, close }: Props & {close():void}) {
  const cap = allocationDisplay(save, stat);
  const max = save.currentStats[stat] >= growthCaps[stat];
  const metrics = detailMetrics(save,stat).map(m=>m.label+' '+m.value);
  const activity = activities[stat];
  return <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
    <Panel at={[94,29,656,345]} source={a.dialog_frame} />
    <Box at={[257,5,330,57]} source={a.red_ribbon} />
    <Caption at={[287,9,270,36]} color="#FFF7DD" size={18}>{statLabels[stat]+' · 효과 및 성장 조건'}</Caption>
    <Control label="닫기" at={[707,23,34,34]} source={a.close} expandTouch onPress={close} />
    <Box at={[386,64,0.7,250]} style={{backgroundColor:'#D9AC77'}} />
    <Box at={[112,64,260,89]} source={a.stat_panel} />
    <Summary stat={stat} save={save} detail />
    <Caption at={[117,155,250,44]} size={12.5} lines={2}>{effectSummaries[stat]}</Caption>
    <Box at={[112,201,260,45]} source={a.effect_panel} />
    <Caption at={[118,202,248,15]} size={11.5} color={brown}>현재 적용 효과</Caption>
    {stat === 'luck' ? metrics.map((line, i) =>
      <Caption key={line} at={[116,217+i*13,252,14]} size={11} color={green}>{line}</Caption>
    ) : metrics.length>2 ? <>
      <Caption at={[116,217,252,14]} size={11} color={green}>{metrics.slice(0,2).join(' · ')}</Caption>
      <Caption at={[116,230,252,14]} size={11} color={green}>{metrics.slice(2).join(' · ')}</Caption>
    </> : <Caption at={[116,218,252,24]} size={metrics.length===1?13:11.5} color={green}>{metrics.join(' · ')}</Caption>}
    <Panel at={[112,254,260,60]} source={a.hours_summary} />
    <Icon at={[123,261,23,15]} source={a.infinity} />
    <Caption at={[148,258,63,21]} size={13} color={brown}>영구 성장</Caption>
    <Box at={[261,259,96,18]} source={a.cap_status} />
    <Caption at={[261,259,96,18]} size={11}>{cap.badge}</Caption>
    <Caption at={[118,279,144,29]} size={12}>{cap.label}</Caption>
    {cap.from !== undefined && <>
      <Caption at={[262,279,33,29]} size={15}>{cap.from}</Caption>
      <Caption at={[295,279,27,29]} size={17}>→</Caption>
    </>}
    <Caption at={[324,279,36,29]} size={17} color={gold}>{cap.to}</Caption>
    <StatConditions stat={stat} save={save} />
    <Box at={[401,261,330,53]} source={a.training_panel} />
    <Icon at={[409,266,45,42]} source={themes[stat][4]} />
    {max && <Box at={[409,266,45,42]}>
      <Image source={themes[stat][4]} resizeMode="contain" accessible={false}
        style={{ width:'100%', height:'100%', tintColor:'#898989', opacity:0.65 }} />
    </Box>}
    <Caption at={[455,265,68,20]} color={brown}>자기계발</Caption>
    <Box at={[651,267,72,19]} source={a.guaranteed} />
    <Caption at={[651,267,72,19]} color="#FFF7DD">{max?'최대 달성':'확정 성장'}</Caption>
    <Caption at={[454,286,79,23]} size={13}>{activity.name}</Caption>
    <Caption at={[532,286,89,23]} size={13} color={max?'#746e68':activity.cash>0?green:red}>{(activity.cash>0?'+':'−')+won(Math.abs(activity.cash))}</Caption>
    <Caption at={[622,286,101,23]} size={13} color={green}>{max?'성장 완료':statLabels[stat]+' +'+developmentRule.growth}</Caption>
    <Confirm at={[323,323,198,39]} close={close} />
  </View>;
}

export function StatHeader({ save, close, title }: { save: Save; close(): void; title: string }) {
  const weather = save.weather ?? 'clear';
  return <>
    <Panel at={[60,10,232,32]} source={a.status_panel} />
    <Icon at={[68,15,23,22]} source={a.icon_prep_calendar} />
    <Caption at={[92,10,106,32]}>{winterDate(save.day)}</Caption>
    <Icon at={[202,14,25,24]} source={{clear:overviewArt.icon_prep_weather_clear,lightSnow:a.icon_light_snow,blizzard:landscapeArt.prep_icon_weather_blizzard}[weather]} />
    <Caption at={[228,10,58,32]} size={13}>{balance.weather[weather].label}</Caption>
    <Icon at={[326,3,192,45]} source={a.material_sign} />
    <Caption at={[348,4,148,40]} size={18} color="#FFF7DD">{title}</Caption>
    <Panel at={[551,10,188,32]} source={a.status_panel} />
    <Icon at={[559,15,23,22]} source={a.icon_prep_cash} />
    <Caption at={[582,10,51,32]}>보유 자금</Caption>
    <Caption at={[633,10,99,32]} size={Math.min(15,158/won(save.cash).length)} color={red}>{won(save.cash)}</Caption>
    <Control label="닫기" at={[750,9,34,33]} source={a.close} expandTouch onPress={close} />
  </>;
}

export function StatDetails({ save, close }: { save: Save; close(): void }) {
  const [selected, select] = useState<Stat>();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const scale = Math.min((width-inset.left-inset.right)/844,(height-inset.top-inset.bottom)/390);
  const back = () => selected ? select(undefined) : close();
  return <Modal supportedOrientations={['landscape-left','landscape-right']} onRequestClose={back} animationType="fade">
    <Image source={a.winter_street} resizeMode="cover" style={{width,height,position:'absolute'}} />
    <MaterialScale.Provider value={scale}>
      <View style={[rect([inset.left,inset.top,width-inset.left-inset.right,height-inset.top-inset.bottom],1),center]}>
        <View style={{width:844*scale,height:390*scale}}>
          <View style={StyleSheet.absoluteFill} pointerEvents={selected?'none':'auto'} accessibilityElementsHidden={!!selected}
            importantForAccessibility={selected?'no-hide-descendants':'auto'} aria-hidden={!!selected}>
            <StatHeader save={save} close={close} title="능력치 상세" />
            {statKeys.map((stat,index)=><StatCard key={stat} {...{stat,index,save}} open={()=>select(stat)} />)}
            <Panel at={[57,350,730,28]} source={a.status_panel} />
            <Icon at={[73,355,18,18]} source={a.info} />
            <Caption at={[94,350,306,28]} size={11.5}>능력치를 선택하면 효과와 성장 조건을 확인할 수 있어요.</Caption>
            <Icon at={[419,356,21,16]} source={a.infinity} />
            <Caption at={[441,350,332,28]} size={11.5}>능력치가 20에 도달하면 다음 회차 배분 상한이 올라가요.</Caption>
          </View>
          {selected && <View style={{ position: 'absolute', left:-width, top:-height, width:3*width, height:3*height, backgroundColor:'#100D13A3' }} />}
          {selected && <Detail stat={selected} save={save} close={back} />}
        </View>
      </View>
    </MaterialScale.Provider>
  </Modal>;
}
