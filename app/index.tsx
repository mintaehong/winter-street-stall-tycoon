import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, colors, Note, Row, Scene, Screen } from '../src/components/ui';
import { useGame } from '../src/stores/game';
import { TitleCollectionPanel } from '../src/features/ProgressionPanel';

export default function Title() {
  const router = useRouter();
  const { loaded, busy, save, error, load } = useGame();
  const [panel, setPanel] = useState<'settings' | 'collection' | 'confirm' | null>(null);

  return <Screen>
    <Scene tall>
      <View style={title.banner}>
        <Text style={title.caption}>겨울 골목 · V0.1</Text>
        <Text accessibilityRole="header" style={title.name}>겨울 살아남기{'\n'}타이쿤</Text>
      </View>
    </Scene>
    <Button disabled={!loaded || busy} onPress={() => save ? setPanel('confirm') : router.push('/create')}>새로운 게임</Button>
    <Button secondary disabled={!save || busy} onPress={() => router.push('/game')}>이어하기{save ? ' · 겨울 ' + save.day + '일' : ''}</Button>
    <Row>
      <Button secondary onPress={() => setPanel(panel === 'collection' ? null : 'collection')}>칭호 도감</Button>
      <Button secondary onPress={() => setPanel(panel === 'settings' ? null : 'settings')}>설정</Button>
    </Row>
    {panel === 'collection' && <TitleCollectionPanel close={() => setPanel(null)} />}
    {panel === 'settings' && <Note>저장 방식 · 기기 저장{ '\n' }마감과 영업 준비 변경은 자동으로 저장됩니다. 영업 도중 앱을 종료하면 개점 준비부터 이어집니다.</Note>}
    {panel === 'confirm' && <>
      <Note>새 가게 개설을 완료하면 기존 저장을 덮어씁니다.</Note>
      <Row>
        <Button onPress={() => { setPanel(null); router.push('/create'); }}>새 가게 만들기</Button>
        <Button secondary onPress={() => setPanel(null)}>취소</Button>
      </Row>
    </>}
    {error && <Note error>{error}</Note>}
    {error && !loaded && <Button secondary disabled={busy} onPress={() => void load()}>다시 불러오기</Button>}
  </Screen>;
}

const title = StyleSheet.create({
  banner: { backgroundColor: '#211829ee', paddingHorizontal: 12, paddingVertical: 8, alignSelf: 'flex-start' },
  caption: { color: colors.gold, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  name: { color: colors.cream, fontSize: 32, lineHeight: 37, fontWeight: '900' },
});
