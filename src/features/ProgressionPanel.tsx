import { TitleLaurel } from '../components/TitleLaurel';
import { useState } from 'react';
import { useAssets } from 'expo-asset';
import { useFonts } from 'expo-font';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { recipeUI } from '../components/recipeUI';
import { titleArt, titleStatusArt } from '../components/titleArt';
import { titleCodexArt as art } from '../components/titleCodexArt';
import { hiddenTitles, normalTitles, plannedTitles, titles, titleTargets, type TitleId } from '../config/progression';
import { careerState } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Save, TitleCollection } from '../types/game';

const fonts = {
  CollectionBold: require('../../assets/pocha/common/fonts/NanumSquareRoundB.ttf'),
  CollectionRegular: require('../../assets/pocha/common/fonts/NanumSquareRoundR.ttf'),
};
const artwork = Object.values(art);
const date = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'medium' });
const codexOrder: readonly TitleId[] = ['firstSale', ...normalTitles, ...hiddenTitles];
const collectionCount = (ids: readonly TitleId[], owned: TitleCollection, availableOnly = false) => {
  const counted = availableOnly ? ids.filter(id => !plannedTitles.includes(id)) : ids;
  return counted.filter(id => owned[id]).length + ' / ' + counted.length;
};

function normalProgress(id: TitleId, save: Save | null, obtained: boolean) {
  const career = save ? careerState(save) : undefined;
  switch (id) {
    case 'firstSale': return (obtained || (save?.totalSold ?? 0) >= 1 ? 1 : 0) + ' / 1개';
    case 'goldenHands': return obtained ? '제조 실력 10 / 10'
      : '초기 제조 실력 ' + (career?.initialStats.cooking ?? '—') + ' / 1 · 현재 ' + (save?.currentStats.cooking ?? '—') + ' / 10';
    case 'noSleep': return (obtained ? titleTargets.longDays : Math.min(career?.maxDays ?? 0, titleTargets.longDays)) + ' / ' + titleTargets.longDays + '일';
    case 'angel': return (obtained ? titleTargets.returnFreeMeals : 0) + ' / ' + titleTargets.returnFreeMeals + '회';
    case 'marketing': return obtained ? 'SNS 대유행 달성' : '초기 외모 ' + (career?.initialStats.looks ?? '—') + ' / 10 · SNS 대유행 미달성';
    default: return '';
  }
}

function Frame({ source }: { source: ImageSourcePropType }) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image source={source} resizeMode="stretch" fadeDuration={0} accessible={false} style={styles.fill} />
  </View>;
}

function TitleIcon({ id, secret, equipped, large, compact }: { id: TitleId; secret: boolean; equipped?: boolean; large?: boolean; compact?: boolean }) {
  return <View style={[styles.icon, compact && { width: 32, height: 32 }, large && styles.detailIcon]} accessible={false}>
    <Image source={secret ? titleStatusArt.locked : titleArt[id]} resizeMode="contain" fadeDuration={0} style={styles.fill} />
    {equipped && !secret && <>
      <Image source={titleStatusArt.frame} resizeMode="contain" fadeDuration={0} style={styles.iconFrame} />
      <Image source={titleStatusArt.marker} resizeMode="contain" fadeDuration={0} style={styles.marker} />
    </>}
  </View>;
}

