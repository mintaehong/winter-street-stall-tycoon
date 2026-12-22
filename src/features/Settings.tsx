import { MenuRibbon } from '../components/MenuRibbon';
import Constants from 'expo-constants';
import { useEffect, useRef, useState } from 'react';
import { Image, ImageBackground, Modal, Pressable, ScrollView, StyleSheet, Text, Vibration, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSettings, volume } from '../stores/settings';
import type { Save } from '../types/game';
import { growthHints } from '../config/naturalGrowth';
import { growthCaps, statKeys, statLabels } from '../config/balance';
import { Book } from './Report';
import { art } from './settingsArt';

const center = { alignItems: 'center', justifyContent: 'center' } as const;
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const line = { borderTopWidth: 1, borderTopColor: '#a65c323d' };
const ink = '#492614';

function Frame({ source }: { source: number }) {
  // Native percentage sizes exclude parent padding. Pin the frame to all four outer edges.
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image source={source} resizeMode="stretch" style={{ width: '100%', height: '100%' }} />
  </View>;
}

function icon(source: number, size: number) {
  return <Image source={source} resizeMode="contain" style={{ width: size, height: size }} />;
}

function label(text: string, fontSize: number, color = ink) {
  return <Text numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false}
    style={{ fontFamily: 'MarketBold', color, fontSize, flexShrink: 1 }}>{text}</Text>;
}

