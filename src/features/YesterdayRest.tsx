import { useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';
import { Box, MaterialScale } from '../components/MaterialLayout';
import { Caption, Frame } from '../components/CollectionLayout';
import { Icon } from '../components/ShopScene';
import { hoursArt } from '../components/hoursArt';
import { overviewArt } from '../components/overviewArt';
import { journalArt as a } from '../components/yesterdayArt';
import { useScreenReady } from '../components/GameImage';
import { rates } from '../engine/energy';
import type { Result, Save } from '../types/game';

const amount = (n: number) => Number(n.toFixed(1));

function Meter({ y, value, max, fill, after }: {
  y: number; value: number; max: number; fill: Animated.Value; after?: boolean;
}) {
  const s = useContext(MaterialScale);
  return <>
    <Caption at={[363,y-12,77,24]}>{after ? '휴무 후 체력' : '휴무 전 체력'}</Caption>
    {max > 0 && Array.from({length:10},(_,i) =>
      <Box key={i} at={[450+i*11,y-6,9.6,12]} source={a.segment_empty}>
        <Animated.View style={{overflow:'hidden',height:12*s,width:fill.interpolate({
          inputRange:[i*max/10,(i+1)*max/10],outputRange:[0,9.6*s],extrapolate:'clamp',
        })}}>
          <Box at={[0,0,9.6,12]} source={a.segment_full} />
        </Animated.View>
      </Box>)}
    <Caption at={[561,y-12,78,24]} size={14} color={after ? '#286921' : undefined}>{amount(value)} / {max}</Caption>
  </>;
}

export function YesterdayRest({ save, energy }: { save: Save; energy: NonNullable<Result['energy']> }) {
  const ready = useScreenReady();
  const { start, remaining, recovered } = energy;
  // Training today can change capacity after yesterday's recovery was settled.
  const before = save.development?.records.find(r => r.day === save.day && r.stat === 'stamina')?.before;
  const { max } = rates(before ?? save.currentStats.stamina);
  const [initial] = useState(() => new Animated.Value(start));
  const [fill] = useState(() => new Animated.Value(recovered > 0 ? start : remaining));
  useEffect(() => {
    if (!ready || !(recovered > 0)) return;
    const animation = Animated.timing(fill,{toValue:remaining,duration:500,easing:Easing.inOut(Easing.ease),useNativeDriver:false});
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().catch(() => true).then(reduce => {
      if (!active) return;
      if (reduce) fill.setValue(remaining);
      else animation.start();
    });
    return () => { active = false; animation.stop(); };
  }, [fill,ready,remaining,recovered]);
  const full = start >= max && recovered === 0;
  return <>
    <Box at={[378,70,87,1]} source={a.divider} />
    <Caption at={[465,56,203,28]} size={16.5}>어제는 쉬는 날이었어요</Caption>
    <Box at={[668,70,87,1]} source={a.divider} />
    <Box at={[362,86,409,106]} source={save.character.gender === 'female' ? a.winter_room_female : a.winter_room} />
    <Meter y={230} value={start} max={max} fill={initial} />
    <Meter y={258} value={remaining} max={max} fill={fill} after />
    <Frame at={[648,216,123,56]} source={hoursArt.hours_summary} slice={[1272,192,10]}>
      {full ? <Caption at={[0,0,123,56]} size={15} color="#286921">체력 가득</Caption> : <>
        <Caption at={[0,2,123,22]} size={12.5}>회복한 체력</Caption>
        <Icon at={[21,25,26,26]} source={overviewArt.icon_prep_energy} />
        <Caption at={[45,22,64,32]} size={23} color="#286921">{recovered > 0 ? '+' : ''}{amount(recovered)}</Caption>
      </>}
    </Frame>
  </>;
}
