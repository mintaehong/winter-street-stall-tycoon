import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { landscapeArt as art } from '../src/components/landscapeArt';
import { time, won } from '../src/components/ui';
import { balance, defaultInitialLimits, defaultStats, statKeys, statLabels, type Stat } from '../src/config/balance';
import { hours, startingCapital, randomStats, remaining, validCharacter } from '../src/engine/character';
import type { FoodId } from '../src/config/foods';
import { ProductSelection } from '../src/features/ProductSelection';
import { useGame } from '../src/stores/game';

const effects = {
  looks: '신규 고객 유입', capital: '초기 자금', luck: '방문 간격과 좋은 소식',
  personality: '만족도·대기·재방문', cooking: '조리 속도와 품질', stamina: '최대 체력·소모·회복',
};

export default function Create() {
  const router = useRouter();
  const [owner, setOwner] = useState('');
  const [shop, setShop] = useState('');
  const [stats, setStats] = useState(defaultStats);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<FoodId>();
  const { create, busy, error, save } = useGame();
  const limits = save?.initialLimits ?? defaultInitialLimits;
  const left = remaining(stats);
  const { min, nameLimit } = balance.character;
  const available = hours(stats.stamina);
  const character = { owner, shop, stats };
  function adjust(key: Stat, direction: number) {
    setStats(current => {
      const next = current[key] + direction;
      return next < min || next > limits[key] || (direction > 0 && remaining(current) < direction)
        ? current : { ...current, [key]: next };
    });
  }
  async function finish() {
    if (selected && await create(character, selected)) router.dismissTo('/game');
  }

  const inset = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const margin = Math.max(inset.left, inset.right, Math.min(44, Math.max(8, (screen.width - 568) * 0.16)));
  const width = Math.min(756, screen.width - 2 * margin);
  const height = Math.min(390, screen.height - inset.top - inset.bottom);
  const profile = Math.round(192 + (width - 552) * 94 / 204);
  const small = profile < 254;
  const scroll = height < 368;
  const rows = scroll ? Math.max(1, Math.floor((height - 100) / 44)) : statKeys.length;
  const [first, setFirst] = useState(0);
  const [editing, setEditing] = useState('');
  const cash = won(startingCapital(stats.capital));
  const schedule = time(available.open * 60) + '~' + time(available.close * 60);
  const valid = validCharacter(character, limits);

  if (selecting) return <ProductSelection selected={selected} progress={save?.foodProgress} busy={busy} error={error}
    onBack={() => setSelecting(false)} onSelect={setSelected} onStart={finish} />;

  function nameField(label: string, value: string, change: (name: string) => void) {
    const truncate = editing !== label && !!value;
    return <View style={[s.row, { height: small ? 42 : 43 }]}>
      <Text style={[s.text, { width: small ? 55 : 78, fontSize: small ? 10 : 12 }]}>{label}</Text>
      <View style={{ flex: 1, height: 34, justifyContent: 'center' }}>
        <Frame source={small ? art.setup_input_frame_small : art.setup_input_frame} />
        <TextInput accessibilityLabel={label} value={value} onChangeText={change} maxLength={nameLimit}
          onFocus={() => setEditing(label)} onBlur={() => setEditing('')}
          placeholder="이름 입력" placeholderTextColor="#885d42"
          style={[s.input, { height: 34, textAlignVertical: 'center' }, truncate && { color: 'transparent' }]} />
        {truncate && <Text pointerEvents="none" numberOfLines={1} accessible={false} style={s.input}>{value}</Text>}
      </View>
    </View>;
  }

  function step(key: Stat, direction: 1 | -1) {
    const plus = direction === 1;
    const disabled = plus ? stats[key] >= limits[key] || left <= 0 : stats[key] <= min;
    const button = plus ? 'setup_button_plus' : 'setup_button_minus';
    return <Pressable accessibilityRole="button" accessibilityLabel={statLabels[key] + (plus ? ' 증가' : ' 감소')}
      disabled={disabled} onPress={() => adjust(key, direction)} style={s.touch}>
      {({ pressed }) => <Image style={{ width: 36, height: 36 }} resizeMode="stretch"
        source={disabled ? art[`${button}_disabled`] : pressed ? art[`${button}_pressed`] : art[button]} />}
    </Pressable>;
  }

  function action(label: string, icon: number, onPress: () => void) {
    return <Pressable accessibilityRole="button" onPress={onPress} style={[s.row, s.action]}>
      {({ pressed }) => <>
        <Frame source={pressed ? art.setup_secondary_button_pressed :
          small ? art.setup_secondary_button_small : art.setup_secondary_button} />
        <Image source={icon} style={{ width: small ? 17 : 22, height: 22 }} resizeMode="contain" />
        <Text style={[s.light, { fontSize: small ? 9 : 12 }]}>{label}</Text>
      </>}
    </Pressable>;
  }

  return <View style={{ flex: 1, paddingTop: inset.top, paddingBottom: inset.bottom }}>
    <Image source={art.setup_background} style={s.fill} />
    <KeyboardAvoidingView behavior="padding" style={s.center}>
      <View style={{ width, height, flexDirection: 'row', gap: small ? 8 : 10, paddingVertical: 4 }}>
        <View style={{ width: profile }}>
          <View style={[s.row, { height: small ? 44 : 50 }]}>
            <Frame source={art.setup_header} />
            <Pressable accessibilityRole="button" accessibilityLabel="뒤로" style={[s.touch, { marginLeft: 3 }]}
              onPress={() => router.dismissTo('/')}>
              {({ pressed }) => <>
                <Frame source={pressed ? art.setup_secondary_button_pressed : art.setup_back} />
                <View style={s.arrow} />
              </>}
            </Pressable>
            <Text style={[s.light, { fontSize: small ? 12 : 18, flex: 1, textAlign: 'center', marginRight: 16 }]}>새 가게 만들기</Text>
          </View>
          <View style={{ flex: 1, marginHorizontal: 3, marginVertical: -3 }}>
            <Image source={art.setup_profile_preview} style={s.fill} resizeMode="cover" />
          </View>
          <View style={{ height: small ? 213 : 230, paddingHorizontal: small ? 10 : 12, paddingTop: 5, paddingBottom: 9 }}>
            <Frame source={small ? art.setup_profile_frame_small : art.setup_profile_frame} />
            {nameField('사장님 이름', owner, setOwner)}
            {nameField('가게 이름', shop, setShop)}
            {small ? <View style={{ flex: 1, justifyContent: 'center', paddingLeft: 4 }}>
              <Text style={[s.text, { fontSize: 11 }]}>초기 자본 {cash}{'\n'}영업 {schedule}</Text>
            </View> : <View style={[s.row, { flex: 1 }]}>
              <Summary icon={art.setup_coin} label="초기 자본금" value={cash} />
              <Summary icon={art.setup_clock} label="기본 영업시간" value={schedule} />
            </View>}
            <View style={[s.row, { gap: 8 }]}>
              {action('능력치 초기화', art.setup_reset, () => setStats(defaultStats))}
              {action('랜덤 배분', art.setup_randomize, () => setStats(randomStats(Math.random, limits)))}
            </View>
            <Pressable accessibilityRole="button" disabled={!valid} onPress={() => setSelecting(true)}
              style={[s.row, { height: 44, justifyContent: 'center' }]}>
              {({ pressed }) => <>
                <Frame source={!valid ? art.setup_button_disabled
                  : pressed ? art.setup_primary_button_pressed : small ? art.setup_primary_button_small : art.setup_primary_button} />
                <Text style={[s.light, { fontSize: small ? 14 : 17 }]}>
                  {!owner.trim() || !shop.trim() ? '이름을 입력하세요' : left ? '포인트를 배분하세요' : '상품 선택'}
                </Text>
              </>}
            </Pressable>
          </View>
        </View>
        <View style={{ flex: 1, paddingHorizontal: small ? 10 : 12, paddingTop: 6 }}>
          <Frame source={small ? art.setup_stats_frame_small : art.setup_stats_frame} />
          <View style={[s.row, { width: 232, height: 40, alignSelf: 'center', justifyContent: 'center' }]}>
            <Frame source={art.setup_points_plate} />
            <Text style={[s.text, { color: '#a2361d', fontSize: small ? 17 : 20 }]}>남은 포인트 {left} / {balance.character.points}</Text>
          </View>
          <ScrollView style={{ flexGrow: 0, height: rows * 44, marginTop: scroll ? 2 : (height - 360) / 2 }}
            scrollEnabled={scroll} keyboardShouldPersistTaps="handled" scrollEventThrottle={32}
            onScroll={e => setFirst(Math.max(0, Math.min(statKeys.length - rows, Math.round(e.nativeEvent.contentOffset.y / 44))))}>
            {statKeys.map(key => <View key={key} style={[s.row, { height: 44, paddingLeft: 5 }]}>
              <Frame source={small ? art.setup_stat_row_small : art.setup_stat_row} />
              <Image source={key === 'looks' ? art.setup_appearance : art[`setup_${key}`]}
                resizeMode="contain" style={{ width: small ? 28 : 34, height: 34, marginRight: 6 }} />
              <View style={{ flex: 1 }}>
                <Text style={[s.text, { fontSize: small ? 13 : 15 }]}>{statLabels[key]}</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit style={[s.text, { fontFamily: 'MarketRegular', fontSize: small ? 9 : 11 }]}>{effects[key]}</Text>
              </View>
              {step(key, -1)}
              <View style={[s.row, { width: small ? '32%' : '34%' }]}>
                {Array.from({ length: 10 }, (_, i) => <Image key={i} style={{ flex: 1, width: 0, height: 18 }}
                  resizeMode="stretch" source={i < Math.round(stats[key] * 10 / limits[key]) ? art.setup_gauge_filled : art.setup_gauge_empty} />)}
              </View>
              <Text accessibilityLabel={stats[key] + '점 · 초기 배분 상한 ' + limits[key]}
                style={[s.text, { width: 40, textAlign: 'center', fontSize: 12,
                  color: limits[key] > balance.character.initialMax ? '#a2361d' : '#502c1e' }]}>{stats[key]}/{limits[key]}</Text>
              {step(key, 1)}
            </View>)}
          </ScrollView>
          {scroll && <Text style={[s.text, { fontSize: 11, textAlign: 'center', marginTop: 3 }]}>
            능력치 {first + 1}–{first + rows} / {statKeys.length} · 세로 스크롤
          </Text>}
        </View>
      </View>
    </KeyboardAvoidingView>
  </View>;
}

