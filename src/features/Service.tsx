import { landscapeArt as ui } from '../components/landscapeArt';
import { ServiceArt } from '../components/ServiceArt';
import { winterDate } from '../engine/calendar';
import { useRef, useState } from 'react';
import { stallAt } from '../config/stalls';
import { useWindowDimensions, Image, Pressable, StyleSheet, Text, View, ScrollView, ImageBackground } from 'react-native';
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
const cutArt = (id: typeof recipeIds[number]) => id === 'beans' ? ui.fish_cut_redbean
  : id === 'cream' ? ui.fish_cut_custard : recipeArt(id)?.cut;
const centers = [[23.5, 25.5], [50.7, 25.5], [77.7, 25.5], [23.5, 60.5], [51, 60.5], [79.5, 60.5]] as const;

function CookingSlot({ paired, slot, index, elapsed, skill, grace, disabled, ingredients, selected, onPress }:
  { paired: boolean; slot: Slot; index: number; elapsed: number; skill: number; grace: number; disabled: boolean;
    ingredients: Ingredients; selected: Ingredient | null; onPress: () => void }) {
  const status = slotStatus(slot, elapsed, skill, grace);
  const filling = selected && selected !== 'batter' ? selected : null;
  const label = status === 'batter' ? (filling ? ingredientLabels[filling] + ' 넣기' : '속재료 선택') : labels[status];
  const flavor = 'flavor' in slot && slot.flavor !== 'beans' ? slot.flavor : undefined;
  const art = flavor ? recipeArt(flavor) : undefined;
  const source = status === 'burnt' ? ui.fish_burnt : status === 'batter' ? ui.fish_dough
    : status === 'filled' ? (flavor === 'cream' ? ui.ingredient_custard : art?.filling ?? ui.fish_redbean)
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
  const both = paired && slot.phase !== 'flipped' && status !== 'burnt';
  const number = both ? (index % 3 + 1) + '+' + (index % 3 + 4) : index + 1;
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

function Orders({ shift, schedule, blocked, limit, choose, target }: {
  shift: Shift; schedule: Schedule; blocked: boolean; limit: number; target?: number; choose: (id?: number) => void;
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
    {!count && <Text style={[styles.wait, { marginTop: 18 }]}>손님을 기다리는 중</Text>}
    <ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false} snapToInterval={size || undefined}
      onScroll={e => setOffset(e.nativeEvent.contentOffset.x)} scrollEventThrottle={80}
      contentContainerStyle={styles.orders}>
      {shift.customers.map((entry, index) => {
        const ready = canServe(shift, entry);
        const seconds = Math.ceil((entry.deadline - shift.elapsed) / 1000);
        const fraction = (entry.deadline - shift.elapsed) / (entry.deadline - entry.arrival);
        const urgent = seconds <= 5;
        const shade = urgent ? '#e63721' : fraction < 0.35 ? '#ffa42b' : '#96cb46';
        const order = recipeName(entry.items, true);
        const total = won(orderPrice(schedule, entry));
        const flavors = recipeIds.filter(id => entry.items[id]);
        return <Pressable key={entry.id} accessibilityRole="button" disabled={blocked}
          accessibilityLabel={`${index + 1}번째 주문 ${entry.name}${entry.returning ? ' 재방문' : ''} ${order}, ${seconds}초 남음, 판매 ${total}`}
          onPress={() => {
            if (ready) {
              serve(entry.id);
              if (entry.id === target) choose(undefined);
            } else choose(entry.id);
          }}
          style={({ pressed }) => [{ width: size, alignItems: 'center', paddingHorizontal: 2 }, pressed && styles.pressed]}>
          <Image source={pochaArt.customer[entry.type]} resizeMode="contain" style={styles.guest} />
          <View style={styles.bubble}>
            <Image source={ui.order_bubble_tail} style={{ position: 'absolute', width: 15, height: 10, bottom: -5 }} />
            <Image source={ui.order_bubble} style={styles.back} resizeMode="stretch" />
            {(urgent || target === entry.id) && <Image source={urgent ? ui.order_alert : ui.grill_selected} style={styles.back} resizeMode="stretch" />}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
              {flavors.length === 1 && <Image source={cutArt(flavors[0]!)} resizeMode="contain" style={{ width: 21, height: 21 }} />}
              <Text numberOfLines={2} adjustsFontSizeToFit style={[styles.orderQuantity, urgent && { color: '#ab2312' }]}>{entry.returning ? '↻ ' : ''}{order}{ready ? ' ✓' : ''}</Text>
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
    <View style={styles.queue}>
      <Image source={ui.queue_board} style={styles.back} resizeMode="stretch" />
      <Text style={styles.info}>대기 {count} / {limit}명</Text>
      {count > columns ? <View style={styles.tools}>
        {arrow(-1)}
        <Text style={[styles.info, { alignSelf: 'center', fontSize: 11 }]}>{first + 1}–{first + columns}</Text>
        {arrow(1)}
      </View> : <Text style={{ color: '#ffd994', fontSize: 11 }}>모든 주문 표시 중</Text>}
    </View>
  </View>;
}

function canServe(shift: Shift, entry: Shift['customers'][number]) {
  return recipeIds.every(id => (shift.food[id]?.length ?? 0) >= (entry.items[id] ?? 0));
}

export function Service({ save, shift }: { save: Save; shift: Shift }) {
  const [paired, setPaired] = useState(false);
  const [warning, warn] = useState('');
  const { pair, busy, paused, slot, pause, close } = useGame();
  const roomy = useWindowDimensions().width >= 740;
  const [device, setDevice] = useState(save.equipment[0]!.id);
  const [target, choose] = useState<number>();
  const customer = target === undefined ? shift.customers[0] : shift.customers.find(c => c.id === target);
  const serve = useGame(state => state.serve);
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
  const multiple = save.equipment.length > 1;
  const pairToggle = __DEV__ && <Pressable accessibilityRole="button" accessibilityLabel="2홈 동시 조작"
          accessibilityState={{ selected: paired }} disabled={blocked}
          style={{ minHeight: 44, paddingHorizontal: 6, justifyContent: 'center', borderRadius: 8, backgroundColor: paired ? '#31583e' : '#63391d' }}
          onPress={() => { setPaired(!paired); warn(''); }}>
          <Text style={[styles.info, { fontSize: 12 }]}>{paired ? '✓ 2홈 동시' : '개별 → 2홈'}</Text>
        </Pressable>;
  return <ImageBackground imageStyle={{ width: '100%', height: '100%' }} source={ui.service_alley} resizeMode="cover"  style={{ flex: 1 }}>
    <View style={[styles.hud, roomy && { paddingHorizontal: 14 }]}>
      <Image source={ui.hud_wood} resizeMode="stretch" style={{ ...StyleSheet.absoluteFill, width: '100%', height: '100%' }} />

      {roomy && <Image source={ui.hud_divider} style={{ width: 2, height: 24 }} />}
      <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center', flexShrink: 1 }}>
        {roomy && <Image source={pochaArt.calendar} style={styles.ingredient} resizeMode="contain" />}
        <Text maxFontSizeMultiplier={1.2} style={styles.info}>{winterDate(save.day)} · {currentWeather(save).label}</Text>
      </View>
      {roomy && <Image source={ui.hud_divider} style={{ width: 2, height: 24 }} />}
      <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center', flexShrink: 1 }}>
        {roomy && <Image source={pochaArt.clock} style={styles.ingredient} resizeMode="contain" />}
        <Text maxFontSizeMultiplier={1.2} accessibilityLabel={`현재 시각 ${time(minutes)} 마감 ${time(save.schedule.close * 60)}`} style={styles.clock}>{time(minutes)} → {time(save.schedule.close * 60)}</Text>
      </View>
      {roomy && <Image source={ui.hud_divider} style={{ width: 2, height: 24 }} />}
      <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center', flexShrink: 1 }}>
        {roomy && <Image source={pochaArt.coin} style={styles.ingredient} resizeMode="contain" />}
        <Text maxFontSizeMultiplier={1.2} style={styles.info}>매출 {won(shift.stats.revenue)}</Text>
      </View>
      <Text style={styles.info}>Lv.{save.stallLevel}</Text>
      <Pressable accessibilityRole="button" disabled={busy || ended} onPress={pause} style={styles.key}>
        <Image source={ui.hud_button} style={styles.back} resizeMode="stretch" />
        <Text maxFontSizeMultiplier={1.25} style={styles.bold}>{paused ? '영업 재개' : '일시 정지'}</Text>
      </Pressable>
        <View style={styles.tools}>
          <Pressable accessibilityRole="button" accessibilityLabel="칭호 도감" onPress={() => setShowCodex(true)} style={styles.utility}><Image source={ui.hud_button} style={styles.back} resizeMode="stretch" /><Text maxFontSizeMultiplier={1.25} style={styles.bold}>칭호</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="영업 마감" disabled={busy} onPress={() => void close()} style={styles.utility}>
            <Image source={ui.hud_button} style={styles.back} resizeMode="stretch" />
            <Text maxFontSizeMultiplier={1.25} style={styles.bold}>{busy ? '저장 중' : ended ? '재저장' : '마감'}</Text>
          </Pressable>
        </View>
    </View>
    <View style={{ flex: 3.8, overflow: 'hidden' }}>
      <ServiceArt part="posts" style={{ left: -18, right: -18 }} />
      <ServiceArt part="canopy" style={{ height: '34%', top: -5 }} />
      <ServiceArt part="lights" style={{ height: '30%', top: '12%' }} />
      <Orders target={target} choose={choose} limit={stallAt(save.stallLevel).maxQueueSize} shift={shift} schedule={save.schedule} blocked={blocked} />
    </View>
    {multiple && <View style={styles.devices}>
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
        const alerts = [
          { icon: ui.icon_ready, label: '완성', count: ready },
          { icon: ui.icon_turn, label: '뒤집기', count: turn },
          { icon: ui.icon_danger, label: '위험', count: danger },
          { icon: ui.icon_burnt, label: '탐', count: burnt },
        ].filter(a => a.count);
        return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`틀 ${item.position} · 제조 ${working} · 빈칸 ${empty} · 뒤집기 ${turn} · 완성 ${ready} · 위험 ${danger} · 탐 ${burnt}`} accessibilityState={{ selected: active }}
          onPress={() => { warn(''); setDevice(item.id); }} style={[styles.device, active && styles.chosen]}>
          <Image source={ui.grill_tab} resizeMode="stretch" style={styles.back} />
          {active && <Image source={ui.grill_selected} resizeMode="stretch" style={styles.back} />}
          <Text style={styles.deviceText}>{active ? '✓ ' : ''}틀 {item.position}</Text>
          {alerts.length > 1 ? <View style={styles.alerts}>
            {alerts.map(a => <View key={a.label} style={styles.alertCount}>
              <Image source={a.icon} style={{ width: 12, height: 12 }} />
              <Text style={styles.deviceText}>{a.count}</Text>
            </View>)}
          </View> : <Text style={[styles.deviceText, alerts.length > 0 && { color: '#a82d15' }]}>
            {alerts[0] ? alerts[0].label + ' ' + alerts[0].count : working ? '조리 중 ' + working : '대기'}
          </Text>}
        </Pressable>;
      })}
      {pairToggle}
    </View>}
    <View style={styles.counter}>
      <ServiceArt part="counter" />
      <ServiceArt part="edge" style={{ height: 13, top: -6 }} />
      <View style={{ width: '20%', paddingHorizontal: roomy ? 9 : 1, paddingVertical: roomy ? 8 : 0 }}>
        {roomy && active.length === 2 && <ServiceArt part="tray" style={{ top: -5 }} />}
        <ScrollView contentContainerStyle={styles.pantry}>
        {(['batter' as const, ...active]).map(ingredient => {
          const icon = ingredient === 'cream' ? ui.ingredient_custard
            : ingredient === 'batter' || ingredient === 'beans' ? pochaArt[ingredient] : recipeArt(ingredient)?.filling;
          const amount = shift.ingredients[ingredient] ?? 0;
          const isSelected = selected === ingredient;
          const empty = amount === 0 && !(ingredient === 'batter' && hasReservedBatter);
          const unavailable = blocked || empty;
          return <Pressable key={ingredient} accessibilityRole="button" accessibilityLabel={ingredientLabels[ingredient] + ' 선택'}
            aria-selected={isSelected} accessibilityState={{ disabled: unavailable }} disabled={unavailable}
            onPress={() => { warn(''); setSelected(ingredient); }}
            style={[styles.pantryFilling, isSelected && styles.pantrySelected, empty && styles.pantryEmpty]}>
            {!isSelected && (active.length > 2 || !roomy) && <ServiceArt part="paper" />}
            <View style={styles.iconLabel}>
              {icon && <Image source={icon} resizeMode="contain" fadeDuration={0} style={{ width: roomy ? 50 : 36, height: roomy ? 50 : 36 }} />}
            </View>
            <View style={{ flexShrink: 1 }}><Text maxFontSizeMultiplier={1.25} style={styles.pantryText} numberOfLines={2}>{ingredient === 'batter' ? ingredientLabels.batter : recipes[ingredient].short}</Text>
            <Text maxFontSizeMultiplier={1.25} style={[styles.pantryAmount, empty && { color: '#b62914' }]}>{ingredient === 'batter' && amount === 0 && hasReservedBatter ? '윗반죽 남음' : amount + '개'}</Text></View>
          </Pressable>;
        })}
        </ScrollView>
      </View>
      <View style={{ flex: 1 }}>
        <ServiceArt part="heat" style={{ top: '66%' }} />
        <ServiceArt part="grill" />
      <View accessibilityRole="header" accessibilityLabel="붕어빵 제조" style={styles.griddle}>
        {visible.map((value, index) => <CookingSlot paired={paired} key={value.slotId} slot={value} index={index} elapsed={shift.elapsed}
          skill={save.currentStats.cooking} grace={titleEffect(save, 'goldenHands')} disabled={blocked}
          ingredients={shift.ingredients} selected={selected} onPress={() => {
            const ingredient = selected ?? 'batter';
            if (paired && value.phase !== 'flipped' &&
                slotStatus(value, shift.elapsed, save.currentStats.cooking, titleEffect(save, 'goldenHands')) !== 'burnt') {
              warn(pair([value, visible[(index + 3) % 6]!], ingredient) ?? '');
            } else {
              warn('');
              slot(value, ingredient);
            }
          }} />)}
        {paired && <Text pointerEvents="none" style={[styles.info, { position: 'absolute', bottom: 0, alignSelf: 'center',
          fontSize: 12, backgroundColor: warning ? '#962c15' : '#483020', paddingHorizontal: 6, borderRadius: 5 }]}>
          {warning || '세로 2홈 동시 · 회수와 폐기는 개별'}
        </Text>}
      </View>
      </View>
      <View style={{ width: '23%', gap: 1 }}>
        {!multiple && pairToggle}
        <View style={{ flex: 1, paddingHorizontal: 7, paddingBottom: 4 }}>
          <ServiceArt part="shelf" />
          <Text style={[styles.info, { paddingTop: 3, fontSize: 11, backgroundColor: '#613012', alignSelf: 'center', paddingHorizontal: 6, borderRadius: 5 }]}>완성 재고 {foodCount}개</Text>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: roomy ? 4 : 1 }}>

          {active.map(id => <View key={id} style={[styles.stock, roomy && { minHeight: 34 }]}>
            <ServiceArt part="paper" />
            <Image source={cutArt(id)} resizeMode="contain" style={roomy ? { width: 42, height: 30 } : { width: 18, height: 20 }} />
            <Text maxFontSizeMultiplier={1.25} numberOfLines={2} adjustsFontSizeToFit style={[styles.bold, { flexShrink: 1, fontSize: roomy ? 13 : 11 }]}>{recipes[id].short} · 완성 {shift.food[id]?.length ?? 0}개</Text>
          </View>)}
          <Text maxFontSizeMultiplier={1.25} style={[styles.info, { backgroundColor: '#4d2216dd', fontSize: roomy ? 13 : 11 }]}>보유 {won(shift.cash)}</Text>
        </ScrollView>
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
    <RecipeToast ids={newRecipes} />
    {showCodex && <TitleCollectionPanel close={() => setShowCodex(false)} />}
  </ImageBackground>;
}

