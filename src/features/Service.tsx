import { winterDate } from '../engine/calendar';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from 'react-native';
import { Button, colors, time, won } from '../components/ui';
import { pochaArt } from '../components/pochaArt';
import { recipeArt } from '../components/recipeArt';
import { RecipeToast } from './RecipePanel';
import { TitleCollectionPanel } from './ProgressionPanel';
import { balance, ingredientLabels, type Ingredient } from '../config/balance';
import { recipeIds, recipes } from '../config/progression';
import { cookTiming, currentWeather, orderPrice, slotStatus } from '../engine/game';
import { pendingMastery, recipeName, recipeState, titleEffect } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Customer, Ingredients, Save, Schedule, Shift, Slot } from '../types/game';

const labels = {
  empty: '반죽 넣기', filled: '반죽 덮기', cook: '굽는 중', turn: '뒤집기',
  flipped: '뒷면 굽는 중', ready: '완성 · 회수', burnt: '탐 · 폐기',
};
const fish = pochaArt.fish;
const slotArt = {
  empty: fish.empty, batter: fish.batter, filled: fish.filling, cook: fish.filling,
  turn: fish.cooked, flipped: fish.cooked, ready: fish.cooked, burnt: fish.burnt,
};

function CookingSlot({ slot, index, elapsed, skill, grace, disabled, ingredients, selected, onPress }:
  { slot: Slot; index: number; elapsed: number; skill: number; grace: number; disabled: boolean;
    ingredients: Ingredients; selected: Ingredient | null; onPress: () => void }) {
  const status = slotStatus(slot, elapsed, skill, grace);
  const filling = selected && selected !== 'batter' ? selected : null;
  const label = status === 'batter' ? (filling ? ingredientLabels[filling] + ' 넣기' : '속재료 선택') : labels[status];
  const flavor = 'flavor' in slot && slot.flavor !== 'beans' ? slot.flavor : undefined;
  const art = flavor ? recipeArt(flavor) : undefined;
  const source = status === 'ready' || status === 'turn' || status === 'flipped' ? art?.finished ?? slotArt[status]
    : flavor && (status === 'filled' || status === 'cook') ? art?.filling ?? fish.batter : slotArt[status];
  const timing = cookTiming(skill, grace);
  const age = 'since' in slot ? elapsed - slot.since : 0;
  const waiting = status === 'cook' || status === 'flipped';
  const action = status === 'ready' || status === 'turn';
  const feedback = slot.feedback && slot.feedback.until > elapsed ? slot.feedback.kind : undefined;
  const caption = feedback === 'poorQuality' ? '품질 미달 · 폐기'
    : feedback === 'early' ? (status === 'empty' ? '일찍 회수함' : '일찍 뒤집음')
      : (status === 'empty' || status === 'filled') && selected !== 'batter' ? '반죽 선택' : label;
  const blocked = disabled || (status === 'empty' && (selected !== 'batter' || ingredients.batter <= 0))
    || (status === 'batter' && (!filling || (ingredients[filling] ?? 0) <= 0))
    || (status === 'filled' && selected !== 'batter');
  const goal = action ? (age < timing.ideal ? timing.ideal : timing.burn) : timing.ready;
  const late = action && age >= timing.ideal;
  const span = action ? goal - (late ? timing.ideal : timing.ready) : goal;
  const seconds = Math.max(0, (goal - age) / 1000);
  const ratio = waiting ? 1 - seconds * 1000 / span : seconds * 1000 / span;
  const detail = waiting || action ? (late ? '과조리 ' : '') + seconds.toFixed(1) + '초' : '';
  return <Pressable accessibilityRole="button" accessibilityLabel={`${index + 1}번 슬롯 ${label}`}
    accessibilityState={{ disabled: blocked }} disabled={blocked} onPress={onPress}
    style={({ pressed }) => [styles.slot, action && styles.slotAction, (late || feedback) && styles.slotLate, pressed && styles.pressed]}>
    <Image source={source} resizeMode="contain" fadeDuration={0} style={styles.fish} />
    <Text style={styles.index}>{index + 1}</Text>
    {flavor && <Text numberOfLines={1} style={styles.slotFlavor}>{recipes[flavor].short}</Text>}
    <Text accessibilityLiveRegion={feedback ? 'polite' : 'none'} style={[
      styles.slotText, action && styles.actionText, feedback && styles.earlyText,
    ]}>{caption}</Text>
    <View style={styles.track}>
      <View style={[styles.fill, {
        width: `${detail ? Math.round(Math.max(0, Math.min(1, ratio)) * 100) : 0}%`,
        backgroundColor: late ? '#c86240' : action ? '#5b9a3b' : '#b97b2e',
      }]} />
      <Text style={styles.timer}>{detail}</Text>
    </View>
  </Pressable>;
}

