import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { collectionArt as a, foodPictures, recipePictures } from '../components/collectionArt';
import { Caption, deviceFor, Frame } from '../components/CollectionLayout';
import { Box, green, Label, MaterialScale, pale, Picture, red } from '../components/MaterialLayout';
import { itemArt } from '../components/itemArt';
import { materialArt as m } from '../components/materialArt';
import { rect } from '../components/ScaledArt';
import { Icon } from '../components/ShopScene';
import { foods, type FoodId } from '../config/foods';
import { basicRecipes, isHiddenRecipe, recipes, type RecipeId } from '../config/progression';
import { discountRates } from '../config/items';
import { useGame } from '../stores/game';

function foodAward(id: FoodId) {
  const food = foods[id];
  const pictures = basicRecipes(id).slice(0,2).map(key => recipePictures[key]);
  return { title: '새로운 음식 해금!', gold: true, name: food.name, device: deviceFor(id),
    pictures: pictures.length ? pictures : [foodPictures[id]],
    badge: (food.unlock?.description.replace('누적 ', '').replace(/ (달성|성공)$/, '') ?? food.name) + ' 달성!',
    message: '새로운 메뉴가 공개됐어요!', note: '판매 준비 중인 음식이에요.' };
}

function recipeAward({ id, ad }: { id: RecipeId; ad?: boolean }) {
  const { name, unlock } = recipes[id];
  const gold = isHiddenRecipe(id);
  const purchase = unlock.kind === 'purchase';
  const grant = unlock.kind === 'event' || unlock.kind === 'basic';
  return { name, gold, pictures: [recipePictures[id]], device: undefined,
    title: gold ? '히든 레시피 발견!' : purchase ? '레시피 구매 완료!' : grant ? '새로운 레시피 획득!' : '새로운 레시피 해금!',
    badge: gold ? '레시피 도감에 등록됐어요!' : purchase ? ad ? '광고 할인 ' + discountRates.recipe + '% 적용!' : '일반 구매 완료!'
      : unlock.kind === 'event' ? unlock.requirement : grant ? '기본 레시피 획득!' : '목표 달성!',
    message: gold ? '숨겨진 맛을 찾아냈어요!' : purchase ? '구매한 레시피를 도감에 추가했어요!'
      : grant ? '새 레시피를 도감에 추가했어요!' : '실적을 달성해 레시피가 열렸어요!',
    note: '판매 메뉴에 편성하면 판매를 시작할 수 있어요.' };
}

export function FoodUnlockNotice() {
  const food = useGame(state => state.save?.foodProgress?.pending[0]);
  const recipe = useGame(state => state.save?.recipes?.pending?.[0]);
  const award = food ? foodAward(food) : recipe && recipeAward(recipe);
  return award ? <Celebration key={food ?? recipe?.id} award={award} /> : null;
}

function Celebration({ award }: { award: ReturnType<typeof foodAward> | ReturnType<typeof recipeAward> }) {
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const s = Math.min((width-inset.left-inset.right)/460, (height-inset.top-inset.bottom)/390);
  const dismiss = useGame(state => state.dismissFoodUnlocks);
  const error = useGame(state => state.error);
  const [time] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(time, { toValue: 650, duration: 650, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' });
    animation.start();
    return () => animation.stop();
  }, [time]);
  const tween = (inputRange: number[], outputRange: number[]) => time.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  const appear = (start: number, end: number) => tween([start,end],[0,1]);
  const { gold, pictures, device } = award;
  return <Modal transparent supportedOrientations={['landscape-left','landscape-right']} onRequestClose={dismiss} statusBarTranslucent navigationBarTranslucent>
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#130e12a8', opacity: appear(0,150) }]} />
    <MaterialScale.Provider value={s}>
      <View accessibilityViewIsModal style={rect([(width+inset.left-inset.right)/2/s-422,(height+inset.top-inset.bottom)/2/s-195,844,390],s)}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{ transform: [{ scale: tween([0,150],[0.85,1]) }] }]}>
          <Frame at={[212,37,420,337]} source={itemArt.dialog_frame} slice={[1152,942,34]} />
          <Animated.View style={[StyleSheet.absoluteFill,{ opacity: appear(250,550) }]}>
            <Box at={[225,40,394,156]} source={a.sunburst} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill,{ opacity: appear(150,300), transform: [{ translateY: tween([150,300],[-12*s,0]) }] }]}>
            <Box at={[224,7,396,70]} source={gold ? a.gold_ribbon : itemArt.title_ribbon} />
            <Caption at={[280,14,284,36]} size={22} color={gold ? '#502204' : pale}>{award.title}</Caption>
          </Animated.View>
          {[248,555].map((x,i) => <Animated.View key={x} style={[rect([x,28,41,30],s),{
            transform: [{ scale: appear(170,300) },{ scaleX: i ? -1 : 1 }] }]}>
            <Box at={[0,0,41,30]} source={a.gold_star} />
          </Animated.View>)}
          {([[273,89,20],[571,89,20],[281,124,16],[306,148,8],[561,138,12],[540,151,9],[419,75,9]] as const).map(([x,y,w],i) =>
            <Animated.View key={x} style={[rect([x-w/2,y-w*0.6,w,w*1.2],s),{transform:[{scale:tween([250+i*18,430+i*15,550],[0,1.25,1])}]}]}>
              <Picture source={a.sparkle} w={w} h={w*1.2} />
            </Animated.View>)}
          <Animated.View style={[rect([422-160,65,320,108],s), {transform:[{scale:tween([200,365,450],[0,1.1,1])}]}]}>
            {pictures.map((_,i) => <Box key={i} at={[102+(pictures.length === 1 ? 0 : i ? 49 : -49),96,116,12]}
              style={{ borderRadius: 60*s, backgroundColor: '#c478163d' }} />)}
            {pictures[1] && <Icon source={pictures[1]} at={[151,0,129,103]} />}
            <Icon source={pictures[0]!} at={pictures[1] ? [40,2,132,106] : [81,0,158,108]} />
          </Animated.View>
          <Caption at={[253,173,338,36]} size={25}>{award.name}</Caption>
          <Frame at={[298,211,248,30]} source={a.badge_achievement} slice={[744,90,15,14]}>
            <Animated.View style={{ transform: [{scale: appear(450,650)}] }}><Picture source={itemArt.stamp_claimed} w={22} /></Animated.View>
            <Label color={green} size={15} style={{ maxWidth: 202*s }}>{award.badge}</Label>
          </Frame>
          <Caption at={[240,242,364,27]} size={15.5}>{award.message}</Caption>
          <Frame at={[228,274,388,42]} source={a.badge_equipment} slice={[1164,126,12,11]}>
            {device && <Icon source={device.image} at={[10,5,80,32]} />}
            <Caption at={device ? [94,0,286,42] : [8,0,372,42]} lines={2} color={error ? red : undefined}>
              {error || (device ? '가게 관리에서 ' + device.name + '을 구매하면\n판매를 시작할 수 있어요.' : award.note)}
            </Caption>
          </Frame>
        </Animated.View>
        <Frame at={[315,323,214,42]} source={m.button_order} slice={[774,171,35,18]} label="확인" onPress={dismiss}>
          <Label size={20} color={pale}>확인</Label>
        </Frame>
      </View>
    </MaterialScale.Provider>
  </Modal>;
}
