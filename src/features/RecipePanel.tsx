import { offer } from '../engine/items';
import { useCheckout } from './Rewards';
import { MenuRibbon } from '../components/MenuRibbon';
﻿import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Asset, useAssets } from 'expo-asset';
import { useFonts } from 'expo-font';
import { Image, Modal, useWindowDimensions, Pressable, ScrollView, StyleSheet, Text, View,
  type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { won } from '../components/ui';
import { recipeArt, recipeCutAssets } from '../components/recipeArt';
import { recipeUI as art } from '../components/recipeUI';
import { recipeIds, recipes, type RecipeId } from '../config/progression';
import { masteryProgress, recipeState } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';

import { recipeIcons as icons, smallRecipeUI, wideRecipeUI, recipeButtons } from '../components/recipeNavigation';

const fonts = {
  RecipeRegular: require('../../assets/pocha/common/fonts/NanumSquareRoundR.ttf'),
  RecipeBold: require('../../assets/pocha/common/fonts/NanumSquareRoundB.ttf'),
};
const artwork = [art.header, art.close, art.ribbon_cream, art.badge_green, art.badge_yellow, art.badge_red,
  art.badge_neutral, art.event_ticket, art.progress_fill, art.progress_track, art.paper, art.open_book,
  ...Object.values(icons), ...Object.values(recipeButtons), ...Object.values(smallRecipeUI),
  ...Object.values(wideRecipeUI), ...recipeCutAssets];
export const preloadRecipePanel = () => Asset.loadAsync(artwork);
const filters = ['전체', '보유', '미해금'] as const;
const unlockLabels = { basic: '기본 레시피', purchase: '구매 해금', mastery: '숙련도 해금', event: '이벤트 해금' };
type Screen = { type: 'detail' | 'confirm' | 'acquired'; id: RecipeId; paid?: number };
type UI = typeof wideRecipeUI;
const image = (id: RecipeId) => id === 'beans' || id === 'cream' || id === 'chocolate' || id === 'cheese' || id === 'pizza'
  ? icons[id] : recipeArt(id)?.cut;

function Frame({ source, style }: { source: ImageSourcePropType; style?: StyleProp<ViewStyle> }) {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
    <Image source={source} resizeMode="stretch" fadeDuration={0} accessible={false} style={styles.fill} />
  </View>;
}

function Icon({ source, size = 18 }: { source: ImageSourcePropType; size?: number }) {
  return <Image source={source} resizeMode="contain" fadeDuration={0} accessible={false} style={{ width: size, height: size }} />;
}

function Button({ children, onPress, source, disabledSource, disabled, selected, label, light, style }:
  { children: string; onPress: () => void; source: ImageSourcePropType; disabledSource?: ImageSourcePropType; disabled?: boolean; selected?: boolean;
    label?: string; light?: boolean; style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label ?? children}
    accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, style, (pressed || (disabled && !disabledSource)) && styles.dim]}>
    <Frame source={disabled && disabledSource ? disabledSource : source} style={styles.buttonFace} />
    <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.buttonText, light && styles.light]}>{children}</Text>
  </Pressable>;
}

function requirement(save: Save, id: RecipeId) {
  const rule = recipes[id].unlock;
  if (rule.kind === 'event') return rule.requirement;
  if (rule.kind === 'purchase') return '구매 해금 · ' + won(rule.cost);
  if (rule.kind === 'basic') return unlockLabels.basic;
  if (rule.metric === 'hidden') return '히든 레시피';
  const progress = Math.min(rule.count, masteryProgress(save, rule.metric, undefined, recipes[id].product));
  const first = (rule.metric === 'owner' ? '직접 제조 성공 ' : rule.metric === 'sold' ? '누적 판매 ' : '최고 품질 제조 ') + progress + ' / ' + rule.count + '개';
  return 'alternativeMade' in rule ? first + ' 또는 정상 이상 제조 ' +
    Math.min(rule.alternativeMade, masteryProgress(save, 'made')) + ' / ' + rule.alternativeMade + '개' : first;
}

