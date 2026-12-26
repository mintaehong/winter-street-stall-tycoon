import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, colors } from '../components/ui';
import { foods } from '../config/foods';
import { useGame } from '../stores/game';

export function FoodUnlockNotice() {
  const pending = useGame(state => state.save?.foodProgress?.pending);
  const busy = useGame(state => state.busy);
  const dismiss = useGame(state => state.dismissFoodUnlocks);
  const { top } = useSafeAreaInsets();
  if (!pending?.length) return null;

  return <View style={{ position: 'absolute', top: top + 6, alignSelf: 'center', maxWidth: '85%',
    backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderRadius: 7,
    paddingHorizontal: 10, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
    <Text accessibilityLiveRegion="polite" style={{ color: colors.cream, flexShrink: 1 }}>
      {pending.map(id => foods[id].name).join(', ')} 해금
    </Text>
    <Button compact secondary disabled={busy} onPress={() => void dismiss()}>확인</Button>
  </View>;
}
