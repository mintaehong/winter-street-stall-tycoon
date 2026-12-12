import { useRouter } from 'expo-router';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { useEffect } from 'react';
import { Button, colors, Note, Row, Scene, Screen, won } from '../src/components/ui';
import { Prep } from '../src/features/Prep';
import { Service } from '../src/features/Service';
import { Settlement } from '../src/features/Settlement';
import { TitleAwards } from '../src/features/TitleAwards';
import { useShiftClock } from '../src/hooks/useShiftClock';
import { useGame } from '../src/stores/game';

export default function Game() {
  const router = useRouter();
  const { save, shift, error, loaded } = useGame();
  useShiftClock();
  useEffect(() => {
    if (!shift) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => back.remove();
  }, [!!shift]);
  if (!save) return <Screen>
    <Note>{loaded ? '저장된 가게가 없습니다.' : '가게를 불러오는 중입니다.'}</Note>
    {error && <Note error>{error}</Note>}
    <Button secondary onPress={() => router.dismissTo('/')}>타이틀</Button>
  </Screen>;

  if (shift) return <Screen play>
    <Service save={save} shift={shift} />
    {error && <Note error>{error}</Note>}
  </Screen>;

  const result = save.phase === 'settlement' ? save.history.at(-1) : undefined;
  if (!result) return <><Prep save={save} onTitle={() => router.dismissTo('/')} /><TitleAwards /></>;
  const summary = <View style={styles.sign}>
    <Text style={styles.day}>겨울 {save.day}일</Text>
    <Text numberOfLines={1} style={styles.name}>{save.character.shop}</Text>
    <Text style={styles.cash}>{won(save.cash)}</Text>
  </View>;
  return <Screen>
    <Scene>{summary}</Scene>
    <Row>
      <Button secondary onPress={() => router.dismissTo('/')}>타이틀</Button>
    </Row>
    {error && <Note error>{error}</Note>}
    <Settlement result={result} />
    <TitleAwards />
  </Screen>;
}

const styles = StyleSheet.create({
  sign: { backgroundColor: '#211829ee', borderRadius: 5, alignSelf: 'flex-start', maxWidth: '100%', paddingVertical: 5, paddingHorizontal: 10 },
  day: { color: colors.muted, fontWeight: '700', fontSize: 12 },
  name: { color: colors.cream, fontWeight: '900', fontSize: 19 },
  cash: { color: colors.gold, fontWeight: '900', fontSize: 17, fontVariant: ['tabular-nums'] },
});