export function TitleCollectionPanel({ close }: { close: () => void }) {
  const { titles: owned, save, shift, equip, busy, error } = useGame();
  const [assets, assetError] = useAssets(artwork);
  const [fontReady, fontError] = useFonts(fonts);
  const [selected, setSelected] = useState<TitleId>(() => save?.equippedTitle ?? codexOrder.find(id => owned[id]) ?? 'firstSale');
  const equippedId = save?.equippedTitle;
  const definition = titles[selected];
  const obtained = owned[selected];
  const secret = definition.hidden && !obtained;
  const equipped = equippedId === selected;
  const planned = !obtained && plannedTitles.includes(selected);
  const { height, width } = useWindowDimensions();
  const small = height < 360 || width < 680;
  const editable = save?.phase === 'prep' && !shift;
  const status = (id: TitleId) => {
    if (equippedId === id) return '장착 중';
    if (owned[id]) return editable ? '장착 가능' : '보유';
    if (titles[id].hidden) return '미획득';
    return plannedTitles.includes(id) ? '업데이트 예정' : '조건 미달성';
  };
  const canEquip = !busy && !!obtained && editable;
  const action = shift ? '영업 중 장착 변경 불가' : planned ? '추후 업데이트 예정' : !obtained ? '미획득 칭호'
    : save?.phase !== 'prep' ? '영업 준비에서 장착 가능' : equipped ? '칭호 해제' : '칭호 장착';

  if ((!assets && !assetError) || (!fontReady && !fontError)) return null;
  return <Modal supportedOrientations={['landscape-left', 'landscape-right']} transparent statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
    <SafeAreaView style={styles.overlay}>
      <View style={styles.collection} accessibilityViewIsModal>
        <View style={styles.wood}><Frame source={recipeUI.wood_back} /></View>
        <View style={[styles.header, small && { height: 44 }]}>
          <View style={[styles.titleBoard, small && { width: 260 }]}>
            <Frame source={art.header} />
            <TitleLaurel source={art.laurel} size={small ? 28 : 34} />
            <Text accessibilityRole="header" style={[styles.heading, small && { fontSize: 18 }]}>칭호 도감</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={close} style={styles.close}>
            <Frame source={art.close} />
          </Pressable>
        </View>
        <View style={styles.columns}>
          <View style={styles.current}>
            {/* The source has a fragment of an unrelated label above the snowy edge. */}
            <View pointerEvents="none" style={styles.barCrop}>
              <Image source={art.equipped_bar} resizeMode="stretch" style={styles.barArt} />
            </View>
            <View style={styles.currentLabel}>
              <Text style={[styles.text, small && { fontSize: 11 }]}>현재 장착 칭호</Text>
            </View>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.text, styles.currentName, small && { fontSize: 11 }]}>
              {equippedId ? titles[equippedId].name : '없음'}
            </Text>
          </View>
          <View style={styles.count}>
            <Frame source={art.count} />
            <Text style={styles.countText}>일반 {collectionCount(normalTitles, owned)} · 히든 {collectionCount(hiddenTitles, owned)}</Text>
            <Text style={styles.availableCount}>현재 획득 가능 · 일반 {collectionCount(normalTitles, owned, true)} · 히든 {collectionCount(hiddenTitles, owned, true)}</Text>
          </View>
        </View>
        <View style={[styles.columns, styles.body]}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
          <View style={styles.grid}>
            {codexOrder.map(id => {
              const locked = titles[id].hidden && !owned[id];
              const active = selected === id;
              return <Pressable key={id} testID={'title-' + id} accessibilityRole="button"
                accessibilityLabel={(locked ? '히든 칭호' : titles[id].name) + ', ' + status(id)} accessibilityState={{ selected: active }}
                onPress={() => {
                  setSelected(id);
                }}
                style={({ pressed }) => [styles.cell, small && { height: 70 }, pressed && styles.pressed]}>
                <Frame source={art.tile} />
                {active && <View pointerEvents="none" style={styles.selection} />}
                <View style={!owned[id] && !locked && styles.dim}>
                  <TitleIcon id={id} secret={locked} compact={small} equipped={equippedId === id} />
                </View>
                <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.cellName, small && { fontSize: 10 }]}>{locked ? '???' : titles[id].name}</Text>
                <View style={[styles.badge, owned[id] && styles.owned, equippedId === id && styles.equipped]}>
                  <Text style={styles.badgeText}>{status(id)}</Text>
                </View>
              </Pressable>;
            })}
          </View>
        </ScrollView>
        <ScrollView key={selected} style={styles.scroll} contentContainerStyle={styles.detailList}>
          <View style={styles.detail} testID="title-codex-detail">
            <Frame source={art.detail} />
            <View style={styles.row}>
              <TitleIcon id={selected} secret={secret} large />
              <View style={styles.grow}>
                <Text numberOfLines={2} style={styles.detailName}>{secret ? '???' : definition.name}</Text>
                <Text style={styles.muted}>{selected === 'firstSale' ? '기본 칭호' : definition.hidden ? '히든 칭호' : '일반 칭호'} · {status(selected)}</Text>
                <Text style={styles.muted}>장착 효과: {secret ? '???' : definition.passive}</Text>
              </View>
            </View>
            <View style={styles.divider} />
            {secret && 'hint' in definition ? <Text style={styles.text}>{definition.hint}</Text> : <>
              <Text style={styles.text}>획득 조건 {definition.condition}</Text>
              {obtained ? <View style={styles.row}>
                <Image source={art.calendar} style={styles.calendar} resizeMode="contain" accessible={false} />
                <Text style={[styles.muted, styles.grow]}>최초 획득 {date.format(new Date(obtained.date))} · {obtained.year}년차 겨울 {obtained.day}일</Text>
              </View> : null}
              {!definition.hidden && <Text style={styles.muted}>진행도 {normalProgress(selected, save, !!obtained)}</Text>}
            </>}
            {planned && !secret && <Text style={styles.muted}>추후 업데이트 예정</Text>}
            {error && <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
          </View>
        </ScrollView>
        </View>
        <View style={styles.footer}>
          <Pressable accessibilityRole="button" disabled={!canEquip} onPress={() => void equip(equipped ? undefined : selected)}
            style={({ pressed }) => [styles.action, !canEquip && styles.disabled, pressed && styles.pressed]}>
            <Frame source={canEquip ? art.action : art.count} />
            <Text style={styles.actionText}>{action}</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  </Modal>;
}

