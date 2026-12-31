import { ScreenLoading } from '../src/components/ScreenLoading';
import { useArtwork, preloadArtwork } from '../src/hooks/useArtwork';
import { createImages, foodImages, prepImages } from '../src/components/screenArtwork';
import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Image, ImageScreen } from '../src/components/GameImage';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { femaleCharacterFit, landscapeArt as art } from '../src/components/landscapeArt';
import { time, won } from '../src/components/ui';
import { balance, defaultInitialLimits, defaultStats, statKeys, statLabels, type Stat } from '../src/config/balance';
import { defaultOwner, hours, startingCapital, randomStats, remaining, validCharacter } from '../src/engine/character';
import { defaultFood, type FoodId } from '../src/config/foods';
import { carryFoodProgress } from '../src/engine/foods';
import { ProductSelection } from '../src/features/ProductSelection';
import { useGame } from '../src/stores/game';

const statsArt = {
  looks: { icon: art.icon_stat_appearance, effect: '신규 고객 유입' },
  capital: { icon: art.icon_stat_capital, effect: '초기 자금' },
  luck: { icon: art.icon_stat_luck, effect: '방문 간격과 좋은 소식' },
  personality: { icon: art.icon_stat_personality, effect: '만족도·대기·재방문' },
  cooking: { icon: art.icon_stat_manufacturing, effect: '조리 속도와 품질' },
  stamina: { icon: art.icon_stat_stamina, effect: '최대 체력·소모·회복' },
};
const compactEffects: Partial<Record<Stat, string>> = {
  luck: '방문·좋은 소식', personality: '만족·대기·재방문', stamina: '체력·소모·회복',
};
const genders = { male: '남자', female: '여자' } as const;
type Gender = keyof typeof genders;