function Frame({ source }: { source: number }) {
  // Anchor the artwork to all four edges, independent of the content padding.
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image source={source} resizeMode="stretch" style={s.fill} />
  </View>;
}

function Summary({ icon, label, value }: { icon: number; label: string; value: string }) {
  return <View style={[s.row, { flex: 1, gap: 4 }]}>
    <Image source={icon} style={{ width: 26, height: 26 }} />
    <View style={{ flex: 1 }}>
      <Text style={[s.text, { fontSize: 11 }]}>{label}</Text>
      <Text style={s.text} adjustsFontSizeToFit numberOfLines={1}>{value}</Text>
    </View>
  </View>;
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fill: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  row: { flexDirection: 'row', alignItems: 'center' },
  touch: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrow: { width: 14, height: 14, borderColor: '#fff2d5', borderLeftWidth: 4, borderBottomWidth: 4,
    transform: [{ rotate: '45deg' }], marginLeft: 5 },
  action: { flex: 1, height: 44, justifyContent: 'center', gap: 3 },
  text: { fontFamily: 'MarketBold', color: '#502c1e', fontSize: 13 },
  light: { fontFamily: 'MarketBold', color: '#fff3da' },
  input: { fontFamily: 'MarketRegular', color: '#502c1e', fontSize: 13, paddingVertical: 0,
    paddingHorizontal: 8, width: '100%', position: 'absolute', includeFontPadding: false },
});
