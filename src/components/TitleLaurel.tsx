import { Image } from './GameImage';
import { StyleSheet, View } from 'react-native';

export function TitleLaurel({ size, source }: { size: number; source: number }) {
  return <View accessible={false} style={{ width: size, height: size }}>
    <View style={styles.center} />
    <Image source={source} accessible={false} fadeDuration={0}
      resizeMode="contain" style={{ width: size, height: size }} />
  </View>;
}

const styles = StyleSheet.create({
  // The opening sits slightly above the ribbon on the 288px canvas.
  center: { position: 'absolute', left: '17%', top: '15%', width: '66%', height: '66%',
    borderRadius: 100, backgroundColor: '#fff' },
});
