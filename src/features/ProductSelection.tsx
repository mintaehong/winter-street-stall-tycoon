import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { landscapeArt as art } from '../components/landscapeArt';
import { flowerGrill, grill } from '../config/equipment';
import { foodIds, foods, type FoodId } from '../config/foods';
import { canSelectFood, isFoodUnlocked, type FoodProgress } from '../engine/foods';
import { basicRecipes, recipes } from '../config/progression';

const foodArt: Record<FoodId, number> = {
  fish: art.product_bungeoppang, takoyaki: art.product_takoyaki, gukhwappang: art.product_gukhwappang,
  eomuk: art.product_eomuk, hotteok: art.product_hotteok, roastedSweetPotato: art.product_roasted_sweet_potato,
};
function details(id: FoodId) {
  return [
    ['기본 조리기구', foods[id].name + ' 틀 1대'],
    ['기본 메뉴', basicRecipes(id).map(id => recipes[id].short).join(', ')],
    ['동시 제조', (id === 'fish' ? grill.slots : flowerGrill.slots) + '개'],
  ];
}

type Props = {
  selected?: FoodId;
  progress?: FoodProgress;
  busy: boolean;
  error: string | null;
  onBack: () => void;
  onSelect: (id: FoodId) => void;
  onStart: () => void;
};

function Frame({ source }: { source: number }) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image source={source} resizeMode="stretch" style={s.fill} />
  </View>;
}

