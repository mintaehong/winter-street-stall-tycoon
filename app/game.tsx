import { useRouter } from 'expo-router';
import { balance } from '../src/config/balance';
import { titles } from '../src/config/progression';
import { completedDays, winterDate } from '../src/engine/calendar';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { useEffect } from 'react';
import { Button, colors, Heading, Note, Row, Scene, Screen, won } from '../src/components/ui';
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

  const lastResult = save.history.at(-1);
  const result = lastResult?.day === save.day ? lastResult : undefined;
  if (save.phase === 'prep') return <><Prep save={save} onTitle={() => router.dismissTo('/')} /><TitleAwards /></>;
  const bankrupt = save.endReason === 'bankrupt';
  const summary = <View style={styles.sign}>
    <Text style={styles.day}>{winterDate(save.day)}</Text>
    <Text numberOfLines={1} style={styles.name}>{save.character.shop}</Text>
    <Text style={styles.cash}>{won(save.cash)}</Text>
  </View>;
  return <Screen>
    <Scene>{summary}</Scene>
    <Row>
      <Button secondary onPress={() => router.dismissTo('/')}>타이틀</Button>
      {bankrupt && <Button onPress={() => router.push('/create')}>새로운 게임</Button>}
    </Row>
    {error && <Note error>{error}</Note>}
    {save.phase === 'runComplete' && <>
      <Heading>{bankrupt ? '포장마차의 불이 꺼졌습니다.' : balance.run.years + '년간의 겨울 장사를 마쳤습니다!'}</Heading>
      {bankrupt && <Note>{winterDate(save.bankruptcyDay ?? save.day)} 폐업 · 오늘의 필수 지출을 모두 납부하지 못했습니다.</Note>}
      <Note>생존 영업일 {save.survivedDays ?? completedDays(save)}일 · 완료 영업일 {completedDays(save)}일</Note>
      <Note>최종 보유 자금 {won(save.cash)}</Note>
      <Note>누적 매출 {won(save.totalRevenue)} · 누적 판매 {save.totalSold}개</Note>
      <Note>이번 회차 획득 칭호 · {save.runTitles?.map(id => titles[id].name).join(' · ') || '없음'}</Note>
    </>}
    {result && <Settlement result={result} save={save} />}
    <TitleAwards />
  </Screen>;
}

const styles = StyleSheet.create({
  sign: { backgroundColor: '#211829ee', borderRadius: 5, alignSelf: 'flex-start', maxWidth: '100%', paddingVertical: 5, paddingHorizontal: 10 },
  day: { color: colors.muted, fontWeight: '700', fontSize: 12 },
  name: { color: colors.cream, fontWeight: '900', fontSize: 19 },
  cash: { color: colors.gold, fontWeight: '900', fontSize: 17, fontVariant: ['tabular-nums'] },
});
