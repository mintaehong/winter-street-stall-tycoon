import { winterDate } from '../engine/calendar';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, ScrollView, ImageBackground } from 'react-native';
import { colors, time, won } from '../components/ui';
import { pochaArt } from '../components/pochaArt';
import { recipeArt } from '../components/recipeArt';
import { RecipeToast } from './RecipePanel';
import { TitleCollectionPanel } from './ProgressionPanel';
import { balance, ingredientLabels, type Ingredient } from '../config/balance';
import { recipeIds, recipes } from '../config/progression';
import { cookTiming, currentWeather, orderPrice, slotStatus } from '../engine/game';
import { pendingMastery, recipeName, recipeState, titleEffect } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Ingredients, Save, Schedule, Shift, Slot } from '../types/game';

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
    <Text maxFontSizeMultiplier={1.25} style={styles.index}>{index + 1}</Text>
    {flavor && <Text maxFontSizeMultiplier={1.25} numberOfLines={1} style={styles.slotFlavor}>{recipes[flavor].short}</Text>}
    <Text maxFontSizeMultiplier={1.25} accessibilityLiveRegion={feedback ? 'polite' : 'none'} style={[
      styles.slotText, action && styles.actionText, feedback && styles.earlyText,
    ]}>{caption}</Text>
    {!!detail && <View style={styles.track}>
      <View style={[styles.fill, {
        width: `${detail ? Math.round(Math.max(0, Math.min(1, ratio)) * 100) : 0}%`,
        backgroundColor: late ? '#c86240' : action ? '#5b9a3b' : '#b97b2e',
      }]} />
      <Text maxFontSizeMultiplier={1.25} style={styles.timer}>{detail}</Text>
    </View>}
  </Pressable>;
}

