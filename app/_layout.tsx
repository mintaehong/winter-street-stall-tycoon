import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useGame } from '../src/stores/game';

export default function Layout() {
  const [loaded, error] = useFonts({
    MarketBold: require('../assets/pocha/common/fonts/NanumSquareRoundB.ttf'),
    MarketRegular: require('../assets/pocha/common/fonts/NanumSquareRoundR.ttf'),
  });
  useEffect(() => { void useGame.getState().load(); }, []);
  if (!loaded && !error) return null;
  return <>
    <StatusBar hidden />
    <Stack screenOptions={{ orientation: 'landscape', headerShown: false, contentStyle: { backgroundColor: '#161422' } }}>
      <Stack.Screen name="game" options={{ gestureEnabled: false }} />
    </Stack>
  </>;
}
