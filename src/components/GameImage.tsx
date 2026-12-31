import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { Image as NativeImage, ImageBackground as NativeBackground, Platform, StyleSheet, View,
  type ImageProps, type ImageBackgroundProps } from 'react-native';
import { ScreenLoading } from './ScreenLoading';

// A cached file can still take several frames to decode at each native view's size.
// Count mounted views, including separate slices of the same frame.
const PendingImages = createContext<Set<object> | null>(null);

export function useScreenReady() {
  return useContext(PendingImages) === null;
}

export function ImageScreen({ children, layoutReady = true }: { children: ReactNode; layoutReady?: boolean }) {
  const [pending] = useState(() => new Set<object>());
  const [shown, show] = useState(Platform.OS === 'web');
  useLayoutEffect(() => {
    if (shown || !layoutReady) return;
    let frame = requestAnimationFrame(check);
    function check() {
      if (pending.size === 0) show(true);
      else frame = requestAnimationFrame(check);
    }
    // A missing callback (e.g. a zero-sized view) must not trap the player.
    const timeout = setTimeout(() => show(true), 2500);
    return () => { cancelAnimationFrame(frame); clearTimeout(timeout); };
  }, [layoutReady, pending, shown]);

  if (Platform.OS === 'web') return <>{children}</>;
  return <PendingImages.Provider value={shown ? null : pending}>
    <View style={{ flex: 1 }} pointerEvents={shown ? 'auto' : 'none'}
      accessibilityElementsHidden={!shown} importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}>
      {children}
    </View>
    {!shown && <View style={StyleSheet.absoluteFill}><ScreenLoading /></View>}
  </PendingImages.Provider>;
}

function useImageLoad({ source, onLoadEnd }: Pick<ImageProps, 'source' | 'onLoadEnd'>) {
  const pending = useContext(PendingImages);
  const [token] = useState(() => ({}));
  useLayoutEffect(() => {
    if (!pending || source == null) return;
    pending.add(token);
    return () => { pending.delete(token); };
  }, [pending, source, token]);
  return pending ? () => {
    pending.delete(token);
    onLoadEnd?.();
  } : onLoadEnd;
}

// Web uses defaultSource until the first effect, even for browser-cached images.
export function Image(props: ImageProps) {
  return <NativeImage fadeDuration={0} defaultSource={Platform.OS === 'web' ? props.source : undefined}
    {...props} onLoadEnd={useImageLoad(props)} />;
}

export function ImageBackground(props: ImageBackgroundProps) {
  return <NativeBackground fadeDuration={0} defaultSource={Platform.OS === 'web' ? props.source : undefined}
    {...props} onLoadEnd={useImageLoad(props)} />;
}
