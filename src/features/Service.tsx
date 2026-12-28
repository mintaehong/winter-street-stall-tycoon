import { portraits } from '../components/staffArt';
import { assignedMenus, attendance, menuLabel, ownsSlot } from '../engine/staff';
import { rates } from '../engine/energy';
const serviceTime = (minutes: number) => minutes > 1440 ? '+' + time(minutes - 1440) : time(minutes);
import { CrisisButton, RescueDialog } from './Rewards';
import { landscapeArt as ui } from '../components/landscapeArt';
import { recentCollection, staffStatus } from './staffStatus';
import { flowerGrillArt, flowerLayout, flowerProduct, flowerStages } from '../components/flowerArt';
import { ServiceArt } from '../components/ServiceArt';
import { winterDate } from '../engine/calendar';
import { useRef, useState } from 'react';
import { stallAt } from '../config/stalls';
import { useWindowDimensions, Image, Pressable, StyleSheet, Text, View, ScrollView, ImageBackground } from 'react-native';
import { colors, time, won } from '../components/ui';
import { pochaArt } from '../components/pochaArt';
import { filledArt, recipeArt } from '../components/recipeArt';
import { RecipeToast } from './RecipePanel';
import { balance, ingredientLabels, type Ingredient } from '../config/balance';
import { batterFor, fillingFor, recipeIds, recipes } from '../config/progression';
import { cookTiming, currentWeather, orderPrice, slotStatus } from '../engine/game';
import { pendingMastery, recipeName, recipeState, titleEffect } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Ingredients, Save, Schedule, Shift, Slot, Worker } from '../types/game';

const labels = {
  empty: '반죽 넣기', filled: '반죽 덮기', cook: '굽는 중', turn: '뒤집기',
  flipped: '뒷면 굽는 중', ready: '완성 · 회수', burnt: '탐 · 폐기',
};
const cutArt = (id: typeof recipeIds[number]) => id === 'beans' ? ui.fish_cut_redbean
  : id === 'cream' ? ui.fish_cut_custard : recipeArt(id)?.cut;

function slotPosition(slot: Slot, index: number) {
  if (!slot.flower) {
    const [x, y] = centers[index]!;
    return { left: `${x - 13}%` as const, top: `${y - 17}%` as const };
  }
  const row = flowerLayout.rows[Math.floor(index / 5)]!;
  const x = row.x[index % 5]!;
  // Keep adjacent targets disjoint even where the transparent sprite margins overlap.
  const width = row.targetWidth;
  return {
    left: `${(x - width / 2) / flowerLayout.width * 100}%` as const,
    top: `${(row.y - 102) / flowerLayout.height * 100}%` as const,
    width: `${width / flowerLayout.width * 100}%` as const,
    height: `${204 / flowerLayout.height * 100}%` as const,
    minHeight: 0,
  };
}

function FlowerSlotArt({ index, stage, flavor }: {
  index: number; stage: keyof typeof flowerStages; flavor?: typeof recipeIds[number];
}) {
  const row = flowerLayout.rows[Math.floor(index / 5)]!;
  const width = row.targetWidth;
  const filling = flavor && recipeArt(flavor)?.filling;
  return <View pointerEvents="none" style={{
    position: 'absolute', width: `${row.width / width * 100}%`, height: `${row.height / 204 * 100}%`,
    top: `${(204 - row.height) / 408 * 100}%`, alignSelf: 'center',
  }}>
    <Image source={flowerStages[stage]} style={styles.back} resizeMode="contain" fadeDuration={0} />
    {filling && <Image source={filling} resizeMode="contain" fadeDuration={0}
      style={{ position: 'absolute', width: '50%', height: '44%', left: '25%', top: '22%' }} />}
  </View>;
}

const centers = [[23.5, 25.5], [50.7, 25.5], [77.7, 25.5], [23.5, 60.5], [51, 60.5], [79.5, 60.5]] as const;


function statusIcon(status: ReturnType<typeof staffStatus>) {
  switch (status) {
    case '재료 부족':
    case '판매 메뉴 제외': return ui.icon_danger;
    case '제조 중': return ui.icon_turn;
    case '제조 완료': return ui.icon_ready;
    case '출근 전': case '퇴근': case '당일 미근무':
    case '주문 대기 중':
    case '제조 대기 중': return ui.prep_icon_clock;
  }
}

function StatusLine({ status }: { status: ReturnType<typeof staffStatus> }) {
  const warning = status === '재료 부족' || status === '판매 메뉴 제외';
  const working = status === '제조 중';
  const done = status === '제조 완료';
  const color = warning ? '#a63220' : working ? '#985615' : done ? '#396633' : '#70503a';
  const icon = statusIcon(status);
  return <View style={styles.statusLine}>
    {!!icon && <Image source={icon} resizeMode="contain" style={{ width: 13, height: 13 }} />}
    <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.deviceText, { color, fontSize: 11 }]}>{status}</Text>
  </View>;
}

