import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { landscapeArt as art } from '../components/landscapeArt';
import { salesArt } from '../components/salesArt';
import { events, type DailyEvent } from '../config/events';
import { winterDate } from '../engine/calendar';
import { channels, type News } from '../engine/news';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { packageImage } from './IngredientShop';
import { newsText } from './newsText';

const images = {
  frame: require('../../assets/pocha/phone/phone_frame_landscape.png'),
  menu: require('../../assets/pocha/phone/phone_menu_icon.png'),
  card: require('../../assets/pocha/phone/phone_message_item.png'),
  sns: require('../../assets/pocha/phone/phone_sns_message_icon.png'),
  supplier: art.prep_icon_inventory,
  influencer: require('../../assets/pocha/phone/event_influencer_icon.png'),
  review: require('../../assets/pocha/phone/event_negative_review_icon.png'),
  boom: require('../../assets/pocha/phone/event_bungeoppang_popularity_icon.png'),
  viral: require('../../assets/pocha/phone/event_viral_video_icon.png'),
};
const ink = '#593820', muted = '#90603a', line = '#d8b888', red = '#c44937';
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { justifyContent: 'center', alignItems: 'center' } as const;
const square = (size: number) => ({ width: size, height: size });
const dot = { ...square(9), borderRadius: 5, backgroundColor: red };
const font = (fontSize: number, color = ink) => ({ fontSize, color, fontFamily: 'MarketBold', includeFontPadding: false });