const styles = StyleSheet.create({
  hud: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6,
    backgroundColor: '#55211bf5', borderBottomWidth: 2, borderColor: '#ed9e54', gap: 3 },
  info: { color: colors.cream, fontFamily: 'MarketBold', fontSize: 13, flexShrink: 1, textAlign: 'center' },
  clock: { color: colors.gold, fontFamily: 'MarketBold', fontSize: 14, fontVariant: ['tabular-nums'] },
  key: { borderRadius: 8, paddingHorizontal: 10, minHeight: 44, justifyContent: 'center' },
  bold: { color: colors.ink, fontFamily: 'MarketBold', fontSize: 13 },
  orders: { flexGrow: 1, justifyContent: 'center', paddingVertical: 2 },
  queue: { width: 148, alignSelf: 'center', alignItems: 'center', gap: 2, paddingTop: 9, paddingBottom: 6 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  guest: { position: 'absolute', width: '100%', height: '119%', bottom: '-34%' },
  bubble: { paddingHorizontal: 9, minHeight: 29, alignItems: 'center', justifyContent: 'center', maxWidth: '100%' },
  orderQuantity: { color: '#4c271a', fontSize: 13, fontFamily: 'MarketBold', flexShrink: 1 },
  patience: { position: 'absolute', bottom: 0, width: '93%', maxWidth: 145, backgroundColor: '#50251c', borderColor: '#ffdaa0', borderWidth: 1, borderRadius: 9, paddingHorizontal: 6, flexDirection: 'row', gap: 5, alignItems: 'center' },
  wait: { alignSelf: 'center', padding: 9, borderRadius: 8, backgroundColor: '#201423dd', color: colors.cream },
  counter: { flex: 6, flexDirection: 'row', backgroundColor: '#512727f5', borderTopWidth: 1, borderColor: '#d28a51', paddingHorizontal: 4, paddingVertical: 2, gap: 5 },
  tools: { flexDirection: 'row', gap: 3 },
  utility: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 8 },
  back: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  saleText: { textShadowColor: '#42180c', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } },
  sell: { minHeight: 46, justifyContent: 'center' },
  stock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 6, gap: 2, paddingHorizontal: 3 },
  devices: { flexDirection: 'row', gap: 3, backgroundColor: '#562718', paddingHorizontal: 4 },
  device: { flex: 1, backgroundColor: '#f4d4a5', borderWidth: 2, borderColor: '#ac6939', borderRadius: 8, justifyContent: 'center', minHeight: 44 },
  chosen: { backgroundColor: '#ffc454', borderColor: '#fff0a7' },
  alerts: { flexDirection: 'row', justifyContent: 'center', paddingHorizontal: 4 },
  alertCount: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 1 },
  deviceText: { color: '#562719', fontSize: 12, fontFamily: 'MarketBold', textAlign: 'center' },
  iconLabel: { justifyContent: 'center' },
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
  pantry: { flexGrow: 1, gap: 1 },
  ingredient: { width: 24, height: 24 },
  pantryText: { color: '#492a26', fontFamily: 'MarketBold', fontSize: 13 },
  pantryAmount: { color: '#674134', fontFamily: 'MarketBold', fontSize: 12 },
  pantryFilling: { flexGrow: 1, minHeight: 44, flexDirection: 'row', gap: 3, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3,
    borderWidth: 1, borderColor: 'transparent', borderRadius: 7 },
  pantrySelected: { backgroundColor: '#ffd174', borderColor: '#a86027' },
  pantryEmpty: { backgroundColor: '#cba988', borderColor: '#915337' },
});