function WorkerPanel({ worker, number, status }: { worker: Worker; number: number; status: ReturnType<typeof staffStatus> }) {
  const { height } = useWindowDimensions();
  const size = height < 360 ? 16 : height < 450 ? 19 : 24;
  return <View pointerEvents="none" style={[styles.workerPanel, { height: size + 2 }]}>
    <Image source={ui.prep_menu_button_default} style={styles.back} resizeMode="stretch" />
    <Image source={portraits[number-1]} resizeMode="contain" style={{ width: size, height: size }} />
    <Text style={styles.deviceText}>{worker.name || '직원 '+number}  ·</Text>
    <Image source={cutArt(worker.menu)} resizeMode="contain" style={{ width: size, height: size - 3 }} />
    <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.deviceText, { flexShrink: 1 }]}>{menuLabel(assignedMenus(worker))}</Text>
    <Text style={styles.deviceText}>·</Text>
    <StatusLine status={status} />
  </View>;
}

// Inputs commit together. Replay the three layers on the shift clock without delaying the bake.
function automaticStage(slot: Slot, elapsed: number, collected: boolean) {
  if (slot.phase === 'empty') return collected ? '완성 · 자동 회수' : '대기';
  if (slot.phase === 'burnt') return '탐';
  const age = elapsed - (slot.startedAt ?? -Infinity);
  if (slot.phase === 'batter' || age < 300) return '반죽 투입';
  if (slot.phase === 'filled' || age < 600) return '속재료 투입';
  if (age < 900) return '반죽 덮기 중';
  return slot.phase === 'flipped' ? '뒷면 굽는 중' : '굽는 중';
}

function AutomaticSlot({ slot, index, elapsed, worker, collected, slotIndex }:
  { slot: Slot; index: number; elapsed: number; worker: Worker; collected: boolean; slotIndex: number }) {
  const stage = automaticStage(slot, elapsed, collected);
  const at = worker.events.find(event => event.index === slotIndex)?.at;
  const menu = 'flavor' in slot ? slot.flavor : worker.menu;
  const caption = stage === '속재료 투입' ? recipes[menu].short + ' 투입'
    : stage === '반죽 투입' ? '반죽'
    : stage.endsWith('굽는 중') && at !== undefined ? stage + ' ' + (Math.max(0, at - elapsed) / 1000).toFixed(1) + '초'
    : stage;
  const flowerStage = collected ? 'cooked' : stage === '탐' ? 'burnt'
    : stage === '반죽 투입' || stage === '속재료 투입' ? 'batter'
    : slot.phase === 'flipped' ? 'flipped' : 'covered';
  const source = stage === '반죽 투입' || stage === '반죽 덮기 중' ? ui.fish_dough
    : stage === '속재료 투입' ? filledArt[fillingFor(menu) as keyof typeof filledArt] ?? ui.fish_dough
    : stage === '탐' ? ui.fish_burnt : recipeArt(menu)?.finished ?? ui.fish_cooked;
  return <View accessible accessibilityLabel={`${index + 1}번 슬롯 ${stage || '비어 있음'}`}
    style={[styles.slot, slotPosition(slot, index)]}>
    <Text style={styles.index}>{index + 1}</Text>
    {!slot.flower && stage !== '대기' && <View style={styles.foodWindow}>
      <Image source={source} resizeMode="contain" fadeDuration={0} style={styles.back} />
    </View>}
    {slot.flower && stage !== '대기' && <FlowerSlotArt index={index} stage={flowerStage}
      flavor={stage === '속재료 투입' ? menu : undefined} />}
    {collected && <Image source={ui.icon_ready} style={styles.badge} />}
    <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.slotText, slot.flower && styles.flowerLabel, stage === '대기' && styles.idle]}>{caption}</Text>
  </View>;
}