function Metric({ label, value, icon, background, color }: {
  label: string; value: string; icon?: ImageSourcePropType; background?: ImageSourcePropType; color?: string;
}) {
  return <View style={styles.metric}>
    {background && <Frame source={background} />}
    {icon && <Icon source={icon} size={19} />}
    <Text style={styles.label}>{label}</Text>
    <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.amount, { color: color ?? ink }]}>{value}</Text>
  </View>;
}

function Section({ children, icon }: { children: string; icon?: ImageSourcePropType }) {
  return <View style={styles.section}>
    <Frame source={icons.section} />
    {icon && <Icon source={icon} />}
    <Text style={styles.label}>{children}</Text>
  </View>;
}

function RecipeInfo({ screen, save, ui, short, price, failure }: {
  screen: Screen; save: Save; ui: UI; short: boolean; price: number; failure?: string | null;
}) {
  const { id, type } = screen;
  const recipe = recipes[id];
  const acquired = type === 'acquired';
  const detail = type === 'detail';
  const insufficient = type === 'confirm' && save.cash < price;
  const discounted = offer(save, 'recipe', price);
  const warning = failure || (insufficient ? discounted !== undefined ? '광고 시청 시 ' + won(discounted) + '에 구매할 수 있어요.' : '보유 자금이 부족해요.' : null);
  const owned = recipeState(save).unlocked.includes(id);
  const note = detail ? owned ? '보유한 레시피예요.' : requirement(save, id)
    : acquired ? '판매 메뉴에서 직접 편성하세요.' : '해금 후 판매 메뉴에서 직접 편성하세요.';
  return <ScrollView style={styles.grow} contentContainerStyle={styles.detail} bounces={false}>
    <View style={styles.hero}>
      <Frame source={ui.left} />
      <View style={styles.grow}>
        <Image source={icons.glow} style={styles.fill} resizeMode="contain" accessible={false} />
        <View style={StyleSheet.absoluteFill}>
          <Image source={image(id)} style={styles.fill} resizeMode="contain" accessible={false} />
        </View>
        <Image source={icons.sparkles} style={styles.sparkles} resizeMode="contain" accessible={false} />
      </View>
      <View style={[styles.ribbon, short && { height: 40 }]}>
        <Frame source={art.ribbon_cream} />
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.heroName}>{recipe.name}</Text>
      </View>
      <Text style={[styles.caption, styles.heroCaption, acquired && styles.green]}>{acquired ? '해금 완료!' : unlockLabels[recipe.unlock.kind]}</Text>
    </View>
    <View style={styles.info}>
      <Frame source={ui.right} />
      <Section icon={acquired ? icons.check : detail ? icons.book : icons.lock}>
        {acquired ? '획득 정보' : detail ? '레시피 정보' : '해금 정보'}
      </Section>
      {detail ? <>
        <Metric label="개당 기준 원가" value={won(recipe.cost)} />
        <Metric label="기본 판매가" value={won(recipe.price)} />
        <Metric label="수요 지수" value={String(recipe.demand)} background={ui.tile} />
      </> : acquired ? <>
        <Metric label="획득 레시피" value={recipe.name} icon={icons.book} color={green} />
        <Metric label="구매 비용" value={won(screen.paid ?? price)} icon={icons.coin} />
        <Metric label="현재 보유 자금" value={won(save.cash)} icon={icons.balance} background={ui.tile} />
      </> : <>
        <Metric label="해금 비용" value={won(price)} icon={icons.coin} color={red} />
        <Metric label="보유 자금" value={won(save.cash)} icon={icons.cash} />
        <Metric label={insufficient ? '부족 금액' : '구매 후 잔액'} value={won(Math.abs(save.cash - price))}
          icon={icons.balance} background={insufficient ? ui.debt : ui.tile} color={insufficient ? red : green} />
      </>}
      {!short && !warning && <Section>{detail ? '보유 및 해금 조건' : acquired ? '판매 메뉴' : '해금 후'}</Section>}
      <View style={styles.note}>
        {warning && <Frame source={ui.warning} />}
        <Icon source={warning ? icons.alert : detail && !owned ? icons.lock : icons.check} />
        <Text accessibilityLiveRegion="polite" style={[styles.label, styles.grow, warning && styles.red]}>{warning || note}</Text>
      </View>
    </View>
  </ScrollView>;
}

