import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { useGame } from '../stores/game';

export function useShiftClock(screenReady: boolean) {
  const running = useGame(state => screenReady && state.shift !== null && !state.paused && !state.busy &&
    !state.save?.foodProgress?.pending.length && !state.save?.recipes?.pending?.length);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') useGame.getState().suspend();
    });
    const webDocument = Platform.OS === 'web' && typeof document !== 'undefined' ? document : undefined;
    const suspend = () => useGame.getState().suspend();
    const visibility = () => { if (webDocument?.hidden) suspend(); };
    webDocument?.addEventListener('visibilitychange', visibility);
    webDocument?.defaultView?.addEventListener('pagehide', suspend);
    visibility();
    return () => {
      subscription.remove();
      webDocument?.removeEventListener('visibilitychange', visibility);
      webDocument?.defaultView?.removeEventListener('pagehide', suspend);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      if ((AppState.currentState === 'active' || AppState.currentState === null) &&
          (Platform.OS !== 'web' || !document.hidden)) useGame.getState().step(now - last);
      last = now;
    }, 100);
    return () => clearInterval(timer);
  }, [running]);
}
