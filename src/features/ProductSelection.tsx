import { Image } from '../components/GameImage';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { landscapeArt as art } from '../components/landscapeArt';
import { won } from '../components/ui';
import { foodIds, foods, type FoodId } from '../config/foods';
import { canSelectFood, initialFoodProgress, isFoodUnlocked, startingBudget, type FoodProgress } from '../engine/foods';

const foodArt = {
  fish: art.product_bungeoppang, takoyaki: art.product_takoyaki, gukhwappang: art.product_gukhwappang,
  eomuk: art.product_eomuk, hotteok: art.product_hotteok, roastedSweetPotato: art.product_roasted_sweet_potato,
};
const conditionArt = {
  fish: art.icon_food_balance, takoyaki: art.icon_stat_manufacturing, gukhwappang: art.prep_icon_inventory,
  eomuk: art.prep_icon_visitors, hotteok: art.prep_icon_cash, roastedSweetPotato: art.prep_icon_calendar,
};
const profiles = {
  roastedSweetPotato: {
    type: '일괄 구이형', summary: '서랍마다 따로 구워요.',
    intro: '뜨끈한 군고구마!\n밤고구마와 호박고구마로 시작해요.',
    traits: ['서랍 4개에 3개씩 담을 수 있어요.', '굽기를 누르면 뒤집을 필요가 없어요.', '다 익으면 한 개씩 꺼내세요.'],
  },
  fish: {
    type: '균형형', summary: '운영이 안정적이에요.',
    intro: '겨울 길거리 장사의 대표 메뉴!\n누구나 좋아하는 국민 간식이에요.',
    traits: ['초반부터 안정적으로 수익을 낼 수 있어요.', '재료 수급이 쉽고, 운영 난이도가 낮아요.', '다양한 레시피로 확장이 가능해요.'],
  },
  gukhwappang: {
    type: '다량 제조형', summary: '한 번에 많이 구워요.',
    intro: '꽃 모양으로 구운 겨울 간식!\n팥과 슈크림을 골라 넣어요.',
    traits: ['한 틀에서 최대 10개를 구울 수 있어요.', '국화빵 전용 반죽을 사용해요.', '팥과 슈크림은 붕어빵과 함께 써요.'],
  },
};

type Props = {
  selected: FoodId;
  capital: number;
  progress?: FoodProgress;
  busy: boolean;
  error: string | null;
  onBack: () => void;
  onSelect: (id: FoodId) => void;
  onStart: () => void;
};

