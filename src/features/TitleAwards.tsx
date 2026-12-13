import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View,
  useWindowDimensions, type ImageSourcePropType } from 'react-native';
import { useFonts } from 'expo-font';
import { SafeAreaView } from 'react-native-safe-area-context';
import { titleArt, titleStatusArt } from '../components/titleArt';
import { titleEffects as art } from '../components/titleEffects';
import { titles, type TitleId } from '../config/progression';
import { useGame } from '../stores/game';

const fonts = { AwardBold: require('../../assets/pocha/common/fonts/NanumSquareRoundB.ttf') };

export function TitleAwards() {
  const id = useGame(state => state.newTitles[0]);
  return id ? <Award key={id} id={id} /> : null;
}

function Award({ id }: { id: TitleId }) {
  const { save, shift, equip, busy, dismissTitle, error } = useGame();
  const [fontReady, fontError] = useFonts(fonts);
  const [progress] = useState(() => new Animated.Value(0));
  const [ready, setReady] = useState(false);
  const definition = titles[id];
  const hidden = definition.hidden;
  const duration = hidden ? 1000 : 650;
  const equipped = save?.equippedTitle === id;
  const hasEffect = definition.effect > 0;
  const canEquip = hasEffect && save?.phase === 'prep' && !shift;
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(620, Math.max(0, width - 36));

  useEffect(() => {
    if (!fontReady && !fontError) return;
    let mounted = true;
    let entrance: Animated.CompositeAnimation | undefined;
    void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (!mounted) return;
      if (reduced) {
        progress.setValue(1);
        setReady(true);
        return;
      }
      progress.setValue(0);
      entrance = Animated.timing(progress, { toValue: 1, duration, useNativeDriver: Platform.OS !== 'web' });
      entrance.start(() => { if (mounted) setReady(true); });
    }, () => {
      if (mounted) {
        progress.setValue(1);
        setReady(true);
      }
    });
    return () => { mounted = false; entrance?.stop(); };
  }, [duration, fontReady, fontError, progress]);

  if (!fontReady && !fontError) return null;
  const dismiss = () => { if (!busy) dismissTitle(id); };
  const reveal = progress.interpolate({ inputRange: [0, 0.42, 0.55, 1], outputRange: [hidden ? 0 : 0.75, hidden ? 0 : 1, 1, 1] });
  const conceal = progress.interpolate({ inputRange: [0, 0.42, 0.55, 1], outputRange: [1, 1, 0, 0] });
  const sparkle = progress.interpolate({ inputRange: [0, 0.55, 0.82, 1], outputRange: [0, 0, 1, 1] });
  return <Modal supportedOrientations={['landscape-left', 'landscape-right']} transparent statusBarTranslucent navigationBarTranslucent onRequestClose={dismiss}>
    <SafeAreaView style={styles.overlay}>
      <Animated.View accessibilityViewIsModal style={[styles.panel, { width: panelWidth, height: 374,
        opacity: progress.interpolate({ inputRange: [0, 0.18, 1], outputRange: [0, 1, 1] }),
        transform: [{ scale: progress.interpolate({ inputRange: [0, 0.18, 1], outputRange: [0.96, 1, 1] }) }],
      }]}>
        <Image source={hidden ? art.acquisition_hidden_panel : art.acquisition_normal_panel}
          resizeMode="stretch" style={styles.background} accessible={false} fadeDuration={0} />
        <View style={styles.header}>
          <Image source={hidden ? art.hidden_ribbon : art.celebration_ribbon} style={styles.background} resizeMode="stretch" accessible={false} />
          <Text accessibilityRole="header" style={styles.heading}>{hidden ? '히든 칭호 발견!' : '새로운 칭호 획득!'}</Text>
        </View>
        <View style={{ flexDirection: 'row', flex: 1, width: '90%', alignItems: 'center' }}>
          <View style={[styles.hero, hidden && styles.hiddenHero]}>
            <Image source={art.gold_glow} style={styles.glow} resizeMode="contain" accessible={false} />
            {hidden && <Animated.Image source={art.medal_ornament} style={[styles.medal, { opacity: reveal }]} resizeMode="contain" accessible={false} />}
            {hidden && <Animated.Image source={titleStatusArt.locked} style={[styles.icon, { opacity: conceal }]} resizeMode="contain" accessible={false} />}
            <Animated.Image source={titleArt[id]} resizeMode="contain" accessible={false} style={[styles.icon, {
              opacity: reveal, transform: [{ scale: progress.interpolate({ inputRange: [0, 0.45, 0.68, 1], outputRange: [0.85, 0.9, 1.04, 1] }) }],
            }]} />
            <Animated.Image source={art.sparkles} style={[styles.sparkles, { opacity: sparkle }]} resizeMode="contain" accessible={false} />
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <View style={styles.nameRibbon}>
            <Image source={art.name_ribbon} style={styles.background} resizeMode="stretch" accessible={false} />
            <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.82} style={styles.name}>{definition.name}</Text>
          </View>
          <Text style={styles.condition}>{definition.condition}</Text>
          {hasEffect ? <View style={styles.effect}>
            <Image source={art.effect_plate} style={styles.background} resizeMode="stretch" accessible={false} />
            <Text style={styles.note}>장착 효과</Text>
            <Text style={styles.effectText}>{definition.passive}</Text>
          </View> : <Text style={styles.note}>장착 효과 없음</Text>}
          {hasEffect && !canEquip && <Text style={styles.note}>칭호 장착은 영업 준비에서 변경할 수 있어요.</Text>}
          {equipped && <View style={styles.equipped}>
            <Image source={art.equipped_badge} style={styles.background} resizeMode="stretch" accessible={false} />
            <Text style={styles.note}>장착 완료</Text>
          </View>}
          {error && <Text accessibilityLiveRegion="polite" style={styles.effectText}>{error}</Text>}
          </ScrollView>
        </View>
        <View style={styles.footer}>
          <AwardButton label="확인" primary={!canEquip || equipped} disabled={!ready || busy} onPress={dismiss} />
          {canEquip && !equipped && <AwardButton label="장착하기" primary disabled={!ready || busy} onPress={() => void equip(id)} />}
        </View>
      </Animated.View>
    </SafeAreaView>
  </Modal>;
}

