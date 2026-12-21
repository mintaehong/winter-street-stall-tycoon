import { useEffect, useState, type ReactNode } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ItemIcon } from '../components/ItemIcon';
import { landscapeArt as art } from '../components/landscapeArt';
import { salesArt } from '../components/salesArt';
import { won } from '../components/ui';
import { fameEnabled } from '../config/fame';
import { attendanceRewards, itemIds, items, policy, type Item } from '../config/items';
import { totalOperatingDays, winterDate } from '../engine/calendar';
import { itemDaysLeft, localDate } from '../engine/items';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';


const check = require('../../assets/pocha/market/ui/check.png');
const tabs = ['보관함', '아이템 상점', '출석 보상'] as const;
const descriptions = {
  sns: '신규 고객 +' + items.sns.bonus + '% · ' + items.sns.days + '일',
  fame: '유명세 획득량 +' + items.fame.bonus + '% · ' + items.fame.days + '일',
  preserve: '보유 재료 유통기한 ' + items.preserve.days + '일 연장',
  grant: '폐업 직전 필수 지출 부족액 지원',
};
const rewardText = (r: Item | 'grant' | 'random' | number) => typeof r === 'number' ? won(r)
  : r === 'grant' ? '긴급 생계 지원금' : r === 'random' ? '랜덤 아이템' : items[r].name;
const ink = '#58351f', muted = '#936243', light = '#fff2d5', green = '#317437', red = '#a54128';
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { justifyContent: 'center', alignItems: 'center' } as const;
const square = (size: number) => ({ width: size, height: size });

function Face({ source, gold = false }: { source: number; gold?: boolean }) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image source={source} accessible={false} fadeDuration={0} resizeMode="stretch" style={{ width: '100%', height: '100%' }} />
    {gold && <View style={[StyleSheet.absoluteFill, { borderRadius: 12, backgroundColor: '#d990153d' }]} />}
  </View>;
}

// Stretch the paper between the two wooden rails, keeping the rails narrow.
function Board() {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
    {[0, 1, 2].map(i => <View key={i} style={{ flex: i === 1 ? 6 : 1, overflow: 'hidden' }}>
      <Image source={art.setup_stats_frame} accessible={false} fadeDuration={0} resizeMode="stretch"
        style={{ height: '100%', width: i === 1 ? '200%' : '400%', left: i === 0 ? 0 : i === 1 ? '-50%' : '-300%' }} />
    </View>)}
  </View>;
}

function Label({ children, size, color = ink, lines = 1, regular = false }: {
  children: ReactNode; size: number; color?: string; lines?: number; regular?: boolean;
}) {
  return <Text numberOfLines={lines} adjustsFontSizeToFit style={{ fontFamily: regular ? 'MarketRegular' : 'MarketBold',
    fontSize: size, color, flexShrink: 1, textAlign: 'center', includeFontPadding: false }}>{children}</Text>;
}

function Action({ label, disabled, press, height, size, children }: {
  label: string; disabled: boolean; press(): void; height: number; size: number; children: string;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    accessibilityState={{ disabled }} hitSlop={{ top: 6, bottom: 6 }} onPress={press} style={[center, { height, width: '100%' }]}>
    {({ pressed }) => <>
      <Face source={disabled ? art.prep_start_button_disabled : pressed ? art.prep_start_button_pressed : art.prep_start_button} />
      <Text adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: 'MarketBold', fontSize: size, color: light,
        maxWidth: '92%', textShadowColor: '#58280e', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } }}>{children}</Text>
    </>}
  </Pressable>;
}

