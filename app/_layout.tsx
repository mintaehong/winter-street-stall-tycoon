import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useGame } from '../src/stores/game';

export default function Layout() {
  useEffect(() => { void useGame.getState().load(); }, []);
  return <>
    <StatusBar hidden />
    <Stack screenOptions={{ orientation: 'landscape', headerShown: false, contentStyle: { backgroundColor: '#161422' } }}>
      <Stack.Screen name="game" options={{ gestureEnabled: false }} />
    </Stack>
  </>;
}
