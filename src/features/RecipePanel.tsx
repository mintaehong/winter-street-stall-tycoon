import { useEffect, useState, type ReactNode } from 'react';
import { Asset, useAssets } from 'expo-asset';
import { useFonts } from 'expo-font';
import { AccessibilityInfo, Animated, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View,
  type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { won } from '../components/ui';
import { recipeArt, recipeCutAssets } from '../components/recipeArt';
import { recipeUI as art } from '../components/recipeUI';
import { recipeIds, recipes, type RecipeId } from '../config/progression';
import { masteryProgress, recipeState, sellingLimit } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';

const bean = require('../../assets/pocha/preparation/popups/food_red_bean.png');
const custard = require('../../assets/pocha/preparation/popups/food_custard.png');
const image = (id: RecipeId) => id === 'beans' ? bean : id === 'cream' ? custard : recipeArt(id)?.cut;
const fonts = {
  RecipeRegular: require('../../assets/pocha/common/fonts/NanumSquareRoundR.ttf'),
  RecipeBold: require('../../assets/pocha/common/fonts/NanumSquareRoundB.ttf'),
};
const artwork = [...Object.values(art), ...recipeCutAssets, bean, custard];
export const preloadRecipePanel = () => Asset.loadAsync(artwork);
const filters = ['전체', '보유', '구매형', '미해금'] as const;
const unlockLabels = { basic: '기본 제공', purchase: '구매 해금', mastery: '숙련도 해금', event: '이벤트 해금' };
type Screen = { type: 'detail' | 'confirm' | 'acquired'; id: RecipeId } | null;

function Frame({ source, style }: { source: ImageSourcePropType; style?: StyleProp<ViewStyle> }) {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
    <Image source={source} resizeMode="stretch" fadeDuration={0} accessible={false} style={styles.fill} />
  </View>;
}

function ArtButton({ children, onPress, primary, disabled, label, style, selected }:
  { children: string; onPress: () => void; primary?: boolean; disabled?: boolean; label?: string;
    style?: StyleProp<ViewStyle>; selected?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label ?? children}
    accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, style, (disabled || pressed) && styles.dim]}>
    <Frame source={primary ? art.button_primary : selected ? art.badge_yellow : art.button_secondary} style={styles.buttonArt} />
    <Text numberOfLines={1} style={[styles.buttonText, primary && styles.light]}>{children}</Text>
  </Pressable>;
}

function Shell({ title, children, footer, close, list }:
  { title: string; children: ReactNode; footer: ReactNode; close: () => void; list?: boolean }) {
  return <View style={[styles.window, !list && styles.shortWindow]} accessibilityViewIsModal>
    <Frame source={art.wood_back} style={styles.wood} />
    <Frame source={art.rail} style={styles.left} />
    <Frame source={art.rail} style={styles.right} />
    <View style={styles.header}>
      <Frame source={art.header} style={styles.headerArt} />
      <Image source={art.closed_book} resizeMode="contain" style={styles.headerIcon} accessible={false} />
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={close} style={styles.close}>
        <Frame source={art.close} style={styles.buttonArt} />
        <Text style={[styles.title, styles.light]}>×</Text>
      </Pressable>
    </View>
    <View style={styles.body}>
      <Frame source={art.page_texture} />
      {children}
    </View>
    <View style={styles.footer}>
      <Frame source={art.bottom} />
      {footer}
    </View>
  </View>;
}

function Metric({ label, value, warning }: { label: string; value: string; warning?: boolean }) {
  return <View style={styles.between}>
    <Text style={styles.muted}>{label}</Text><Text style={[styles.amount, warning && styles.red]}>{value}</Text>
  </View>;
}

function Award({ id }: { id: RecipeId }) {
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    let mounted = true;
    let entrance: Animated.CompositeAnimation | undefined;
    void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (!mounted || reduced) return;
      scale.setValue(0.94);
      entrance = Animated.timing(scale, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web' });
      entrance.start();
    });
    return () => { mounted = false; entrance?.stop(); };
  }, [scale]);
  return <Animated.View style={[styles.award, { transform: [{ scale }] }]}>
    <Image source={art.gold_glow} style={styles.glow} resizeMode="contain" accessible={false} />
    <Image source={art.open_book} style={styles.book} resizeMode="contain" accessible={false} />
    <Image source={image(id)} style={styles.awardFood} resizeMode="contain" accessible={false} />
    <Image source={art.sparkles} style={styles.sparkles} resizeMode="contain" accessible={false} />
    <View style={styles.ribbon}><Frame source={art.ribbon_red} /><Text style={[styles.buttonText, styles.light]}>신규 레시피 획득!</Text></View>
    <View style={styles.nameRibbon}><Frame source={art.ribbon_cream} /><Text style={styles.amount}>{recipes[id].name}</Text></View>
    <Text style={styles.description}>영업 준비에서 판매 메뉴에 추가할 수 있어요.</Text>
  </Animated.View>;
}