export function Items({ save, close }: { save: Save; close(): void }) {
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [tab, setTab] = useState<typeof tabs[number]>('보관함');
  const [message, setMessage] = useState('');
  const [date, setDate] = useState(localDate);
  useEffect(() => {
    const timer = setInterval(() => setDate(localDate()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 1800);
    return () => clearTimeout(timer);
  }, [message]);
  const { busy, error, claim, buyItem, useItem: consume } = useGame();
  const { support, attendance } = save;
  const shop = support?.shop;
  const claimed = !!attendance && attendance.date >= date;
  const progress = !claimed && attendance?.step === attendanceRewards.length ? 0 : attendance?.step ?? 0;
  const store = tab === '아이템 상점';
  // 844 × 390 reference. Keep the board inside the measured safe area.
  const width = Math.min(1080, area.width * (area.width < 780 ? .99 : .95), area.height * 2.19);
  const height = Math.min(area.height * .95, width * .55);
  const x = width / 792, y = height / 370;
  const s = Math.min(x, y);
  const font = (pt: number) => Math.max(10, pt * Math.min(y, x * 1.1));
  const count = (id: Item | 'grant') => id === 'grant' ? attendance?.grants ?? 0 :
    (support?.purchased?.[id] ?? 0) + (attendance?.bag[id] ?? 0);
  const remaining = (id: Item) => itemDaysLeft(save, id);
  const unavailable = (id: Item) => id === 'fame' && !fameEnabled;
  async function transact(id: Item) {
    const ok = await (store ? buyItem(id) : consume(id));
    setMessage(ok ? items[id].name + (store ? ' 구매 완료' : ' 사용 완료') : '사용할 수 있는 재료가 없습니다.');
  }

  function inventory(id: Item | 'grant') {
    const name = rewardText(id);
    return <View key={id} style={[row, { flex: 1, height: '100%', paddingLeft: 12*x, paddingRight: 17*x, gap: 12*x }]}>
      <Face source={art.product_card_default} />
      <ItemIcon id={id} size={98*s} />
      <View style={{ flex: 1, height: '100%', paddingTop: 12*y, paddingBottom: 10*y, justifyContent: 'space-between' }}>
        <View style={[row, { justifyContent: 'space-between', gap: 4 }]}>
          <Label size={font(17)}>{name}</Label><Label size={font(16)}>{count(id)}개</Label>
        </View>
        <View style={{ alignItems: 'flex-start' }}>
          <Label size={font(13)} color={muted} regular>{descriptions[id]}</Label>
        </View>
        <View style={{ alignSelf: 'flex-end', width: id === 'grant' ? '100%' : '42%', height: 28*y,
          justifyContent: 'center', alignItems: 'flex-end' }}>
          {id === 'grant' ? <Label size={font(12)} color={red}>폐업 직전에만 사용 가능</Label> :
            <Action label={name + ' 사용'} height={28*y} size={font(15)} press={() => void transact(id)}
              disabled={busy || unavailable(id) || !count(id) || remaining(id) > 0}>
              {unavailable(id) ? '유명세 비활성' : remaining(id) > 0 ? remaining(id) + '일 남음' : '사용'}
            </Action>}
        </View>
      </View>
    </View>;
  }

  function product(id: Item) {
    const item = items[id];
    const sold = shop?.sold?.includes(id) ?? false;
    return <View key={id} style={{ flex: 1, paddingHorizontal: 18*x, paddingVertical: 16*y }}>
      <Face source={art.product_card_default} />
      <View style={[row, { flex: 1, gap: 6*x, paddingBottom: 10*y }]}>
        <ItemIcon id={id} size={135*s} />
        <View style={{ flex: 1, height: '100%', alignItems: 'flex-start', justifyContent: 'space-around' }}>
          <Label size={font(19)}>{item.name}</Label>
          <Label size={font(13)} color={muted} regular>{descriptions[id].replace('보유 재료 ', '')}</Label>
          <Label size={font(13)} color={muted}>보유 {count(id)}개</Label>
          <View style={[row, { gap: 10*x }]}><ItemIcon id="cash" size={21*s} /><Label size={font(24)}>{won(item.price)}</Label></View>
        </View>
      </View>
      <View style={{ borderTopWidth: 1, borderColor: '#d6ae73', paddingTop: 13*y }}>
        <Action height={33*y} size={font(17)} label={item.name + (sold ? ' 품절' : ' ' + won(item.price) + ' 구매')}
          press={() => void transact(id)} disabled={busy || sold || unavailable(id) || save.cash < item.price}>
          {sold ? '품절' : unavailable(id) ? '유명세 비활성' : save.cash < item.price ? '자금 부족' : '구매하기'}
        </Action>
      </View>
    </View>;
  }

  function dayCard(reward: typeof attendanceRewards[number], index: number) {
    const done = index < progress;
    const today = index === progress && !claimed;
    const shown = attendance && index + 1 === progress ? attendance.reward : reward;
    const icon = typeof shown === 'number' ? 'cash' : shown;
    return <View key={index} style={{ flex: 1, height: '100%', alignItems: 'center', paddingTop: 10*y, paddingBottom: 5*y }}>
      <Face source={art.product_card_default} gold={today} />
      <Label size={font(16)}>{index + 1}일차</Label>
      <View style={[center, { flex: 1, width: '100%' }]}>
        <ItemIcon id={icon} size={(icon === 'cash' ? 41 : icon === 'random' ? 60 : 70)*s} />
        {icon === 'random' && <Text style={{ position: 'absolute', top: '5%', right: '19%', color: '#8e4c20',
          fontFamily: 'MarketBold', fontSize: font(20), textShadowColor: light, textShadowRadius: 2 }}>?</Text>}
      </View>
      <View style={[center, { height: 37*y, width: '94%' }]}>
        <Label size={font(shown === 'grant' ? 12 : 14)} lines={2}>{shown === 'grant' ? '긴급 생계\n지원금' : rewardText(shown)}</Label>
      </View>
      <View style={[row, center, { height: 24*y, width: '92%', gap: 4*s },
        today && { borderColor: '#ce9042', borderWidth: 1, backgroundColor: '#ffe6a9', borderRadius: 6 }]}>
        {done && <Image source={check} style={square(12*s)} />}
        <Label size={font(12)} color={today ? '#994a21' : done ? green : muted} regular={!today && !done}>
          {today ? '오늘 수령 가능' : done ? '수령 완료' : '수령 예정'}
        </Label>
      </View>
    </View>;
  }

  return <Modal transparent supportedOrientations={['landscape-left', 'landscape-right']} onRequestClose={close}>
    <SafeAreaView style={{ flex: 1, backgroundColor: '#130e2188' }}>
      <View style={[center, { flex: 1 }]} onLayout={({ nativeEvent: { layout } }) => setArea(layout)}>
        {!!width && <View style={{ width, height, paddingHorizontal: 26*x, paddingTop: 7*y, paddingBottom: 26*y }}>
          <Board />
          <View style={[row, { height: 42*y, marginBottom: 6*y }]}>
            <View style={[center, { width: 178*x, height: 38*y, marginLeft: -9*x }]}>
              <Face source={art.prep_header} /><Label size={font(22)} color={light}>아이템</Label>
            </View>
            <View style={[center, { flex: 1, paddingHorizontal: 4 }]}>
              <Label size={font(12)} color={error ? red : green} lines={2}>{error ?? message}</Label>
            </View>
            <View style={[row, { width: 204*x, height: 34*y, paddingHorizontal: 11*x, gap: 6*x }]}>
              <Face source={art.prep_cash_frame} /><ItemIcon id="cash" size={19*s} />
              <Label size={font(13)}>보유 자금</Label>
              <View style={{ flex: 1, alignItems: 'flex-end' }}><Label size={font(18)}>{won(save.cash)}</Label></View>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={close} hitSlop={7}
              style={[center, square(34*s), { marginLeft: 10*x, marginRight: -9*x }]}>
              <Face source={salesArt.close_button} />
              <Image source={salesArt.close} style={square(25*s)} resizeMode="contain" />
            </Pressable>
          </View>
          <View style={[row, { height: 36*y, gap: 9*x }]}>
            {tabs.map(t => <Pressable key={t} accessibilityRole="tab" accessibilityState={{ selected: tab === t }}
              onPress={() => { setTab(t); setMessage(''); }} hitSlop={3} style={[center, { flex: 1, height: '100%' }]}>
              <Face source={art.prep_menu_button_default} gold={tab === t} />
              <Label size={font(16)}>{t}</Label>
              {tab === t && <View style={{ position: 'absolute', bottom: 3*y, height: 3*y, width: '56%', backgroundColor: '#a66b2a', borderRadius: 3 }} />}
            </Pressable>)}
          </View>
          {tab === '보관함' ? <>
            <View style={{ flex: 1, marginTop: 13*y, gap: 10*y }}>
              <View style={[row, { flex: 1, gap: 10*x }]}>{inventory('sns')}{inventory('preserve')}</View>
              <View style={[row, { flex: 1, gap: 10*x }]}>{inventory('fame')}{inventory('grant')}</View>
            </View>
            <View style={[center, { height: 29*y, paddingTop: 3*y }]}>
              <Label size={font(12)} regular color={muted}>구매품부터 사용하며, 출석 아이템은 다음 회차에도 유지됩니다.</Label>
            </View>
          </> : <>
            <View style={[row, { height: 40*y, gap: 7*x, paddingHorizontal: 10*x }]}>
              <Image source={art.prep_icon_calendar} style={square(22*s)} />
              <Label size={font(14)}>{store ? shop && shop.refresh <= totalOperatingDays ?
                '다음 갱신 · ' + winterDate(shop.refresh).replace(' · ', ' ') : '이번 회차 마지막 판매 기간' : date.replaceAll('-', '.')}</Label>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Label size={font(13)} regular color={muted}>{store ? '상품별 1회 구매 · ' + policy.period + '일마다 갱신' :
                  attendanceRewards.length + '일 순환 · 매일 한 번, 쉬어도 이어서 수령'}</Label>
              </View>
            </View>
            {store ? <View style={{ flex: 1, flexDirection: 'row', gap: 10*x }}>{shop?.goods.map(product)}</View> : <>
              <View style={[row, { flex: 1, gap: 7*x }]}>{attendanceRewards.map(dayCard)}</View>
              <View style={{ alignSelf: 'center', width: '40%', marginTop: 13*y }}>
                <Action height={35*y} size={font(17)} disabled={busy || claimed} press={() => void claim()}
                  label={claimed ? '수령 완료' : (progress + 1) + '일차 보상 받기'}>
                  {claimed && attendance ? rewardText(attendance.reward) + ' 수령 완료' : (progress + 1) + '일차 보상 받기'}
                </Action>
              </View>
            </>}
          </>}
        </View>}
      </View>
    </SafeAreaView>
  </Modal>;
}
