import { useEffect, useState } from 'react';
import { Text, Pressable, ScrollView, View } from 'react-native';
import { Image } from '../components/GameImage';
import { counterArt as art, displayFood } from '../components/counterArt';
import { pochaArt } from '../components/pochaArt';
import { won } from '../components/ui';
import { isRoast, recipes, recipeIds, type RecipeId } from '../config/progression';
import { orderPrice } from '../engine/game';
import { useGame } from '../stores/game';
import type { Customer, Schedule, Shift } from '../types/game';
import { Art, Label, brown, gold, styles as s, useTapGuard } from './CounterParts';
import { orderAction, canSell, saleTarget, shelfLayout, stockFor, type Layout } from './serviceLayout';

type Sales = { shift: Shift; layout: Layout; selected?: Customer; blocked: boolean };
const red = '#bb270d';
const short = (id: RecipeId) => isRoast(id) ? recipes[id].name : id === 'dubai' ? '두바이' : recipes[id].short;
function submit(order: Customer, id: RecipeId, pressed?: string, select?: (id: number) => void) {
  const state = useGame.getState();
  if (state.paused || state.busy || !state.shift) return;
  const action = orderAction(state.shift, order, id, pressed);
  if (action === 'sell') state.serve(order.id);
  if (action === 'select') select?.(order.id);
}

