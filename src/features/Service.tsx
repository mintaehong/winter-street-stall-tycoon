import { attendance, ownsSlot } from '../engine/staff';
import { rates } from '../engine/energy';
const serviceTime = (minutes: number) => minutes > 1440 ? '+' + time(minutes - 1440) : time(minutes);
import { CrisisButton, RescueDialog } from './Rewards';
import { landscapeArt as ui } from '../components/landscapeArt';
import { recentCollection, staffStatus } from './staffStatus';
import { ServiceArt } from '../components/ServiceArt';
import { winterDate } from '../engine/calendar';
import { useRef, useState } from 'react';
import { stallAt } from '../config/stalls';
import { useWindowDimensions, Image, Pressable, StyleSheet, Text, View, ScrollView, ImageBackground } from 'react-native';
import { colors, time, won } from '../components/ui';
import { pochaArt } from '../components/pochaArt';
import { filledArt, recipeArt } from '../components/recipeArt';
import { RecipeToast } from './RecipePanel';
import { TitleCollectionPanel } from './ProgressionPanel';
import { balance, ingredientLabels, type Ingredient } from '../config/balance';
import { recipeIds, recipes } from '../config/progression';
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
const centers = [[23.5, 25.5], [50.7, 25.5], [77.7, 25.5], [23.5, 60.5], [51, 60.5], [79.5, 60.5]] as const;

const portrait = require('../../assets/pocha/preparation/staff/staff_default_portrait.png');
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
    <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.deviceText, { color, flexShrink: 1, fontSize: 11 }]}>{status}</Text>
  </View>;
}

function WorkerPanel({ worker, number, status }: { worker: Worker; number: number; status: ReturnType<typeof staffStatus> }) {
  const { height } = useWindowDimensions();
  const size = height < 360 ? 16 : height < 450 ? 19 : 24;
  return <View pointerEvents="none" style={[styles.workerPanel, { height: size + 2 }]}>
    <Image source={ui.prep_menu_button_default} style={styles.back} resizeMode="stretch" />
    <Image source={portrait} resizeMode="contain" style={{ width: size, height: size }} />
    <Text style={styles.deviceText}>직원 {number}  ·</Text>
    <Image source={cutArt(worker.menu)} resizeMode="contain" style={{ width: size, height: size - 3 }} />
    <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.deviceText, { flexShrink: 1 }]}>{recipes[worker.menu].name}</Text>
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
  const caption = stage === '속재료 투입' ? recipes[worker.menu].short + ' 투입'
    : stage === '반죽 투입' ? '반죽'
    : stage.endsWith('굽는 중') && at !== undefined ? stage + ' ' + (Math.max(0, at - elapsed) / 1000).toFixed(1) + '초'
    : stage;
  const [x, y] = centers[index]!;
  const source = stage === '반죽 투입' || stage === '반죽 덮기 중' ? ui.fish_dough
    : stage === '속재료 투입' ? filledArt[worker.menu]
    : stage === '탐' ? ui.fish_burnt : recipeArt(worker.menu)?.finished ?? ui.fish_cooked;
  return <View accessible accessibilityLabel={`${index + 1}번 슬롯 ${stage || '비어 있음'}`}
    style={[styles.slot, { left: `${x - 13}%`, top: `${y - 17}%` }]}>
    <Text style={styles.index}>{index + 1}</Text>
    {stage !== '대기' && <View style={styles.foodWindow}>
      <Image source={source} resizeMode="contain" fadeDuration={0} style={styles.back} />
    </View>}
    {collected && <Image source={ui.icon_ready} style={styles.badge} />}
    <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.slotText, stage === '대기' && styles.idle]}>{caption}</Text>
  </View>;
}

