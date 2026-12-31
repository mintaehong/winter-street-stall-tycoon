import { SettlementGrowth } from '../src/features/StatGrowth';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Book } from '../src/features/Report';
import { BackHandler } from 'react-native';
import { useEffect, useState } from 'react';
import { Button, Note, Screen } from '../src/components/ui';
import { Prep } from '../src/features/Prep';
import { Service } from '../src/features/Service';
import { ImageScreen, useScreenReady } from '../src/components/GameImage';
import { ScreenLoading } from '../src/components/ScreenLoading';
import { useArtwork, preloadArtwork } from '../src/hooks/useArtwork';
import { prepImages, serviceImages } from '../src/components/screenArtwork';
import { Settlement, settlementImages } from '../src/features/Settlement';
import { FoodUnlockNotice } from '../src/features/FoodUnlockNotice';
import { TitleAwards } from '../src/features/TitleAwards';
import { useShiftClock } from '../src/hooks/useShiftClock';
import { useGame } from '../src/stores/game';

export default function Game() {
  const inPrep = useGame(state => !state.shift && state.save?.phase === 'prep');
  return <><GameContent />{!inPrep && <FoodUnlockNotice />}</>;
}

function ShiftClock() {
  useShiftClock(useScreenReady());
  return null;
}

function GameContent() {
  const router = useRouter();
  const change = useGame(s=>s.changes[0]);
  const params = useLocalSearchParams<{ result?: string }>();
  const [page, setPage] = useState<{ day: number; view: 'daily' | 'annual' | 'final' }>();
  const { save, shift, error, loaded, nextSeason, next, busy } = useGame();
  const images = shift ? serviceImages : save?.phase === 'prep' ? prepImages : settlementImages;
  const artReady = useArtwork(images);
  useEffect(() => {
    if (artReady && save) void preloadArtwork(images === settlementImages ? prepImages : settlementImages);
  }, [artReady, images, !!save]);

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

  if (!artReady) return <ScreenLoading />;
  if (shift) return <ImageScreen key="service"><ShiftClock /><Screen play>
    <Service save={save} shift={shift} />
    {error && <Note error>{error}</Note>}
  </Screen></ImageScreen>;

  const lastResult = save.history.at(-1);
  const result = lastResult?.day === save.day ? lastResult : undefined;
  if (save.phase === 'prep') return <><ImageScreen key="prep"><Prep save={save} onTitle={() => router.dismissTo('/')} /></ImageScreen><TitleAwards /></>;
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
  const title = () => router.dismissTo('/');
  const label = !boundary ? '다음 날 준비' : bankrupt ? '폐업 결과 및 회차 최종 정산' : '연말 정산';
  const proceed = () => boundary ? show(bankrupt ? 'final' : 'annual') : void next();
  if (!result) return <Screen>
    <Note>하루 정산 데이터 없음</Note>
    {error && <Note error>{error}</Note>}
    <Button secondary onPress={title}>타이틀</Button>
    <Button disabled={busy} onPress={proceed}>{label}</Button>
  </Screen>;
  return <>
    <ImageScreen key="settlement"><Settlement result={result} save={save} title={title} proceed={proceed} label={label} busy={busy} error={error} /></ImageScreen>
    {change ? <SettlementGrowth key={change.stat} change={change} /> : <TitleAwards />}
  </>;
}