export function PhoneButton({ compact, unread, open }: { compact: boolean; unread: boolean; open(): void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={unread ? '휴대폰 · 새 소식' : '휴대폰'}
    onPress={open} style={[center, { width: compact ? 48 : 60, height: compact ? 48 : 52 }]}>
    <Image source={images.menu} style={square(compact ? 48 : 52)} />
    {unread && <View style={[dot, { position: 'absolute', top: 2, right: compact ? 2 : 6, ...square(12), borderRadius: 6, borderWidth: 1, borderColor: '#fff1d6' }]} />}
  </Pressable>;
}

function Graphic({ e, size }: { e: DailyEvent; size: number }) {
  const layer = (source: number | undefined, width = 1, left = 0, top = 0, flip = false) =>
    <Image source={source} resizeMode="contain" style={{ position: 'absolute', ...square(size * width),
      left: size * left, top: size * top, transform: [{ scaleY: flip ? -1 : 1 }] }} />;
  let content;
  switch (e.kind) {
    case 'trend': content = layer(salesArt[e.flavor]); break;
    case 'delay': case 'sale': case 'surge':
      content = <>{layer(packageImage(e.ingredient), 0.75)}
        {e.kind === 'delay' ? layer(art.prep_icon_clock, 0.48, 0.51, 0.51) : <>
          {layer(art.prep_icon_price, 0.47, 0.52, 0.21)}
          {layer(e.kind === 'sale' ? art.prep_icon_profit : art.prep_icon_loss, 0.38, 0.61, 0.61, true)}
        </>}</>;
      break;
    default: content = layer(images[e.kind]);
  }
  return <View style={square(size)}>{content}</View>;
}

type Selection = { item: News; scale: number };
function Detail({ item, scale: s }: Selection) {
  const { event: e, result } = item;
  const [visible, setVisible] = useState(false);
  const busy = useGame(state => state.busy);
  const error = useGame(state => state.error);
  const read = useGame(state => state.readNews);
  useEffect(() => {
    if (visible && !item.read && !busy && !error) void read(item.id);
  }, [visible, item, busy, error, read]);
  const { title, description, label, value } = newsText(item);
  const ended = !e.remaining;
  const tone = ended || result === 'pending' ? muted : events[e.kind].positive ? '#37733d' : '#a94631';
  return <View onLayout={() => setVisible(true)} style={{ flex: 1, paddingHorizontal: 21*s }}>
    <View style={[row, { height: 38*s, justifyContent: 'space-between' }]}>
      <Text style={font(14*s, muted)}>{channels[item.channel]}</Text>
      <Text style={font(13*s, item.read ? muted : red)}>{!item.read ? '●  새 소식' : winterDate(item.start)}</Text>
    </View>
    <View style={[row, { height: 82*s, gap: 15*s }]}>
      <View style={[center, { width: 90*s, height: 82*s, backgroundColor: '#f9dba0', borderRadius: 14*s, borderColor: '#c99453', borderWidth: 1 }]}>
        <Graphic e={e} size={72*s} />
      </View>
      <View style={{ flex: 1, gap: 6*s }}>
        <Text adjustsFontSizeToFit numberOfLines={1} style={font(25*s)}>{title}</Text>
        <Text adjustsFontSizeToFit numberOfLines={2} style={font(15*s)}>{description}</Text>
      </View>
    </View>
    <View style={[row, { height: 63*s, marginVertical: 14*s, backgroundColor: '#fcf0d5', paddingHorizontal: 14*s,
      borderWidth: 2*s, borderColor: '#ebce96', borderRadius: 12*s }]}>
      <Text adjustsFontSizeToFit numberOfLines={2} style={[font(17*s), { flex: 1 }]}>{ended ? '당시 ' : ''}{label}</Text>
      <Text style={font(29*s, tone)}>{value}</Text>
    </View>
    <View style={[row, { borderTopWidth: 1, borderColor: line, flex: 1, gap: 10*s }]}>
      <Image source={art.prep_icon_calendar} style={square(26*s)} />
      <Text style={[font(16*s), { flex: 1 }]}>{ended ? winterDate(item.end) : result === 'pending' ? '방문 예정일' : '남은 기간'}</Text>
      <Text style={font(21*s, ended ? muted : ink)}>{ended ? '종료' : result === 'pending' ? '오늘' : e.remaining + '일'}</Text>
    </View>
  </View>;
}

export function Phone({ save, close }: { save: Save; close(): void }) {
  const [s, setScale] = useState(0);
  const news = save.news ?? [];
  const active = news.filter(n => n.event.remaining);
  const past = news.filter(n => !n.event.remaining);
  const unreadPast = past.filter(n => !n.read).length;
  const [id, select] = useState(active[0]?.id);
  const selected = news.find(n => n.id === id);
  // Two headings and four cards fit the 278pt inbox at design size.
  const cardHeight = Math.max(44, 52*s);
  const card = (item: News) => {
    const e = item.event;
    return <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: id === item.id }}
      onPress={() => select(item.id)} style={[row, { height: cardHeight, paddingHorizontal: 13*s, gap: 8*s }]}>
      <Image source={images.card} resizeMode="stretch" style={{ position: 'absolute', width: '100%', height: '100%', left: 0 }} />
      {id === item.id && <View style={{ position: 'absolute', left: 4*s, width: 4*s, height: cardHeight - 12*s, borderRadius: 3, backgroundColor: '#b9783c' }} />}
      <Graphic e={e} size={38*s} />
      <View style={{ flex: 1, gap: 2*s }}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={font(15*s)}>{events[e.kind].name}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={font(13*s, muted)}>{e.remaining ?
          item.result === 'pending' ? '오늘 방문 예정' : '남은 ' + e.remaining + '일' : item.start + '일차 · 종료'}</Text>
      </View>
      <View style={center}>{!item.read && <View style={dot} />}<Text style={font(21*s, muted)}>›</Text></View>
    </Pressable>;
  };
  return <Modal transparent supportedOrientations={['landscape-left', 'landscape-right']} onRequestClose={close}>
    <Image source={art.setup_background} resizeMode="cover" style={{ position: 'absolute', width: '100%', height: '100%' }} />
    <SafeAreaView style={{ flex: 1, backgroundColor: '#22152a55' }}>
      <View style={[center, { flex: 1 }]} onLayout={({ nativeEvent: { layout } }) => setScale(Math.min(layout.width / 780, layout.height / 390))}>
        {s > 0 && <View style={{ width: 780*s, height: 390*s, paddingHorizontal: 41*s, paddingVertical: 30*s }}>
          <Image source={images.frame} style={{ position: 'absolute', left: 0, top: 0, width: 780*s, height: 390*s }} />
          <View style={[row, { height: 52*s, paddingHorizontal: 17*s, gap: 9*s, borderBottomWidth: 1, borderColor: line }]}>
            <Image source={images.sns} style={square(26*s)} />
            <Text accessibilityRole="header" style={[font(23*s), { flex: 1 }]}>소식</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={close} hitSlop={11}
              style={[center, { width: 63*s, height: 32*s, borderRadius: 9*s, backgroundColor: '#fff1d6', borderWidth: 1, borderColor: '#bc874f' }]}>
              <Text style={font(15*s)}>× 닫기</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', flex: 1 }}>
            <ScrollView style={{ width: 245*s, flexGrow: 0, borderRightWidth: 1, borderColor: line }}
              contentContainerStyle={{ paddingHorizontal: 14*s, paddingBottom: 9*s }}>
              {(Object.keys(channels) as News['channel'][]).map(channel => {
                const items = active.filter(n => n.channel === channel);
                return <View key={channel}>
                  <View style={[row, { height: 30*s, gap: 8*s }]}>
                    <Image source={images[channel]} style={square(22*s)} />
                    <Text style={font(16*s)}>{channels[channel]}</Text>
                  </View>
                  {items.length ? items.map(card) : <View style={[center, { height: 55*s, borderRadius: 10*s, borderWidth: 1, borderColor: line }]}>
                    <Text style={font(13*s, muted)}>진행 중인 소식이 없어요.</Text>
                  </View>}
                </View>;
              })}
              {!!past.length && <>
                <Text style={[font(16*s), { marginVertical: 10*s }]}>지난 소식 {past.length}건
                  {!!unreadPast && <Text style={font(13*s, red)}>  ● 미확인 {unreadPast}</Text>}
                </Text>
                {past.map(card)}
              </>}
            </ScrollView>
            {selected ? <Detail key={selected.id} item={selected} scale={s} /> :
              <View style={[center, { flex: 1, gap: 14*s }]}>
                <Image source={images.sns} style={square(60*s)} />
                <Text style={font(18*s, muted)}>{past.length ? '왼쪽에서 지난 소식을 선택하세요.' : '아직 도착한 소식이 없어요.'}</Text>
              </View>}
          </View>
        </View>}
      </View>
    </SafeAreaView>
  </Modal>;
}