function CookingSlot({ slot, index, elapsed, skill, grace, disabled, ingredients, selected, onPress }:
  { slot: Slot; index: number; elapsed: number; skill: number; grace: number; disabled: boolean;
    ingredients: Ingredients; selected: Ingredient | null; onPress: () => void }) {
  const status = slotStatus(slot, elapsed, skill, grace);
  const filling = selected && selected !== 'batter' ? selected : null;
  const label = status === 'batter' ? (filling ? ingredientLabels[filling] + ' 넣기' : '속재료 선택') : labels[status];
  const flavor = 'flavor' in slot && slot.flavor !== 'beans' ? slot.flavor : undefined;
  const art = flavor ? recipeArt(flavor) : undefined;
  const source = status === 'burnt' ? ui.fish_burnt : status === 'batter' ? ui.fish_dough
    : status === 'filled' ? filledArt[flavor ?? 'beans']
    : art?.finished ?? ui.fish_cooked;
  const [x, y] = centers[index]!;
  const timing = cookTiming(skill, grace);
  const age = 'since' in slot ? elapsed - slot.since : 0;
  const waiting = status === 'cook' || status === 'flipped';
  const action = status === 'ready' || status === 'turn';
  const feedback = slot.feedback && slot.feedback.until > elapsed ? slot.feedback.kind : undefined;
  const caption = feedback === 'poorQuality' ? '품질 미달 · 폐기'
    : feedback === 'early' ? (status === 'empty' ? '일찍 회수함' : '일찍 뒤집음')
      : (status === 'empty' || status === 'filled') && selected !== 'batter' ? '반죽 선택' : label;
  const number = index + 1;
  const blocked = disabled || (status === 'empty' && (selected !== 'batter' || ingredients.batter <= 0))
    || (status === 'batter' && (!filling || (ingredients[filling] ?? 0) <= 0))
    || (status === 'filled' && selected !== 'batter');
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
    style={({ pressed }) => [styles.slot, { left: `${x - 13}%`, top: `${y - 17}%` }, action && styles.slotAction, (late || feedback) && styles.slotLate, pressed && styles.pressed]}>
    {status !== 'empty' && <View style={styles.foodWindow}>
      <Image source={source} resizeMode="contain" fadeDuration={0} style={styles.back} />
    </View>}
    {badge && <Image source={badge} style={styles.badge} />}
    <Text maxFontSizeMultiplier={1.25} style={styles.index}>{number}</Text>
    {flavor && <Text maxFontSizeMultiplier={1.25} numberOfLines={1} style={styles.slotFlavor}>{recipes[flavor].short}</Text>}
    <View style={styles.slotFooter}>
      <Text maxFontSizeMultiplier={1.15} accessibilityLiveRegion={feedback ? 'polite' : 'none'} style={[
        styles.slotText, action && styles.actionText, (late || feedback || status === 'burnt') && styles.earlyText,
      ]} numberOfLines={1}>{detail && !feedback ? (status === 'ready' ? '완성' : status === 'flipped' ? '뒷면' : caption) : caption}</Text>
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

function Orders({ shift, schedule, blocked, limit, choose, target, roomy }: {
  shift: Shift; schedule: Schedule; blocked: boolean; limit: number; roomy: boolean; target?: number; choose: (id?: number) => void;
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
        return <Pressable key={entry.id} accessibilityRole="button" disabled={blocked}
          accessibilityLabel={`${index + 1}번째 주문 ${entry.influencer ? '인플루언서' : entry.name}${entry.returning ? ' 재방문' : ''} ${order}, ${seconds}초 남음, 판매 ${total}`}
          onPress={() => {
            if (ready) {
              serve(entry.id);
              if (entry.id === target) choose(undefined);
            } else choose(entry.id);
          }}
          style={({ pressed }) => [{ width: size, alignItems: 'center', paddingHorizontal: 2 }, pressed && styles.pressed]}>
          <Image source={pochaArt.customer[entry.type]} resizeMode="contain" style={styles.guest} />
          <View style={[styles.bubble, compactOrder && { paddingHorizontal: 6 }]}>
            <Image source={ui.order_bubble_tail} style={{ position: 'absolute', width: 15, height: 10, bottom: -5 }} />
            <Image source={ui.order_bubble} style={styles.back} resizeMode="stretch" />
            {(urgent || target === entry.id) && <Image source={urgent ? ui.order_alert : ui.grill_selected} style={styles.back} resizeMode="stretch" />}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
              {flavors.length === 1 && <Image source={cutArt(flavors[0]!)} resizeMode="contain" style={{ width: compactOrder ? 17 : 21, height: 21 }} />}
              <Text numberOfLines={2} adjustsFontSizeToFit style={[styles.orderQuantity, compactOrder && { fontSize: 12 }, urgent && { color: '#ab2312' }]}>{entry.influencer ? 'SNS ' : entry.returning ? '↻ ' : ''}{order}{ready ? ' ✓' : ''}</Text>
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
  const [target, choose] = useState<number>();
  const customer = target === undefined ? shift.customers[0] : shift.customers.find(c => c.id === target);
  const serve = useGame(state => state.serve);
  const visible = shift.slots.filter(value => value.equipmentId === device);
  const [selected, setSelected] = useState<Ingredient | null>(null);
  const [showCodex, setShowCodex] = useState(false);
  const active = recipeState(save).active;
  const workers = (shift.workers ?? []).map((worker, i) => ({
    worker, number: i + 1, status: staffStatus(worker, shift, active),
  } as const));
  const notices = workers.flatMap(({ worker, number }) => {
    if (worker.off) return [];
    const end = worker.endMs ?? Infinity;
    const start = worker.startMs ?? 0;
    if (shift.elapsed >= end && shift.elapsed < end + 3000) return ['직원 ' + number + ' 퇴근 · 진행 중인 제조를 이어받으세요'];
    if (shift.elapsed >= start && shift.elapsed < start + 3000) return ['직원 ' + number + ' 출근'];
    return [];
  });
  const operator = workers.find(entry => entry.worker.equipmentId === device);
  const assigned = operator && attendance(operator.worker, shift.elapsed) === '근무 중' ? operator.worker : undefined;
  const fittedTray = roomy && height >= 375 && active.length === 2;
  const manual = !assigned || shift.slots.some((slot, i) => slot.equipmentId === device && !ownsSlot(assigned, shift.elapsed, i, slot.phase === 'empty'));
  const collected = assigned && recentCollection(assigned, shift.elapsed);
  const foodCount = active.reduce((sum, id) => sum + (shift.food[id]?.length ?? 0), 0);
  const newRecipes = pendingMastery(save, shift);
  const hasReservedBatter = shift.slots.some(value => value.phase === 'batter' || value.phase === 'filled');
  const minutes = save.schedule.open * 60 + shift.elapsed * balance.clock.gameMinutes / balance.clock.realMs;
  const ratio = shift.energy ? shift.energy.remaining / rates(save.currentStats.stamina).max : 1;
  const ended = shift.elapsed >= shift.duration || !!shift.energy?.rest;
  const blocked = paused || busy || ended;
  const multiple = save.equipment.length > 1;
  const ingredientCards = (['batter' as const, ...active]).map(ingredient => {
    const icon = ingredient === 'cream' ? ui.ingredient_custard
      : ingredient === 'batter' || ingredient === 'beans' ? pochaArt[ingredient] : recipeArt(ingredient)?.filling;
    const amount = shift.ingredients[ingredient] ?? 0;
    const isSelected = manual && selected === ingredient;
    const empty = amount === 0 && !(ingredient === 'batter' && hasReservedBatter);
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
      <View style={{ flexShrink: 1 }}><Text maxFontSizeMultiplier={1.25} style={styles.pantryText} numberOfLines={2}>{ingredient === 'batter' ? ingredientLabels.batter : recipes[ingredient].short}</Text>
      <Text maxFontSizeMultiplier={1.25} style={[styles.pantryAmount, empty && { color: '#b62914' }]}>{ingredient === 'batter' && amount === 0 && hasReservedBatter ? '윗반죽 남음' : amount + '개'}</Text></View>
    </Pressable>;
  });
  return <ImageBackground imageStyle={{ width: '100%', height: '100%' }} source={ui.service_alley} resizeMode="cover"  style={{ flex: 1 }}>
    <View style={[styles.hud, roomy && { paddingHorizontal: 14 }]}>
      <Image source={ui.hud_wood} resizeMode="stretch" style={{ ...StyleSheet.absoluteFill, width: '100%', height: '100%' }} />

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
      <Pressable accessibilityRole="button" disabled={busy || ended} onPress={pause} style={styles.key}>
        <Image source={ui.hud_button} style={styles.back} resizeMode="stretch" />
        <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.25} style={styles.bold}>{paused ? '영업 재개' : '일시 정지'}</Text>
      </Pressable>
        <View style={styles.tools}>
          <Pressable accessibilityRole="button" accessibilityLabel="칭호 도감" onPress={() => setShowCodex(true)} style={styles.utility}><Image source={ui.hud_button} style={styles.back} resizeMode="stretch" /><Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.25} style={styles.bold}>칭호</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="영업 마감" disabled={busy} onPress={() => void close()} style={styles.utility}>
            <Image source={ui.hud_button} style={styles.back} resizeMode="stretch" />
            <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.25} style={styles.bold}>{busy ? '저장 중' : ended ? '재저장' : '마감'}</Text>
          </Pressable>
        </View>
    </View>
    <View style={{ flex: 3.8, overflow: 'hidden' }}>
      {notices.length > 0 && <Text accessibilityLiveRegion="polite" style={{ position: 'absolute', zIndex: 1, alignSelf: 'center', color: '#fff2d5', backgroundColor: '#523725' }}>{notices.join(' · ')}</Text>}
      <ServiceArt part="posts" style={{ left: -18, right: -18 }} />
      <ServiceArt part="canopy" style={{ height: '34%', top: -5 }} />
      <ServiceArt part="lights" style={{ height: '30%', top: '12%' }} />
      <Orders roomy={roomy} target={target} choose={choose} limit={stallAt(save.stallLevel).maxQueueSize} shift={shift} schedule={save.schedule} blocked={blocked} />
    </View>
    {multiple && <View style={styles.devices}>
      <Image source={ui.hud_wood} resizeMode="stretch" style={styles.back} />
      {save.equipment.map(item => {
        const operator = workers.find(entry => entry.worker.equipmentId === item.id);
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
        const alerts = [
          { icon: ui.icon_ready, label: '완성', count: ready },
          { icon: ui.icon_turn, label: '뒤집기', count: turn },
          { icon: ui.icon_danger, label: '위험', count: danger },
          { icon: ui.icon_burnt, label: '탐', count: burnt },
        ].filter(a => a.count);
        return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={operator ? `붕어빵 틀 ${item.position} · 직원 ${operator.number} · ${operator.status}` : `붕어빵 틀 ${item.position} · 제조 ${working} · 빈칸 ${empty} · 뒤집기 ${turn} · 완성 ${ready} · 위험 ${danger} · 탐 ${burnt}`} accessibilityState={{ selected: active }}
          onPress={() => setDevice(item.id)} style={[styles.device, active && styles.chosen]}>
          <Image source={ui.grill_tab} resizeMode="stretch" style={styles.back} />
          <View style={[styles.tabTitle, !roomy && { gap: 2 }]}>
            {operator && <Image source={portrait} resizeMode="contain" style={{ width: roomy ? 21 : 16, height: 24 }} />}
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.deviceText, { fontSize: roomy ? 14 : 12, flexShrink: 1 }]}>{operator ? attendance(operator.worker, shift.elapsed) + ' · ' : ''}틀 {item.position}</Text>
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
    </View>}
    <View style={styles.counter}>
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
      <View style={{ flex: 1 }}>
        <ServiceArt part="heat" style={{ top: '66%' }} />
        <ServiceArt part="grill" />
        {operator && <WorkerPanel {...operator} />}
      <View accessibilityRole="header" accessibilityLabel="붕어빵 제조" style={styles.griddle}>
        {visible.map((value, index) => assigned && ownsSlot(assigned, shift.elapsed, shift.slots.indexOf(value), value.phase === 'empty')
          ? <AutomaticSlot key={value.slotId} slot={value} index={index} elapsed={shift.elapsed} worker={assigned} slotIndex={shift.slots.indexOf(value)}
              collected={collected !== undefined && shift.slots[collected] === value} />
          : <CookingSlot key={value.slotId} slot={value} index={index} elapsed={shift.elapsed}
          skill={save.currentStats.cooking} grace={titleEffect(save, 'goldenHands')} disabled={blocked}
          ingredients={shift.ingredients} selected={selected} onPress={() => slot(value, selected ?? 'batter')} />)}
      </View>
      </View>
      <View style={{ width: '23%', gap: 1 }}>
        <View style={{ flex: 1, paddingHorizontal: 7, paddingBottom: 4 }}>
          <ServiceArt part="shelf" />
          <Text style={[styles.info, { paddingTop: 3, fontSize: 11, backgroundColor: '#613012', alignSelf: 'center', paddingHorizontal: 6, borderRadius: 5 }]}>완성 재고 {foodCount}개</Text>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: roomy ? 4 : 1 }}>

          {active.map(id => <View key={id} style={[styles.stock, roomy && { minHeight: 34 }]}>
            <ServiceArt part="paper" />
            <Image source={cutArt(id)} resizeMode="contain" style={roomy ? { width: 42, height: 30 } : { width: 18, height: 20 }} />
            <Text maxFontSizeMultiplier={1.25} numberOfLines={2} adjustsFontSizeToFit style={[styles.bold, { flexShrink: 1, fontSize: roomy ? 13 : 11 }]}>{recipes[id].short} · 완성 {shift.food[id]?.length ?? 0}개</Text>
          </View>)}
        </ScrollView>
          <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.25} style={[styles.info, styles.cash, { fontSize: roomy ? 13 : 11 }]}>보유 {won(shift.cash)}</Text>
        </View>
        <Pressable accessibilityRole="button" key={customer?.id ?? 'none'} disabled={blocked || !customer || !canServe(shift, customer)}
          onPress={() => { if (customer) { serve(customer.id); choose(undefined); } }}
          style={({ pressed }) => [styles.sell, pressed && styles.pressed]}>
          {({ pressed }) => <>
            <ServiceArt part={blocked || !customer || !canServe(shift, customer) ? 'disabled' : pressed ? 'pressed' : 'sell'} />
            <Text numberOfLines={1} style={[styles.info, styles.saleText]}>{!customer ? '주문 선택' : canServe(shift, customer) ? '판매하기' : '재고 부족'}</Text>
            {customer && <Text style={[styles.info, styles.saleText]}>{shift.customers.indexOf(customer) + 1}번 · {won(orderPrice(save.schedule, customer))}</Text>}
          </>}
        </Pressable>
      </View>
    </View>
    <RescueDialog />
    <RecipeToast ids={newRecipes} />
    {showCodex && <TitleCollectionPanel close={() => setShowCodex(false)} />}
  </ImageBackground>;
}

