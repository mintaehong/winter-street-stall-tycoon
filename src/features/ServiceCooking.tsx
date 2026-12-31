import { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Image } from '../components/GameImage';
import { counterArt as art } from '../components/counterArt';
import { landscapeArt } from '../components/landscapeArt';
import { flowerStages } from '../components/flowerArt';
import { recipeArt } from '../components/recipeArt';
import { overviewArt } from '../components/overviewArt';
import { portraits } from '../components/staffArt';
import { Baskets, Drawers } from './Roaster';
import { roasterArt } from '../components/roasterArt';
import { isRoast, batterFor, fillingFor, recipes, type RecipeId } from '../config/progression';
import type { Ingredient } from '../config/balance';
import { cookTiming, slotStatus } from '../engine/game';
import { freePortions, titleEffect } from '../engine/progression';
import { attendance, ownsSlot } from '../engine/staff';
import { useGame } from '../stores/game';
import type { Save, Shift, Slot } from '../types/game';
import { Art, Label, gold, styles as s, teal, useTapGuard } from './CounterParts';
import { CrisisButton } from './Rewards';
import type { Layout } from './serviceLayout';
import { recentCollection, staffStatus } from './staffStatus';

const fillingImage = (id: RecipeId) => recipeArt(id === 'beans' ? 'flowerBeans' : id === 'cream' ? 'flowerCream' : id)?.filling;
type Props = { save: Save; shift: Shift; layout: Layout; blocked: boolean; active: RecipeId[] };

function Well({ slot, status, auto, collected, elapsed, font }: {
  slot: Slot; status: ReturnType<typeof slotStatus>; auto: boolean; collected: boolean; elapsed: number; font: number;
}) {
  // Staff commit all three layers at once. Show them against that same start time.
  const age = elapsed - (slot.startedAt ?? -Infinity);
  const stage = collected && status === 'empty' ? 'ready' : auto && status === 'cook' && age < 600
    ? age < 300 ? 'batter' : 'filled' : status;
  const flavor = 'flavor' in slot && stage !== 'batter' ? slot.flavor : undefined;
  const filling = flavor && fillingImage(flavor);
  const ready = stage === 'ready', burnt = stage === 'burnt', turn = stage === 'turn';
  const source = slot.flower ? ready ? flowerStages.cooked : burnt ? flowerStages.burnt :
    stage === 'empty' ? flowerStages.empty : stage === 'filled' || stage === 'batter' ? flowerStages.batter :
      stage === 'cook' ? flowerStages.covered : flowerStages.flipped
    : ready ? art.ready : burnt ? landscapeArt.fish_burnt : stage === 'empty' ? art.empty :
      stage === 'batter' || stage === 'filled' ? art.dough : stage === 'cook' ? art.covered : art.turn;
  const size = Math.min(25, font * 1.62);
  return <View pointerEvents="none" style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
    {slot.flower && stage !== 'empty' && <Art source={flowerStages.empty} />}
    {burnt && !slot.flower && <Art source={art.empty} />}
    <Art source={source} />
    {slot.flower && (turn || ready) && <Image source={source} resizeMode="stretch"
      style={[s.icon, { tintColor: ready ? '#bd3600' : '#fff1ad', opacity: ready ? .22 : .38 }]} />}
    {filling && <View style={stage === 'filled' ? { width: '48%', height: '47%' } :
      { position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: size, backgroundColor: '#fff5df' }}>
      <Image source={filling} resizeMode="contain" style={s.icon} />
    </View>}
    {turn && <Image source={art.flip} style={{ position: 'absolute', right: 0, bottom: 0, width: size, height: size }} />}
    {ready && <Label size={size} color="#fffbc3" style={{
      position: 'absolute', right: '11%', top: 0,
      textShadowColor: '#ffb000', textShadowRadius: 5
    }}>✦</Label>}
    {(ready || burnt) && <View style={[s.mark, { width: size, height: size, backgroundColor: ready ? '#469900' : '#cc250a' }]}>
      <Label size={size * .73} color="white">{ready ? '✓' : '×'}</Label>
    </View>}
    {slot.feedback && slot.feedback.until > elapsed && <View style={[s.plaque, { position: 'absolute', bottom: 1 }]}>
      <Label size={font * .85} color="white">{slot.feedback.kind === 'poorQuality' ? '품질 미달' : '너무 빨라요'}</Label>
    </View>}
  </View>;
}