export function ProductSelection({ selected, capital, progress = initialFoodProgress(), busy, error,
  onBack, onSelect, onStart }: Props) {
  const screen = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const availableWidth = screen.width - safe.left - safe.right;
  const availableHeight = screen.height - safe.top - safe.bottom;
  const height = Math.min(availableHeight, availableWidth * 320 / 568);
  const width = Math.min(availableWidth, height * 844 / 390);
  const scale = height / 390;
  const unit = width / 844;
  const compact = width < 710;
  const cardSize = { width: 157 * unit, height: 147 * scale };
  const panelSize = { width: 295 * unit, height: 313 * scale };
  const nameSize = { width: 130 * unit, height: 24 * scale };
  const badgeSize = { width: 74 * unit, height: 24 * scale };
  const backSize = { width: Math.max(44, 48 * unit), height: Math.max(40, 40 * scale) };
  const headerSize = { width: 402 * unit, height: 63 * scale };
  const startSize = { width: 263 * unit, height: 41 * scale };
  // The wooden strip spans 245–294pt within the panel, above the snow trim.
  const startTop = (245 + 294) * scale / 2 - startSize.height / 2;
  const canStart = canSelectFood(selected, progress);
  const profile = canStart ? profiles[selected] : undefined;
  const budget = canStart ? startingBudget(selected, capital) : undefined;
  const insufficient = budget && budget.cash < 0;
  const costs = budget && [
    { label: '조리기구 가격', icon: art.icon_equipment, amount: budget.equipment.price },
    { label: '초기 재료 비용', icon: art.icon_ingredient_cost, amount: budget.ingredientCost },
    { label: '시작 후 남는 자금', icon: art.icon_stat_capital, amount: budget.cash },
  ];
  // Use the same explicit dimensions for the image and its container on native and web.
  const frame = (source: number, size: { width: number; height: number }) =>
    <Image source={source} resizeMode="stretch" fadeDuration={0} style={[s.origin, size]} />;
  const icon = (source: number, size: number) =>
    <Image source={source} resizeMode="contain" style={{ width: size, height: size }} />;

  function card(id: FoodId) {
    const food = foods[id];
    const unlocked = isFoodUnlocked(id, progress);
    const available = canSelectFood(id, progress);
    const checked = available && selected === id;
    const condition = food.unlock;
    const status = unlocked ? '개발 중' : '미해금';
    const progressText = condition && !unlocked
      ? '(' + condition.value(progress.achievements).toLocaleString('ko-KR') + '/' + condition.target.toLocaleString('ko-KR') + ')'
      : '';
    const cardFrame = checked ? art.food_select_card_selected : available ? art.food_select_card_default : art.food_select_card_locked;
    return <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: checked, disabled: !available || busy }}
      accessibilityLabel={[food.name, !available && status, !unlocked && condition?.description, progressText].filter(Boolean).join(' · ')}
      disabled={!available || busy} onPress={() => onSelect(id)}
      style={({ pressed }) => [s.center, cardSize, pressed && s.pressed]}>
      {frame(cardFrame, cardSize)}
      <Image source={foodArt[id]} resizeMode="contain" style={{ position: 'absolute', top: 6 * scale,
        width: 140 * unit, height: 76 * scale }} />
      <View style={[s.center, { position: 'absolute', top: 82 * scale, ...nameSize }]}>
        {frame(art.food_select_name_frame, nameSize)}
        <Text style={[s.text, { fontSize: 17 * scale, lineHeight: 21 * scale }]}>{food.name}</Text>
      </View>
      <View style={[s.row, { position: 'absolute', top: 107 * scale, height: 31 * scale, width: 135 * unit, gap: 3 * unit }]}>
        {icon(conditionArt[id], 23 * unit)}
        <View style={{ width: 109 * unit }}>
          {available ? <>
            <Text style={[s.text, { fontSize: 12 * unit, lineHeight: 14 * scale }]}>{profiles[id].type}</Text>
            <Text style={[s.text, { fontSize: 10.5 * unit, lineHeight: 13 * scale }]}>{profiles[id].summary}</Text>
          </> : <>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[s.text, {
              fontSize: (condition && condition.description.length > 14 ? 9.4 : 10.5) * unit, lineHeight: 13 * scale,
            }]}>{condition?.description}</Text>
            <Text style={[s.text, { color: unlocked ? '#744539' : '#b51c0c', fontSize: 12 * unit, lineHeight: 14 * scale }]}>
              {unlocked ? '해금 완료' : progressText}
            </Text>
          </>}
        </View>
      </View>
      {!available && <View style={[s.row, s.badge, { ...badgeSize, top: 7 * scale, right: 8 * unit }]}>
        {frame(art.food_select_status_badge, badgeSize)}
        {!unlocked && icon(art.icon_food_lock, 17 * scale)}
        <Text style={[s.light, { fontSize: 12 * unit }]}>{status}</Text>
      </View>}
      {checked && <Image source={art.food_select_check}
        style={{ position: 'absolute', top: 3 * scale, right: 3 * unit, width: 39 * unit, height: 39 * unit }} />}
    </Pressable>;
  }

  return <View style={{ flex: 1 }}>
    <Image source={art.new_game_background} resizeMode="cover" style={[s.origin, { width: screen.width, height: screen.height }]} />
    <View style={{ position: 'absolute', left: safe.left + (availableWidth - width) / 2,
      top: safe.top + (availableHeight - height) / 2, width, height }}>
      <Pressable accessibilityRole="button" accessibilityLabel="뒤로" disabled={busy} onPress={onBack}
        style={({ pressed }) => [s.center, { position: 'absolute', left: 12 * unit, top: 10 * scale, ...backSize }, pressed && s.pressed]}>
        {frame(art.title_button_small, backSize)}
        <Image source={art.icon_play} style={{ width: 22 * scale, height: 22 * scale, transform: [{ rotate: '180deg' }] }} />
      </Pressable>
      <View style={[s.center, { position: 'absolute', left: 130 * unit, top: 6 * scale, ...headerSize, paddingBottom: 5 * scale }]}>
        {frame(art.setup_header_frame, headerSize)}
        <Text accessibilityRole="header" style={[s.light, { fontSize: 25 * unit }]}>어떤 장사를 시작할까요?</Text>
      </View>
      <View style={{ position: 'absolute', left: 35 * unit, top: 76 * scale, gap: 7 * scale }}>
        {[0, 3].map(start => <View key={start} style={{ flexDirection: 'row', gap: 7 * unit }}>
          {foodIds.slice(start, start + 3).map(card)}
        </View>)}
      </View>
      <View style={{ position: 'absolute', left: 532 * unit, top: 65 * scale, ...panelSize }}>
        {frame(art.food_select_detail_panel, panelSize)}
        <ScrollView showsVerticalScrollIndicator={false} style={{ position: 'absolute', top: 18 * scale,
          left: 16 * unit, width: 263 * unit, height: 222 * scale }}>
          {profile && costs && <>
            <View style={[s.row, { height: 84 * scale, gap: 4 * unit }]}>
              <Image source={foodArt[selected]} resizeMode="contain" style={{ width: 103 * unit, height: 80 * scale }} />
              <View style={{ width: 156 * unit, gap: 2 * scale }}>
                <Text style={[s.text, { fontSize: 24 * scale, lineHeight: 28 * scale }]}>{foods[selected].name}</Text>
                <View style={[s.row, s.type, { paddingHorizontal: 8 * unit, height: 22 * scale, gap: 4 * unit }]}>
                  {icon(art.icon_food_balance, 18 * scale)}
                  <Text style={[s.text, { fontSize: 13 * scale }]}>{profile.type}</Text>
                </View>
                <Text style={[s.text, { fontSize: 10.4 * unit, lineHeight: 13 * scale }]}>{profile.intro}</Text>
              </View>
            </View>
            <View style={{ marginTop: 4 * scale, marginHorizontal: 12 * unit }}>
              {costs.map(({ label, icon: source, amount }, i) => <View key={label} style={[s.row, {
                height: (i === 1 ? 21 : 23) * scale, gap: 5 * unit,
              }]}>
                {icon(source, 21 * unit)}
                <Text style={[s.text, { width: 104 * unit, fontSize: 12.5 * unit }]}>{label}</Text>
                {icon(art.prep_icon_cash, 21 * unit)}
                <Text style={[s.text, { fontSize: 14 * unit, width: 78 * unit, textAlign: 'right',
                  color: i === 2 ? '#16752e' : undefined }]}>{won(amount)}</Text>
              </View>)}
            </View>
            <View style={{ marginHorizontal: 13 * unit, marginTop: 7 * scale }}>
              <Text style={[s.text, { fontSize: 13 * scale, lineHeight: 16 * scale }]}>ⓘ  운영 특성</Text>
              {profile.traits.map(line => <Text key={line} style={[s.text, {
                fontSize: 11.5 * unit, lineHeight: 13 * scale,
              }]}>• {line}</Text>)}
            </View>
          </>}
          {(error || insufficient) && <Text accessibilityRole="alert" style={[s.text, { color: '#a82515', fontSize: 12 * scale }]}>{error || '초기 자본이 부족해요. 자본을 올려 주세요.'}</Text>}
        </ScrollView>
        <Pressable accessibilityRole="button" disabled={busy || !canStart || insufficient} onPress={onStart} hitSlop={4}
          style={({ pressed }) => [s.row, { position: 'absolute', left: 16 * unit, top: startTop,
            ...startSize, justifyContent: 'center', gap: 8 * unit }, pressed && s.pressed]}>
          {frame(busy || !canStart || insufficient ? art.title_button_disabled : art.title_button_primary, startSize)}
          {icon(art.icon_play, 26 * scale)}
          <Text style={[s.light, { fontSize: compact ? 20 : 24 * scale }]}>시작하기</Text>
        </Pressable>
      </View>
    </View>
  </View>;
}

const s = StyleSheet.create({
  origin: { position: 'absolute', top: 0, left: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { fontFamily: 'MarketBold', color: '#482014', includeFontPadding: false },
  light: { fontFamily: 'MarketBold', color: '#fff7e6', includeFontPadding: false,
    textShadowColor: '#53200e', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  badge: { position: 'absolute', justifyContent: 'center', gap: 2 },
  type: { alignSelf: 'flex-start', backgroundColor: '#ffe29a', borderColor: '#bd7732', borderWidth: 1, borderRadius: 14 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