function Orders({ shift, schedule, blocked }: { shift: Shift; schedule: Schedule; blocked: boolean }) {
  const serve = useGame(state => state.serve);
  return <View style={styles.orders}>
    {!shift.customers.length && <Text maxFontSizeMultiplier={1.25} style={styles.wait}>손님을 기다리는 중</Text>}
        {shift.customers.map((entry, index) => {
          const disabled = blocked || recipeIds.some(id => (shift.food[id]?.length ?? 0) < (entry.items[id] ?? 0));
          const order = recipeName(entry.items, true);
          const seconds = Math.ceil((entry.deadline - shift.elapsed) / 1000);
          const total = won(orderPrice(schedule, entry));
          return <Pressable key={entry.id} accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
            accessibilityLabel={`${index + 1}번째 주문 ${entry.name}${entry.returning ? ' 재방문' : ''} ${order}, ${seconds}초 남음, 판매 ${total}`}
            onPress={() => serve(entry.id)}
            style={({ pressed }) => [styles.order, pressed && styles.pressed]}>
            <Image source={pochaArt.customer[entry.type]} resizeMode="contain" style={styles.guest} />
            <View style={[styles.bubble, !disabled && styles.orderReady]}>
            <View style={styles.orderInfo}>
              <Text maxFontSizeMultiplier={1.25} style={styles.orderName} numberOfLines={1}>{entry.name}</Text>
              {entry.returning && <Text maxFontSizeMultiplier={1.25} style={styles.returnBadge}>재방문</Text>}
            </View>
            <View style={styles.orderInfo}>
              <Text maxFontSizeMultiplier={1.25} numberOfLines={2} style={[styles.orderQuantity, entry.bundleOrder && styles.mixedQuantity]}>{order}</Text>
              <Text maxFontSizeMultiplier={1.25} style={[styles.orderTime, seconds <= 5 && styles.orderUrgent]}>{seconds}초</Text>
            </View>
            <Text maxFontSizeMultiplier={1.25} style={[styles.serveText, disabled && styles.serveDisabled]} numberOfLines={1}>{disabled ? '판매' : '전달'} {total}</Text>
            </View>
          </Pressable>;
        })}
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
  const newRecipes = pendingMastery(save, shift);
  const hasReservedBatter = shift.slots.some(value => value.phase === 'batter' || value.phase === 'filled');
  const minutes = save.schedule.open * 60 + shift.elapsed * balance.clock.gameMinutes / balance.clock.realMs;
  const ended = shift.elapsed >= shift.duration;
  const blocked = paused || busy || ended;
  return <ImageBackground imageStyle={{ width: '100%', height: '100%' }} source={pochaArt.scene} resizeMode="cover" style={{ flex: 1 }}>
    <View style={styles.hud}>
      <Text maxFontSizeMultiplier={1.2} style={styles.info}>{winterDate(save.day)} · {currentWeather(save).label}</Text>
      <Text maxFontSizeMultiplier={1.2} accessibilityLabel={`현재 시각 ${time(minutes)} 마감 ${time(save.schedule.close * 60)}`} style={styles.clock}>{time(minutes)} → {time(save.schedule.close * 60)}</Text>
      <Text maxFontSizeMultiplier={1.2} style={styles.info}>매출 {won(shift.stats.revenue)}</Text>
      <Pressable accessibilityRole="button" disabled={busy || ended} onPress={pause} style={styles.key}>
        <Text maxFontSizeMultiplier={1.25} style={styles.bold}>{paused ? '영업 재개' : '일시 정지'}</Text>
      </Pressable>
    </View>
    <View style={{ flex: 4, overflow: 'hidden' }}>
      {shift.customers.length < 4 && <Image source={pochaArt.owner} resizeMode="contain"
        style={{ position: 'absolute', left: 0, width: '19%', height: '130%', bottom: '-27%' }} />}
      <Orders shift={shift} schedule={save.schedule} blocked={blocked} />
    </View>
    <View style={styles.counter}>
      <ScrollView style={{ width: '21%', flexGrow: 0 }} contentContainerStyle={styles.pantry}>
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
            </View>
            <View style={{ flexShrink: 1 }}><Text maxFontSizeMultiplier={1.25} style={styles.pantryText}>{ingredientLabels[ingredient]}</Text>
            <Text maxFontSizeMultiplier={1.25} style={styles.pantryAmount}>{ingredient === 'batter' && amount === 0 && hasReservedBatter ? '윗반죽 남음' : amount + '개'}</Text></View>
          </Pressable>;
        })}
      </ScrollView>
      <View accessibilityRole="header" accessibilityLabel="붕어빵 제조" style={styles.griddle}>
        {visible.map((value, index) => <CookingSlot key={value.slotId} slot={value} index={index} elapsed={shift.elapsed}
          skill={save.currentStats.cooking} grace={titleEffect(save, 'goldenHands')} disabled={blocked}
          ingredients={shift.ingredients} selected={selected} onPress={() => slot(value, selected ?? 'batter')} />)}
      </View>
      <View style={{ width: '23%', gap: 3 }}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 4 }}>
          <Text maxFontSizeMultiplier={1.25} style={styles.info}>완성 재고 {foodCount}개</Text>
          {active.map(id => <View key={id} style={styles.stock}>
            <Image source={recipeArt(id)?.finished ?? fish.cooked} resizeMode="contain" style={styles.ingredient} />
            <Text maxFontSizeMultiplier={1.25} style={[styles.bold, { flexShrink: 1 }]}>{recipes[id].short} · 완성 {shift.food[id]?.length ?? 0}개</Text>
          </View>)}
          <Text maxFontSizeMultiplier={1.25} style={styles.info}>보유 {won(shift.cash)}</Text>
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
                <Text maxFontSizeMultiplier={1.25} style={styles.deviceText}>{active ? '✓ ' : ''}틀 {item.position} · 제조 {working} · 빈칸 {empty}</Text>
                <Text maxFontSizeMultiplier={1.25} style={[styles.deviceText, (turn + ready > 0) && { color: '#ffe080' }]}>뒤집기 {turn} · 완성 {ready}</Text>
                <Text maxFontSizeMultiplier={1.25} style={[styles.deviceText, (danger + burnt > 0) && { color: '#ff9879' }]}>위험 {danger} · 탐 {burnt}</Text>
              </Pressable>;
            })}
          </View>}
        </ScrollView>
        <View style={styles.tools}>
          <Pressable accessibilityRole="button" accessibilityLabel="칭호 도감" onPress={() => setShowCodex(true)} style={styles.tool}><Text maxFontSizeMultiplier={1.25} style={styles.info}>칭호</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="영업 마감" disabled={busy} onPress={() => void close()} style={styles.tool}>
            <Text maxFontSizeMultiplier={1.25} style={styles.info}>{busy ? '저장 중' : ended ? '재저장' : '마감'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
    <RecipeToast ids={newRecipes} />
    {showCodex && <TitleCollectionPanel close={() => setShowCodex(false)} />}
  </ImageBackground>;
}