function TabBadge({ size, failed }: { size: number; failed: boolean }) {
  return <View style={{ width: size, height: size, borderRadius: size, justifyContent: 'center',
    backgroundColor: failed ? '#c32b0e' : '#348500' }}>
    <Label size={size * .85} color="white">{failed ? '×' : '✓'}</Label>
  </View>;
}

export function Cooking({ save, shift, layout, blocked, active }: Props) {
  const [device, setDevice] = useState(save.equipment[0]!.id);
  const [choices, choose] = useState<Record<string, Ingredient>>({});
  const offsets = useRef<Record<string, number>>({});
  const tap = useTapGuard();
  const { side, center, gap, lower, font, compact } = layout;
  const { elapsed, workers = [], slots } = shift;
  const visible = slots.map((slot, index) => ({ slot, index })).filter(({ slot }) => slot.equipmentId === device);
  const drawer = visible[0]?.slot.drawer;
  const potatoes = active.filter(isRoast);
  const choice = choices[device];
  const potato = choice && choice !== 'batter' && choice !== 'flowerBatter' ? choice : potatoes[0];
  const flower = visible[0]?.slot.flower;
  const batter = flower ? 'flowerBatter' : 'batter';
  const selected = choices[device] ?? batter;
  const menu = active.filter(k => !isRoast(k) && batterFor(k) === batter);
  const worker = workers.find(w => w.equipmentId === device && attendance(w, elapsed) === '근무 중');
  const automatic = ({ slot, index }: typeof visible[number]) => !!worker && ownsSlot(worker, elapsed, index, slot.phase === 'empty');
  const manual = visible.some(v => !automatic(v));
  const collected = worker && recentCollection(worker, elapsed);
  const skill = save.currentStats.cooking, grace = titleEffect(save, 'goldenHands');
  const statusOf = (v: Slot) => slotStatus(v, elapsed, skill, grace);
  const reserved = visible.some(({ slot }) => slot.phase === 'batter' || slot.phase === 'filled');
  const recent = visible.filter(automatic).map(v => v.slot).filter(v => 'flavor' in v)
    .sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0))[0];
  const age = elapsed - (recent?.startedAt ?? -Infinity);
  const using = recent && (age < 300 || (age >= 600 && age < 900) ? batter : recent.flavor);
  const binHeight = (lower - 49) / 3;
  const tabHeight = drawer || save.equipment.length > 1 ? Math.max(44, lower * .19) : 0;
  const cols = flower ? 5 : 3;
  const cellWidth = (center - (flower ? 8 : 30)) / cols;
  const cellHeight = (lower - tabHeight - 12) / 2;
  function bin(id: Ingredient) {
    const dough = id === 'batter' || id === 'flowerBatter';
    const key = dough ? id : fillingFor(id);
    const count = freePortions(shift, key);
    const empty = !count && !(dough && reserved);
    const check = manual && selected === id && !empty;
    const used = worker && using === id;
    const name = dough ? flower ? '국화빵 반죽' : '반죽' : id === 'dubai' ? '두바이' : key === 'beans' ? '팥앙금' : recipes[id].short;
    const token = device + '/' + id;
    return <Pressable key={id} accessibilityRole="button" accessibilityLabel={name + ' ' + count + '개'}
      accessibilityState={{ selected: check }} disabled={!manual || blocked || empty}
      onTouchStart={e => tap.begin(token, e)} onTouchMove={tap.move} onTouchCancel={tap.cancel}
      onPress={() => { if (tap.take() === token) choose({ ...choices, [device]: id }); }}
      style={{ height: binHeight - 1, marginBottom: 1, width: side, alignItems: 'center' }}>
      <View style={{ position: 'absolute', top: '14%', width: '96%', height: '72%', alignItems: 'center', justifyContent: 'center' }}>
        <Art source={art.bin} />
        {!empty && <View style={{ width: '88%', height: '74%', overflow: 'hidden', borderRadius: 10 }}>
          <Image source={dough ? art.surface : fillingImage(id)} resizeMode="stretch"
            style={{ width: '100%', height: dough ? '100%' : '210%', top: dough ? 0 : '-50%' }} />
        </View>}
        {check && <View style={{ position: 'absolute', width: '100%', height: '100%', borderWidth: 2, borderRadius: 12, borderColor: gold }} />}
      </View>
      {dough && !empty && <Image source={art.ladle} style={{ position: 'absolute', left: '41%', width: '32%', height: '54%' }} resizeMode="stretch" />}
      <View style={[s.paper, { position: 'absolute', bottom: 0, minWidth: '62%', maxWidth: '95%', paddingHorizontal: 5, height: font * 1.55 }]}>
        <Label size={font} color={empty ? '#b52811' : undefined}>{name} {count.toLocaleString('ko-KR')}{!count && !empty ? ' · 윗반죽' : ''}</Label>
      </View>
      {used ? <View style={[s.row, s.plaque, { position: 'absolute', right: 1, top: 0, backgroundColor: teal }]}>
        <Image source={portraits[workers.indexOf(worker)]} style={{ width: font * 1.6, height: font * 1.6 }} />
        <Label size={font * .87} color="white">사용 중</Label></View>
        : check ? <View style={[s.mark, { top: 1, backgroundColor: '#ffbc00' }]}><Label size={14}>✓</Label></View>
          : !manual && !empty && <Image source={landscapeArt.icon_food_lock} style={{ position: 'absolute', right: 2, top: 1, width: 16, height: 16 }} />}
    </Pressable>;
  }
  return <>
    <View style={{ width: side, marginRight: gap }}>
      {drawer ? <Baskets key={device} layout={layout} shift={shift} selected={manual ? potato : worker?.menu}
        blocked={blocked || !manual} menu={potatoes} choose={id => choose({ ...choices, [device]: id })}
        offset={offsets.current[device] ?? 0} scroll={y => { offsets.current[device] = y; }} /> : <>
      {bin(batter)}
      <ScrollView style={{ maxHeight: binHeight * 2 }} key={device} contentOffset={{ x: 0, y: offsets.current[device] ?? 0 }} bounces={false}
        onScrollBeginDrag={tap.cancel} onMomentumScrollBegin={tap.cancel}
        onScroll={e => { offsets.current[device] = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={16}>
        {menu.map(bin)}
      </ScrollView></>}
      <CrisisButton save={save} shift={shift} trigger={(open, busy) =>
        <Pressable disabled={busy} onPress={open} style={[s.paper, s.row, { height: 44, marginTop: 'auto' }]}>
          <Image source={overviewArt.icon_prep_inventory} style={{ width: 22, height: 22 }} resizeMode="contain" />
          <Label size={font}> 재료 지원</Label>
        </Pressable>} />
    </View>
    <View style={{ width: center, marginRight: gap }}>
      {!!tabHeight && <View style={[s.row, { height: tabHeight, paddingHorizontal: compact ? 5 : 0 }]}>
        {save.equipment.map(item => {
          const employee = workers.find(w => w.equipmentId === item.id);
          const watching = employee && attendance(employee, elapsed) === '근무 중';
          const stages = slots.filter(v => v.equipmentId === item.id).map(statusOf);
          const turn = stages.filter(k => k === 'turn').length, done = stages.filter(k => k === 'ready').length;
          const burnt = stages.includes('burnt');
          const number = save.equipment.filter(e => e.foodId === item.foodId && e.position <= item.position).length;
          const name = (item.foodId === 'roastedSweetPotato' ? '군고구마' : item.foodId === 'fish' ? compact ? '붕어' : '붕어빵' : compact ? '국화' : '국화빵') + ' ' + number;
          const state = employee ? staffStatus(employee, shift, active) : stages.every(k => k === 'empty') ? '대기' : '제조 중';
          const alerts = turn || done || burnt;
          const warning = state === '재료 부족' || state === '판매 메뉴 제외';
          return <Pressable key={item.id} accessibilityRole="tab" accessibilityState={{ selected: item.id === device }}
            accessibilityLabel={name + ' ' + (employee?.name ?? '') + ' ' + state + ' 뒤집기 ' + turn + ' 수거 ' + done + (burnt ? ' 실패' : '')}
            onPress={() => { tap.cancel(); setDevice(item.id); }}
            style={[s.paper, { flex: 1, height: '100%', backgroundColor: item.id === device ? '#ffca34' : '#fff1d7' }]}>
            <View style={[s.row, { gap: 2 }]}>
              {watching && <Image source={portraits[workers.indexOf(employee)]} style={{ width: font * 1.35, height: font * 1.35 }} />}
              {item.foodId === 'roastedSweetPotato' && <Image source={roasterArt.cut} style={{ width: font*2, height: font }} />}
              <Label size={font}>{name}</Label>
            </View>
            {watching && <View style={{ backgroundColor: teal, borderRadius: 7, paddingHorizontal: 4 }}>
              <Label size={font * .8} color="white">{warning ? '자동 !' : '자동'}</Label>
            </View>}
            {alerts ? <View style={[s.row, { gap: compact ? 1 : 4 }]}>
              {!!turn && <View style={s.row}>
                <Image source={art.flip} style={{ width: font, height: font }} />
                <Label size={font}>{turn}</Label>
              </View>}
              {!!done && <View style={s.row}>
                <TabBadge size={font} failed={false} />
                <Label size={font}>{done}</Label>
              </View>}
              {burnt && <TabBadge size={font} failed />}
            </View> : !watching && <Label size={font * .9}>{state}</Label>}
          </Pressable>;
        })}
      </View>}
      {drawer ? <Drawers key={device} layout={layout} shift={shift} selected={potato} blocked={blocked} tabs={tabHeight}
        slots={visible.map(v => v.slot)} automatic={slot => automatic({ slot, index: slots.indexOf(slot) })} skill={skill} grace={grace} /> :
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Art source={art.griddle} />
        {[0, 1].map(row => <View key={row} style={[s.row, { height: cellHeight }]}>
          {visible.slice(row * cols, (row + 1) * cols).map(v => {
            const { slot, index } = v, status = statusOf(slot), auto = automatic(v);
            const disabled = blocked || auto || (status === 'empty' && (selected !== batter || !shift.ingredients[batter]))
              || (status === 'batter' && (selected === 'batter' || selected === 'flowerBatter' || !freePortions(shift, fillingFor(selected))))
              || (status === 'filled' && selected !== batter);
            const title = { empty: '반죽 넣기', batter: '속재료 넣기', filled: '반죽 덮기', cook: '굽는 중', flipped: '뒷면', turn: '뒤집기', ready: '수거', burnt: '폐기' }[status];
            const timing = cookTiming(skill, grace, flower);
            const remaining = 'since' in slot && status !== 'burnt' ? Math.max(0, slot.since + (status === 'turn' || status === 'ready' ? timing.burn : timing.ready) - elapsed) : 0;
            return <Pressable key={slot.slotId} disabled={disabled} accessibilityRole="button"
              accessibilityLabel={(visible.indexOf(v) + 1) + '번 ' + (auto ? '자동 ' : '') + title + (remaining ? ' ' + (remaining / 1000).toFixed(1) + '초' : '')}
              onPress={() => useGame.getState().slot(slot, selected)}
              style={{ width: cellWidth - 4, height: cellHeight - 4, margin: 2, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: flower ? Math.min(cellWidth, cellHeight * 1.22) : '100%', height: flower ? '100%' : Math.min(cellHeight - 12, cellWidth * .66) }}>
                <Well slot={slot} status={status} auto={auto} collected={collected === index} elapsed={elapsed} font={font} />
              </View>
            </Pressable>;
          })}
        </View>)}
      </View>}
    </View>
  </>;
}
