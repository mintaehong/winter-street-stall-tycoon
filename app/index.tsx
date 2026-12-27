import { Settings } from '../src/features/Settings';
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
  const scale = Math.min((width - inset.left - inset.right) / 844, (height - inset.top - inset.bottom) / 390);
  const resume = save?.phase === 'runComplete' ? '결과 확인' : '이어하기';
  const menuWidth = Math.max(200, 308 * scale);
  const largeHeight = Math.max(44, 64 * scale);
  const smallHeight = Math.max(44, 56 * scale);
  const menuHeight = 2 * largeHeight + smallHeight + 14 * scale;

  function control(label: string, source: number, icon: number, press: () => void, disabled = false) {
    const small = source === art.title_button_small;
    const light = source === art.title_button_primary || source === art.title_button_disabled;
    const iconSize = Math.max(20, (small ? 27 : 31) * scale);
    return <Pressable accessibilityRole="button"
      accessibilityLabel={save && label === resume ? label + ' · ' + winterDate(save.day) : label}
      disabled={disabled} accessibilityState={{ disabled }} onPress={press}
      style={({ pressed }) => [title.key, {
        height: small ? smallHeight : largeHeight,
        gap: 7 * scale,
        flex: small ? 1 : undefined,
      }, pressed && title.pressed]}>
      <Image style={title.frame} source={source} resizeMode="stretch" />
      <Image source={icon} style={{ width: iconSize, height: iconSize }} resizeMode="contain" />
      <Text adjustsFontSizeToFit numberOfLines={1} style={[title.label, {
        fontSize: Math.max(13, (small ? 18 : 23) * scale),
        color: light ? '#fff7e6' : '#482014',
      }, light && title.shadow]}>{label}</Text>
    </Pressable>;
  }

  return <ImageBackground source={art.title_background} resizeMode="cover" style={{ flex: 1 }} imageStyle={title.frame}>
    <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ width: 844 * scale, height: 390 * scale }}>
      <Image accessible accessibilityRole="header" accessibilityLabel="모락모락 길거리 장사 타이쿤"
        source={art.title_logo} resizeMode="contain"
        style={{ position: 'absolute', left: 99 * scale, width: 366 * scale, height: 160 * scale }} />
      <View style={{ position: 'absolute', right: 44 * scale, width: menuWidth,
        top: 185 * scale - menuHeight / 2 }}>
        {control('새로운 게임', art.title_button_primary, art.icon_play,
          () => save ? setPanel('confirm') : router.push('/create'), !loaded || busy)}
        <View style={{ marginTop: 8 * scale }}>
          {control(resume, save ? art.title_button_secondary : art.title_button_disabled, art.icon_continue,
            () => router.push(save?.phase === 'runComplete' ? '/game?result=final' : '/game'), !save || busy)}
        </View>
        <View style={{ flexDirection: 'row', marginTop: 6 * scale, gap: 8 * scale }}>
          {control('칭호 도감', art.title_button_small, art.icon_title_collection, () => setPanel('collection'))}
          {control('설정', art.title_button_small, art.icon_settings, () => setPanel('settings'))}
        </View>
      </View>
    </View>
    {panel === 'settings' && <Settings save={save} close={() => setPanel(null)} />}
    {(panel === 'confirm' || error) && <View style={title.overlay}><View style={title.dialog}>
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
  key: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  frame: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  label: { fontFamily: 'MarketBold', textAlign: 'center', flexShrink: 1, includeFontPadding: false },
  shadow: { textShadowColor: '#602110', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1c0d1baa' },
  dialog: { backgroundColor: '#47221c', padding: 18, gap: 12, borderRadius: 14, maxWidth: 420, borderWidth: 2, borderColor: '#dfa15d' },
});
