import Constants from 'expo-constants';
import { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, Vibration, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from '../components/GameImage';
import { useArtwork } from '../hooks/useArtwork';
import { useSettings, volume } from '../stores/settings';
import type { Save } from '../types/game';
import { Book } from './Report';
import { art } from './settingsArt';
import { settingsLayout, sliderGeometry, type Bounds } from './settingsLayout';

const settingsImages = Object.values(art);
const center = { alignItems: 'center', justifyContent: 'center' } as const;
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const absolute = { position: 'absolute' } as const;
const ink = '#492614';

function Frame({ source }: { source: number }) {
  return <Image pointerEvents="none" source={source} resizeMode="stretch"
    style={{ ...absolute, width: '100%', height: '100%' }} />;
}

function icon(source: number, size: number, tintColor?: string) {
  return <Image source={source} resizeMode="contain" style={{ width: size, height: size, tintColor }} />;
}

function label(text: string, fontSize: number, color = ink) {
  return <Text numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false}
    style={{ fontFamily: 'ItemExtraBold', color, fontSize, flexShrink: 1 }}>{text}</Text>;
}

function Slider({ name, value, change, bounds }: {
  name: string; value: number; change: (value: number) => void; bounds: Bounds;
}) {
  const drag = useRef<{ id: number; origin: number; read: (x: number) => number } | null>(null);
  const { radius, center: thumb, grab } = sliderGeometry(bounds.width, value);
  const s = radius / 14;
  const end = () => { drag.current = null; };
  return <View accessible accessibilityRole="adjustable" accessibilityLabel={name}
    accessibilityValue={{ min: 0, max: 100, now: value }}
    accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
    onAccessibilityAction={e => change(volume(value + (e.nativeEvent.actionName === 'increment' ? 5 : -5)))}
    style={{ ...absolute, ...bounds, justifyContent: 'center', ...{ touchAction: 'none' } }}
    onStartShouldSetResponder={() => true}
    onResponderGrant={({ nativeEvent: e }) => {
      const read = grab(e.locationX);
      drag.current = { id: e.identifier, origin: e.pageX - e.locationX, read };
      const next = read(e.locationX);
      if (next !== value) change(next);
    }}
    onResponderMove={({ nativeEvent: e }) => {
      const active = drag.current;
      if (active && active.id === e.identifier) change(active.read(e.pageX - active.origin));
    }}
    onResponderEnd={({ nativeEvent: e }) => { if (e.identifier === drag.current?.id) end(); }}
    onResponderRelease={end} onResponderTerminate={end}>
    <View pointerEvents="none" style={{ height: 14*s, marginHorizontal: 2*s, borderRadius: 7*s,
      overflow: 'hidden', backgroundColor: '#C8B9AA' }}>
      {value > 0 && <View style={{ width: thumb - 2*s, height: '100%',
        backgroundImage: 'linear-gradient(#FFC12D, #FF8506)' }}>
        <View style={{ marginTop: 2*s, marginLeft: 4*s, height: 3*s, backgroundColor: '#ffeb84', borderRadius: 2*s }} />
      </View>}
      <View style={{ ...StyleSheet.absoluteFill, borderRadius: 7*s, borderWidth: 1.4*s,
        borderColor: value ? '#914414' : '#907C69' }} />
    </View>
    <View pointerEvents="none" style={{ ...absolute, left: thumb - radius, width: radius*2, height: radius*2,
      borderRadius: radius, borderColor: '#A65317', borderWidth: 1.6*s, overflow: 'hidden',
      backgroundImage: 'linear-gradient(#FFFDEB, #FFD776)' }}>
      <View style={{ flex: 1, borderRadius: radius, borderWidth: 1.4*s, borderColor: '#fffce8' }} />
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
  const screen = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const width = screen.width - inset.left - inset.right;
  const height = screen.height - inset.top - inset.bottom;
  const { s, box, frame, targets, first, middle, last, header, title, bottom } = settingsLayout(width, height, screen);
  const back = records ? () => showRecords(false) : close;
  const devMenu = __DEV__ && manage && review ? () => Alert.alert('개발 메뉴', undefined, [
    { text: '가게 관리', onPress: manage }, { text: '개발 검수', onPress: review }, { text: '취소', style: 'cancel' },
  ]) : undefined;
  const section = (cx: number, w: number, text: string) => <>
    <View style={{ ...absolute, left: box(cx, header, w, 0).left, top: header, width: w*s,
      height: bottom - header - 30*s, backgroundColor: '#fff8e9', borderRadius: 14*s,
      borderWidth: 1.2*s, borderColor: '#e7b170' }} />
    <View style={{ ...absolute, ...center, ...box(cx, header, 157, 32) }}>
      <Frame source={art.section} />{label(text, 15*s, '#fff7e4')}
    </View>
  </>;
  const divider = (cx: number, y: number, w: number) =>
    <View style={{ ...absolute, ...box(cx, y, w, 1), borderTopWidth: s, borderColor: '#e7a45f', borderStyle: 'dashed' }} />;
  const action = (bounds: Bounds, text: string, source: number, press?: () => void) =>
    <Pressable accessibilityRole="button" accessibilityLabel={text} disabled={!press} onPress={press}
      style={({ pressed }) => ({ ...absolute, ...bounds, ...center, opacity: !press ? 0.48 : pressed ? 0.75 : 1 })}>
      <View style={{ ...row, width: '100%', height: 48*s }}>
        <Frame source={art.management} />
        <View style={{ marginHorizontal: 13*s }}>{icon(source, 29*s)}</View>
        <View style={{ flex: 1 }}>{label(text, 14.5*s)}</View><View style={{ width: 11*s, height: 11*s, marginRight: 17*s, borderRightWidth: 3*s,
          borderTopWidth: 3*s, borderColor: '#99511d', transform: [{ rotate: '45deg' }] }} />
      </View>
    </Pressable>;
  if (!useArtwork(settingsImages)) return null;
  return <Modal supportedOrientations={['landscape-left', 'landscape-right']} onRequestClose={back} animationType="fade">
    {records && save ? <Book save={save} mode="records" back={back} /> :
    <View style={{ flex: 1 }}>
      <Image source={art.alley} blurRadius={4} resizeMode="cover" style={{ ...absolute, width: '100%', height: '100%' }} />
      <View style={{ ...StyleSheet.absoluteFill, backgroundColor: '#100e2888' }} />
      <View style={{ marginLeft: inset.left, marginTop: inset.top, width, height }}>
        <View style={{ ...absolute, ...frame }}><Frame source={art.frame} /></View>
        <Pressable disabled={!devMenu} onLongPress={devMenu}
          style={{ ...absolute, ...center, ...box(422, header - 50*s, 268, 63) }}>
          <Frame source={art.ribbon} />
          <View style={{ ...row, gap: 15*s, bottom: 8*s }}>
            {icon(art.gear, 22*s, '#fff9dc')}{label('설정', 22*s, '#fff9dc')}
          </View>
        </Pressable>
        {section(281, 361, '게임 환경 설정')}
        {section(606, 273, '게임 관리')}
        {divider(281, (first + middle)/2, 327)}
        {divider(281, (middle + last)/2, 327)}
        {ready && (['bgm', 'sfx', 'vibration'] as const).map((key, i) => {
          const name = ['배경음악', '효과음', '진동 효과'][i]!;
          const y = [first, middle, last][i]!;
          return <View key={key} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
            <View style={{ ...absolute, ...row, ...box(174, y, 114, 32), gap: 9*s }}>
              {icon(art[key], 28*s)}{label(name, 14.5*s)}
            </View>
            {key === 'vibration' ? <>
              <View style={{ ...absolute, ...box(344, last, 212, 34), backgroundColor: '#f6dfbf',
                borderWidth: s, borderColor: '#dca15d', borderRadius: 10*s }} />
              {[true, false].map(on => {
                const selected = values.vibration === on;
                const text = on ? '켜기' : '끄기';
                return <Pressable key={text} accessibilityRole="button" accessibilityLabel={text}
                  accessibilityState={{ selected }} style={{ ...absolute, ...center, ...(on ? targets.on : targets.off) }}
                  onPress={() => {
                    if (selected) return;
                    update({ vibration: on });
                    if (on) Vibration.vibrate(35);
                  }}>
                  <View style={[center, { width: '100%', height: 34*s }, selected && {
                    borderRadius: 10*s, borderWidth: 1.5*s, borderColor: '#ad570e',
                    backgroundImage: 'linear-gradient(#ffda66, #ffac0e)' }]}>
                    <View style={[center, row, { width: '100%', height: '100%', gap: 12*s },
                      selected && { borderRadius: 8*s, borderColor: '#fff4ad', borderWidth: s }]}>
                      {selected && <View style={{ width: 8*s, height: 14*s, borderBottomWidth: 3*s, borderRightWidth: 3*s,
                        borderColor: '#713601', transform: [{ rotate: '42deg' }], marginBottom: 4*s }} />}
                      {label(text, 14*s, selected ? ink : '#804322')}
                    </View>
                  </View>
                </Pressable>;
              })}
            </> : <>
              <Slider bounds={targets[key]} name={name} value={values[key]} change={v => update({ [key]: v })} />
              <View style={{ ...absolute, ...center, ...box(428, y, 44, 26), borderRadius: 7*s,
                backgroundColor: '#ffebca', borderWidth: s, borderColor: '#e3b47f' }}>
                {label(values[key] + '%', 13*s)}
              </View>
            </>}
          </View>;
        })}
        {action(targets.records, '연차별 경영 기록', art.annual_records, save ? () => showRecords(true) : undefined)}
        {action(targets.title, '타이틀로 돌아가기', art.return_title, onTitle ?? close)}
        {divider(606, title + 35*s, 230)}
        <View style={{ ...absolute, ...center, ...box(606, title + 62*s, 258, 45), gap: 5*s }}>
          {label('모락모락 : 길거리 장사 타이쿤', 12.5*s, '#804322')}
          {label('v' + (Constants.expoConfig?.version ?? '0.1.0'), 11*s, '#995c32')}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="설정 닫기" onPress={close}
          style={{ ...absolute, ...center, ...targets.cross }}>{icon(art.close, 34*s)}</Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={close}
          style={{ ...absolute, ...center, ...targets.close }}>
          <View style={{ ...center, width: '100%', height: 41*s }}>
            <Frame source={art.close_button} />{label('닫기', 17*s, '#fff6df')}
          </View>
        </Pressable>
        {!!error && <View style={{ ...absolute, ...center, ...box(214, bottom, 208, 32) }}>{label(error, 12*s)}</View>}
      </View>
    </View>}
  </Modal>;
}