export function RecipePanel({ save, close }: { save: Save; close: () => void }) {
  const checkout = useCheckout(save);
  const { busy, error } = useGame();
  const [assets, artError] = useAssets(artwork);
  const [loaded, fontError] = useFonts(fonts);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const small = width - insets.left - insets.right < 680;
  const short = height - insets.top - insets.bottom < 370;
  const ui = small ? smallRecipeUI : wideRecipeUI;
  const state = recipeState(save);
  const [screen, setScreen] = useState<Screen | null>(null);
  const [filter, setFilter] = useState<typeof filters[number]>('전체');
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);
  const offset = useRef(0);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const restore = useRef(false);
  const goBack = () => {
    if (busy || pending.current) return;
    if (screen) {
      restore.current = true;
      setScreen(null);
      setFailed(false);
    } else close();
  };
  const rule = screen && recipes[screen.id].unlock;
  const price = rule?.kind === 'purchase' ? rule.cost : 0;
  const acquired = screen?.type === 'acquired';
  const confirm = screen?.type === 'confirm';
  const adPrice = offer(save, 'recipe', price);
  const disabled = busy || (save.cash < price && adPrice === undefined);
  const visible = recipeIds.filter(id => {
    if (!save.equipment.some(e => e.foodId === recipes[id].product)) return false;
    if (id === 'yakgwa' && !state.unlocked.includes(id)) return false;
    const owned = state.unlocked.includes(id);
    return filter === '전체' || (filter === '보유' && owned) || (filter === '미해금' && !owned);
  });
  const buy = async () => {
    if (!screen || !confirm || disabled || pending.current) return;
    pending.current = true;
    setFailed(false);
    try {
      if (await checkout.buy({ target: 'recipe', id: screen.id })) setScreen({
        type: 'acquired', id: screen.id, paid: save.cash - useGame.getState().save!.cash,
      });
      else setFailed(!!useGame.getState().error);
    } finally { pending.current = false; }
  };
  const [listHeight, setListHeight] = useState(0);
  const rows = listHeight >= 162 ? 3 : 2;
  const rowHeight = listHeight ? Math.max(52, Math.floor((listHeight - (rows - 1) * 3) / rows)) : 58;
  if ((!assets && !artError) || (!loaded && !fontError)) return null;
  return <Modal supportedOrientations={['landscape-left', 'landscape-right']} transparent statusBarTranslucent navigationBarTranslucent onRequestClose={goBack}>
    <SafeAreaView style={styles.overlay}>
      <View style={styles.window} accessibilityViewIsModal>
        <Frame source={ui.frame} />
        <View style={styles.header}>
          <MenuRibbon height={small ? 42 : 48}
            title={!screen ? '레시피 도감' : acquired ? '새 레시피 획득' : confirm ? '레시피 해금 확인' : '레시피 상세'}>
            <Image source={icons.book} resizeMode="contain" style={{ width: 24, height: 24 }} accessible={false} />
          </MenuRibbon>
          <Pressable accessibilityRole="button" accessibilityLabel="닫기" disabled={busy} onPress={goBack} style={styles.close}>
            <Frame source={art.close} style={styles.closeFace} /><Text style={[styles.title, styles.light]}>×</Text>
          </Pressable>
        </View>
        <View style={styles.page}>
          <Frame source={ui.page} />
          {screen ? <RecipeInfo key={screen.type} screen={screen} save={save} price={price} ui={ui} short={short}
            failure={failed ? error || '해금할 수 없어요. 보유 자금을 확인해 주세요.' : null} /> :
          <View style={styles.list}>
            <View style={styles.tabs}>
              {filters.map(value => <Button key={value} source={filter === value ? ui.selected : ui.tab}
                selected={filter === value} disabled={busy} onPress={() => {
                  if (value !== filter) { offset.current = 0; setFilter(value); }
                }}>{value}</Button>)}
            </View>
            {error && <Text style={styles.red}>{error}</Text>}
            <ScrollView ref={list} key={filter} style={styles.grow} contentContainerStyle={styles.rows}
              onLayout={event => setListHeight(event.nativeEvent.layout.height)} scrollEventThrottle={16}
              onContentSizeChange={() => {
                if (!restore.current) return;
                restore.current = false;
                // Native scroll bounds clamp the offset if a purchased row left the filter.
                list.current?.scrollTo({ y: offset.current, animated: false });
              }}
              onScroll={event => { offset.current = Math.max(0, event.nativeEvent.contentOffset.y); }}>
              {!visible.length && <Text style={styles.caption}>해당하는 레시피가 없어요.</Text>}
              {visible.map(id => {
                const recipe = recipes[id];
                const unlock = recipe.unlock;
                const owned = state.unlocked.includes(id);
                const active = state.active.includes(id);
                const locked = !owned && unlock.kind === 'purchase';
                const enough = unlock.kind === 'purchase' && save.cash >= unlock.cost;
                const hasOffer = locked && offer(save, 'recipe', unlock.cost) !== undefined;
                const label = owned ? active ? '판매 중' : '보유'
                  : locked ? hasOffer ? '광고 할인' : enough ? '구매 가능' : '자금 부족' : '잠금';
                const badge = owned ? art.badge_green : locked ? enough || hasOffer ? art.badge_yellow : art.badge_red : art.badge_neutral;
                const inspect = () => setScreen({ type: locked ? 'confirm' : 'detail', id });
                const progress = unlock.kind === 'mastery' && !owned ? Math.min(1, Math.max(
                  masteryProgress(save, unlock.metric, undefined, recipe.product) / unlock.count,
                  'alternativeMade' in unlock ? masteryProgress(save, 'made') / unlock.alternativeMade : 0)) : null;
                return <View key={id} testID={'recipe-' + id} style={[styles.card, { height: rowHeight }]}>
                  <Frame source={ui.row} />
                  <Pressable accessibilityRole="button" accessibilityLabel={recipe.name + ' 상세'} disabled={busy}
                    style={styles.cardInfo} onPress={inspect}>
                    <Image source={image(id)} resizeMode="contain" fadeDuration={0} style={styles.food} accessible={false} />
                    <View style={styles.grow}>
                      <Text numberOfLines={1} adjustsFontSizeToFit style={styles.name}>{recipe.name}</Text>
                      <View style={styles.inline}>
                        {!owned && !locked && <Icon source={unlock.kind === 'event' ? art.event_ticket : icons.lock} size={15} />}
                        <Text numberOfLines={2} style={[styles.caption, styles.grow, progress !== null && styles.progressCaption]}>
                          {owned ? unlock.kind === 'basic' ? unlockLabels.basic : '해금 완료' : requirement(save, id)}
                        </Text>
                      </View>
                      {progress !== null && <View style={styles.progress}><Frame source={art.progress_track} />
                        {progress > 0 && <Frame source={art.progress_fill} style={{ width: progress * 100 + '%' }} />}
                      </View>}
                    </View>
                  </Pressable>
                  <View style={[styles.badge, { width: small ? 80 : 91 }]}>
                    <Frame source={badge} /><Text style={styles.status}>{label}</Text>
                  </View>
                  <Button source={owned ? ui.remove : ui.action} disabledSource={recipeButtons.disabled}
                    light={!owned} disabled={busy} style={{ flexGrow: 0, flexShrink: 0, flexBasis: small ? 118 : 150 }}
                    label={recipe.name + ' 자세히 보기'} onPress={inspect}>자세히 보기
                  </Button>
                </View>;
              })}
            </ScrollView>
          </View>}
        </View>
        <View style={styles.footer}>
          {confirm ? <>
            <Button source={ui.cancel} style={{ flexGrow: 0.74 }} disabled={busy} onPress={goBack}>취소</Button>
            <Button source={ui.buy} disabledSource={ui.disabled} light disabled={disabled} onPress={buy}>{adPrice === undefined ? '해금하기' : '광고 할인 · 해금하기'}</Button>
          </> : screen ? <Button source={ui.apply} light onPress={goBack}>레시피 목록으로 돌아가기</Button>
            : <Button source={ui.apply} light onPress={goBack}>닫기</Button>}
        </View>
      </View>
    </SafeAreaView>
    {checkout.prompt}
  </Modal>;
}