export function ProductSelection({ selected, progress, busy, error, onBack, onSelect, onStart }: Props) {
  const screen = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const margin = Math.max(inset.left, inset.right, screen.width >= 800 ? 26 : 12);
  const width = Math.min(792, screen.width - 2 * margin);
  const height = Math.min(390, screen.height - inset.top - inset.bottom);
  const compact = width < 710 || height < 355;
  const gap = compact ? 6 : 8;
  const side = Math.max(202, Math.round(width * 0.395));
  const grid = width - side - 13;
  const tiny = grid < 295;
  const disabled = busy || !selected || !canSelectFood(selected, progress);
  const label = selected ? foods[selected].name + ' 장사 시작하기' : '상품을 선택해 주세요';

  function card(id: FoodId) {
    const food = foods[id];
    const available = canSelectFood(id, progress);
    const unlocked = isFoodUnlocked(id, progress);
    const checked = available && selected === id;
    const status = unlocked ? '해금 · 개발 예정' : '미해금';
    return <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: checked }}
      accessibilityLabel={[food.name, !available && status, !unlocked && food.unlock?.description].filter(Boolean).join(' · ')}
      disabled={!available || busy} onPress={() => onSelect(id)} style={s.card}>
      {({ pressed }) => <>
        <Frame source={!available ? art.product_card_unavailable : pressed ? art.product_card_pressed :
          checked ? art.product_card_selected : art.product_card_default} />
        <Image source={foodArt[id]} resizeMode="contain"
          style={{ flex: 1, height: 0, width: '100%', marginTop: !available ? 18 : 9 }} />
        <View style={[s.center, { height: compact ? 24 : 26 }]}>
          <Frame source={art.product_name_plate} />
          <Text style={[s.bold, { fontSize: compact ? 13 : 17 }]}>{food.name}</Text>
        </View>
        {!unlocked && <Text numberOfLines={2} adjustsFontSizeToFit style={[s.body, { textAlign: 'center', fontSize: 10 }]}>
          {food.unlock?.description}
        </Text>}
        {!available && <View style={[s.center, s.tag, { width: unlocked ? 86 : 56 }]}>
          <Frame source={art.product_unavailable_tag} />
          <Text style={[s.white, { fontSize: compact ? 10 : 11 }]}>{status}</Text>
        </View>}
        {checked && <Image source={art.product_selected} style={s.check} />}
      </>}
    </Pressable>;
  }

  return <View style={[s.center, { flex: 1, paddingTop: inset.top, paddingBottom: inset.bottom }]}>
    <Image source={art.setup_background} style={[s.fill, { position: 'absolute', top: 0, left: 0 }]} />
    <View style={{ width, height, paddingBottom: compact ? 12 : 17 }}>
      <View style={[s.row, { height: compact ? 54 : 59, justifyContent: 'center' }]}>
        <Pressable accessibilityRole="button" disabled={busy} onPress={onBack}
          style={({ pressed }) => [s.center, { position: 'absolute', left: 0, height: 44, width: compact ? 48 : 70, opacity: pressed ? 0.8 : 1 }]}>
          <Frame source={art.product_back_button} />
          <Text style={[s.white, { fontSize: compact ? 12 : 15 }]}>뒤로</Text>
        </Pressable>
        <View style={[s.center, { width: compact ? 210 : 278, height: compact ? 45 : 52 }]}>
          <Frame source={art.product_header} />
          <Text style={[s.white, { fontSize: compact ? 16 : 21, marginBottom: 6 }]}>주력 상품 선택</Text>
        </View>
      </View>
      <View style={{ flex: 1, flexDirection: 'row', gap: 13 }}>
        <ScrollView horizontal scrollEnabled={tiny} style={{ width: grid, marginBottom: compact ? 2 : 10 }}
          contentContainerStyle={{ width: Math.max(295, grid), flexDirection: 'column', gap }}>
          {[0, 3].map(start => <View key={start} style={{ flex: 1, flexDirection: 'row', gap }}>
            {foodIds.slice(start, start + 3).map(card)}
          </View>)}
        </ScrollView>
        <View style={{ width: side, gap: compact ? 7 : 20 }}>
          <View style={{ flex: 1, paddingHorizontal: compact ? 22 : 26, paddingTop: 12, paddingBottom: compact ? 28 : 33 }}>
            <Frame source={art.product_detail_frame} />
            {!selected ? <View style={[s.center, { flex: 1, gap: 10 }]}>
              <Text style={[s.bold, { fontSize: compact ? 13 : 19 }]}>주력 상품을 선택해 주세요</Text>
              <Text style={[s.body, { fontSize: compact ? 11 : 14 }]}>해금된 음식을 선택할 수 있어요.</Text>
            </View> : <>
              <View style={[s.row, { flex: 1, gap: 5 }]}>
                <Image source={foodArt[selected]} resizeMode="contain" style={{ width: '42%', height: '100%' }} />
                <View style={{ flex: 1, gap: 5 }}>
                  <Text style={[s.bold, { fontSize: compact ? 17 : 23 }]}>{foods[selected].name}</Text>
                  <Text style={[s.body, { fontSize: compact ? 11 : 14 }]}>
                    {compact ? '겨울 골목의 따뜻한 대표 간식!' : '겨울 골목의 대표 간식!\n노릇한 빵과 달콤한 속.'}
                  </Text>
                </View>
              </View>
              {details(selected).map(([title, value]) => <View key={title} style={[s.row, s.detail, { height: compact ? 26 : 32 }]}>
                <Text style={[s.bold, { fontSize: compact ? 11 : 14 }]}>{title}</Text>
                <Text style={[s.bold, { fontSize: compact ? 11 : 14 }]}>{value}</Text>
              </View>)}
            </>}
            {error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
          </View>
          <Pressable accessibilityRole="button" disabled={disabled} onPress={onStart}
            style={[s.center, { height: compact ? 44 : 48 }]}>
            {({ pressed }) => <>
              <Frame source={disabled ? art.product_start_button_disabled :
                pressed ? art.product_start_button_pressed : art.product_start_button} />
              <Text style={[s.white, { fontSize: compact ? 14 : 20 }]}>{label}</Text>
            </>}
          </Pressable>
        </View>
      </View>
    </View>
  </View>;
}

const s = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  bold: { fontFamily: 'MarketBold', color: '#482412' },
  body: { fontFamily: 'MarketRegular', color: '#482412' },
  white: { fontFamily: 'MarketBold', color: '#fff7e5' },
  card: { flex: 1, paddingHorizontal: 7, paddingBottom: 8 },
  tag: { position: 'absolute', top: 4, right: 5, height: 24 },
  check: { position: 'absolute', top: 5, right: 5, width: 27, height: 27 },
  detail: { justifyContent: 'space-between', borderTopWidth: 1, borderColor: '#c59562' },
  error: { fontFamily: 'MarketBold', fontSize: 11, color: '#981e0c', textAlign: 'center' },
});