export function RecipePanel({ save, close }: { save: Save; close: () => void }) {
  const { busy, unlockRecipe, menu, error } = useGame();
  const [assets, artError] = useAssets(artwork);
  const [loaded, fontError] = useFonts(fonts);
  const state = recipeState(save);
  const [screen, setScreen] = useState<Screen>(null);
  const [filter, setFilter] = useState<typeof filters[number]>('전체');
  const [chosen, setChosen] = useState(state.active);
  const limit = sellingLimit();
  const changed = chosen.length !== state.active.length || chosen.some(id => !state.active.includes(id)) || !save.recipes?.menuConfigured;
  const goBack = () => { if (!busy) { if (screen) setScreen(null); else close(); } };
  const selected = screen ? recipes[screen.id] : null;
  const price = selected?.unlock.kind === 'purchase' ? selected.unlock.cost : 0;
  const visible = recipeIds.filter(id => {
    const owned = state.unlocked.includes(id);
    return filter === '전체' || (filter === '보유' && owned) || (filter === '미해금' && !owned) ||
      (filter === '구매형' && recipes[id].unlock.kind === 'purchase');
  });
  const apply = () => void menu(chosen);
  if ((!assets && !artError) || (!loaded && !fontError)) return null;

  return <Modal supportedOrientations={['landscape-left', 'landscape-right']} transparent statusBarTranslucent navigationBarTranslucent onRequestClose={goBack}>
    <SafeAreaView style={styles.overlay}>
      <View style={[styles.listPane, { maxWidth: 410 }]} pointerEvents={screen && screen.type !== 'detail' ? 'none' : 'auto'}>
        <Shell title="레시피 관리" list close={goBack} footer={
          <ArtButton primary disabled={busy || !changed || chosen.length === 0} onPress={apply}>판매 메뉴 적용</ArtButton>
        }>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.rows} keyboardShouldPersistTaps="handled">
          <View style={styles.summary}>
            <View style={styles.between}>
              <View style={styles.inline}><Image source={art.coin} style={styles.coin} /><Text style={styles.muted}>보유 자금</Text></View>
              <Text style={styles.amount}>{won(save.cash)}</Text>
            </View>
            <View style={styles.between}>
              <Text style={styles.normal}>레시피 {state.unlocked.length} / {recipeIds.length}종 해금</Text>
              <Text style={[styles.normal, styles.red]}>판매 메뉴 {chosen.length} / {limit}종</Text>
            </View>
          </View>
          <View style={styles.tabs}>
            {filters.map(value => <ArtButton key={value} selected={filter === value} onPress={() => setFilter(value)}>{value}</ArtButton>)}
          </View>
            {!visible.length && <Text style={styles.description}>해당하는 레시피가 없어요.</Text>}
            {visible.map(id => {
              const recipe = recipes[id];
              const rule = recipe.unlock;
              const owned = state.unlocked.includes(id);
              const included = chosen.includes(id);
              const active = state.active.includes(id);
              const enough = rule.kind === 'purchase' && save.cash >= rule.cost;
              const progress = rule.kind === 'mastery' ? Math.min(rule.count, masteryProgress(save, rule.metric)) : 0;
              const fraction = rule.kind !== 'mastery' ? 0 : Math.min(1, Math.max(progress / rule.count,
                'alternativeMade' in rule ? masteryProgress(save, 'made') / rule.alternativeMade : 0));
              const label = active ? '판매 중' : owned ? (included ? '추가 예정' : '해금 완료')
                : rule.kind === 'purchase' ? enough ? '구매 가능' : '자금 부족' : '잠금';
              const badge = owned ? art.badge_green : rule.kind === 'purchase'
                ? enough ? art.badge_yellow : art.badge_red : art.badge_neutral;
              return <View key={id} testID={'recipe-' + id} style={styles.card}>
                <Frame source={art.paper} />
                <Pressable accessibilityRole="button" accessibilityLabel={recipe.name + ' 상세'} style={styles.cardInfo}
                  onPress={() => setScreen({ type: 'detail', id })}>
                  <Image source={image(id)} resizeMode="contain" fadeDuration={0} style={styles.food} accessible={false} />
                  <View style={styles.grow}>
                    <Text numberOfLines={2} style={styles.name}>{recipe.name}</Text>
                    <View style={styles.inline}>
                      {!owned && <Image source={rule.kind === 'event' ? art.event_ticket : art.lock} style={styles.smallIcon} />}
                      <Text style={styles.muted}>{unlockLabels[rule.kind]}</Text>
                    </View>
                    {rule.kind === 'purchase' && !owned && <View style={styles.inline}>
                      <Image source={art.coin} style={styles.smallIcon} /><Text style={styles.normal}>{won(rule.cost)}</Text>
                    </View>}
                    {rule.kind === 'event' && !owned && <Text style={styles.small}>{rule.requirement}</Text>}
                    {rule.kind === 'mastery' && <><Text style={styles.small}>
                      {rule.metric === 'sold' ? '누적 판매' : '최고 품질 제조'} {progress} / {rule.count}개
                    </Text>{'alternativeMade' in rule && <Text style={styles.small}>
                      또는 정상 제조 {Math.min(rule.alternativeMade, masteryProgress(save, 'made'))} / {rule.alternativeMade}개
                    </Text>}<View style={styles.progress}><Frame source={art.progress_track} />
                      {fraction > 0 && <Frame source={art.progress_fill} style={{ width: fraction * 100 + '%' }} />}
                    </View></>}
                  </View>
                </Pressable>
                <View style={styles.cardControls}>
                  <View style={styles.badge}><Frame source={badge} /><Text style={styles.small}>{label}</Text></View>
                  {owned && <ArtButton disabled={busy || (!included && chosen.length >= limit)}
                    label={recipe.name + (included ? ' 판매 메뉴에서 빼기' : ' 판매 메뉴에 넣기')}
                    onPress={() => setChosen(previous => included ? previous.filter(item => item !== id) : [...previous, id])}>
                    {included ? '메뉴 빼기' : '메뉴 추가'}
                  </ArtButton>}
                  {!owned && rule.kind === 'purchase' && <ArtButton primary disabled={busy || !enough}
                    label="레시피 구매" onPress={() => setScreen({ type: 'confirm', id })}>해금하기</ArtButton>}
                </View>
              </View>;
            })}
          {chosen.length >= limit && <Text style={styles.listNote}>다른 레시피를 추가하려면 판매 메뉴에서 한 종을 빼 주세요.</Text>}
          {error && <Text style={styles.warning}>{error}</Text>}
          </ScrollView>
        </Shell>
      </View>
      {screen && selected && <Shell title={screen.type === 'acquired' ? '새로운 레시피' : screen.type === 'confirm' ? '레시피 해금 확인' : '레시피 상세'}
        close={goBack} footer={screen.type === 'acquired' ? <ArtButton primary onPress={goBack}>확인</ArtButton> : <>
          <ArtButton disabled={busy} onPress={goBack}>{screen.type === 'confirm' ? '취소' : '목록으로'}</ArtButton>
          {price > 0 && !state.unlocked.includes(screen.id) && <ArtButton primary disabled={busy || save.cash < price}
            label={screen.type === 'confirm' ? '해금 확정' : '레시피 구매'}
            onPress={() => {
              if (screen.type === 'detail') setScreen({ type: 'confirm', id: screen.id });
              else void unlockRecipe(screen.id).then(ok => { if (ok) setScreen({ type: 'acquired', id: screen.id }); });
            }}>해금하기</ArtButton>}
        </>}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.detail}>
          {screen.type === 'acquired' ? <Award id={screen.id} /> : <>
            <Image source={image(screen.id)} style={styles.hero} resizeMode="contain" accessible={false} />
            <Text style={styles.detailTitle}>{selected.name}</Text>
            <Text style={styles.description}>{unlockLabels[selected.unlock.kind]}
              {selected.unlock.kind === 'event' ? ' · ' + selected.unlock.requirement : ''}</Text>
            {'alternativeMade' in selected.unlock && <Text style={styles.description}>
              최고 품질 {selected.unlock.count}개 또는 정상 품질 이상 {selected.unlock.alternativeMade}개 누적 제조
            </Text>}
            <View style={styles.metrics}>
              <Frame source={art.value_tile} />
              {screen.type === 'confirm' ? <>
                <Metric label="해금 비용" value={won(price)} warning />
                <Metric label="보유 자금" value={won(save.cash)} />
                <Metric label="구매 후 잔액" value={won(save.cash - price)} warning={save.cash < price} />
              </> : <>
                <Metric label="개당 기준 원가" value={won(selected.cost)} />
                <Metric label="기본 판매가" value={won(selected.price)} />
                <Metric label="수요 지수" value={String(selected.demand)} />
              </>}
            </View>
            {screen.type === 'confirm' && <Text style={styles.description}>해금 후 판매 메뉴에 추가할 수 있어요.</Text>}
            {error && <Text style={styles.warning}>{error}</Text>}
          </>}
        </ScrollView>
      </Shell>}
    </SafeAreaView>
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