// A shift keeps running under this notice.
export function RecipeToast({ ids }: { ids: readonly RecipeId[] }) {
  const identity = ids.join(',');
  const [dismissed, setDismissed] = useState('');
  useEffect(() => {
    if (!identity) return;
    const timer = setTimeout(() => setDismissed(identity), 3000);
    return () => clearTimeout(timer);
  }, [identity]);
  if (!identity || dismissed === identity) return null;
  return <View pointerEvents="none" accessibilityLiveRegion="polite" style={styles.toast}>
    <Frame source={art.paper} />
    <Image source={art.open_book} style={styles.toastBook} resizeMode="contain" accessible={false} />
    <View style={styles.grow}>
      <Text style={styles.toastTitle}>새 레시피를 발견했어요!</Text>
      <Text style={styles.toastText}>{ids.map(id => recipes[id].name).join(' · ')}</Text>
    </View>
  </View>;
}

const ink = '#55301D';
const green = '#487338';
const red = '#AD3827';
const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  grow: { flex: 1, minWidth: 0, minHeight: 0 },
  overlay: { flex: 1, backgroundColor: 'rgba(24,12,8,0.54)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  window: { width: '100%', maxWidth: 744, height: '100%', maxHeight: 366, paddingHorizontal: 14 },
  header: { height: 54, alignItems: 'center', justifyContent: 'center' },
  title: { color: ink, fontFamily: 'RecipeBold', fontSize: 18 },
  close: { position: 'absolute', right: 2, top: 8, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  closeFace: { left: 4, top: 4, right: 4, bottom: 4 },
  buttonFace: { top: 3, bottom: 3 },
  page: { flex: 1, minHeight: 0, paddingHorizontal: 15, paddingVertical: 10 },
  footer: { height: 60, paddingTop: 5, paddingHorizontal: 5, flexDirection: 'row', gap: 10 },
  button: { flexGrow: 1, flexShrink: 1, flexBasis: 0, height: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  buttonText: { fontFamily: 'RecipeBold', color: ink, fontSize: 14 },
  light: { color: '#FFF4DF' },
  dim: { opacity: 0.7 },
  list: { flex: 1, gap: 3 },
  tabs: { flexDirection: 'row', gap: 5 },
  rows: { gap: 3 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 16 },
  cardInfo: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center', gap: 6 },
  food: { width: 44, height: 39 },
  name: { color: ink, fontFamily: 'RecipeBold', fontSize: 15 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  caption: { color: '#8C6040', fontFamily: 'RecipeRegular', fontSize: 12, lineHeight: 14 },
  progressCaption: { fontSize: 11, lineHeight: 12 },
  progress: { height: 4, maxWidth: 200, marginTop: 1 },
  badge: { height: 24, justifyContent: 'center', alignItems: 'center' },
  status: { color: ink, fontFamily: 'RecipeBold', fontSize: 12 },
  detail: { flexGrow: 1, minHeight: 168, flexDirection: 'row', gap: 9 },
  hero: { flex: 0.68, paddingVertical: 13, paddingHorizontal: 9, gap: 3, alignItems: 'stretch' },
  ribbon: { width: '98%', maxWidth: 210, height: 43, paddingHorizontal: 30, paddingBottom: 7, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  heroCaption: { textAlign: 'center' },
  heroName: { color: ink, fontFamily: 'RecipeBold', fontSize: 15 },
  sparkles: { position: 'absolute', width: 29, height: 25, left: '18%' },
  green: { color: green },
  red: { color: red },
  info: { flex: 1, paddingHorizontal: 17, paddingVertical: 12, gap: 2 },
  section: { width: 156, height: 28, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 4 },
  label: { color: ink, fontSize: 13, fontFamily: 'RecipeBold' },
  metric: { flex: 1, minHeight: 25, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11, gap: 5 },
  amount: { flex: 1, textAlign: 'right', fontFamily: 'RecipeBold', fontSize: 15 },
  note: { flexGrow: 1, minHeight: 32, flexDirection: 'row', gap: 5, alignItems: 'center', paddingHorizontal: 11 },
  toast: { position: 'absolute', top: 0, left: 6, right: 6, minHeight: 58, zIndex: 20,
    flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 10 },
  toastBook: { width: 52, height: 42 },
  toastTitle: { color: ink, fontSize: 14, fontWeight: '800' },
  toastText: { color: '#B53323', fontSize: 12, fontWeight: '700' },
});
