import { ActivityIndicator, View } from 'react-native';

export function ScreenLoading() {
  return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: '#161422' }}>
    <ActivityIndicator accessibilityLabel="화면 준비 중" color="#ffc169" />
  </View>;
}