const ink = '#4D2919';
const styles = StyleSheet.create({
  overlay: { flexDirection: 'row', flex: 1, paddingHorizontal: 12, paddingVertical: 10, justifyContent: 'center', backgroundColor: '#180c0887' },
  listPane: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' },
  hidden: { display: 'none' },
  window: { flex: 1, width: '100%', maxWidth: 400, maxHeight: 756, alignSelf: 'center' },
  shortWindow: { height: '100%' },
  fill: { width: '100%', height: '100%' },
  wood: { top: 16 },
  left: { top: 19, width: 10, bottom: 9 },
  right: { top: 19, left: undefined, width: 10, bottom: 9 },
  header: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  headerArt: { left: 29, right: 37 },
  headerIcon: { position: 'absolute', left: 40, width: 40, height: 43 },
  title: { color: ink, fontFamily: 'RecipeBold', fontSize: 21, paddingLeft: 24, paddingRight: 8 },
  close: { width: 44, height: 44, position: 'absolute', right: 0, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minHeight: 0, marginHorizontal: 11, paddingHorizontal: 9, paddingTop: 5 },
  footer: { flexDirection: 'row', minHeight: 57, paddingHorizontal: 17, paddingVertical: 4, gap: 8 },
  button: { flex: 1, minWidth: 0, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  buttonArt: { top: 5, bottom: 5 },
  buttonText: { color: ink, fontFamily: 'RecipeBold', fontSize: 14, textAlign: 'center' },
  light: { color: '#fff5e4', paddingHorizontal: 0 },
  dim: { opacity: 0.5 },
  summary: { paddingHorizontal: 5, paddingVertical: 5, gap: 4 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 3 },
  inline: { flexDirection: 'row', gap: 3, alignItems: 'center' },
  coin: { width: 23, height: 23 },
  amount: { color: ink, fontFamily: 'RecipeBold', fontSize: 18 },
  normal: { color: ink, fontFamily: 'RecipeBold', fontSize: 13 },
  muted: { color: '#80583B', fontFamily: 'RecipeRegular', fontSize: 12 },
  red: { color: '#B53323' },
  tabs: { flexDirection: 'row', gap: 3, paddingHorizontal: 2 },
  scroll: { flex: 1, minHeight: 0 },
  rows: { gap: 5, paddingHorizontal: 4, paddingBottom: 4 },
  card: { flexDirection: 'row', alignItems: 'center', minHeight: 89, paddingHorizontal: 6, paddingVertical: 5, gap: 4 },
  cardInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 72, minWidth: 0, gap: 5 },
  grow: { flex: 1, minWidth: 0 },
  food: { width: 63, height: 63 },
  name: { color: ink, fontFamily: 'RecipeBold', fontSize: 14, marginBottom: 2 },
  small: { color: ink, fontFamily: 'RecipeRegular', fontSize: 11 },
  smallIcon: { width: 15, height: 15 },
  cardControls: { width: 81, alignSelf: 'stretch', alignItems: 'stretch', justifyContent: 'space-between' },
  badge: { height: 23, alignItems: 'center', justifyContent: 'center' },
  progress: { height: 5, marginTop: 3 },
  listNote: { color: '#80583B', fontFamily: 'RecipeRegular', fontSize: 10, textAlign: 'center', paddingVertical: 3 },
  warning: { color: '#B53323', padding: 4, textAlign: 'center' },
  detail: { flexGrow: 1, alignItems: 'center', padding: 12, gap: 8 },
  hero: { width: 125, height: 115 },
  detailTitle: { color: ink, fontFamily: 'RecipeBold', fontSize: 22 },
  description: { color: '#80583B', fontFamily: 'RecipeRegular', fontSize: 12, textAlign: 'center' },
  metrics: { alignSelf: 'stretch', padding: 11, gap: 9 },
  award: { width: '100%', alignItems: 'center', paddingTop: 196, gap: 7 },
  glow: { position: 'absolute', top: 0, width: 260, height: 210 },
  book: { position: 'absolute', top: 44, width: 245, height: 156 },
  sparkles: { position: 'absolute', top: 42, width: 270, height: 122 },
  awardFood: { position: 'absolute', top: 58, width: 130, height: 118 },
  ribbon: { position: 'absolute', top: 0, width: 235, height: 75, alignItems: 'center', justifyContent: 'center', paddingBottom: 13 },
  nameRibbon: { width: '88%', height: 55, alignItems: 'center', justifyContent: 'center', paddingBottom: 6 },
  toast: { position: 'absolute', top: 0, left: 6, right: 6, minHeight: 58, zIndex: 20,
    flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 10 },
  toastBook: { width: 52, height: 42 },
  toastTitle: { color: ink, fontSize: 14, fontWeight: '800' },
  toastText: { color: '#B53323', fontSize: 12, fontWeight: '700' },
});