export default function Create() {
  const router = useRouter();
  const [gender, setGender] = useState<Gender>('male');
  const [shop, setShop] = useState('');
  const [stats, setStats] = useState(defaultStats);
  const [selecting, setSelecting] = useState(false);
  const artReady = useArtwork(selecting ? foodImages : createImages);
  useEffect(() => {
    if (artReady) void preloadArtwork(selecting ? prepImages : foodImages);
  }, [artReady, selecting]);
  const [selected, setSelected] = useState<FoodId>(defaultFood);
  const { create, busy, error, save, shift } = useGame();
  const limits = save?.initialLimits ?? defaultInitialLimits;
  const left = remaining(stats);
  const { min, nameLimit, points } = balance.character;
  const available = hours(stats.stamina);
  const character = { owner: defaultOwner, shop, stats, gender };
  const valid = validCharacter(character, limits);
  const inset = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const safeWidth = screen.width - inset.left - inset.right;
  const safeHeight = screen.height - inset.top - inset.bottom;
  const height = Math.max(320, Math.min(safeHeight, safeWidth * 0.56));
  const width = Math.min(safeWidth, height * 844 / 390);
  const scale = height / 390;
  const compact = width < 710;
  const margin = Math.max(8, (width - 540) * 0.085);
  const gap = 12 * scale;
  const profile = (width - 2 * margin - gap) * 0.44;
  const panelTop = 60 * scale;
  const buttonHeight = Math.max(32, 34 * scale);
  const iconSize = 22 * scale;
  const statScale = width / 844;
  const stripWidth = (compact ? 112 : 121) * statScale;
  const statIcon = 32 * statScale;
  const stepWidth = Math.max(30, 35 * statScale);
  const summarySize = Math.max(20, 30 * statScale);

  function adjust(key: Stat, direction: number) {
    setStats(current => {
      const next = current[key] + direction;
      return next < min || next > limits[key] || (direction > 0 && remaining(current) < direction)
        ? current : { ...current, [key]: next };
    });
  }

  async function finish() {
    if (await create(character, selected)) router.dismissTo('/game');
  }

  if (!artReady) return <ScreenLoading />;
  if (selecting) return <ImageScreen key="food"><ProductSelection selected={selected} capital={stats.capital}
    progress={save ? carryFoodProgress(save, shift) : undefined} busy={busy} error={error}
    onBack={() => setSelecting(false)} onSelect={setSelected} onStart={finish} /></ImageScreen>;

  function step(key: Stat, direction: 1 | -1) {
    const plus = direction === 1;
    const disabled = plus ? stats[key] >= limits[key] || left <= 0 : stats[key] <= min;
    const size = Math.min(26 * scale, stepWidth - 3);
    return <Pressable accessibilityRole="button" accessibilityLabel={statLabels[key] + (plus ? ' 증가' : ' 감소')}
      disabled={disabled} onPress={() => adjust(key, direction)}
      style={({ pressed }) => [s.center, { height: '100%', width: stepWidth }, pressed && s.pressed]}>
      <View style={[s.center, s.step, disabled ? s.disabled : s.gold, { width: size, height: size }]}>
        <View style={[s.bar, { backgroundColor: disabled ? '#fff' : '#64330f' }]} />
        {plus && <View style={[s.bar, s.vertical, { backgroundColor: disabled ? '#fff' : '#64330f' }]} />}
      </View>
    </Pressable>;
  }

  function action(label: string, icon: number, onPress: () => void) {
    return <Pressable accessibilityRole="button" hitSlop={5} onPress={onPress}
      style={({ pressed }) => [s.row, s.button, s.cream, { flex: 1, height: buttonHeight }, pressed && s.pressed]}>
      <Image source={icon} style={{ width: iconSize, height: iconSize }} />
      <Text style={[s.text, { fontSize: compact ? 12 : 15 * scale }]}>{label}</Text>
    </Pressable>;
  }

  return <ImageScreen key="create"><View style={{ flex: 1 }}>
    <Image source={art.new_game_background} style={s.fill} resizeMode="cover" />
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, marginTop: inset.top, marginBottom: inset.bottom,
      marginLeft: inset.left, marginRight: inset.right }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.center, { flexGrow: 1 }]}>
        <View style={{ width, height, flexDirection: 'row', gap, paddingHorizontal: margin,
          paddingTop: panelTop, paddingBottom: 10 * scale }}>
          <View style={[s.panel, { width: profile, paddingHorizontal: compact ? 12 : 16 * statScale }]}>
            <Header label="새 가게 만들기" size={Math.min(25 * scale, width * 0.029)} height={panelTop} />
            <View style={[s.plate, { height: 28 * scale }]}>
              <Text style={[s.text, { fontSize: 17 * scale }]}>성별 선택</Text>
            </View>
            <View style={[s.row, { gap: 6, marginTop: 3 }]}>
              {(['male', 'female'] as const).map(id => <Pressable key={id} accessibilityRole="button"
                hitSlop={{ top: 4, bottom: 4 }} accessibilityState={{ selected: id === gender }} onPress={() => setGender(id)}
                style={({ pressed }) => [s.row, s.button, id === gender ? s.gold : s.cream,
                  { flex: 1, height: buttonHeight }, pressed && s.pressed]}>
                <Image source={art[`icon_character_${id}`]} style={{
                  width: buttonHeight * 0.82, height: buttonHeight * 0.82,
                  transform: id === 'female' ? [{ scale: 202 / 185 }] : undefined,
                }} />
                <Text style={[s.text, { fontSize: 17 * scale }]}>{genders[id]}</Text>
              </Pressable>)}
            </View>
            <View style={{ flex: 1, marginVertical: 2 }} pointerEvents="none">
              <Image source={art.setup_character_stage} resizeMode="stretch" style={s.fill} />
              <Image source={art[`setup_character_${gender}`]} resizeMode="contain"
                style={[s.fill, gender === 'female' && femaleCharacterFit]} />
            </View>
            <View style={[s.row, { height: 37 * scale, gap: 6 }]}>
              <Text style={[s.text, s.name, { fontSize: compact ? 13 : 17 * statScale }]}>가게 이름</Text>
              <View style={[s.field, { flex: 1, height: '100%' }]}>
                <TextInput accessibilityLabel="가게 이름" value={shop} onChangeText={setShop} maxLength={nameLimit}
                  placeholder="가게 이름을 입력하세요" placeholderTextColor="#775e4a" returnKeyType="done"
                  style={[s.input, { fontSize: Math.max(13, 16 * statScale) }]} />
              </View>
            </View>
            <View style={[s.row, { height: 47 * scale, paddingHorizontal: 3 }]}>
              <Summary icon={art.prep_icon_cash} label="초기 자본금" value={won(startingCapital(stats.capital))} size={summarySize} />
              <View style={s.divider} />
              <Summary icon={art.prep_icon_clock} label="기본 영업시간"
                value={time(available.open * 60) + '~' + time(available.close * 60)} size={summarySize} />
            </View>
            <Pressable accessibilityRole="button" hitSlop={5} disabled={!valid} onPress={() => setSelecting(true)}
              style={({ pressed }) => [s.row, s.button, valid ? s.primary : s.disabled,
                { height: buttonHeight, width: '76%', alignSelf: 'center' }, pressed && s.pressed]}>
              <Image source={art.icon_play} style={{ width: iconSize, height: iconSize }} />
              <Text style={[s.light, { fontSize: 18 * scale }]}>다음</Text>
            </Pressable>
          </View>
          <View style={[s.panel, { flex: 1, paddingHorizontal: Math.max(10, 13 * statScale) }]}>
            <Header label="능력치 포인트 배분" size={Math.min(24 * scale, width * 0.029)} height={panelTop} />
            <View style={[s.plate, { height: 31 * scale, marginTop: -3 * scale }]}>
              <Text style={[s.text, { fontSize: 19 * scale }]}>
                남은 포인트 <Text style={{ color: '#ba2115' }}>{left} / {points}</Text>
              </Text>
            </View>
            <View style={{ flex: 1, marginTop: 5, marginBottom: 7 * scale, gap: 2 }}>
              {statKeys.map(key => <View key={key} style={[s.row, s.stat, { flex: 1, paddingHorizontal: 6 * statScale }]}>
                <Image source={statsArt[key].icon} style={{ width: statIcon, height: statIcon, marginRight: 6 * statScale }} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={[s.text, { fontSize: Math.max(13, 16 * statScale) }]}>{statLabels[key]}</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[s.text, { color: '#6a412b',
                    fontSize: Math.max(9.5, 11 * statScale) }]}>
                    {compact ? compactEffects[key] ?? statsArt[key].effect : statsArt[key].effect}
                  </Text>
                </View>
                {step(key, -1)}
                <View style={[s.row, { width: stripWidth, marginRight: 5 * statScale }]}>
                  {Array.from({ length: limits[key] }, (_, i) => <View key={i}
                    style={[s.segment, i < stats[key] && s.filled, { height: Math.min(16 * scale, stripWidth / limits[key]) }]} />)}
                </View>
                <Text accessibilityLabel={stats[key] + '점 · 초기 배분 상한 ' + limits[key]}
                  numberOfLines={1} style={[s.text, s.value, { width: 49 * statScale, fontSize: 16 * statScale }]}>
                  {stats[key]}/{limits[key]}
                </Text>
                {step(key, 1)}
              </View>)}
            </View>
            <View style={[s.row, { gap: 10, paddingHorizontal: 17 * statScale }]}>
              {action('능력치 초기화', art.icon_stat_reset, () => setStats(defaultStats))}
              {action('랜덤 배분', art.icon_stat_random, () => setStats(randomStats(Math.random, limits)))}
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="뒤로" onPress={() => router.dismissTo('/')}
            style={({ pressed }) => [s.center, { position: 'absolute', top: 3, left: 2, width: 44, height: 44 }, pressed && s.pressed]}>
            <View style={[s.center, s.cream, s.button, { width: 34, height: 34 }]}>
              <Image source={art.icon_play} style={{ width: 18, height: 18, transform: [{ scaleX: -1 }] }} />
            </View>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </View></ImageScreen>;
}