function LabeledIcon({ source, children, label }:
  { source: ImageSourcePropType; children: string; label?: string }) {
  return <View style={styles.iconLabel}>
    <Image source={source} resizeMode="contain" style={styles.hudIcon} />
    <View style={styles.iconText}>
      {label && <Text style={styles.hudLabel}>{label}</Text>}
      <Text style={[styles.hudText, label && styles.currentTime]} numberOfLines={1}>{children}</Text>
    </View>
  </View>;
}

function StallScene({ shop, customers, weather, extraRows }: { extraRows: number; shop: string; customers: Customer[]; weather: string }) {
  const { width, height } = useWindowDimensions();
  const sceneWidth = Math.min(width, 510) - 16;
  const sceneHeight = Math.max(125, Math.min(310, Math.max(165, height * 0.29)) - extraRows * 59);
  const artHeight = sceneWidth * 1672 / 941;
  const ownerSize = Math.min(sceneWidth * 0.58, sceneHeight * 1.08);
  const guests = customers.slice(0, 3);

  return <View style={[styles.scene, { height: sceneHeight }]}>
    <Image source={pochaArt.scene} resizeMode="stretch" style={{
      position: 'absolute', width: sceneWidth, height: artHeight, top: sceneHeight * 0.82 - artHeight * 0.53,
    }} />
    <Image source={pochaArt.owner} resizeMode="contain" style={{
      position: 'absolute', width: ownerSize, height: ownerSize, left: '4%',
      top: sceneHeight * 0.82 - ownerSize * 0.795,
    }} />
    {guests.map((entry, index) => <Image key={entry.id} source={pochaArt.customer[entry.type]} resizeMode="contain"
      style={[styles.guest, { width: sceneHeight * (0.245 - index * 0.031), height: sceneHeight * (0.46 - index * 0.055),
        right: sceneWidth * (0.155 - index * 0.068), bottom: sceneHeight * (0.055 + index * 0.095), zIndex: 3 - index }]} />)}
    <View style={styles.sign}><Text style={styles.signText} numberOfLines={1}>{shop}</Text></View>
    <Text style={styles.weather}>{weather}</Text>
  </View>;
}

const orderGap = 4;
const orderColumns = 3;

