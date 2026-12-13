import { landscapeArt as art } from '../src/components/landscapeArt';
import { winterDate } from '../src/engine/calendar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View, ImageBackground, Pressable, useWindowDimensions } from 'react-native';
import { Button, Note, Row } from '../src/components/ui';
import { useGame } from '../src/stores/game';
import { TitleCollectionPanel } from '../src/features/ProgressionPanel';

import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

export default function Title() {
  const router = useRouter();
  const { loaded, busy, save, error, load } = useGame();
  const [panel, setPanel] = useState<'settings' | 'collection' | 'confirm' | null>(null);

  const { confirm } = useLocalSearchParams<{ confirm?: string }>();
  useEffect(() => {
    if (confirm === 'new' && save?.phase === 'runComplete') {
      setPanel('confirm');
      router.setParams({ confirm: '' });
    }
  }, [confirm, save?.phase, router]);

  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const w = Math.min(width - inset.left - inset.right, (height - inset.top - inset.bottom) * 844 / 390);
  const resume = (save?.phase === 'runComplete' ? '결과 확인' : '이어하기') + (save ? ' · ' + winterDate(save.day) : '');
  const scale = w / 844;
  function control(label: string, source: number, press: () => void, disabled = false, small = false) {
    const light = source === art.menu_primary || disabled;
    return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
      accessibilityState={{ disabled }} onPress={press}
      style={({ pressed }) => [title.key, { height: Math.max(44, (small ? 48 : 52) * scale) },
        small && { flex: 1 }, pressed && title.pressed]}>
      <Image style={title.frame} source={source} resizeMode="stretch" />
      <Text adjustsFontSizeToFit numberOfLines={2} style={{ fontFamily: 'MarketBold', color: light ? '#fff0d0' : '#4c271a',
        fontSize: Math.max(14, (small ? 17 : save && label === resume ? 16 : 22) * scale), textAlign: 'center' }}>
        {label.replace(' · ', '\n')}
      </Text>
    </Pressable>;
  }
  return <ImageBackground imageStyle={{ width: '100%', height: '100%' }} source={art.title_alley} style={{ flex: 1 }}>
    <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ width: w, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingLeft: 50 * scale, paddingRight: 74 * scale }}>
      <View accessibilityRole="header" accessible accessibilityLabel="겨울 살아남기 타이쿤"
        style={{ width: 350 * scale, height: 154 * scale, justifyContent: 'center', alignItems: 'center', marginBottom: 30 * scale }}>
        <Image source={art.title_logo} style={title.frame} resizeMode="stretch" />
        <Image source={art.title_accent} style={{ position: 'absolute', right: -10, top: -6, width: 28 * scale, height: 28 * scale }} />
        <Text style={[title.logo, { fontSize: 37 * scale }]}>겨울 살아남기</Text>
        <Text style={[title.logo, { fontSize: 48 * scale, color: '#ffd064' }]}>타이쿤</Text>
      </View>
      <View style={{ width: 250 * scale, gap: 7 * scale }}>
        {control('새로운 게임', art.menu_primary, () => save ? setPanel('confirm') : router.push('/create'), !loaded || busy)}
        {control(resume, save ? art.menu_secondary : art.menu_disabled, () => router.push(save?.phase === 'runComplete' ? '/game?result=final' : '/game'), !save || busy)}
        <View style={{ flexDirection: 'row', gap: 8 * scale }}>
          {control('칭호 도감', art.menu_small, () => setPanel('collection'), false, true)}
          {control('설정', art.menu_small, () => setPanel('settings'), false, true)}
        </View>
      </View>
    </View>
    {(panel === 'settings' || panel === 'confirm' || error) && <View style={title.overlay}><View style={title.dialog}>
    {panel === 'settings' && <Button secondary onPress={() => setPanel(null)}>닫기</Button>}

    {panel === 'settings' && <Note>저장 방식 · 기기 저장{ '\n' }영업 중 자동 저장이 켜져 있습니다. 이어서 시작하면 일시 정지된 상태로 복구됩니다.</Note>}
    {panel === 'confirm' && <>
      <Note>새 가게 개설을 완료하면 기존 저장을 덮어씁니다.</Note>
      <Row>
        <Button onPress={() => { setPanel(null); router.push('/create'); }}>새 가게 만들기</Button>
        <Button secondary onPress={() => setPanel(null)}>취소</Button>
      </Row>
    </>}
    {error && <Note error>{error}</Note>}
    {error && !loaded && <Button secondary disabled={busy} onPress={() => void load()}>다시 불러오기</Button>}
    </View></View>}
    {panel === 'collection' && <TitleCollectionPanel close={() => setPanel(null)} />}
    </SafeAreaView>
  </ImageBackground>;
}

const title = StyleSheet.create({
  key: { justifyContent: 'center', paddingHorizontal: 5 },
  frame: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  logo: { fontFamily: 'MarketBold', color: '#fff0d0', textShadowColor: '#4a1909', textShadowOffset: { width: 1, height: 3 }, textShadowRadius: 3 },
  pressed: { backgroundColor: '#fff2af77', transform: [{ scale: 0.97 }] },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1c0d1baa' },
  dialog: { backgroundColor: '#47221c', padding: 18, gap: 12, borderRadius: 14, maxWidth: 420, borderWidth: 2, borderColor: '#dfa15d' },
});