const ink = '#57301e';
const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 4, backgroundColor: '#1b13129e' },
  collection: { flex: 1, width: '100%', maxWidth: 940, maxHeight: 580 },
  wood: { ...StyleSheet.absoluteFill, top: 22, borderWidth: 3, borderColor: '#61300e', borderRadius: 19, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  header: { height: 50, alignItems: 'center' },
  titleBoard: { flexDirection: 'row', gap: 6, width: 308, height: '100%', alignItems: 'center', justifyContent: 'center' },
  heading: { color: '#210e03', fontFamily: 'CollectionBold', fontSize: 22 },
  close: { position: 'absolute', right: 8, top: 0, width: 44, height: 44 },
  columns: { flexDirection: 'row', marginHorizontal: 13, gap: 10, marginTop: 4 },
  body: { flex: 1, minHeight: 0 },
  count: { flex: 1, height: 41, justifyContent: 'center', alignItems: 'center' },
  countText: { color: '#fff2d5', fontFamily: 'CollectionBold', fontSize: 13 },
  availableCount: { color: '#f7d6ad', fontFamily: 'CollectionRegular', fontSize: 10 },
  current: { flex: 1, height: 41, flexDirection: 'row', alignItems: 'center' },
  barCrop: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  barArt: { position: 'absolute', width: '100%', height: '118%', bottom: 0 },
  currentLabel: { width: '52%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingLeft: '10%' },
  currentName: { flex: 1, textAlign: 'center', marginHorizontal: 6 },
  scroll: { flex: 1, minWidth: 0 },
  list: { paddingBottom: 3 },
  detailList: { flexGrow: 1 },
  divider: { height: 1, backgroundColor: '#c78f54', marginVertical: 3 },
  dim: { opacity: 0.53 },
  badge: { borderRadius: 9, backgroundColor: '#78533d', paddingHorizontal: 6, paddingVertical: 2 },
  owned: { backgroundColor: '#337123' },
  equipped: { backgroundColor: '#a8470e' },
  badgeText: { color: '#fff8db', fontFamily: 'CollectionBold', fontSize: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '2%', rowGap: 4 },
  cell: { position: 'relative', width: '32%', height: 91, gap: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  selection: { ...StyleSheet.absoluteFill, borderWidth: 3, borderColor: '#ffb400', borderRadius: 10 },
  cellName: { color: ink, fontFamily: 'CollectionBold', fontSize: 11, maxWidth: '100%' },
  icon: { width: 39, height: 39 },
  detailIcon: { width: 72, height: 72 },
  iconFrame: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  marker: { position: 'absolute', right: -10, top: 1, width: 28, height: 14 },
  detail: { flexGrow: 1, paddingVertical: 12, paddingHorizontal: 13, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  grow: { flex: 1, minWidth: 0 },
  detailName: { color: ink, fontFamily: 'CollectionBold', fontSize: 19 },
  text: { color: ink, fontFamily: 'CollectionBold', fontSize: 13 },
  muted: { color: '#80583b', fontFamily: 'CollectionRegular', fontSize: 12, marginTop: 3 },
  calendar: { width: 18, height: 18 },
  footer: { alignItems: 'center', paddingTop: 3, paddingBottom: 7 },
  action: { width: '60%', maxWidth: 380, height: 44, justifyContent: 'center', alignItems: 'center' },
  actionText: { color: '#fff2d5', fontFamily: 'CollectionBold', fontSize: 17 },
  pressed: { opacity: 0.88 },
  disabled: { opacity: 0.9 },
  error: { color: '#9e331a', fontSize: 12 },
});
