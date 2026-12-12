import { useRef, useState, type ComponentRef } from 'react';
import { useAssets } from 'expo-asset';
import { useFonts } from 'expo-font';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { recipeUI } from '../components/recipeUI';
import { titleArt, titleStatusArt } from '../components/titleArt';
import { titleCodexArt as art } from '../components/titleCodexArt';
import { hiddenTitles, normalTitles, plannedTitles, titles, titleTargets, type TitleId } from '../config/progression';
import { careerState } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Save, TitleCollection } from '../types/game';

const fonts = {
  CollectionBold: require('../../assets/pocha/ui003/fonts/NanumSquareRoundB.ttf'),
  CollectionRegular: require('../../assets/pocha/ui003/fonts/NanumSquareRoundR.ttf'),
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

function TitleIcon({ id, secret, equipped, large }: { id: TitleId; secret: boolean; equipped?: boolean; large?: boolean }) {
  return <View style={[styles.icon, large && styles.detailIcon]} accessible={false}>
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
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const layout = useRef({ viewport: 0, content: 0 });
  const equippedId = save?.equippedTitle;
  const definition = titles[selected];
  const obtained = owned[selected];
  const secret = definition.hidden && !obtained;
  const equipped = equippedId === selected;
  const planned = !obtained && plannedTitles.includes(selected);
  const canEquip = !busy && !!obtained && save?.phase === 'prep' && !shift;
  const action = shift ? '영업 중 장착 변경 불가' : planned ? '추후 업데이트 예정' : !obtained ? '미획득 칭호'
    : save?.phase !== 'prep' ? '영업 준비에서 장착 가능' : equipped ? '칭호 해제' : '칭호 장착';

  if ((!assets && !assetError) || (!fontReady && !fontError)) return null;
  return <Modal transparent statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
    <SafeAreaView style={styles.overlay}>
      <View style={styles.collection} accessibilityViewIsModal>
        <Frame source={recipeUI.wood_back} />
        <View style={styles.header}>
          <Frame source={art.header} />
          <Text style={styles.roofTitle}>사장님 칭호</Text>
          <Text accessibilityRole="header" style={styles.heading}>칭호 도감</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={close} style={styles.close}>
            <Frame source={art.close} /><Text style={styles.closeText}>×</Text>
          </Pressable>
        </View>
        <View style={styles.summary}>
          <View style={styles.count}>
            <Frame source={art.count} />
            <Text style={styles.countText}>일반 {collectionCount(normalTitles, owned)} · 히든 {collectionCount(hiddenTitles, owned)}</Text>
            <Text style={styles.availableCount}>현재 획득 가능 · 일반 {collectionCount(normalTitles, owned, true)} · 히든 {collectionCount(hiddenTitles, owned, true)}</Text>
          </View>
          <View style={styles.current}>
            <Frame source={art.equipped_bar} />
            <Image source={art.crown} style={styles.crown} resizeMode="contain" accessible={false} />
            <Text style={styles.text}>현재 장착 칭호</Text>
            <Text numberOfLines={1} style={[styles.text, styles.currentName]}>{equippedId ? titles[equippedId].name : '없음'}</Text>
          </View>
        </View>
        <ScrollView ref={scroll} style={styles.scroll} contentContainerStyle={styles.list}
          onLayout={event => { layout.current.viewport = event.nativeEvent.layout.height; }}
          onContentSizeChange={(_, height) => { layout.current.content = height; }}>
          <View style={styles.grid}>
            {codexOrder.map(id => {
              const locked = titles[id].hidden && !owned[id];
              const active = selected === id;
              return <Pressable key={id} testID={'title-' + id} accessibilityRole="button"
                accessibilityLabel={locked ? '미획득 히든 칭호' : titles[id].name} accessibilityState={{ selected: active }}
                onPress={() => {
                  setSelected(id);
                  if (layout.current.content > layout.current.viewport + 12) scroll.current?.scrollToEnd();
                }}
                style={({ pressed }) => [styles.cell, pressed && styles.pressed]}>
                <Frame source={art.tile} />
                {active && <View pointerEvents="none" style={styles.selection} />}
                <TitleIcon id={id} secret={locked} equipped={equippedId === id} />
                <Text numberOfLines={1} style={styles.cellName}>{locked ? '???' : titles[id].name}</Text>
              </Pressable>;
            })}
          </View>
          <View style={styles.detail} testID="title-codex-detail">
            <Frame source={art.detail} />
            <View style={styles.row}>
              <TitleIcon id={selected} secret={secret} large />
              <View style={styles.grow}>
                <Text numberOfLines={2} style={styles.detailName}>{secret ? '???' : definition.name}</Text>
                <Text style={styles.muted}>{selected === 'firstSale' ? '기본 칭호' : definition.hidden ? '히든 칭호' : '일반 칭호'} · {obtained ? '획득' : '미획득'}</Text>
                <Text style={styles.muted}>장착 효과: {secret ? '???' : definition.passive}</Text>
              </View>
            </View>
            {secret && 'hint' in definition ? <Text style={styles.text}>{definition.hint}</Text> : <>
              <Text style={styles.text}>획득 조건 {definition.condition}</Text>
              {obtained ? <View style={styles.row}>
                <Image source={art.calendar} style={styles.calendar} resizeMode="contain" accessible={false} />
                <Text style={[styles.muted, styles.grow]}>최초 획득 {date.format(new Date(obtained.date))} · {obtained.year}년차 겨울 {obtained.day}일</Text>
              </View> : null}
              {!definition.hidden && <Text style={styles.muted}>진행도 {normalProgress(selected, save, !!obtained)}</Text>}
            </>}
            {planned && <Text style={styles.muted}>추후 업데이트 예정</Text>}
            {error && <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <View style={styles.footerWood}><Frame source={art.footer} /></View>
          <Pressable accessibilityRole="button" disabled={!canEquip} onPress={() => void equip(equipped ? undefined : selected)}
            style={({ pressed }) => [styles.action, !canEquip && styles.disabled, pressed && styles.pressed]}>
            <Frame source={art.action} />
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
  collection: { flex: 1, width: '100%', maxWidth: 390, maxHeight: 784, backgroundColor: '#945f39', borderRadius: 13 },
  fill: { width: '100%', height: '100%' },
  header: { height: 132, alignItems: 'center', flexShrink: 0 },
  roofTitle: { position: 'absolute', top: 33, color: '#fff2d5', fontFamily: 'CollectionBold', fontSize: 23 },
  heading: { position: 'absolute', top: 85, color: ink, fontFamily: 'CollectionBold', fontSize: 17 },
  close: { position: 'absolute', right: 1, top: 12, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: '#fff2d5', fontFamily: 'CollectionBold', fontSize: 25 },
  summary: { marginHorizontal: 10, marginTop: -7 },
  count: { height: 30, justifyContent: 'center', alignItems: 'center' },
  countText: { color: '#fff2d5', fontFamily: 'CollectionBold', fontSize: 13 },
  availableCount: { color: '#f7d6ad', fontFamily: 'CollectionRegular', fontSize: 10 },
  current: { minHeight: 49, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingTop: 3 },
  crown: { width: 27, height: 25 },
  currentName: { flex: 1, textAlign: 'center', marginLeft: 5, paddingLeft: 5 },
  scroll: { flex: 1, marginHorizontal: 10, minHeight: 0 },
  list: { paddingTop: 4, paddingBottom: 3, gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '2%', rowGap: 4 },
  cell: { position: 'relative', width: '32%', height: 75, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  selection: { ...StyleSheet.absoluteFill, borderWidth: 2, borderColor: '#efb44c', borderRadius: 10 },
  cellName: { color: ink, fontFamily: 'CollectionBold', fontSize: 11, maxWidth: '100%' },
  icon: { width: 52, height: 52 },
  detailIcon: { width: 72, height: 72 },
  iconFrame: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  marker: { position: 'absolute', right: -10, top: 1, width: 28, height: 14 },
  detail: { minHeight: 174, paddingVertical: 9, paddingHorizontal: 13, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  grow: { flex: 1, minWidth: 0 },
  detailName: { color: ink, fontFamily: 'CollectionBold', fontSize: 19 },
  text: { color: ink, fontFamily: 'CollectionBold', fontSize: 13 },
  muted: { color: '#80583b', fontFamily: 'CollectionRegular', fontSize: 12, marginTop: 3 },
  calendar: { width: 18, height: 18 },
  footer: { marginHorizontal: 10, paddingTop: 3, paddingBottom: 18 },
  footerWood: { position: 'absolute', bottom: 0, height: 30, left: -10, right: -10 },
  action: { minHeight: 48, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  actionText: { color: '#fff2d5', fontFamily: 'CollectionBold', fontSize: 17 },
  pressed: { opacity: 0.88 },
  disabled: { opacity: 0.62 },
  error: { color: '#9e331a', fontSize: 12 },
});
