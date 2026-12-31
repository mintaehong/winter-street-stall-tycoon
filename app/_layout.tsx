import { titleImages } from '../src/components/screenArtwork';
import { ScreenLoading } from '../src/components/ScreenLoading';
import { useArtwork } from '../src/hooks/useArtwork';
import { Text } from 'react-native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useGame } from '../src/stores/game';

export default function Layout() {
  const artReady = useArtwork(titleImages);
  const testing = useGame(state => state.testing);
  const [loaded, error] = useFonts({
    ItemExtraBold: require('../assets/pocha/common/fonts/NanumSquareRoundEB.ttf'),
    MarketBold: require('../assets/pocha/common/fonts/NanumSquareRoundB.ttf'),
    MarketRegular: require('../assets/pocha/common/fonts/NanumSquareRoundR.ttf'),
  });
  useEffect(() => { void useGame.getState().load(); }, []);
  if (!artReady || (!loaded && !error)) return <ScreenLoading />;
  return <>
    <StatusBar hidden />
    {__DEV__ && testing && <Text style={{ backgroundColor: '#862e18', color: 'white', textAlign: 'center' }}>검수 전용 · 앱 재시작 시 실제 회차 복귀</Text>}
    <Stack screenOptions={{ orientation: 'landscape', headerShown: false, contentStyle: { backgroundColor: '#161422' } }}>
      <Stack.Screen name="game" options={{ gestureEnabled: false }} />
    </Stack>
  </>;
}