function Orders({ shift, schedule, minutes, blocked }: { shift: Shift; schedule: Schedule; minutes: number; blocked: boolean }) {
  const serve = useGame(state => state.serve);
  const { fontScale } = useWindowDimensions();
  const rowHeight = Math.ceil(59 * Math.max(1, fontScale));
  const rows = Math.ceil(balance.customer.queueLimit / orderColumns);
  const period = balance.customer.timeBands.find(band => minutes < band.to * 60);
  return <View style={styles.orderBoard}>
    <View style={styles.ordersHeader}>
      <Text accessibilityRole="header" style={styles.ordersTitle}>대기 주문 {shift.customers.length}건</Text>
      <Text style={styles.orderPeriod}>{period?.label}</Text>
    </View>
    <View style={[styles.orders, { minHeight: rowHeight * rows + orderGap * (rows - 1) }]}>
        {shift.customers.length === 0 && <Text style={styles.emptyOrder}>손님을 기다리는 중</Text>}
        {shift.customers.map((entry, index) => {
          const disabled = blocked || recipeIds.some(id => (shift.food[id]?.length ?? 0) < (entry.items[id] ?? 0));
          const order = recipeName(entry.items, true);
          const seconds = Math.ceil((entry.deadline - shift.elapsed) / 1000);
          const total = won(orderPrice(schedule, entry));
          return <Pressable key={entry.id} accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
            accessibilityLabel={`${index + 1}번째 주문 ${entry.name}${entry.returning ? ' 재방문' : ''} ${order}, ${seconds}초 남음, 판매 ${total}`}
            onPress={() => serve(entry.id)}
            style={({ pressed }) => [styles.order, { height: rowHeight }, !disabled && styles.orderReady, pressed && styles.pressed]}>
            <View style={styles.orderInfo}>
              <Text style={styles.orderName} numberOfLines={1}>{entry.name}</Text>
              {entry.returning && <Text style={styles.returnBadge}>재방문</Text>}
            </View>
            <View style={styles.orderInfo}>
              <Text numberOfLines={2} style={[styles.orderQuantity, entry.bundleOrder && styles.mixedQuantity]}>{order}</Text>
              <Text style={[styles.orderTime, seconds <= 5 && styles.orderUrgent]}>{seconds}초</Text>
            </View>
            <Text style={[styles.serveText, disabled && styles.serveDisabled]} numberOfLines={1}>판매 {total}</Text>
          </Pressable>;
        })}
    </View>
  </View>;
}

