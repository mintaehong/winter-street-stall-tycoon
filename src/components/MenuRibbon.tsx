import type { ReactNode } from 'react';
import { Image } from './GameImage';
import { StyleSheet, Text, View } from 'react-native';
import { landscapeArt } from './landscapeArt';

export function MenuRibbon({ title, height, children }: {
  title: string; height: number; children: ReactNode;
}) {
  return <View style={[styles.ribbon, { height, width: height * 5.45 }]}>
    <Image accessible={false} source={landscapeArt.menu_ribbon} fadeDuration={0}
      resizeMode="stretch" style={styles.background} />
    {children}
    <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit
      style={[styles.title, { fontSize: height * 0.41 }]}>{title}</Text>
  </View>;
}

const styles = StyleSheet.create({
  ribbon: { alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  background: { position: 'absolute', width: '100%', height: '100%' },
  title: { fontFamily: 'MarketBold', color: '#fff1c6', includeFontPadding: false, maxWidth: '59%',
    textShadowColor: '#8c1b0d', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
});