export function Orders({ shift, layout, selected, blocked, schedule, select }: Sales & {
  schedule: Schedule; select: (id: number) => void;
}) {
  const [page, setPage] = useState(0);
  const { customers, elapsed } = shift;
  const { width, top, compact, font } = layout;
  const count = customers.length, pages = Math.ceil(count / 3);
  const first = Math.max(0, Math.min(page, pages - 1)) * 3;
  // When the last page empties, do not jump back to it on the next arrival.
  useEffect(() => { if (page > 0 && page >= pages) setPage(Math.max(0, pages - 1)); }, [page, pages]);
  const selectedIndex = customers.findIndex(c => c.id === selected?.id);
  const outside = selectedIndex >= 0 && (selectedIndex < first || selectedIndex >= first + 3);
  const gap = width * 6 / 568, queue = count > 3 ? width * 106 / 568 : 0;
  const card = count > 3 ? (width - queue) / 3 - gap * 1.5 : width * (count === 2 ? .32 : .31);
  const height = top * (compact ? 84 / 136 : 102 / 159);
  const y = compact ? top * 46 / 136 : top * 52 / 159;
  const tap = useTapGuard();
  function arrow(direction: number) {
    const next = first / 3 + direction;
    const off = next < 0 || next >= pages;
    const urgent = customers.some((c, i) => (direction < 0 ? i < first : i >= first + 3) && c.deadline - elapsed <= 5000);
    return <Pressable accessibilityRole="button" accessibilityLabel={direction < 0 ? '이전 주문' : '다음 주문'}
      disabled={off} onPress={() => setPage(next)} style={{ flex: 1, height: 44, justifyContent: 'center' }}>
      <View style={[s.paper, { marginHorizontal: 1, height: '88%', backgroundColor: off ? '#e3d4bd' : '#ffca3e' }]}>
        <Label size={24} color={off ? '#ab9780' : brown}>{direction < 0 ? '❮' : '❯'}</Label>
        {urgent && <View style={[s.mark, { backgroundColor: red, top: -5 }]}><Label color="white" size={15}>!</Label></View>}
      </View>
    </Pressable>;
  }
  return <View style={{
    position: 'absolute', top: y, left: gap, right: gap, height: top - y, flexDirection: 'row',
    justifyContent: count > 3 ? 'flex-start' : 'center', gap, overflow: 'hidden'
  }}>
    {customers.slice(first, first + 3).map((c, i) => {
      const ids = recipeIds.filter(k => c.items[k]);
      const id = ids[0]!;
      const seconds = Math.ceil((c.deadline - elapsed) / 1000);
      const urgent = seconds <= 5, chosen = selected?.id === c.id;
      const total = won(orderPrice(schedule, c));
      const key = saleTarget(c, id);
      const ready = canSell(shift, c, id, key);
      const tag = c.influencer ? 'SNS ' : c.returning ? '재방문 ' : '';
      const number = first + i + 1;
      const ratio = Math.max(0, Math.min(1, (c.deadline - elapsed) / (c.deadline - c.arrival)));
      return <Pressable key={c.id} disabled={blocked} accessibilityRole="button" accessibilityState={{ selected: chosen }}
        accessibilityLabel={number + '번 ' + tag + ids.map(k => recipes[k].name + ' ' + c.items[k] + '개').join(', ') + ', ' + total + ', ' + seconds + '초 ' + (ready ? '판매 가능' : '재고 부족')}
        onTouchStart={e => tap.begin(key, e)} onTouchMove={tap.move} onTouchCancel={tap.cancel}
        onPress={() => submit(c, id, tap.take(), select)} style={{ width: card, height }}>
        <Image source={c.influencer ? pochaArt.customer.influencer : pochaArt.customer[c.type]} resizeMode="contain"
          style={{ position: 'absolute', right: 0, top: 0, width: '39%', height: '178%' }} />
        <View style={{
          position: 'absolute', left: count > 3 ? '61%' : '58%', top: '56%', width: font, height: font, transform: [{ rotate: '45deg' }],
          backgroundColor: '#fff3d9', borderColor: chosen ? '#ffbf00' : urgent ? '#fa3f12' : '#924317', borderRightWidth: 2, borderTopWidth: 2
        }} />
        <View style={[s.paper, {
          width: count > 3 ? '65%' : '62%', height: '100%', borderRadius: height * .18,
          borderColor: chosen ? '#ffbf00' : urgent ? '#fa3f12' : '#924317', borderWidth: chosen || urgent ? 3 : 1.5, paddingHorizontal: 4, paddingVertical: 3
        }]}>
          {ids.length === 1 ? <>
            <Label size={font * 1.09}>{tag}{recipes[id].name}</Label>
            <View style={[s.row, { flex: 1 }]}>
              <Image source={displayFood[id]} resizeMode="contain" style={{ width: '51%', height: '98%' }} />
              <View style={{ flex: 1, alignItems: 'center' }}>
                <Label size={font * 1.6}>×{c.items[id]}</Label><Label size={font}>{total}</Label>
              </View>
            </View>
          </> : <>
            <View style={{ flex: 1, width: '100%', flexDirection: 'row', flexWrap: 'wrap' }}>
              {ids.map(k => <View key={k} style={[s.row, { width: ids.length > 3 ? '50%' : '100%', height: ids.length > 4 ? '33%' : ids.length > 3 ? '50%' : ids.length === 3 ? '33%' : '50%' }]}>
                <Image source={displayFood[k]} resizeMode="contain" style={{ width: '26%', height: '100%' }} />
                <Text numberOfLines={ids.length > 3 ? 1 : 2} adjustsFontSizeToFit allowFontScaling={false}
                  style={{ flex: 1, marginRight: 4, fontFamily: 'MarketBold', color: brown, fontSize: font * .9 }}>
                  {ids.length > 3 ? short(k) : compact && ids.length === 2 && recipes[k].name.length > 5
                    ? recipes[k].name.replace(/ (\S+)$/, '\n$1') : recipes[k].name}
                </Text>
                <Label size={font * 1.1} style={{ width: font * 1.55, flexShrink: 0, textAlign: 'right' }}>×{c.items[k]}</Label>
              </View>)}
            </View>
            <Label size={font}>{tag}{total}</Label>
          </>}
          <View style={[s.row, { width: '100%', gap: 3 }]}>
            <View style={{ flex: 1, height: font * .8, borderRadius: 6, backgroundColor: '#ecd2b4', borderWidth: 1, borderColor: urgent ? red : '#bd8457', overflow: 'hidden' }}>
              <View style={{ height: '100%', width: ratio * 100 + '%' as `${number}%`, backgroundColor: urgent ? red : ratio < .35 ? '#ff9220' : '#88bd15' }} />
            </View>
            <Label size={font} color={urgent ? red : brown}>{urgent ? '! ' : ''}{seconds}초</Label>
          </View>
        </View>
        {count > 3 && <View style={[s.plaque, {
          position: 'absolute', top: height * 67 / 84, right: card * 4 / 145,
          width: card * 30 / 145, height: height * 16 / 84, backgroundColor: '#23425e', borderWidth: 1, borderColor: '#ffeacb'
        }]}>
          <Label size={font * .92} color="white">{number}번</Label>
        </View>}
      </Pressable>;
    })}
    {count > 3 ? <View style={[s.paper, { position: 'absolute', right: 0, width: queue - gap * 2, height: top - y - 2, paddingBottom: 44 }]}>
      <Label size={font * 1.07}>총 {count}명</Label>
      <Label size={font}>{first + 1}~{Math.min(count, first + 3)}번 표시</Label>
      {outside && <View style={s.plaque}><Label size={font * .95} color={gold}>{selectedIndex < first ? '← ' : ''}선택 {selectedIndex + 1}번{selectedIndex >= first + 3 ? ' →' : ''}</Label></View>}
      <View style={[s.row, { width: 88, height: 44, position: 'absolute', bottom: -2.5 }]}>{arrow(-1)}{arrow(1)}</View>
    </View> : count > 0 && <View style={[s.paper, { position: 'absolute', bottom: 1, right: 2, paddingHorizontal: 9 }]}>
      <Label size={font}>총 {count}명</Label></View>}
  </View>;
}

