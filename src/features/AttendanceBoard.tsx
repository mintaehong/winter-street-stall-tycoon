import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Text } from 'react-native';
import { bundleArt } from '../components/bundleArt';
import { Caption, Divider, ItemDialog, itemType } from '../components/ItemDialog';
import { itemIcons } from '../components/ItemIcon';
import { itemArt as art } from '../components/itemArt';
import { materialArt as a } from '../components/materialArt';
import { Box, Control, Label, Picture, center, pale, green, red } from '../components/MaterialLayout';
import { won } from '../components/ui';
import { attendanceRewards } from '../config/items';
import { localDate } from '../engine/items';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { count, description, names } from './itemDetails';

export function useAttendanceDate() {
  const [date,setDate] = useState(localDate);
  useEffect(() => {
    const timer = setInterval(() => setDate(localDate()),1000);
    return () => clearInterval(timer);
  },[]);
  return date;
}

const icon = (reward: number | 'random' | keyof typeof names) =>
  typeof reward === 'number' ? (reward === attendanceRewards[0] ? art.reward_coins_small : art.reward_coins_stack) : itemIcons[reward];

function RewardDialog({ result, close }: { result: Save; close(): void }) {
  const { reward } = result.attendance!;
  const cash = typeof reward === 'number';
  const after = cash ? result.cash : count(result,reward);
  const format = (n: number) => cash ? won(n) : n+'개';
  return <ItemDialog title="보상 획득!" gift close={close}>
    <Box at={[378,158,82,11]} source={art.display_shadow} />
    <Box at={[382,85,80,82]}><Picture source={icon(reward)} w={80} h={82} /></Box>
    <Caption weight="extra" at={[240,175,364,32]} size={23}>{cash ? won(reward) : names[reward]+' ×1'}</Caption>
    <Caption at={[240,208,364,28]} size={19}>{cash ? '출석 보상' : description(reward)}</Caption>
    <Box at={cash ? [248,241,348,32] : [299,241,246,32]} source={art.effect_strip} style={center}>
      <Label size={cash ? 15 : 17}>{cash ? '보유 자금' : '보유 수량'}　{format(after-(cash ? reward : 1))} → <Text style={{color:green}}>{format(after)}</Text></Label>
    </Box>
    <Caption weight="body" at={[238,277,368,27]} size={15}>{cash ? '보유 자금에 추가했어요.' : '보관함에 추가했어요.'}</Caption>
    <Control expandTouch at={[321,309,202,44]} source={a.button_order} label="확인" onPress={close}><Label style={itemType.extra} size={22} color={pale}>확인</Label></Control>
  </ItemDialog>;
}

export function AttendanceBoard({ save,date,locked,lock }: { save: Save; date: string; locked: boolean; lock(value: boolean): void }) {
  const { busy,claim,error } = useGame();
  const [result,show] = useState<Save>();
  const [animating,setAnimating] = useState<number>();
  const motion = useRef(new Animated.Value(0)).current;
  const claimed = (save.attendance?.date ?? '') >= date;
  const step = save.attendance?.step ?? 0;
  const progress = claimed ? step : step % attendanceRewards.length;
  const disabled = busy || locked || claimed;
  async function collect() {
    if (disabled || localDate() !== date) return;
    lock(true);

    const index = progress;
    const random = attendanceRewards[index] === 'random';
    const reduce = Platform.OS === 'web' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches :
      await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
    if (!reduce) {
      motion.setValue(random ? 0 : 0.6);
      setAnimating(index);
    }
    if (localDate() !== date || !await claim()) {
      setAnimating(undefined);
      lock(false);
      return;
    }
    const next = useGame.getState().save!;
    if (!reduce) {
      await new Promise<void>(resolve => Animated.timing(motion, {
        toValue: 1, duration: random ? 600 : 240, useNativeDriver: Platform.OS !== 'web',
      }).start(() => resolve()));
      setAnimating(undefined);
    }
    show(next);
  }
  return <>
    <Box at={[30,89,784,293]} source={a.list_panel} />
    <Box at={[64,102,183,25]} source={art.status_idle} style={center}><Label style={itemType.body}>오늘 날짜 {date.replaceAll('-','.')}</Label></Box>
    <Divider at={[271,107,1,16]} />
    <Box at={[301,97,36,31]} source={a.icon_prep_calendar} />
    <Caption weight="extra" at={[341,94,204,35]} size={20}>{attendanceRewards.length}일 출석 선물</Caption>
    <Divider at={[575,107,1,16]} />
    <Box at={[601,102,185,25]} source={art.status_idle} style={center}><Label style={itemType.body}>하루 한 번 수령 가능</Label></Box>
    {attendanceRewards.map((reward,i) => {
      const done = i < progress;
      const today = !claimed && i === progress;
      const special = reward === 'grant';
      const moving = animating === i;
      return <Box key={i} at={[41+109*i,139,108,164]} source={today ? art.day_today : special ? art.day_special : art.day_default}>
        <Box at={[6,7,96,25]} style={center} source={special ? art.day_label_special : today ? art.day_label_today : art.day_label}>
          <Label size={16}>{i+1}일차</Label>
        </Box>
        <Box at={[22,76,64,10]} source={art.display_shadow} />
        <Box at={[20,39,68,52]}>
          <Animated.View style={moving && reward === 'random' ? { transform: [{ rotate: motion.interpolate({
            inputRange:[0,.12,.24,.36,.48,.6,1], outputRange:['0deg','-12deg','12deg','-9deg','8deg','0deg','0deg'],
          }) }] } : undefined}><Picture source={icon(reward)} w={68} h={52} /></Animated.View>
        </Box>
        <Caption at={[1,91,106,34]} size={14} lines={2}>{special ? '긴급 생계\n지원금' : reward === 'random' ? '랜덤 아이템' : won(reward)}</Caption>
        <Box at={[9,128,90,27]} source={done ? art.status_active : today ? art.status_today : art.status_idle}>
          {done && <Box at={[7,4,19,19]}>
            <Animated.View style={moving ? { opacity:motion.interpolate({inputRange:[0,.6,.75,1],outputRange:[0,0,1,1]}),
              transform:[{scale:motion.interpolate({inputRange:[0,.6,1],outputRange:[1.15,1.15,1]})}] } : undefined}>
              <Picture source={art.stamp_claimed} w={19} />
            </Animated.View>
          </Box>}
          <Caption at={done ? [26,0,61,26] : [0,0,90,26]} size={13} color={today ? pale : done ? green : undefined}>
            {today ? '오늘' : done ? '수령 완료' : '수령 예정'}
          </Caption>
        </Box>
      </Box>;
    })}
    <Divider at={[53,318,235,0.8]} /><Divider at={[555,318,235,0.8]} />
    <Box at={[299,308,21,21]} source={bundleArt.icon_info} />
    <Caption weight="note" at={[323,306,237,24]} size={13} color={error ? red : undefined}>{error || '며칠 쉬어도 이어서 받을 수 있어요.'}</Caption>
    <Control expandTouch at={[233,333,378,42]} source={disabled ? a.button_order_disabled : a.button_order} sliced={[774,171,42,13]}
      disabled={disabled} label={claimed ? '오늘 보상 수령 완료' : '오늘의 선물 받기'} onPress={collect}>
      <Label style={itemType.extra} size={21} color={pale}>{claimed ? '오늘 보상 수령 완료' : '오늘의 선물 받기'}</Label>
    </Control>
    {result && <RewardDialog result={result} close={() => { show(undefined); lock(false); }} />}
  </>;
}
