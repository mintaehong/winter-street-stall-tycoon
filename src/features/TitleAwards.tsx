import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { collectionArt as a } from '../components/collectionArt';
import { Caption, Frame } from '../components/CollectionLayout';
import { Box, Label, MaterialScale, pale, Picture, green } from '../components/MaterialLayout';
import { itemArt } from '../components/itemArt';
import { materialArt as m } from '../components/materialArt';
import { rect } from '../components/ScaledArt';
import { titleArt, titleCollectionArt as t } from '../components/titleArt';
import { titles, type TitleId } from '../config/progression';
import { useArtwork } from '../hooks/useArtwork';
import { useGame } from '../stores/game';
import { Effect } from './TitleDetail';

const normalStars = [[323,117,12],[508,96,8],[514,151,15],[345,164,6]] as const;
const hiddenStars = [[279,111,15],[291,155,8],[563,98,15],[550,164,9],[512,72,8],[334,77,9]] as const;

export function TitleAwards() {
  const id = useGame(({ shift, save, newTitles }) => shift ||
    save?.foodProgress?.pending.length || save?.recipes?.pending?.length ? undefined : newTitles[0]);
  return id ? <Award key={id} id={id} /> : null;
}

function Award({ id }: { id: TitleId }) {
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const s = Math.min((width-inset.left-inset.right)/460, (height-inset.top-inset.bottom)/390);
  const dismissTitle = useGame(state => state.dismissTitle);
  const dismiss = () => dismissTitle(id);
  const { hidden, name, condition } = titles[id];
  const images = useMemo(() => [titleArt[id], itemArt.dialog_frame, itemArt.stamp_claimed, a.badge_achievement,
    a.badge_equipment, a.sparkle, m.button_order, ...(hidden ? [a.gold_ribbon,a.gold_star,a.sunburst,t.gold_laurel,
      t.hidden_medallion,t.hidden_question,t.padlock_closed,t.padlock_open] : [itemArt.title_ribbon,t.soft_glow])], [id,hidden]);
  const ready = useArtwork(images);
  const [time] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!ready) return;
    const duration = hidden ? 1150 : 650;
    const animation = Animated.timing(time,{ toValue:duration, duration, easing:Easing.linear, useNativeDriver:Platform.OS !== 'web' });
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then(reduced => {
      if (!active) return;
      if (reduced) time.setValue(duration);
      else animation.start();
    });
    return () => { active = false; animation.stop(); };
  }, [ready,time,hidden]);
  if (!ready) return null;
  const tween = (inputRange: number[], outputRange: number[]) => time.interpolate({inputRange,outputRange,extrapolate:'clamp'});
  const appear = (start: number,end: number) => tween([start,end],[0,1]);
  const full = StyleSheet.absoluteFill;
  const k = 148/288;
  const details = hidden ? appear(900,1150) : appear(450,650);
  const ornaments = hidden ? appear(750,950) : appear(300,500);
  const tall = condition.length > 26;
  return <Modal transparent supportedOrientations={['landscape-left','landscape-right']} onRequestClose={dismiss}
    statusBarTranslucent navigationBarTranslucent>
    <Animated.View style={[full,{backgroundColor:'#130e12a8',opacity:appear(0,150)}]} />
    <MaterialScale.Provider value={s}>
      <View accessibilityViewIsModal style={rect([(width+inset.left-inset.right)/2/s-422,(height+inset.top-inset.bottom)/2/s-195,844,390],s)}>
        <Animated.View pointerEvents="none" style={[full,{transform:[{scale:tween([0,150],[0.85,1])}]}]}>
          <Frame at={[212,37,420,337]} source={itemArt.dialog_frame} slice={[1152,942,34]} />
          <Animated.View style={[full,{opacity:hidden ? appear(500,700) : appear(100,250)}]}>
            <Box at={hidden ? [219,42,406,180] : [281,49,282,164]} source={hidden ? a.sunburst : t.soft_glow} />
          </Animated.View>
          {hidden && <>
            <Animated.View style={[full,{opacity:ornaments}]}>
              <Box at={[309,79,226,119]} source={t.gold_laurel} />
            </Animated.View>
            <Animated.View style={[rect([348,56,148,148],s),{opacity:tween([100,300,600,780],[0,1,1,0])}]}>
              <Box at={[0,0,148,148]} source={t.hidden_medallion} />
              <Box at={[112*k,87*k,68*k,100*k]} source={t.hidden_question} />
              <Animated.View style={[full,{opacity:tween([300,400],[1,0])}]}>
                <Box at={[163*k,148*k,59*k,73*k]} source={t.padlock_closed} />
              </Animated.View>
              <Animated.View style={[full,{opacity:appear(350,500)}]}>
                <Box at={[163*k,140*k,80*k,81*k]} source={t.padlock_open} />
              </Animated.View>
            </Animated.View>
          </>}
          <Animated.View style={[rect([348,56,148,148],s),{opacity:hidden ? appear(600,850) : appear(150,240),
            transform:[{scale:tween(hidden ? [600,760,850] : [150,310,400],[0.72,1.08,1])}]}]}>
            <Picture source={titleArt[id]} w={148} />
          </Animated.View>
          <Animated.View style={[full,{opacity:appear(100,250),transform:[{translateY:tween([100,250],[-10*s,0])}]}]}>
            <Box at={hidden ? [224,7,396,70] : [258,9,328,63]} source={hidden ? a.gold_ribbon : itemArt.title_ribbon} />
            <Caption at={[280,14,284,36]} size={22} color={hidden ? '#502204' : pale}>{hidden ? '히든 칭호 발견!' : '새로운 칭호 획득!'}</Caption>
          </Animated.View>
          <Animated.View style={[full,{opacity:ornaments}]}>
            {hidden && [248,555].map(x => <Box key={x} at={[x,28,41,30]} source={a.gold_star} />)}
            {(hidden ? hiddenStars : normalStars).map(([x,y,w]) => <Box key={x} at={[x,y,w,w*1.2]} source={a.sparkle} />)}
          </Animated.View>
          <Animated.View style={[full,{opacity:hidden ? details : appear(150,400)}]}>
            <Caption at={[240,tall ? 194 : 199,364,33]} size={22}>{name}</Caption>
          </Animated.View>
          <Animated.View style={[full,{opacity:details}]}>
            <Frame at={tall ? [254,228,336,40] : [254,237,336,29]} source={a.badge_achievement} slice={[744,90,15,13]}>
              <Picture source={itemArt.stamp_claimed} w={19} />
              <Label size={14} numberOfLines={2} color={green} style={{maxWidth:280*s,textAlign:'center'}}>{condition}</Label>
            </Frame>
            <Effect id={id} popup />
          </Animated.View>
        </Animated.View>
        <Frame at={[315,323,214,42]} source={m.button_order} slice={[774,171,35,18]} label="확인" onPress={dismiss}>
          <Label color={pale} size={20}>확인</Label>
        </Frame>
      </View>
    </MaterialScale.Provider>
  </Modal>;
}