function Frame({ source }: { source: number }) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image source={source} style={s.fill} resizeMode="stretch" fadeDuration={0} />
  </View>;
}

function Header({ label, size, height }: { label: string; size: number; height: number }) {
  return <View pointerEvents="none" style={[s.center, { position: 'absolute', top: -height + 3, height: height + 5,
    width: '88%', alignSelf: 'center', paddingHorizontal: '12%', paddingBottom: 6 }]}>
    <Frame source={art.setup_header_frame} />
    <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={[s.light, { fontSize: size }]}>{label}</Text>
  </View>;
}

function Summary({ icon, label, value, size }: { icon: number; label: string; value: string; size: number }) {
  return <View style={[s.row, { flex: 1, gap: 3 }]}>
    <Image source={icon} style={{ width: size, height: size }} />
    <View style={{ flex: 1 }}>
      <Text style={[s.text, { fontSize: Math.max(10, size * 0.43) }]}>{label}</Text>
      <Text style={[s.text, { fontSize: size * 0.49 }]} adjustsFontSizeToFit numberOfLines={1}>{value}</Text>
    </View>
  </View>;
}

const s = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  fill: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  row: { flexDirection: 'row', alignItems: 'center' },
  panel: { paddingBottom: 13, borderRadius: 22, borderWidth: 2, borderColor: '#864423',
    backgroundColor: '#ffedd3', backgroundImage: 'linear-gradient(180deg, #fff8e9, #ffedd3 20%, #ffe9cc 93%, #f4d2a6)',
    boxShadow: '0 3px 0 #582a15, 0 5px 9px #311b2666' },
  button: { justifyContent: 'center', gap: 5, borderRadius: 13, borderWidth: 1.5,
    boxShadow: '0 2px 2px #66331540' },
  cream: { borderColor: '#b97846', backgroundColor: '#ffe6c5',
    backgroundImage: 'linear-gradient(180deg, #fffbf2, #ffefd4 27%, #ffe2bb 78%, #edbf8b)' },
  gold: { borderColor: '#af6510', backgroundColor: '#ffce37',
    backgroundImage: 'linear-gradient(180deg, #fff8b4, #ffe052 25%, #ffbf16 80%, #ec9d0b)' },
  primary: { borderColor: '#8e2216', backgroundColor: '#e63824',
    backgroundImage: 'linear-gradient(180deg, #ff9475, #fa4b31 26%, #e6321c 80%, #bf2414)' },
  disabled: { borderColor: '#877265', backgroundColor: '#ad9585',
    backgroundImage: 'linear-gradient(180deg, #d6c7bc, #b9a394 28%, #a58b7c 80%, #8f7468)' },
  step: { borderWidth: 1, borderRadius: 8, boxShadow: '0 1px 2px #5b250833' },
  bar: { width: '55%', height: 3, borderRadius: 2 },
  vertical: { position: 'absolute', transform: [{ rotate: '90deg' }] },
  field: { borderWidth: 1.5, borderColor: '#c48957', borderRadius: 12, backgroundColor: '#fff9ed',
    backgroundImage: 'linear-gradient(180deg, #fffdf8, #fff7e7 75%, #f9e1c2)' },
  stat: { borderWidth: 1, borderColor: '#dfaf7c', borderRadius: 12, backgroundColor: '#ffecd2',
    backgroundImage: 'linear-gradient(180deg, #fffbf2, #fff2dc 28%, #ffe8ca 80%, #f6d6b0)' },
  segment: { flex: 1, marginHorizontal: 0.7, borderRadius: 4, backgroundColor: '#f5d9b6',
    borderWidth: 1, borderColor: '#d5a776', backgroundImage: 'linear-gradient(180deg, #fff5df, #f5d9b6)' },
  filled: { borderColor: '#cf8813', backgroundColor: '#ffcb27',
    backgroundImage: 'linear-gradient(180deg, #fff19f, #ffda30 35%, #ffac0c)' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  plate: { alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 14, backgroundColor: '#ffeed6',
    borderColor: '#deab72', borderWidth: 1, borderRadius: 12,
    backgroundImage: 'linear-gradient(180deg, #fff8eb, #ffe2bd)' },
  name: { backgroundColor: '#f7d8b1', padding: 5, borderRadius: 8 },
  divider: { width: 1, height: '68%', marginHorizontal: 4, backgroundColor: '#daa975' },
  value: { textAlign: 'center', paddingVertical: 3, borderRadius: 7, backgroundColor: '#f5d4ab' },
  text: { fontFamily: 'MarketBold', color: '#482014', includeFontPadding: false },
  light: { fontFamily: 'MarketBold', color: '#fff7e6', includeFontPadding: false,
    textShadowColor: '#53200e', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  input: { position: 'relative', fontFamily: 'MarketBold', color: '#482014', height: '100%', paddingHorizontal: 12, paddingVertical: 0,
    includeFontPadding: false, textAlignVertical: 'center' },
});