function Slider({ name, value, change, small }: {
  name: string; value: number; change: (value: number) => void; small: boolean;
}) {
  const [width, resize] = useState(0);
  const start = useRef(0);
  const thumb = small ? 17 : 20;
  const filled = width * value / 100;
  const move = (x: number) => {
    if (width) change(volume(x * 100 / width));
  };
  return <View style={{ ...row, flex: 1, gap: thumb / 2 + 3 }}>
    <View accessible accessibilityRole="adjustable" accessibilityLabel={name}
      accessibilityValue={{ min: 0, max: 100, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={e => change(volume(value + (e.nativeEvent.actionName === 'increment' ? 5 : -5)))}
      style={{ flex: 1, height: 44, justifyContent: 'center', ...{ touchAction: 'none' } }}
      onLayout={e => resize(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderGrant={({ nativeEvent: e }) => {
        start.current = e.pageX - e.locationX;
        move(e.locationX);
      }}
      onResponderMove={e => move(e.nativeEvent.pageX - start.current)}>
      <View pointerEvents="none" style={{ height: small ? 8 : 10, justifyContent: 'center' }}>
        <View style={{ ...StyleSheet.absoluteFill, overflow: 'hidden', borderRadius: 4 }}>
          <Frame source={art.slider_track} />
          {filled > 0 && <View style={{ width: filled, height: '100%', overflow: 'hidden' }}>
            <View style={{ width, height: '100%' }}><Frame source={art.slider_fill} /></View>
          </View>}
          <View style={{ ...StyleSheet.absoluteFill, borderWidth: 1, borderColor: '#88482c', borderRadius: 4 }} />
        </View>
        <View style={{ position: 'absolute', left: filled - thumb / 2 }}>{icon(art.slider_thumb, thumb)}</View>
      </View>
    </View>
    <View style={{ ...center, width: small ? 43 : 49, height: small ? 21 : 24 }}>
      <Frame source={art.value_frame} />{label(value + '%', small ? 11 : 13)}
    </View>
  </View>;
}

type Props = {
  save?: Save | null; close: () => void; onTitle?: () => void;
  manage?: () => void; review?: () => void;
};

export function Settings({ save, close, onTitle, manage, review }: Props) {
  const { values, load, ready, update, error } = useSettings();
  useEffect(() => { void load(); }, [load]);
  const [records, showRecords] = useState(false);
  const [attributes, showAttributes] = useState(false);
  const screen = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const width = Math.min(840, screen.width - Math.max(screen.width < 640 ? 36 : 104, inset.left + inset.right + 38));
  const height = Math.min(406, screen.height - inset.top - inset.bottom - (screen.height < 350 ? 18 : 36));
  const small = width < 630 || height < 320;
  const font = small ? 12 : 14;
  const size = small ? 22 : 27;
  const dev = __DEV__ && manage && review;
  const panel = { paddingHorizontal: small ? 13 : 21, paddingVertical: small ? 9 : 12 };
  const lastRow = { flex: 1, minHeight: dev ? 62 : 44 };
  const heading = (text: string) => <View style={{ ...center, width: small ? 130 : 158, height: small ? 24 : 28, alignSelf: 'center', marginBottom: 4 }}>
    <Frame source={art.section_label} />{label(text, small ? 13 : 15, '#fff4dc')}
  </View>;
  const action = (text: string, source: number, press?: () => void) =>
    <Pressable accessibilityRole="button" accessibilityLabel={text} disabled={!press} onPress={press}
      style={({ pressed }) => ({ ...center, flex: 1, minHeight: 44,
        opacity: !press ? 0.48 : pressed ? 0.75 : 1 })}>
      <View style={{ ...row, width: '100%', maxWidth: 286, height: small ? 38 : 44, paddingHorizontal: small ? 9 : 14, gap: 7 }}>
        <Frame source={art.management_button} />{icon(source, size)}
        <View style={{ flex: 1 }}>{label(text, font)}</View>{icon(art.chevron, 14)}
      </View>
    </Pressable>;
  const back = attributes ? () => showAttributes(false) : records ? () => showRecords(false) : close;
  return <Modal supportedOrientations={['landscape-left', 'landscape-right']} onRequestClose={back} animationType="fade">
    {attributes && save ? <ImageBackground source={art.alley} style={{ flex: 1, ...center }}>
      <View style={{ width, height, padding: 18 }}>
        <Frame source={art.section_frame} />
        {heading('능력치 상세')}
        <ScrollView>{statKeys.map(key => <View key={key} style={{ paddingVertical: 5 }}>
          {label(statLabels[key] + '　초기 ' + (save.career?.initialStats ?? save.character.stats)[key] +
            '　현재 ' + save.currentStats[key] + '　성장 +' + (save.growthCounts?.[key] ?? 0) +
            '　상한 ' + (save.growthLimits ?? growthCaps)[key], font)}
          {label(growthHints[key], font)}
        </View>)}</ScrollView>
        <Pressable accessibilityRole="button" onPress={back} style={{ ...center, minHeight: 44 }}>{label('닫기', font)}</Pressable>
      </View>
    </ImageBackground> : records && save ? <Book save={save} mode="records" back={back} /> :
    <ImageBackground source={art.alley} style={{ ...center, flex: 1, paddingLeft: inset.left, paddingRight: inset.right,
      paddingTop: inset.top + 4, paddingBottom: inset.bottom }}>
      <View style={{ width, height, alignItems: 'center', paddingHorizontal: small ? 12 : 17,
        paddingTop: small ? 39 : 46, paddingBottom: small ? 6 : 8, gap: small ? 2 : 5 }}>
        <Frame source={art.frame} />
        <View style={{ position: 'absolute', top: -3 }}>
          <MenuRibbon title="설정" height={small ? 38 : 44}>{icon(art.gear, 22)}</MenuRibbon>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="설정 닫기" onPress={close}
          style={{ ...center, position: 'absolute', right: 6, top: -1, width: 44, height: 44 }}>
          <View style={{ ...center, width: 31, height: 31 }}><Frame source={art.close_square} />{icon(art.close, 15)}</View>
        </Pressable>
        <View style={{ width: '100%', flexDirection: 'row', flex: 1, gap: small ? 6 : 10 }}>
          <View style={{ flex: 56, ...panel }}>
            <Frame source={art.section_frame} />
            {heading('게임 환경 설정')}
            {ready && (['bgm', 'sfx', 'vibration'] as const).map((key, i) => {
              const name = ['배경음악', '효과음', '진동 효과'][i]!;
              return <View key={key} style={[row, i === 2 ? lastRow : { flex: 1 }, i > 0 && line]}>
                <View style={{ ...row, width: '42%', gap: 4 }}>{icon(art[key], size)}{label(name, font)}</View>
                {key === 'vibration' ? <View style={{ ...row, flex: 1 }}>
                  {[true, false].map(on => <Pressable key={String(on)} accessibilityRole="button"
                    accessibilityState={{ selected: values.vibration === on }}
                    onPress={() => {
                      if (values.vibration === on) return;
                      update({ vibration: on });
                      if (on) Vibration.vibrate(35);
                    }} style={{ ...center, flex: 1, height: 44 }}>
                    <View style={{ ...center, width: '100%', height: small ? 26 : 30 }}>
                      <Frame source={values.vibration === on ? art.toggle_selected : art.toggle_unselected} />
                      {label(on ? '켜기' : '끄기', font)}
                    </View>
                  </Pressable>)}
                </View> : <Slider small={small} name={name} value={values[key]} change={v => update({ [key]: v })} />}
              </View>;
            })}
          </View>
          <View style={{ flex: 44, ...panel }}>
            <Frame source={art.section_frame} />
            {heading('게임 관리')}
            {action('능력치 상세', art.annual_records, save ? () => showAttributes(true) : undefined)}
            {action('연차별 경영 기록', art.annual_records, save ? () => showRecords(true) : undefined)}
            {action('타이틀로 돌아가기', art.return_title, onTitle ?? close)}
            <View style={{ ...lastRow, ...line, justifyContent: 'center' }}>
              {dev && <View style={row}>
                {([['가게 관리', manage], ['개발 검수', review]] as const).map(([text, press]) =>
                  <Pressable key={text} accessibilityRole="button" onPress={press}
                    style={{ ...center, flex: 1, height: 44 }}>{label(text, font, '#87451f')}</Pressable>)}
              </View>}
              <View style={{ ...row, justifyContent: 'space-between', height: 17 }}>
                {label(error || '겨울 살아남기 타이쿤', small ? 10 : 11)}
                {label('v ' + Constants.expoConfig?.version, small ? 10 : 11, '#986139')}
              </View>
            </View>
          </View>
        </View>
        <Pressable accessibilityRole="button" onPress={close} style={{ ...center, height: 44, width: '46%', maxWidth: 320 }}>
          <View style={{ ...center, width: '100%', height: small ? 32 : 36 }}>
            <Frame source={art.close_button} />{label('닫기', small ? 15 : 17, '#fff6df')}
          </View>
        </Pressable>
      </View>
    </ImageBackground>}
  </Modal>;
}
