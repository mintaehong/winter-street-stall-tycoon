import { useLocalSearchParams, useRouter } from 'expo-router';
import { Book } from '../src/features/Report';
import { winterDate } from '../src/engine/calendar';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { useEffect, useState } from 'react';
import { Button, colors, Note, Row, Scene, Split, Screen, won } from '../src/components/ui';
import { Prep } from '../src/features/Prep';
import { Service } from '../src/features/Service';
import { Settlement } from '../src/features/Settlement';
import { TitleAwards } from '../src/features/TitleAwards';
import { useShiftClock } from '../src/hooks/useShiftClock';
import { useGame } from '../src/stores/game';

export default function Game() {
  const router = useRouter();
  const params = useLocalSearchParams<{ result?: string }>();
  const [page, setPage] = useState<{ day: number; view: 'daily' | 'annual' | 'final' }>();
  const { save, shift, error, loaded, nextSeason, next, busy } = useGame();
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
  const ended = save.phase === 'runComplete';
  const boundary = ended || save.phase === 'yearComplete';
  const view = boundary && page?.day === save.day ? page.view : ended && params.result === 'final' ? 'final' : 'daily';
  const show = (view: 'daily' | 'annual' | 'final') => setPage({ day: save.day, view });
  if (view !== 'daily') return <Book key={view} save={save} mode={view} busy={busy} error={error}
    back={() => show('daily')} title={() => router.dismissTo('/')}
    proceed={() => {
      if (view === 'final') router.dismissTo('/?confirm=new');
      else if (ended) show('final');
      else void nextSeason();
    }} />;
  const summary = <View style={styles.sign}>
    <Text style={styles.day}>{winterDate(save.day)}</Text>
    <Text style={styles.name}>{save.character.shop}</Text>
    <Text style={styles.cash}>{won(save.cash)}</Text>
  </View>;
  return <Split ratio={0.77} left={<>
    <Scene>{summary}</Scene>
    <Row>
      <Button secondary onPress={() => router.dismissTo('/')}>타이틀</Button>
    </Row>
    {error && <Note error>{error}</Note>}
    {result && <Note>매출 {won(result.revenue)} · 순이익 {won(result.profit)}</Note>}
    {save.phase === 'settlement' && <Button disabled={busy} onPress={() => void next()}>다음 날 준비</Button>}
      {boundary && <Button onPress={() => show(bankrupt ? 'final' : 'annual')}>
        {bankrupt ? '폐업 결과 및 회차 최종 정산' : '연말 정산'}
      </Button>}
  </>}>
      {result ? <Settlement result={result} save={save} /> : <Note>하루 정산 데이터 없음</Note>}
    <TitleAwards />
  </Split>;
}

const styles = StyleSheet.create({
  sign: { backgroundColor: '#211829ee', borderRadius: 5, alignSelf: 'flex-start', maxWidth: '100%', paddingVertical: 5, paddingHorizontal: 10 },
  day: { color: colors.muted, fontWeight: '700', fontSize: 12 },
  name: { color: colors.cream, fontWeight: '900', fontSize: 19 },
  cash: { color: colors.gold, fontWeight: '900', fontSize: 17, fontVariant: ['tabular-nums'] },
});