export function Service({ save, shift }: { save: Save; shift: Shift }) {
  const { busy, paused, slot, pause, close } = useGame();
  const [device, setDevice] = useState(save.equipment[0]!.id);
  const visible = shift.slots.filter(value => value.equipmentId === device);
  const [selected, setSelected] = useState<Ingredient | null>(null);
  const [showCodex, setShowCodex] = useState(false);
  const active = recipeState(save).active;
  const foodCount = active.reduce((sum, id) => sum + (shift.food[id]?.length ?? 0), 0);
  const stockIcons = active.flatMap(id => Array.from(
    { length: Math.min(3, shift.food[id]?.length ?? 0) }, () => recipeArt(id)?.finished ?? fish.cooked,
  )).slice(0, 3);
  const newRecipes = pendingMastery(save, shift);
  const hasReservedBatter = shift.slots.some(value => value.phase === 'batter' || value.phase === 'filled');
  const minutes = save.schedule.open * 60 + shift.elapsed * balance.clock.gameMinutes / balance.clock.realMs;
  const ended = shift.elapsed >= shift.duration;
  const blocked = paused || busy || ended;
  return <>
    <View style={styles.hud}>
      <LabeledIcon source={pochaArt.calendar}>{winterDate(save.day)}</LabeledIcon>
      <LabeledIcon source={pochaArt.clock} label="현재 시각">{time(minutes)}</LabeledIcon>
      <LabeledIcon source={pochaArt.coin}>{won(shift.cash)}</LabeledIcon>
    </View>
    <StallScene extraRows={save.equipment.length === 1 ? 0 : Math.ceil(save.equipment.length / 3)} shop={save.character.shop} customers={shift.customers} weather={currentWeather(save).label} />
    <Orders shift={shift} schedule={save.schedule} minutes={minutes} blocked={blocked} />
    <View style={styles.kitchen}>
      <View style={styles.kitchenHeader}>
        <Text accessibilityRole="header" style={styles.kitchenTitle}>붕어빵 제조</Text>
        <View style={styles.inventory}>
          <View style={styles.inventoryStack} accessible={false}>
            {(stockIcons.length ? stockIcons : [fish.cooked]).map((source, index) =>
              <Image key={index} source={source} resizeMode="contain" fadeDuration={0} style={[
                styles.stockFish, { left: index * 9 }, foodCount === 0 && styles.emptyStockFish,
              ]} />)}
          </View>
          <Text style={styles.inventoryLabel}>완성 재고 <Text style={styles.inventoryCount}>{foodCount}개</Text></Text>
        </View>
      </View>
      {(save.recipes?.menuConfigured || (save.ingredients.cream ?? 0) > 0) && <View style={styles.flavorRow}>
        {active.map(option => (
          <View key={option} style={styles.flavorButton}>
            <Text style={styles.flavorText}>{balance.fish.flavors[option]} · 완성 {shift.food[option]?.length ?? 0}개</Text>
          </View>
        ))}
      </View>}
      <View style={styles.pantry}>
        {(['batter' as const, ...active]).map(ingredient => {
          const icon = ingredient === 'batter' || ingredient === 'beans' ? pochaArt[ingredient] : recipeArt(ingredient)?.filling;
          const amount = shift.ingredients[ingredient] ?? 0;
          const active = selected === ingredient;
          const empty = amount === 0 && !(ingredient === 'batter' && hasReservedBatter);
          const unavailable = blocked || empty;
          return <Pressable key={ingredient} accessibilityRole="button" accessibilityLabel={ingredientLabels[ingredient] + ' 선택'}
            aria-selected={active} accessibilityState={{ disabled: unavailable }} disabled={unavailable}
            onPress={() => setSelected(ingredient)}
            style={[styles.pantryFilling, active && styles.pantrySelected, empty && styles.pantryEmpty]}>
            <View style={styles.iconLabel}>
              {icon && <Image source={icon} resizeMode="contain" fadeDuration={0} style={styles.ingredient} />}
              <Text style={styles.pantryText}>{ingredientLabels[ingredient]}</Text>
            </View>
            <Text style={styles.pantryAmount}>{ingredient === 'batter' && amount === 0 && hasReservedBatter ? '윗반죽 남음' : amount + '개'}</Text>
          </Pressable>;
        })}
      </View>
      {save.equipment.length > 1 && <View style={styles.devices}>
        {save.equipment.map(item => {
          const skill = save.currentStats.cooking;
          const grace = titleEffect(save, 'goldenHands');
          const timing = cookTiming(skill, grace);
          let empty = 0, turn = 0, ready = 0, danger = 0, burnt = 0, working = 0;
          for (const value of shift.slots) {
            if (value.equipmentId !== item.id) continue;
            const status = slotStatus(value, shift.elapsed, skill, grace);
            if (status === 'empty') empty++;
            else if (status === 'burnt') burnt++;
            else if (status === 'ready') ready++;
            else if (status === 'turn') turn++;
            else working++;
            if ('since' in value && status !== 'burnt' && shift.elapsed >= value.since + timing.ideal) danger++;
          }
          const active = device === item.id;
          return <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: active }}
            onPress={() => setDevice(item.id)} style={[styles.device, active && styles.chosen]}>
            <Text style={styles.deviceText}>{active ? '✓ ' : ''}틀 {item.position} · 제조 {working} · 빈칸 {empty}</Text>
            <Text style={[styles.deviceText, (turn + ready > 0) && { color: '#ffe080' }]}>뒤집기 {turn} · 완성 {ready}</Text>
            <Text style={[styles.deviceText, (danger + burnt > 0) && { color: '#ff9879' }]}>위험 {danger} · 탐 {burnt}</Text>
          </Pressable>;
        })}
      </View>}
      <View style={styles.griddle}>
        {visible.map((value, index) => <CookingSlot key={value.slotId} slot={value} index={index} elapsed={shift.elapsed}
          skill={save.currentStats.cooking} grace={titleEffect(save, 'goldenHands')} disabled={blocked}
          ingredients={shift.ingredients} selected={selected} onPress={() => slot(value, selected ?? 'batter')} />)}
      </View>
    </View>
    <View style={styles.footerStatus}>
      <Text style={styles.footerNote}>마감 {time(save.schedule.close * 60)} · 매출 {won(shift.stats.revenue)}</Text>
      {paused && !ended && <Text style={styles.footerNote}>일시 정지</Text>}
    </View>
    <RecipeToast ids={newRecipes} />
    <View style={styles.controls}>
      <View style={styles.control}><Button secondary onPress={() => setShowCodex(true)}>칭호 도감</Button></View>
      <View style={styles.control}><Button secondary disabled={busy || ended} onPress={pause}>{paused ? '영업 재개' : '일시 정지'}</Button></View>
      <View style={styles.control}><Button secondary disabled={busy} onPress={() => void close()}>
        {busy ? '정산 저장 중' : ended ? '정산 다시 저장' : '영업 마감'}
      </Button></View>
    </View>
    {showCodex && <TitleCollectionPanel close={() => setShowCodex(false)} />}
  </>;
}