function CookingSlot({ slot, index, elapsed, skill, grace, disabled, ingredients, selected, onPress }:
  { slot: Slot; index: number; elapsed: number; skill: number; grace: number; disabled: boolean;
    ingredients: Ingredients; selected: Ingredient | null; onPress: () => void }) {
  const status = slotStatus(slot, elapsed, skill, grace);
  const batter = slot.flower ? 'flowerBatter' : 'batter';
  const filling = selected && selected !== 'batter' && selected !== 'flowerBatter' ? fillingFor(selected) : null;
  const label = status === 'batter' ? (filling ? ingredientLabels[filling] + ' 넣기' : '속재료 선택') : labels[status];
  const flavor = 'flavor' in slot && slot.flavor !== 'beans' ? slot.flavor : undefined;
  const art = flavor ? recipeArt(flavor) : undefined;
  const source = status === 'burnt' ? ui.fish_burnt : status === 'batter' ? ui.fish_dough
    : status === 'filled' ? filledArt[fillingFor(flavor ?? 'beans') as keyof typeof filledArt] ?? ui.fish_dough
    : art?.finished ?? ui.fish_cooked;
  const flowerStage = status === 'burnt' ? 'burnt' : status === 'ready' ? 'cooked'
    : status === 'flipped' ? 'flipped' : status === 'batter' || status === 'filled' ? 'batter' : 'covered';
  const timing = cookTiming(skill, grace, slot.flower);
  const age = 'since' in slot ? elapsed - slot.since : 0;
  const waiting = status === 'cook' || status === 'flipped';
  const action = status === 'ready' || status === 'turn';
  const feedback = slot.feedback && slot.feedback.until > elapsed ? slot.feedback.kind : undefined;
  const caption = feedback === 'poorQuality' ? '품질 미달 · 폐기'
    : feedback === 'early' ? (status === 'empty' ? '일찍 회수함' : '일찍 뒤집음')
      : (status === 'empty' || status === 'filled') && selected !== batter ? '반죽 선택' : label;
  const flowerLabels = {
    empty: selected === batter ? '반죽' : '반죽 선택',
    filled: selected === batter ? '덮기' : '반죽 선택',
    batter: filling ? ingredientLabels[filling] : '앙금 선택',
    burnt: '폐기',
  };
  const shortCaption = slot.flower && !feedback && status in flowerLabels
    ? flowerLabels[status as keyof typeof flowerLabels] : caption;
  const number = index + 1;
  const blocked = disabled || (status === 'empty' && (selected !== batter || (ingredients[batter] ?? 0) <= 0))
    || (status === 'batter' && (!filling || (ingredients[filling] ?? 0) <= 0))
    || (status === 'filled' && selected !== batter);
  const goal = action ? (age < timing.ideal ? timing.ideal : timing.burn) : timing.ready;
  const late = action && age >= timing.ideal;
  const span = action ? goal - (late ? timing.ideal : timing.ready) : goal;
  const seconds = Math.max(0, (goal - age) / 1000);
  const ratio = waiting ? 1 - seconds * 1000 / span : seconds * 1000 / span;
  const detail = waiting || action;
  const badge = late ? ui.icon_danger : status === 'turn' ? ui.icon_turn
    : status === 'ready' ? ui.icon_ready : status === 'burnt' ? ui.icon_burnt : undefined;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${number}번 슬롯 ${label}`}
    accessibilityState={{ disabled: blocked }} disabled={blocked} onPress={onPress}
    style={({ pressed }) => [styles.slot, slotPosition(slot, index), action && styles.slotAction, (late || feedback) && styles.slotLate, pressed && styles.pressed]}>
    {!slot.flower && status !== 'empty' && <View style={styles.foodWindow}>
      <Image source={source} resizeMode="contain" fadeDuration={0} style={styles.back} />
    </View>}
    {slot.flower && status !== 'empty' && <FlowerSlotArt index={index} stage={flowerStage}
      flavor={status === 'filled' ? flavor : undefined} />}
    {badge && <Image source={badge} style={styles.badge} />}
    <Text maxFontSizeMultiplier={1.25} style={styles.index}>{number}</Text>
    {flavor && <Text maxFontSizeMultiplier={1.25} numberOfLines={1} style={[styles.slotFlavor, slot.flower && { top: 2, right: 2, maxWidth: '62%', fontSize: 9 }]}>{recipes[flavor].short}</Text>}
    <View style={[styles.slotFooter, slot.flower && styles.flowerFooter]}>
      <Text maxFontSizeMultiplier={1.15} accessibilityLiveRegion={feedback ? 'polite' : 'none'} style={[
        styles.slotText, slot.flower && styles.flowerLabel, action && styles.actionText, (late || feedback || status === 'burnt') && styles.earlyText,
      ]} numberOfLines={1}>{detail && !feedback ? (status === 'ready' ? '완성' : status === 'flipped' ? '뒷면' : shortCaption) : shortCaption}</Text>
      {!!detail && <View style={styles.track}>
        <View style={[styles.fill, {
          width: `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`,
          backgroundColor: late ? '#ac351e' : action ? '#50772d' : '#945512',
        }]} />
        <Text maxFontSizeMultiplier={1.15} style={styles.timer}>{seconds.toFixed(1)}초</Text>
      </View>}
    </View>
  </Pressable>;
}

function Orders({ shift, schedule, blocked, limit, roomy }: {
  shift: Shift; schedule: Schedule; blocked: boolean; limit: number; roomy: boolean;
}) {
  const serve = useGame(state => state.serve);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const [offset, setOffset] = useState(0);
  const count = shift.customers.length;
  const columns = Math.min(limit, width < 460 ? 3 : Math.min(7, Math.floor(width / 104)));
  const size = width / columns;
  const first = Math.max(0, Math.min(count - columns, Math.round(offset / (size || 1))));
  function arrow(direction: -1 | 1) {
    const urgent = shift.customers.findIndex((c, i) => (direction < 0 ? i < first : i >= first + columns)
      && c.deadline - shift.elapsed <= 5000);
    const next = urgent >= 0 ? urgent : first + columns * direction;
    return <Pressable accessibilityRole="button" accessibilityLabel={direction < 0 ? '이전 주문' : '다음 주문'}
      accessibilityHint={urgent >= 0 ? '긴급 주문으로 이동' : undefined} style={styles.arrow}
      onPress={() => list.current?.scrollTo({ x: Math.max(0, Math.min(count - columns, next)) * size })}>
      <Image source={ui.queue_arrow} style={{ width: 32, height: 32, transform: [{ scaleX: -direction }] }} />
      {urgent >= 0 && <Image source={ui.icon_danger} style={styles.badge} />}
    </Pressable>;
  }
  return <View style={{ flex: 1, flexDirection: 'row', paddingHorizontal: 5, gap: 5 }}>
    <View style={{ flex: 1 }} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
    {!count && <Text style={styles.wait}>손님을 기다리는 중</Text>}
    <ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false} snapToInterval={size || undefined}
      onScroll={e => setOffset(e.nativeEvent.contentOffset.x)} scrollEventThrottle={80}
      contentContainerStyle={[styles.orders, count === 2 && columns >= 4 && { gap: size * 0.7 }]}>
      {shift.customers.map((entry, index) => {
        const ready = canServe(shift, entry);
        const seconds = Math.ceil((entry.deadline - shift.elapsed) / 1000);
        const fraction = (entry.deadline - shift.elapsed) / (entry.deadline - entry.arrival);
        const urgent = seconds <= 5;
        const shade = urgent ? '#e63721' : fraction < 0.35 ? '#ffa42b' : '#96cb46';
        const order = recipeName(entry.items, true);
        const total = won(orderPrice(schedule, entry));
        const compactOrder = size < 124 && (ready || entry.returning || order.length > 6);
        const flavors = recipeIds.filter(id => entry.items[id]);
        const flowerOrder = flavors.some(id => recipes[id].product === 'gukhwappang');
        const display = flowerOrder
          ? flavors.map(id => (recipes[id].product === 'fish' ? '붕' : '국') + recipes[id].short + entry.items[id]).join(' · ')
          : order;
        return <Pressable key={entry.id} accessibilityRole="button" disabled={blocked || !ready}
          accessibilityLabel={`${index + 1}번째 주문 ${entry.influencer ? '인플루언서' : entry.name}${entry.returning ? ' 재방문' : ''} ${order}, ${seconds}초 남음, 판매 ${total}${ready ? '' : ', 재고 부족'}`}
          onPress={() => serve(entry.id)}
          style={({ pressed }) => [{ width: size, alignItems: 'center', paddingHorizontal: 2 }, pressed && styles.pressed]}>
          <Image source={pochaArt.customer[entry.type]} resizeMode="contain" style={styles.guest} />
          <View style={[styles.bubble, compactOrder && { paddingHorizontal: 6 }, flowerOrder && { width: '100%' }]}>
            <Image source={ui.order_bubble_tail} style={{ position: 'absolute', width: 15, height: 10, bottom: -5 }} />
            <Image source={ui.order_bubble} style={styles.back} resizeMode="stretch" />
            {urgent && <Image source={ui.order_alert} style={styles.back} resizeMode="stretch" />}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
              {flavors.length === 1 && <Image source={cutArt(flavors[0]!)} resizeMode="contain" style={{ width: compactOrder ? 17 : 21, height: 21 }} />}
              <Text numberOfLines={flowerOrder ? 3 : 2} adjustsFontSizeToFit style={[styles.orderQuantity, flowerOrder && { fontSize: 11, textAlign: 'center' }, !flowerOrder && compactOrder && { fontSize: 12 }, urgent && { color: '#ab2312' }]}>{entry.influencer ? 'SNS ' : entry.returning ? '↻ ' : ''}{display}{ready ? ' ✓' : ''}</Text>
            </View>
          </View>
          {size >= 140 && <Text style={{ position: 'absolute', right: 2, bottom: 18, fontSize: 11, fontFamily: 'MarketBold', color: '#fff3cb', backgroundColor: '#572413ed', paddingHorizontal: 4, borderRadius: 5 }}>{entry.returning ? '재방문 ' : ''}{total}</Text>}
          <View style={styles.patience}>
            <View style={{ flex: 1, height: 6, borderRadius: 4, backgroundColor: '#251214', overflow: 'hidden' }}>
              <Image source={ui.patience_track} style={styles.back} resizeMode="stretch" />
              <Image source={ui.patience_fill} resizeMode="stretch" style={{ width: `${Math.max(0, fraction * 100)}%`, height: 6, tintColor: shade }} />
            </View>
            <Text style={[styles.orderTime, urgent && { color: '#ff997a' }]}>{seconds}초{urgent ? ' !' : ''}</Text>
          </View>
        </Pressable>;
      })}
    </ScrollView>
    </View>
    <View style={[styles.queue, { width: roomy ? 160 : 112 }]}>
      <Image source={ui.queue_board} style={styles.back} resizeMode="stretch" />
      <Text style={styles.info}>대기 {count}명</Text>
      {count > columns ? <View style={styles.tools}>
        {arrow(-1)}
        <Text style={[styles.info, { alignSelf: 'center', fontSize: 11 }]}>{first + 1}–{first + columns}</Text>
        {arrow(1)}
      </View> : null}
    </View>
  </View>;
}

function canServe(shift: Shift, entry: Shift['customers'][number]) {
  return recipeIds.every(id => (shift.food[id]?.length ?? 0) >= (entry.items[id] ?? 0));
}

export function Service({ save, shift }: { save: Save; shift: Shift }) {
  const { busy, paused, slot, pause, close } = useGame();
  const { width, height } = useWindowDimensions();
  const roomy = width >= 740;
  const [device, setDevice] = useState(save.equipment[0]!.id);
  const [counter, setCounter] = useState({ width: 0, height: 0 });
  const [stockHeight, setStockHeight] = useState(0);
  const visible = shift.slots.filter(value => value.equipmentId === device);
  const [selected, setSelected] = useState<Ingredient | null>(null);
  const active = recipeState(save).active;
  const workers = (shift.workers ?? []).map((worker, i) => ({
    worker, number: i + 1, status: staffStatus(worker, shift, active),
  } as const));
  const notices = workers.flatMap(({ worker, number }) => {
    if (worker.off) return [];
    const end = worker.endMs ?? Infinity;
    const start = worker.startMs ?? 0;
    if (shift.elapsed >= end && shift.elapsed < end + 3000) return [(worker.name || '직원 ' + number) + ' 퇴근 · 진행 중인 제조를 이어받으세요'];
    if (shift.elapsed >= start && shift.elapsed < start + 3000) return [(worker.name || '직원 ' + number) + ' 출근'];
    return [];
  });
  const operator = workers.find(entry => entry.worker.equipmentId === device);
  const assigned = operator && attendance(operator.worker, shift.elapsed) === '근무 중' ? operator.worker : undefined;
  const flower = visible[0]?.flower;
  const hasFlowerMenu = active.some(id => recipes[id].product === 'gukhwappang');
  const compactGrill = height < 365 && save.equipment.length > 1 &&
    save.equipment.some(item => item.foodId === 'gukhwappang');
  const scale = Math.min(counter.width / flowerLayout.width,
    Math.max(44 / flowerLayout.rows[0]!.targetWidth, counter.height / flowerLayout.height));
  const batter = flower ? 'flowerBatter' : 'batter';
  const deviceMenu = active.filter(id => batterFor(id) === batter);
  const fittedTray = roomy && height >= 375 && deviceMenu.length === 2;
  const manual = !assigned || shift.slots.some((slot, i) => slot.equipmentId === device && !ownsSlot(assigned, shift.elapsed, i, slot.phase === 'empty'));
  const collected = assigned && recentCollection(assigned, shift.elapsed);
  const foodCount = active.reduce((sum, id) => sum + (shift.food[id]?.length ?? 0), 0);
  const newRecipes = pendingMastery(save, shift);
  const hasReservedBatter = visible.some(value => value.phase === 'batter' || value.phase === 'filled');
  const minutes = save.schedule.open * 60 + shift.elapsed * balance.clock.gameMinutes / balance.clock.realMs;
  const ratio = shift.energy ? shift.energy.remaining / rates(save.currentStats.stamina).max : 1;
  const ended = shift.elapsed >= shift.duration || !!shift.energy?.rest;
  const blocked = paused || busy || ended;
  const multiple = save.equipment.length > 1;
  const ingredientCards = ([batter, ...deviceMenu] as Ingredient[]).map(ingredient => {
    const key = ingredient === 'batter' || ingredient === 'flowerBatter' ? ingredient : fillingFor(ingredient);
    const icon = flower && ingredient !== 'batter' && ingredient !== 'flowerBatter'
      ? recipeArt(ingredient)?.filling : key === 'cream' ? ui.ingredient_custard
      : key === 'flowerBatter' ? pochaArt.batter : key === 'batter' || key === 'beans' ? pochaArt[key] : recipeArt(key)?.filling;
    const amount = shift.ingredients[key] ?? 0;
    const isSelected = manual && selected === ingredient;
    const empty = amount === 0 && !(ingredient === batter && hasReservedBatter);
    const unavailable = !manual || blocked || empty;
    return <Pressable key={ingredient} accessibilityRole={!manual ? 'text' : 'button'}
      accessibilityLabel={!manual ? ingredientLabels[ingredient] + ' ' + amount + '개' : ingredientLabels[ingredient] + ' 선택'}
      aria-selected={isSelected} accessibilityState={{ disabled: unavailable }} disabled={unavailable}
      onPress={() => setSelected(ingredient)}
      style={[styles.pantryFilling, fittedTray && styles.fittedCard]}>
      {!fittedTray && <ServiceArt part="paper" />}
      {(isSelected || empty) && <View pointerEvents="none" style={[
        StyleSheet.absoluteFill, styles.pantryState, empty ? styles.pantryEmpty : styles.pantrySelected,
      ]} />}
      {icon && <Image source={icon} resizeMode="contain" fadeDuration={0}
        style={{ width: roomy ? 40 : 30, height: roomy ? 36 : 30, maxHeight: '90%' }} />}
      <View style={{ flexShrink: 1 }}><Text maxFontSizeMultiplier={1.25} style={styles.pantryText} numberOfLines={2}>{ingredient === 'batter' || ingredient === 'flowerBatter' ? ingredientLabels[ingredient] : recipes[ingredient].short}</Text>
      <Text maxFontSizeMultiplier={1.25} style={[styles.pantryAmount, empty && { color: '#b62914' }]}>{ingredient === batter && amount === 0 && hasReservedBatter ? '윗반죽 남음' : amount + '개'}</Text></View>
    </Pressable>;
  });
  return <ImageBackground imageStyle={{ width: '100%', height: '100%' }} source={ui.service_alley} resizeMode="cover"  style={{ flex: 1 }}>
    <View style={[styles.hud, roomy && { paddingHorizontal: 14 }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image source={ui.hud_wood} resizeMode="stretch" style={styles.back} />
      </View>

      {roomy && <Image source={ui.hud_divider} style={{ width: 2, height: 24 }} />}
      <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center', flexShrink: 1 }}>
        {roomy && <Image source={pochaArt.calendar} style={styles.ingredient} resizeMode="contain" />}
        <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} style={styles.info}>{winterDate(save.day)} · {currentWeather(save).label}</Text>
      </View>
      {roomy && <Image source={ui.hud_divider} style={{ width: 2, height: 24 }} />}
      <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center', flexShrink: 1 }}>
        {roomy && <Image source={pochaArt.clock} style={styles.ingredient} resizeMode="contain" />}
        <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} accessibilityLabel={`현재 시각 ${serviceTime(minutes)} 마감 ${serviceTime(save.schedule.close * 60)}`} style={styles.clock}>{serviceTime(minutes)} → {serviceTime(save.schedule.close * 60)}</Text>
      </View>
      {roomy && <Image source={ui.hud_divider} style={{ width: 2, height: 24 }} />}
      <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center', flexShrink: 1 }}>
        {roomy && <Image source={pochaArt.coin} style={styles.ingredient} resizeMode="contain" />}
        <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} style={styles.info}>매출 {won(shift.stats.revenue)}</Text>
      </View>
      <View style={{ width: 62 }}>
        <Text style={{ fontSize: 11, color: ratio <= .2 ? '#ff967c' : '#fff2c4' }}>{shift.energy?.rest ? '휴무' : !ratio ? '소진 마감' : ratio <= .2 ? '체력 부족' : '체력 ' + Math.ceil(shift.energy?.remaining ?? 0)}</Text>
        <View style={{ backgroundColor: '#543527' }}><View style={{ height: 5, width: (ratio * 100 + '%') as `${number}%`, backgroundColor: ratio <= .2 ? '#ff7354' : '#87d688' }} /></View>
      </View>
      <View style={styles.hudActions}>
        <Pressable accessibilityRole="button" disabled={busy || ended} onPress={pause}
          style={[styles.hudAction, { width: roomy ? 94 : 82 }]}>
          <Image source={ui.hud_button} style={styles.back} resizeMode="stretch" />
          <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.25} style={[styles.bold, styles.hudActionLabel]}>{paused ? '영업 재개' : '일시 정지'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="영업 마감" disabled={busy} onPress={() => void close()}
          style={[styles.hudAction, { width: roomy ? 80 : 68 }]}>
          <Image source={ui.hud_button} style={styles.back} resizeMode="stretch" />
          <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.25} style={[styles.bold, styles.hudActionLabel]}>{busy ? '저장 중' : ended ? '재저장' : '마감'}</Text>
        </Pressable>
      </View>
    </View>
    <View style={{ flex: compactGrill ? 3.2 : 3.8, overflow: 'hidden' }}>
      {notices.length > 0 && <Text accessibilityLiveRegion="polite" style={{ position: 'absolute', zIndex: 1, alignSelf: 'center', color: '#fff2d5', backgroundColor: '#523725' }}>{notices.join(' · ')}</Text>}
      <ServiceArt part="posts" style={{ left: -18, right: -18 }} />
      <ServiceArt part="canopy" style={{ height: '34%', top: -5 }} />
      <ServiceArt part="lights" style={{ height: '30%', top: '12%' }} />
      <Orders roomy={roomy} limit={stallAt(save.stallLevel).maxQueueSize} shift={shift} schedule={save.schedule} blocked={blocked} />
    </View>
    {multiple && <ScrollView horizontal contentContainerStyle={styles.devices} showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0, backgroundColor: '#562718' }}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image source={ui.hud_wood} resizeMode="stretch" style={styles.back} />
      </View>
      {save.equipment.map(item => {
        const operator = workers.find(entry => entry.worker.equipmentId === item.id);
        const skill = save.currentStats.cooking;
        const grace = titleEffect(save, 'goldenHands');
        const timing = cookTiming(skill, grace, item.foodId === "gukhwappang");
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
        const alerts = [
          { icon: ui.icon_ready, label: '완성', count: ready },
          { icon: ui.icon_turn, label: '뒤집기', count: turn },
          { icon: ui.icon_danger, label: '위험', count: danger },
          { icon: ui.icon_burnt, label: '탐', count: burnt },
        ].filter(a => a.count);
        return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={operator ? `${item.foodId === 'fish' ? '붕어빵' : '국화빵'} 틀 ${item.position} · ${operator.worker.name || '직원 '+operator.number} · ${operator.status}` : `${item.foodId === 'fish' ? '붕어빵' : '국화빵'} 틀 ${item.position} · 제조 ${working} · 빈칸 ${empty} · 뒤집기 ${turn} · 완성 ${ready} · 위험 ${danger} · 탐 ${burnt}`} accessibilityState={{ selected: active }}
          onPress={() => { setDevice(item.id); setSelected(null); }} style={[styles.device, item.foodId === 'gukhwappang' && { width: 132 }, active && styles.chosen]}>
          <Image source={ui.grill_tab} resizeMode="stretch" style={styles.back} />
          <View style={[styles.tabTitle, !roomy && { gap: 2 }]}>
            {item.foodId === 'gukhwappang' && !operator && <Image source={flowerProduct}
              resizeMode="contain" style={{ width: 20, height: 20 }} />}
            {operator && <Image source={portraits[operator.number-1]} resizeMode="contain" style={{ width: roomy ? 21 : 16, height: 24 }} />}
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.deviceText, { fontSize: roomy ? 14 : 12, flexShrink: 1 }]}>{operator ? attendance(operator.worker, shift.elapsed) + ' · ' : ''}{item.foodId === 'fish' ? '틀' : '국화'} {item.position}</Text>
            {operator ? <Image source={statusIcon(operator.status)} resizeMode="contain"
              style={{ width: roomy ? 17 : 14, height: 17 }} /> :
              alerts.length > 0 ? <View style={styles.alerts}>
                {alerts.map(a => <View key={a.label} style={styles.alertCount}>
                  <Image source={a.icon} style={{ width: 12, height: 12 }} />
                  <Text style={[styles.deviceText, { fontSize: 10 }]}>{a.count}</Text>
                </View>)}
              </View> : working > 0 && <Text style={[styles.deviceText, { fontSize: 11 }]}>조리 {working}</Text>}
          </View>
        </Pressable>;
      })}
    </ScrollView>}
    <View style={[styles.counter, compactGrill && { flex: 6.8 }]}>
      <ServiceArt part="counter" />
      <ServiceArt part="edge" style={{ height: 13, top: -6 }} />
      <View style={[styles.ingredientColumn, roomy && { paddingHorizontal: 6 }]}>
        <View style={styles.ingredientTray}>
          {fittedTray && <ServiceArt part="tray" />}
          {fittedTray ? <View style={styles.trayCards}>{ingredientCards}</View>
            : <ScrollView contentContainerStyle={styles.pantry}>{ingredientCards}</ScrollView>}
        </View>
        <CrisisButton save={save} shift={shift} />
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: compactGrill ? 'flex-start' : 'center' }}
        onLayout={({ nativeEvent }) => setCounter(nativeEvent.layout)}>
        <ServiceArt part="heat" style={{ top: '66%' }} />
        {!flower && <ServiceArt part="grill" />}
        {operator && <WorkerPanel {...operator} />}
      <View accessibilityRole="header" accessibilityLabel={flower ? '국화빵 제조' : '붕어빵 제조'}
        style={flower ? { width: scale * flowerLayout.width, height: scale * flowerLayout.height } : styles.griddle}>
        {flower && <Image source={flowerGrillArt} resizeMode="contain" style={styles.back} fadeDuration={0} />}
        {visible.map((value, index) => assigned && ownsSlot(assigned, shift.elapsed, shift.slots.indexOf(value), value.phase === 'empty')
          ? <AutomaticSlot key={value.slotId} slot={value} index={index} elapsed={shift.elapsed} worker={assigned} slotIndex={shift.slots.indexOf(value)}
              collected={collected !== undefined && shift.slots[collected] === value} />
          : <CookingSlot key={value.slotId} slot={value} index={index} elapsed={shift.elapsed}
          skill={save.currentStats.cooking} grace={titleEffect(save, 'goldenHands')} disabled={blocked}
          ingredients={shift.ingredients} selected={selected} onPress={() => slot(value, selected ?? batter)} />)}
      </View>
      </View>
      <View style={{ width: '23%', gap: 1 }}>
        <View style={styles.shelf}>
          <ServiceArt part="shelf" />
          <View style={styles.shelfHeading}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.info, styles.stockHeading, !roomy && { fontSize: 10 }]}>{roomy ? '완성 재고' : '재고'} {foodCount}개</Text>
          </View>
          <ScrollView style={styles.shelfRows} onLayout={({ nativeEvent }) => setStockHeight(nativeEvent.layout.height)}
            scrollEnabled={active.length > 3}>
            {active.map(id => <View key={id} style={[styles.stock, { height: stockHeight / 3 }]}>
              <ServiceArt part="paper" style={styles.stockPaper} />
              <Image source={cutArt(id)} resizeMode="contain" style={{ width: roomy ? 32 : 22, height: '80%' }} />
              <Text maxFontSizeMultiplier={1.25} numberOfLines={1} adjustsFontSizeToFit
                accessibilityLabel={recipes[id].name}
                style={[styles.bold, styles.stockLabel, { fontSize: roomy ? 13 : 11 }]}>
                {hasFlowerMenu ? recipes[id].short : recipes[id].short + ' · 완성'}
              </Text>
              <Text style={[styles.bold, { fontSize: roomy ? 13 : 11 }]}>{shift.food[id]?.length ?? 0}개</Text>
            </View>)}
          </ScrollView>
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.25} style={[styles.info, styles.cash, { fontSize: roomy ? 13 : 11 }]}>보유 {won(shift.cash)}</Text>
      </View>
    </View>
    <RescueDialog />
    <RecipeToast ids={newRecipes} />
  </ImageBackground>;
}

const styles = StyleSheet.create({
  hud: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6,
    backgroundColor: '#55211bf5', borderBottomWidth: 2, borderColor: '#ed9e54', gap: 3 },
  info: { color: colors.cream, fontFamily: 'MarketBold', fontSize: 13, flexShrink: 1, textAlign: 'center' },
  clock: { color: colors.gold, fontFamily: 'MarketBold', fontSize: 14, fontVariant: ['tabular-nums'], flexShrink: 1 },
  hudActions: { flexDirection: 'row' },
  hudAction: { height: 34, alignItems: 'center', justifyContent: 'center' },
  hudActionLabel: { alignSelf: 'stretch', marginHorizontal: 10, textAlign: 'center', fontSize: 12 },
  bold: { color: colors.ink, fontFamily: 'MarketBold', fontSize: 13 },
  orders: { flexGrow: 1, justifyContent: 'center', paddingVertical: 2 },
  queue: { height: 76, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', gap: 2 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  guest: { position: 'absolute', width: '100%', height: '119%', bottom: '-34%' },
  bubble: { paddingHorizontal: 9, minHeight: 29, alignItems: 'center', justifyContent: 'center', maxWidth: '100%' },
  orderQuantity: { color: '#4c271a', fontSize: 13, fontFamily: 'MarketBold', flexShrink: 1 },
  patience: { position: 'absolute', bottom: 0, width: '93%', maxWidth: 145, backgroundColor: '#50251c', borderColor: '#ffdaa0', borderWidth: 1, borderRadius: 9, paddingHorizontal: 6, flexDirection: 'row', gap: 5, alignItems: 'center' },
  wait: { position: 'absolute', alignSelf: 'center', top: '49%', padding: 9, borderRadius: 8, backgroundColor: '#201423dd', color: colors.cream },
  counter: { flex: 6, flexDirection: 'row', backgroundColor: '#512727f5', borderTopWidth: 1, borderColor: '#d28a51', paddingHorizontal: 4, paddingVertical: 2, gap: 5 },
  tools: { flexDirection: 'row', gap: 3 },
  back: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  shelf: { flex: 1 },
  shelfHeading: { position: 'absolute', left: '25%', right: '28%', top: '7%', height: '12%', justifyContent: 'center' },
  stockHeading: { fontSize: 11 },
  shelfRows: { position: 'absolute', left: '7%', right: '7%', top: '25%', bottom: '6%' },
  stock: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7 },
  stockPaper: { top: 2, bottom: 3 },
  stockLabel: { flex: 1, minWidth: 0 },
  workerPanel: { position: 'absolute', zIndex: 2, top: -3, alignSelf: 'center', width: 340, maxWidth: '98%',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 13 },
  statusLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 5 },
  idle: { color: '#dcc3a9', backgroundColor: 'transparent', fontSize: 11 },
  devices: { flexDirection: 'row', gap: 3, backgroundColor: '#562718', paddingHorizontal: 8 },
  device: { width: 105, flexShrink: 0, borderWidth: 3, borderColor: 'transparent', borderRadius: 10, justifyContent: 'center', height: 44 },
  chosen: { borderColor: '#ffdb67' },
  alerts: { flexDirection: 'row', flexWrap: 'wrap', maxWidth: 42, justifyContent: 'center' },
  alertCount: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 1 },
  deviceText: { color: '#562719', fontSize: 12, fontFamily: 'MarketBold', textAlign: 'center' },
  slotFlavor: { backgroundColor: '#392422e6', borderRadius: 3, position: 'absolute', right: 19, top: 3, color: '#ffe0a0', fontSize: 10, fontFamily: 'MarketBold' },
  orderTime: { color: '#fff7da', fontSize: 11, fontFamily: 'MarketBold' },
  griddle: { ...StyleSheet.absoluteFill },
  slot: { position: 'absolute', width: '26%', height: '34%', minHeight: 44, alignItems: 'center',
    justifyContent: 'flex-end', borderRadius: 9, borderWidth: 1, borderColor: 'transparent' },
  badge: { position: 'absolute', width: 17, height: 17, top: 1, right: 1 },
  slotAction: { backgroundColor: '#ffad261e', borderColor: '#ffc04c' },
  slotLate: { borderColor: '#e38e61' },
  pressed: { transform: [{ translateY: 1 }], opacity: 0.82 },
  foodWindow: { position: 'absolute', top: '5%', height: '77%', width: '81%' },
  index: { position: 'absolute', left: 3, top: 3, color: '#fff0d7', backgroundColor: '#603c39',
    borderRadius: 8, minWidth: 16, textAlign: 'center', fontFamily: 'MarketBold', fontSize: 10, zIndex: 1 },
  flowerFooter: { flexDirection: 'column', width: '100%' },
  flowerLabel: { fontSize: 10, paddingHorizontal: 1 },
  slotFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  slotText: { flexShrink: 1, backgroundColor: '#392422ed', paddingHorizontal: 4, borderRadius: 4, color: '#ffedcb', textAlign: 'center', fontSize: 12, fontFamily: 'MarketBold' },
  actionText: { color: '#49230f', backgroundColor: '#ffcc4f' },
  earlyText: { color: '#fff5cc', backgroundColor: '#a12a14' },
  track: { height: 14, width: 37, marginTop: 0, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#5a383a', borderRadius: 4, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  timer: { color: '#fff6df', fontSize: 10, fontFamily: 'MarketBold', fontVariant: ['tabular-nums'] },
  ingredientColumn: { width: '20%', gap: 2 },
  ingredientTray: { flex: 1 },
  trayCards: { position: 'absolute', left: '8%', right: '8%', top: '11%', bottom: '6%', justifyContent: 'space-between' },
  pantry: { gap: 2 },
  fittedCard: { flexGrow: 0, minHeight: 0, height: '30%' },
  pantryState: { borderWidth: 1, borderRadius: 7 },
  cash: { backgroundColor: '#4d2216ee', borderRadius: 5, marginHorizontal: 3, paddingHorizontal: 4 },
  ingredient: { width: 24, height: 24 },
  pantryText: { color: '#492a26', fontFamily: 'MarketBold', fontSize: 13 },
  pantryAmount: { color: '#674134', fontFamily: 'MarketBold', fontSize: 12 },
  pantryFilling: { minHeight: 44, flexDirection: 'row', gap: 3, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3,
    borderWidth: 1, borderColor: 'transparent', borderRadius: 7 },
  pantrySelected: { backgroundColor: '#ffd174b3', borderColor: '#a86027' },
  pantryEmpty: { backgroundColor: '#cba988a8', borderColor: '#915337' },
});