const styles = StyleSheet.create({
  hud: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6,
    backgroundColor: '#55211bf5', borderBottomWidth: 2, borderColor: '#ed9e54', gap: 3 },
  info: { color: colors.cream, fontFamily: 'MarketBold', fontSize: 13, flexShrink: 1, textAlign: 'center' },
  clock: { color: colors.gold, fontFamily: 'MarketBold', fontSize: 14, fontVariant: ['tabular-nums'], flexShrink: 1 },
  key: { width: 72, height: 44, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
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
  utility: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 8 },
  back: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  saleText: { textShadowColor: '#42180c', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } },
  sell: { minHeight: 46, justifyContent: 'center' },
  stock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 6, gap: 2, paddingHorizontal: 3 },
  workerPanel: { position: 'absolute', zIndex: 2, top: -3, alignSelf: 'center', width: 270, maxWidth: '98%',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 12 },
  statusLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, flexShrink: 1 },
  tabTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 5 },
  idle: { color: '#dcc3a9', backgroundColor: 'transparent', fontSize: 11 },
  devices: { flexDirection: 'row', gap: 3, backgroundColor: '#562718', paddingHorizontal: 8 },
  device: { width: 105, flexShrink: 1, borderWidth: 3, borderColor: 'transparent', borderRadius: 10, justifyContent: 'center', height: 44 },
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