const styles = StyleSheet.create({
  devices: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  device: { flexGrow: 1, flexBasis: '30%', minWidth: 96, borderRadius: 7, borderWidth: 1,
    borderColor: '#876349', backgroundColor: '#322528', paddingVertical: 4 },
  chosen: { borderColor: '#ffca70', backgroundColor: '#67432b' },
  deviceText: { color: '#fff3da', fontSize: 11, lineHeight: 15, textAlign: 'center', fontWeight: '700' },
  hud: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4,
    backgroundColor: '#211c33', borderColor: '#635170', borderWidth: 1, borderRadius: 9, paddingHorizontal: 7, minHeight: 43, marginBottom: 5 },
  hudIcon: { width: 26, height: 26 },
  iconLabel: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  iconText: { flexShrink: 1 },
  hudText: { color: colors.cream, fontWeight: '900', fontVariant: ['tabular-nums'], flexShrink: 1 },
  hudLabel: { color: colors.muted, fontSize: 10, fontWeight: '700' },
  currentTime: { color: colors.gold, fontSize: 18 },
  scene: { position: 'relative', overflow: 'hidden', borderRadius: 9, backgroundColor: '#2f2b4b' },
  sign: { position: 'absolute', left: '7%', top: '14%', maxWidth: '45%', backgroundColor: '#ffdf9f', borderColor: '#a55433',
    borderWidth: 2, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4, transform: [{ rotate: '-4deg' }], zIndex: 4 },
  signText: { color: '#562811', fontSize: 16, fontWeight: '900' },
  weather: { position: 'absolute', right: 8, top: 8, zIndex: 4, borderRadius: 5, paddingHorizontal: 7,
    paddingVertical: 3, color: colors.cream, backgroundColor: '#211c33', fontSize: 12, fontWeight: '800' },
  guest: { position: 'absolute' },
  orderBoard: { marginTop: 5, padding: 5, gap: 4, backgroundColor: '#392433', borderColor: '#957177', borderWidth: 1, borderRadius: 8 },
  ordersHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingRight: 3 },
  ordersTitle: { color: '#ffdb98', fontSize: 13, fontWeight: '900', paddingHorizontal: 3 },
  orderPeriod: { color: colors.muted, fontSize: 12, fontWeight: '800' },
  emptyOrder: { color: colors.muted, fontSize: 12, paddingHorizontal: 3, paddingBottom: 3 },
  orders: { flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', gap: orderGap },
  order: { width: '32.4%', justifyContent: 'space-between', paddingHorizontal: 4, paddingVertical: 3,
    backgroundColor: '#f1d8bd', borderColor: '#b78978', borderWidth: 1, borderRadius: 5 },
  orderReady: { backgroundColor: '#ffd174', borderColor: '#e9a53a' },
  orderName: { color: '#492a26', fontSize: 11, fontWeight: '800', flexShrink: 1 },
  returnBadge: { color: '#2d4b2a', backgroundColor: '#dbeab7', borderRadius: 4, paddingHorizontal: 3,
    marginLeft: 3, fontSize: 10, fontWeight: '900' },
  orderInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderQuantity: { color: '#3d201a', fontSize: 13, fontWeight: '900' },
  mixedQuantity: { fontSize: 10, flexShrink: 1, marginRight: 2 },
  flavorRow: { flexDirection: 'row', gap: 5 },
  flavorButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
    backgroundColor: '#ead4bb', borderWidth: 2, borderColor: '#b78978', borderRadius: 6 },
  flavorText: { color: '#492a26', fontSize: 12, fontWeight: '900' },
  slotFlavor: { position: 'absolute', right: 3, top: 3, color: '#57351d', fontSize: 10, fontWeight: '900' },
  orderTime: { color: '#694635', fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  orderUrgent: { color: '#9b3125' },
  serveText: { color: '#43271b', fontWeight: '900', fontSize: 11 },
  serveDisabled: { color: '#70594c' },
  kitchen: { marginTop: 5, backgroundColor: '#533137', borderColor: '#957177', borderWidth: 1, borderRadius: 9, padding: 6, gap: 5 },
  kitchenHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 },
  kitchenTitle: { color: '#ffdb98', fontSize: 17, fontWeight: '900' },
  inventory: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6,
    backgroundColor: '#fff0d2', borderRadius: 6, minHeight: 32 },
  inventoryStack: { width: 46, height: 28 },
  stockFish: { position: 'absolute', top: 3, width: 28, height: 22 },
  emptyStockFish: { opacity: 0.35 },
  inventoryLabel: { color: '#492a26', fontSize: 12, fontWeight: '800' },
  inventoryCount: { color: '#662d16', fontSize: 17, fontWeight: '900', fontVariant: ['tabular-nums'] },
  griddle: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 5 },
  slot: { width: '32.5%', minHeight: 91, padding: 3, alignItems: 'center', justifyContent: 'flex-end',
    borderRadius: 7, borderWidth: 2, borderColor: '#c3967c', backgroundColor: '#f0ccac' },
  slotAction: { backgroundColor: '#fff0b3', borderColor: '#a8d164' },
  slotLate: { borderColor: '#e38e61' },
  pressed: { transform: [{ translateY: 1 }], opacity: 0.82 },
  fish: { width: '95%', height: 48 },
  index: { position: 'absolute', left: 3, top: 3, color: '#fff0d7', backgroundColor: '#603c39',
    borderRadius: 8, minWidth: 16, textAlign: 'center', fontWeight: '900', fontSize: 10, zIndex: 1 },
  slotText: { color: '#492a26', textAlign: 'center', fontSize: 12, fontWeight: '900' },
  actionText: { color: '#30521e' },
  earlyText: { color: '#8c3020' },
  track: { height: 15, width: '100%', marginTop: 2, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#5a383a', borderRadius: 4, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  timer: { color: '#fff6df', fontSize: 10, fontWeight: '900', fontVariant: ['tabular-nums'] },
  pantry: { flexDirection: 'row', gap: 5 },
  ingredient: { width: 24, height: 24 },
  pantryText: { color: '#492a26', fontWeight: '900', fontSize: 15 },
  pantryAmount: { color: '#674134', fontWeight: '800', fontSize: 12 },
  pantryFilling: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3,
    backgroundColor: '#f3d4b8', borderWidth: 2, borderColor: '#c3967c', borderRadius: 7 },
  pantrySelected: { backgroundColor: '#ffd174', borderColor: '#a86027' },
  pantryEmpty: { opacity: 0.45 },
  footerStatus: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, paddingHorizontal: 2 },
  footerNote: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  controls: { flexDirection: 'row', gap: 6, paddingBottom: 5 },
  control: { flex: 1 },
});
