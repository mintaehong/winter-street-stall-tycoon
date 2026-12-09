import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useGame } from '../stores/game';

export function useShiftClock() {
  const running = useGame(state => state.shift !== null && !state.paused && !state.busy);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let active = AppState.currentState === 'active' || AppState.currentState === null;
    const subscription = AppState.addEventListener('change', state => {
      active = state === 'active';
      last = performance.now();
    });
    const timer = setInterval(() => {
      const now = performance.now();
      if (active) useGame.getState().step(now - last);
      last = now;
    }, 100);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [running]);
}