export function Warmer({ shift, layout, selected, blocked, active }: Sales & { active: RecipeId[] }) {
  const { shelf, font, compact } = layout;
  const { columns, rows, inset, top, step, cell } = shelfLayout(layout, active.length);
  const [offset, setOffset] = useState(0);
  const tap = useTapGuard();
  const overflow = active.length > 6;
  const start = overflow ? Math.min(1, Math.max(0, Math.round(offset / step))) * columns : 0;
  const hidden = active.filter((id, i) => selected?.items[id] && (i < start || i >= start + rows * columns));
  return <View style={{ width: shelf }}>
    <Art source={art.warmer} />
    <Image source={art.awning} resizeMode="stretch" style={{ width: '100%', height: top + 5 }} />
    {overflow && <View style={[s.plaque, s.row, { position: 'absolute', top: 2, height: top - 4, width: '96%', alignSelf: 'center', justifyContent: 'space-around' }]}>
      <Label color="white" size={font * .9}>{start + 1}–{start + 6}/{active.length}</Label>
      <Label color={hidden.length ? gold : 'white'} size={font * .92}>{start ? '▲' : '▼'} {hidden.map(id => recipes[id].name + ' ×' + selected!.items[id]).join(' · ') || (start ? '위로' : '아래로')}</Label>
    </View>}
    <ScrollView style={{ position: 'absolute', left: inset, right: inset, top, height: step * rows, overflow: 'hidden' }}
      scrollEnabled={overflow} bounces={false} snapToInterval={step} onScrollBeginDrag={tap.cancel}
      onMomentumScrollBegin={tap.cancel} onScroll={e => setOffset(e.nativeEvent.contentOffset.y)} scrollEventThrottle={16}
      contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
      {active.map(id => {
        const { count, need, missing } = stockFor(shift, selected, id);
        const split = columns === 2 && (short(id).length >= 3 || count >= 100 || missing > 0);
        const labelHeight = split ? (compact ? 28 : Math.min(step - 4, font * 2.55)) : font * 1.4 + 2;
        const key = selected && saleTarget(selected, id);
        const ready = selected && canSell(shift, selected, id, key);
        const label = short(id) + ' ×' + count.toLocaleString('ko-KR');
        return <Pressable key={id} accessibilityRole="button" disabled={blocked || !ready}
          accessibilityLabel={recipes[id].name + ' ' + count + '개 ' + (missing ? missing + '개 부족' : need ? '주문 판매' : '')}
          onTouchStart={e => key && tap.begin(key, e)} onTouchMove={tap.move} onTouchCancel={tap.cancel}
          onPress={() => selected && submit(selected, id, tap.take())}
          style={{ width: cell, height: step - 3, marginBottom: 3, backgroundColor: '#4a1909ac', borderRadius: 8, alignItems: 'center' }}>
          <Image source={art.shelf} resizeMode="stretch" style={{ width: '100%', height: '28%', position: 'absolute', bottom: labelHeight }} />
          <View style={[s.row, { width: '97%', marginTop: 2, height: step - 7 - labelHeight, justifyContent: 'center', opacity: count ? 1 : .34 }]}>
            {Array.from({ length: columns === 1 && count > 1 ? 2 : 1 }, (_, i) => <Image key={i} source={displayFood[id]} resizeMode="contain"
              style={{ width: columns === 1 ? '53%' : '100%', height: '100%', marginLeft: i ? '-9%' : 0 }} />)}
          </View>
          <View style={[s.paper, {
            position: 'absolute', bottom: 1, width: '96%', borderRadius: 6, paddingVertical: 1,
            height: labelHeight
          }]}>
            <Label size={compact ? 9.67 : font} color={count ? brown : '#856c59'}>{split && !missing ? short(id) : label}</Label>
            {split && <Label size={compact ? 9.67 : font} color={missing ? red : brown}>{missing ? missing + '개 부족' : '×' + count.toLocaleString('ko-KR')}</Label>}
          </View>
          {!!need && <View style={{ position: 'absolute', width: '100%', height: '100%', borderRadius: 8, borderWidth: 2, borderColor: gold }}>
            {!missing ? <View style={[s.mark, { left: 0, top: 0, backgroundColor: '#449700', width: 18, height: 18 }]}><Label color="white" size={12}>✓</Label></View>
              : !split && <View style={[s.plaque, { backgroundColor: red, alignSelf: 'flex-start' }]}><Label color="white" size={font * .9}>{missing}개 부족</Label></View>}
          </View>}
        </Pressable>;
      })}
    </ScrollView>
  </View>;
}