function AwardButton({ label, primary, disabled, onPress }:
  { label: string; primary?: boolean; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
    <Image source={primary ? art.button_primary : art.button_secondary} resizeMode="stretch" style={styles.background} accessible={false} />
    <Text style={[styles.buttonText, primary && styles.light]}>{label}</Text>
  </Pressable>;
}

const ink = '#4d2919';
const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 8, backgroundColor: 'rgba(27,19,18,0.62)' },
  panel: { maxHeight: '100%', alignItems: 'center', paddingTop: 22, paddingBottom: 18 },
  background: { position: 'absolute', width: '100%', height: '100%' },
  header: { width: '55%', height: 65, alignItems: 'center', justifyContent: 'center', paddingTop: 18 },
  heading: { fontFamily: 'AwardBold', fontSize: 18, color: '#fff5df' },
  scroll: { alignSelf: 'stretch', flex: 1, minHeight: 0 },
  content: { alignItems: 'center', flexGrow: 1, justifyContent: 'center', paddingHorizontal: 8, paddingBottom: 5 },
  hero: { width: '36%', height: 138, alignItems: 'center', justifyContent: 'center' },
  hiddenHero: { height: 153 },
  glow: { position: 'absolute', width: 195, height: 175 },
  medal: { position: 'absolute', width: 155, height: 155 },
  icon: { position: 'absolute', width: 119, height: 119 },
  sparkles: { position: 'absolute', width: '82%', height: 105 },
  nameRibbon: { width: '78%', minHeight: 49, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: 'AwardBold', fontSize: 21, color: ink, textAlign: 'center' },
  condition: { fontFamily: 'AwardBold', color: ink, fontSize: 14, textAlign: 'center', marginTop: 6 },
  note: { color: '#80583b', fontFamily: 'AwardBold', fontSize: 11, textAlign: 'center', marginTop: 4 },
  effect: { width: '100%', minHeight: 58, paddingHorizontal: 8, paddingBottom: 5, alignItems: 'center', justifyContent: 'center', marginTop: 7 },
  effectText: { color: '#a53b24', fontFamily: 'AwardBold', fontSize: 14, textAlign: 'center' },
  equipped: { paddingHorizontal: 12, minHeight: 24, marginTop: 4, justifyContent: 'center' },
  footer: { width: '84%', minHeight: 45, flexDirection: 'row', gap: 7, justifyContent: 'center', marginTop: 3 },
  action: { flex: 1, maxWidth: 225, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  pressed: { opacity: 0.8 },
  buttonText: { fontFamily: 'AwardBold', fontSize: 16, color: ink },
  light: { color: '#fff5df' },
});