const styles = StyleSheet.create({
  hud: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6,
    backgroundColor: '#55211bf5', borderBottomWidth: 2, borderColor: '#ed9e54', gap: 6 },
  info: { color: colors.cream, fontWeight: '800', fontSize: 13, flexShrink: 1, textAlign: 'center' },
  clock: { color: colors.gold, fontWeight: '900', fontSize: 16, fontVariant: ['tabular-nums'] },
  key: { backgroundColor: colors.gold, borderRadius: 8, paddingHorizontal: 10, minHeight: 44, justifyContent: 'center' },
  bold: { color: colors.ink, fontWeight: '900', fontSize: 13 },
  orders: { flex: 1, flexDirection: 'row', justifyContent: 'center', paddingHorizontal: 4, gap: 4, overflow: 'hidden' },
  order: { flex: 1, maxWidth: '27%', alignItems: 'center', paddingTop: 3 },
  guest: { position: 'absolute', width: '100%', height: '81%', bottom: '-29%' },
  bubble: { backgroundColor: '#fff1d6', borderWidth: 2, borderColor: '#74372a', borderRadius: 12, paddingHorizontal: 4, paddingVertical: 2, width: '100%' },
  orderReady: { backgroundColor: '#ffd568', borderColor: '#ab491c' },
  orderInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 2 },
  orderName: { color: '#62342b', fontSize: 11, flexShrink: 1 },
  returnBadge: { color: '#ae3222', fontSize: 11 },
  orderQuantity: { color: colors.ink, fontSize: 13, fontWeight: '900', flexShrink: 1 },
  mixedQuantity: { color: '#983a13' },
  wait: { alignSelf: 'center', padding: 9, borderRadius: 8, backgroundColor: '#201423dd', color: colors.cream },
  counter: { flex: 6, flexDirection: 'row', backgroundColor: '#512727f5', borderTopWidth: 4, borderColor: '#d28a51', padding: 4, gap: 5 },
  tools: { flexDirection: 'row', gap: 3 },
  tool: { flex: 1, minHeight: 44, justifyContent: 'center', backgroundColor: '#301d22', borderRadius: 6 },
  stock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffe3b9', borderRadius: 6, gap: 4 },
  devices: { gap: 4 },
  device: { backgroundColor: '#32222a', padding: 4, borderRadius: 6 },
  chosen: { backgroundColor: '#83502b' },
  deviceText: { color: colors.cream, fontSize: 11 },
  iconLabel: { justifyContent: 'center' },
  slotFlavor: { position: 'absolute', right: 3, top: 3, color: '#57351d', fontSize: 10, fontWeight: '900' },
  orderTime: { color: '#694635', fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  orderUrgent: { color: '#9b3125' },
  serveText: { color: '#43271b', fontWeight: '900', fontSize: 11 },
  serveDisabled: { color: '#70594c' },
  griddle: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignContent: 'space-between' },
  slot: { width: '32.5%', height: '49%', padding: 3, alignItems: 'center', justifyContent: 'flex-end',
    borderRadius: 7, borderWidth: 2, borderColor: '#c3967c', backgroundColor: '#f0ccac' },
  slotAction: { backgroundColor: '#fff0b3', borderColor: '#a8d164' },
  slotLate: { borderColor: '#e38e61' },
  pressed: { transform: [{ translateY: 1 }], opacity: 0.82 },
  fish: { width: '95%', flex: 1, minHeight: 0 },
  index: { position: 'absolute', left: 3, top: 3, color: '#fff0d7', backgroundColor: '#603c39',
    borderRadius: 8, minWidth: 16, textAlign: 'center', fontWeight: '900', fontSize: 10, zIndex: 1 },
  slotText: { color: '#492a26', textAlign: 'center', fontSize: 12, fontWeight: '900' },
  actionText: { color: '#30521e' },
  earlyText: { color: '#8c3020' },
  track: { height: 15, width: '100%', marginTop: 2, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#5a383a', borderRadius: 4, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  timer: { color: '#fff6df', fontSize: 10, fontWeight: '900', fontVariant: ['tabular-nums'] },
  pantry: { flexGrow: 1, gap: 3 },
  ingredient: { width: 24, height: 24 },
  pantryText: { color: '#492a26', fontWeight: '900', fontSize: 13 },
  pantryAmount: { color: '#674134', fontWeight: '800', fontSize: 12 },
  pantryFilling: { flexGrow: 1, minHeight: 44, flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3,
    backgroundColor: '#f3d4b8', borderWidth: 2, borderColor: '#c3967c', borderRadius: 7 },
  pantrySelected: { backgroundColor: '#ffd174', borderColor: '#a86027' },
  pantryEmpty: { opacity: 0.45 },
});
