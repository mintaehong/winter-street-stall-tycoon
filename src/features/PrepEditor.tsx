import { useState, type ReactNode } from 'react';
import { Asset, useAssets } from 'expo-asset';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { time, won } from '../components/ui';
import { balance } from '../config/balance';
import { operatingHours, pieceCount, recipeName, recipeState, titleEffect } from '../engine/progression';
import { recipeIds, recipes, type RecipeId } from '../config/progression';
import { recipeArt, recipeCutAssets } from '../components/recipeArt';
import { bundleKey, estimateBundleCost, forecastShift, getBundles, getUnitPrices, orderPrice, orderSubtotal, validBundle } from '../engine/game';
import { useGame } from '../stores/game';
import type { Bundle, Save } from '../types/game';
// Popup parts from the UI-004A handoff; labels remain live React Native text.
const art = {
  popup_wood_back: require('../../assets/pocha/preparation/popups/popup_wood_back.png'),
  popup_warning: require('../../assets/pocha/preparation/popups/popup_warning.png'),
  popup_value_field: require('../../assets/pocha/preparation/popups/popup_value_field.png'),
  popup_total_tile: require('../../assets/pocha/preparation/popups/popup_total_tile.png'),
  popup_title_wood: require('../../assets/pocha/preparation/popups/popup_title_wood.png'),
  popup_status_low: require('../../assets/pocha/preparation/popups/popup_status_low.png'),
  popup_status_good: require('../../assets/pocha/preparation/popups/popup_status_good.png'),
  popup_status_bad: require('../../assets/pocha/preparation/popups/popup_status_bad.png'),
  popup_section_title: require('../../assets/pocha/preparation/popups/popup_section_title.png'),
  popup_roof: require('../../assets/pocha/preparation/popups/popup_roof.png'),
  popup_red_square: require('../../assets/pocha/preparation/popups/popup_red_square.png'),
  popup_rays: require('../../assets/pocha/preparation/popups/popup_rays.png'),
  popup_range_track: require('../../assets/pocha/preparation/popups/popup_range_track.png'),
  popup_range_selected: require('../../assets/pocha/preparation/popups/popup_range_selected.png'),
  popup_range_handle: require('../../assets/pocha/preparation/popups/popup_range_handle.png'),
  popup_rail: require('../../assets/pocha/preparation/popups/popup_rail.png'),
  popup_paper_card: require('../../assets/pocha/preparation/popups/popup_paper_card.png'),
  popup_notice: require('../../assets/pocha/preparation/popups/popup_notice.png'),
  popup_lantern: require('../../assets/pocha/preparation/popups/popup_lantern.png'),
  popup_icon_warning: require('../../assets/pocha/preparation/popups/popup_icon_warning.png'),
  popup_icon_visitors: require('../../assets/pocha/preparation/popups/popup_icon_visitors.png'),
  popup_icon_coin: require('../../assets/pocha/preparation/popups/popup_icon_coin.png'),
  popup_icon_box: require('../../assets/pocha/preparation/popups/popup_icon_box.png'),
  popup_icon_basket: require('../../assets/pocha/preparation/popups/popup_icon_basket.png'),
  popup_discount_badge: require('../../assets/pocha/preparation/popups/popup_discount_badge.png'),
  popup_clock: require('../../assets/pocha/preparation/popups/popup_clock.png'),
  popup_cancel: require('../../assets/pocha/preparation/popups/popup_cancel.png'),
  popup_bottom_wood: require('../../assets/pocha/preparation/popups/popup_bottom_wood.png'),
  popup_balloon: require('../../assets/pocha/preparation/popups/popup_balloon.png'),
  popup_apply: require('../../assets/pocha/preparation/popups/popup_apply.png'),
  icon_trash: require('../../assets/pocha/preparation/popups/icon_trash.png'),
  icon_thumbs_up: require('../../assets/pocha/preparation/popups/icon_thumbs_up.png'),
  icon_star: require('../../assets/pocha/preparation/popups/icon_star.png'),
  icon_price_tag: require('../../assets/pocha/preparation/popups/icon_price_tag.png'),
  icon_price_face: require('../../assets/pocha/preparation/popups/icon_price_face.png'),
  icon_pencil: require('../../assets/pocha/preparation/popups/icon_pencil.png'),
  icon_gift: require('../../assets/pocha/preparation/popups/icon_gift.png'),
  icon_diligence: require('../../assets/pocha/preparation/popups/icon_diligence.png'),
  food_red_bean: require('../../assets/pocha/preparation/popups/food_red_bean.png'),
  food_custard: require('../../assets/pocha/preparation/popups/food_custard.png'),
  customer_trio: require('../../assets/pocha/preparation/popups/customer_trio.png'),
  bundle_box: require('../../assets/pocha/preparation/popups/bundle_box.png'),
  bundle_bag: require('../../assets/pocha/preparation/popups/bundle_bag.png'),
};
const fish = balance.fish;
const foodArt = (id: RecipeId) => id === 'beans' ? art.food_red_bean : id === 'cream' ? art.food_custard : recipeArt(id)?.cut;
const hour = (value: number) => time(value * 60);

type Editor = 'hours' | 'prices' | 'bundle';
const artwork = [...Object.values(art), ...recipeCutAssets];
const headers = {
  hours: { height: 645, icon: art.popup_clock },
  prices: { height: 572, icon: art.icon_price_tag },
  bundle: { height: 723, icon: art.icon_gift },
};

export function preloadPrepEditors() {
  return Asset.loadAsync(artwork);
}

export function PrepEditor({ kind, save, close }: { kind: Editor; save: Save; close: () => void }) {
  if (kind === 'hours') return <HoursEditor save={save} close={close} />;
  if (kind === 'prices') return <PriceEditor save={save} close={close} />;
  return <BundleEditor save={save} close={close} />;
}

function Window({ kind, title, subtitle, close, action, actionLabel = '적용하기', disabled, children }:
  { kind: Editor; title: string; subtitle: string; close: () => void; action: () => void;
    actionLabel?: string; disabled: boolean; children: [ReactNode, ReactNode] }) {
  const { error, busy } = useGame();
  const [assets, assetError] = useAssets(artwork);
  const header = headers[kind];
  if (!assets && !assetError) return null;
  return <Modal supportedOrientations={['landscape-left', 'landscape-right']} transparent animationType="none" onRequestClose={() => { if (!busy) close(); }}>
    <SafeAreaView style={styles.overlay}>
      <View style={[styles.window, { height: header.height }]} accessibilityViewIsModal>
        <Frame source={art.popup_wood_back} style={styles.wood} />
        <Frame source={art.popup_rail} style={styles.leftRail} />
        <Frame source={art.popup_rail} style={styles.rightRail} />
        <View style={styles.header}>
          <Skin source={art.popup_title_wood} style={styles.sign}>
            <Icon source={header.icon} size={29} />
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
          </Skin>
          <Pressable accessibilityRole="button" accessibilityLabel="닫기" disabled={busy} onPress={close} style={styles.close}>
            <Skin source={art.popup_red_square} style={styles.fill}><Text style={styles.controlText}>×</Text></Skin>
          </Pressable>
        </View>
        <Frame source={art.popup_lantern} style={styles.lantern} />
        <View style={{ flex: 1, flexDirection: 'row' }}>
        <ScrollView automaticallyAdjustKeyboardInsets style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Skin source={art.popup_notice} style={styles.notice}><Text style={styles.subtitle}>{subtitle}</Text></Skin>
          {children[0]}
        </ScrollView>
        <ScrollView automaticallyAdjustKeyboardInsets style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {children[1]}
          {error && <Text accessibilityLiveRegion="polite" style={styles.warning}>{error}</Text>}
        </ScrollView>
        </View>
        <View style={styles.footer}>
          <Frame source={art.popup_bottom_wood} style={styles.bottomWood} />
          <Action label="취소" disabled={busy} onPress={close} />
          <Action label={actionLabel} primary disabled={disabled || busy} onPress={action} />
          <Frame source={art.popup_rays} style={styles.footerRays} />
        </View>
      </View>
    </SafeAreaView>
  </Modal>;
}

function Frame({ source, style }: { source: ImageSourcePropType; style: StyleProp<ViewStyle> }) {
  return <View style={style} pointerEvents="none">
    <Image source={source} resizeMode="stretch" fadeDuration={0} accessible={false} style={styles.image} />
  </View>;
}

function Icon({ source, size }: { source: ImageSourcePropType; size: number }) {
  return <Image source={source} resizeMode="contain" fadeDuration={0} accessible={false} style={{ width: size, height: size }} />;
}

function Skin({ source, style, children }: { source: ImageSourcePropType; style: StyleProp<ViewStyle>; children: ReactNode }) {
  return <View style={style}>
    <Frame source={source} style={StyleSheet.absoluteFill} />
    {children}
  </View>;
}

function Action({ label, accessibilityLabel, primary, square, icon, disabled, onPress }:
  { label: string; accessibilityLabel?: string; primary?: boolean; square?: boolean; icon?: ImageSourcePropType; disabled?: boolean; onPress: () => void }) {
  const source = square ? art.popup_red_square : primary ? art.popup_apply : art.popup_cancel;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [styles.action, square && styles.square, primary && styles.primary,
      (disabled || pressed) && styles.faded]}>
    <Skin source={source} style={styles.fill}>
      {icon && <Icon source={icon} size={13} />}
      <Text style={square ? styles.controlText : primary ? styles.white : styles.buttonText}>{label}</Text>
    </Skin>
  </Pressable>;
}

function Stepper({ label, value, down, up, less, more }:
  { label: string; value: ReactNode; down: boolean; up: boolean; less: () => void; more: () => void }) {
  return <View style={styles.stepper}>
    <Action square label="−" accessibilityLabel={label + ' 낮추기'} disabled={!down} onPress={less} />
    <Skin source={art.popup_value_field} style={styles.value}>{typeof value === 'string' ? <Text style={styles.valueText}>{value}</Text> : value}</Skin>
    <Action square label="+" accessibilityLabel={label + ' 높이기'} disabled={!up} onPress={more} />
  </View>;
}

function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Skin source={art.popup_paper_card} style={[styles.card, style]}>{children}</Skin>;
}

function HoursEditor({ save, close }: { save: Save; close: () => void }) {
  const { schedule } = useGame();
  const { width } = useWindowDimensions();
  const allowed = operatingHours(save);
  const step = titleEffect(save, 'noSleep') ? 0.5 : 1;
  const [open, setOpen] = useState(save.schedule.open);
  const [end, setEnd] = useState(save.schedule.close);
  const forecast = forecastShift({ ...save, schedule: { ...save.schedule, open, close: end } });
  const periods = forecast.periods.map(period => ({ ...period, perHour: period.count / (period.to - period.from) }));
  const peak = Math.max(0, ...periods.map(period => period.perHour));
  const peakPeriod = peak > 0 ? periods.find(period => period.perHour === peak) : undefined;
  const span = allowed.close - allowed.open;
  const ticks = Array.from({ length: Math.floor(span) + 1 }, (_, index) => allowed.open + index);
  const chartHours = Array.from({ length: Math.ceil(allowed.close) - Math.floor(allowed.open) }, (_, index) => Math.floor(allowed.open) + index);
  const startPercent = (open - allowed.open) / span * 100;
  const endPercent = (end - allowed.open) / span * 100;
  return <Window kind="hours" title="영업시간 설정" subtitle="오늘의 영업시간을 정해 보세요" close={close}
    disabled={open === save.schedule.open && end === save.schedule.close}
    action={() => void schedule({ ...save.schedule, open, close: end }).then(saved => { if (saved) close(); })}>
    <>
    <View style={width < 730 ? styles.stacked : styles.row}>
      <View style={styles.grow}><Card>
        <View style={styles.row}><Icon source={art.popup_clock} size={32} /><Text style={styles.heading}>개점</Text></View>
        <Stepper label="개점" value={hour(open)} down={open > allowed.open} up={open + step < end}
          less={() => setOpen(open - step)} more={() => setOpen(open + step)} />
      </Card></View>
      <View style={styles.grow}><Card>
        <View style={styles.row}><Icon source={art.popup_clock} size={32} /><Text style={styles.heading}>마감</Text></View>
        <Stepper label="마감" value={hour(end)} down={end - step > open} up={end < allowed.close}
          less={() => setEnd(end - step)} more={() => setEnd(end + step)} />
      </Card></View>
    </View>
    <Card>
      <View style={styles.row}><Icon source={art.icon_diligence} size={26} />
        <Text style={styles.ink}>성실함 {save.currentStats.diligence} · 영업 가능 시간 {hour(allowed.open)}–{hour(allowed.close)}</Text>
      </View>
      <View style={styles.range} accessibilityLabel={'선택 시간 ' + hour(open) + ' ~ ' + hour(end)}>
        <Frame source={art.popup_range_track} style={styles.track} />
        <Frame source={art.popup_range_selected} style={[styles.selectedTrack, { left: startPercent + '%', width: (endPercent - startPercent) + '%' }]} />
        {([{ at: open, position: startPercent }, { at: end, position: endPercent }]).map(({ at, position }) =>
          <Frame key={at} source={art.popup_range_handle} style={[styles.marker, { left: position + '%' }]} />)}
      </View>
      <View style={styles.between}>
        <Skin source={art.popup_balloon} style={styles.timeBubble}><Text style={styles.small}>{hour(open)}</Text></Skin>
        <Skin source={art.popup_balloon} style={styles.timeBubble}><Text style={styles.small}>{hour(end)}</Text></Skin>
      </View>
      <View style={styles.between}>
        {ticks.filter((_, index) => index % 2 === 0 || index === span).map(at => <Text key={at} style={styles.small}>{hour(at)}</Text>)}
      </View>
    </Card>
    </>
    <>
    <Card>
      <View style={styles.row}>
        <Icon source={art.customer_trio} size={77} />
        <View style={styles.grow}>
          <View style={styles.between}><Text style={styles.ink}>총 영업시간</Text><Text style={styles.highlight}>{end - open}시간</Text></View>
          <View style={styles.between}>
            <Text style={styles.ink}>손님이 많은 시간</Text>
            <Text style={styles.highlight}>{peakPeriod ? hour(peakPeriod.from) + ' ~ ' + hour(peakPeriod.to) : '방문 예측 없음'}</Text>
          </View>
        </View>
      </View>
      <View style={styles.chart} accessibilityLabel="시간별 예상 손님">
        {chartHours.map(at => {
          const count = periods.reduce((sum, period) => sum + Math.max(0, Math.min(at + 1, period.to) - Math.max(at, period.from)) * period.perHour, 0);
          return <View key={at} style={styles.barColumn} accessible accessibilityLabel={at + '시 예상 ' + count.toFixed(1) + '명'}>
            <View style={[styles.bar, { height: peak ? count / peak * 40 : 0 }, count === peak && styles.peak]} />
            <Text style={styles.tick}>{at}</Text>
          </View>;
        })}
      </View>
      <Skin source={art.popup_warning} style={styles.warningRow}>
        <Icon source={art.popup_icon_warning} size={15} />
        <Text style={styles.small}>설정 가능 범위 안에서만 변경할 수 있어요.</Text>
      </Skin>
    </Card>
    </>
  </Window>;
}

function PriceEditor({ save, close }: { save: Save; close: () => void }) {
  const { schedule, busy } = useGame();
  const current = getUnitPrices(save.schedule);
  const flavors = recipeState(save).unlocked;
  const { minUnitPrice: min, maxUnitPrice: max, unitPriceStep: step } = fish;
  const [draft, setDraft] = useState(() => Object.fromEntries(flavors.map(id => [id, String(Math.round(current[id]))])));
  const prices = { ...current, ...Object.fromEntries(flavors.map(id => [id, Number(draft[id])])) };
  const validPrice = (value: number) => Number.isInteger(value) && value >= min && value <= max;
  const valid = flavors.every(flavor => validPrice(prices[flavor]));
  const before = forecastShift(save);
  const after = valid ? forecastShift({ ...save, schedule: { ...save.schedule, unitPrices: prices } }) : null;
  const difference = after ? after.revenue - before.revenue : 0;
  const set = (flavor: RecipeId, value: string) => setDraft(previous => ({ ...previous, [flavor]: value.replace(/[^0-9]/g, '') }));
  return <Window kind="prices" title="판매가격 설정" subtitle="오늘 판매할 메뉴 가격을 조정해 보세요" close={close}
    disabled={!valid || !flavors.some(flavor => prices[flavor] !== current[flavor])}
    action={() => void schedule({ ...save.schedule, unitPrices: prices }).then(saved => { if (saved) close(); })}>
    <>
    {flavors.map(flavor => {
      const label = fish.flavors[flavor] + ' 1개 판매가';
      const recommended = fish.unitPrices[flavor];
      const price = validPrice(prices[flavor]) ? prices[flavor] : Math.round(current[flavor]);
      const higher = price > recommended;
      const lower = price < recommended;
      return <Card key={flavor} style={styles.priceCard}>
        <View style={styles.row}>
          <Image source={foodArt(flavor)} resizeMode="contain" style={styles.priceArt} />
          <View style={styles.grow}>
            <View style={styles.between}>
              <Text style={styles.heading}>{recipes[flavor].name}</Text>
              <Skin source={higher ? art.popup_status_bad : lower ? art.popup_status_low : art.popup_status_good} style={styles.badge}>
                <Icon source={higher ? art.icon_price_face : art.icon_thumbs_up} size={15} />
                <Text style={styles.small}>{higher ? '기준가 초과' : lower ? '기준가 미만' : '기준가'}</Text>
              </Skin>
            </View>
            <View style={styles.between}>
              <View style={styles.miniRow}><Icon source={art.popup_icon_coin} size={15} /><Text style={styles.small}>현재가 {won(current[flavor])}</Text></View>
              <View style={styles.miniRow}><Icon source={art.icon_star} size={15} /><Text style={styles.small}>기준가 {won(recommended)}</Text></View>
            </View>
            <Stepper label={label} down={price > min} up={price < max}
              less={() => set(flavor, String(Math.max(min, price - step)))} more={() => set(flavor, String(Math.min(max, price + step)))}
              value={<View style={styles.inputRow}>
                <TextInput accessibilityLabel={label + ' 입력'} value={draft[flavor]} onChangeText={value => set(flavor, value)}
                  style={styles.input} keyboardType="number-pad" maxLength={7} editable={!busy} />
                <Text style={styles.ink}>원</Text>
              </View>} />
          </View>
        </View>
      </Card>;
    })}
    </>
    <>
    <Card style={styles.reactionCard}>
      {after ? <View style={styles.row}>
        <Icon source={art.customer_trio} size={73} />
        <View style={styles.grow}>
        <View style={styles.miniRow}><Icon source={art.popup_icon_visitors} size={18} />
          <Text style={styles.ink}>예상 손님 {after.visitors}명 · 현재 {before.visitors}명</Text>
        </View>
        <View style={styles.between}>
          <View style={styles.miniRow}><Icon source={art.popup_icon_box} size={17} /><Text style={styles.ink}>예상 매출</Text></View>
          <Text style={styles.highlight}>{won(after.revenue)}</Text>
        </View>
        <Text style={styles.small}>현재 {won(before.revenue)} 대비 {difference > 0 ? '+' : ''}{won(difference)}</Text>
        </View>
      </View> : <Text style={styles.warning}>{won(min)}부터 {won(max)}까지 입력해 주세요.</Text>}
    </Card>
    </>
  </Window>;
}

function BundleEditor({ save, close }: { save: Save; close: () => void }) {
  const { schedule, busy } = useGame();
  const bundles = getBundles(save.schedule);
  const legacy = save.schedule.mixedDiscount ?? 0;
  const { defaultRegisteredDiscount, minRegisteredDiscount, maxRegisteredDiscount, discountStep } = fish.mixedBundle;
  const { active, unlocked: flavors } = recipeState(save);
  const first = active[0] ?? 'beans';
  const second = active[1] ?? flavors.find(id => id !== first) ?? 'cream';
  const initial: Omit<Bundle, 'pricePercent'> = { beans: 0, cream: 0, [first]: 2, [second]: 1 };
  const [items, setItems] = useState(initial);
  const [percent, setPercent] = useState(String(defaultRegisteredDiscount));
  const [editing, setEditing] = useState<string | null>(null);
  const discount = Number(percent);
  const draft = { ...items, pricePercent: 100 - discount };
  const compositionValid = flavors.filter(id => (draft[id] ?? 0) > 0).length >= 2;
  const valid = percent !== '' && validBundle(draft);
  const duplicate = bundles.some(bundle => bundleKey(bundle) === bundleKey(draft) && bundleKey(bundle) !== editing);
  const subtotal = (bundle: Bundle) => Math.round(orderSubtotal(save.schedule, bundle));
  const withBundles = (next: Bundle[]) => ({ ...save.schedule, bundles: next, bundle: undefined, mixedDiscount: 0 });
  const commit = (next: Bundle[]) => schedule(withBundles(next));
  const next = editing ? bundles.map(bundle => bundleKey(bundle) === editing ? draft : bundle) : [...bundles, draft];
  const preview = valid && !duplicate ? forecastShift({ ...save, schedule: withBundles(next) }) : null;
  const bundlePrice = orderPrice(withBundles([draft]), { items: draft });
  const ingredientCost = estimateBundleCost(save, draft);
  const apply = async () => {
    if (await commit(next)) setEditing(null);
  };
  return <Window kind="bundle" title="묶음 판매 설정" subtitle="오늘의 추천 세트를 만들어 보세요" close={close}
    actionLabel={editing ? '묶음 수정 저장' : '묶음 추가'} disabled={!valid || duplicate} action={() => void apply()}>
    <>
    <Skin source={art.popup_section_title} style={styles.notice}><Text style={styles.subtitle}>등록된 묶음 상품</Text></Skin>
    {bundles.length === 0 && <Card><Text style={styles.ink}>{legacy ? '이전 조합 할인 적용 중' : '등록한 묶음 없음'}</Text></Card>}
    {bundles.map(bundle => {
      const key = bundleKey(bundle);
      const name = recipeName(bundle);
      const price = won(orderPrice(save.schedule, { items: bundle }));
      return <Card key={key}>
        <View style={styles.row}>
          <Image source={bundle.beans >= bundle.cream ? art.bundle_bag : art.bundle_box} resizeMode="contain" style={styles.bundleArt} />
          <View style={styles.grow}>
            <Text style={styles.heading}>{name}</Text>
            <Text style={styles.small}>정가 {won(subtotal(bundle))}</Text>
            {recipeIds.some(id => (bundle[id] ?? 0) > 0 && !active.includes(id)) && <Text style={styles.small}>현재 메뉴에서 주문 제외</Text>}
            <Skin source={art.popup_discount_badge} style={styles.discount}><Text style={styles.small}>{100 - bundle.pricePercent}% 할인</Text></Skin>
            <Text style={styles.highlight}>{name} · {100 - bundle.pricePercent}% 할인 · {price}</Text>
            {orderPrice(save.schedule, { items: bundle }) < estimateBundleCost(save, bundle) &&
              <Text style={styles.warning}>적자 판매</Text>}
          </View>
          <View style={styles.bundleActions}>
            <Action icon={art.icon_pencil} label="수정" accessibilityLabel={name + ' 묶음 수정'} disabled={busy} onPress={() => {
              setEditing(key); setItems(bundle); setPercent(String(100 - bundle.pricePercent));
            }} />
            <Action icon={art.icon_trash} label="삭제" accessibilityLabel={name + ' 묶음 해제'} disabled={busy} onPress={() => {
              void commit(bundles.filter(candidate => bundleKey(candidate) !== key)).then(saved => {
                if (saved && editing === key) setEditing(null);
              });
            }} />
          </View>
        </View>
      </Card>;
    })}
    {legacy > 0 && bundles.length === 0 && <Action label="이전 조합 할인 해제" disabled={busy} onPress={() => void commit([])} />}
    </>
    <>
    <Skin source={art.popup_section_title} style={styles.notice}><Text style={styles.subtitle}>{editing ? '묶음 수정' : '새 묶음 추가'}</Text></Skin>
    <Card>
      {flavors.map(flavor => <View key={flavor} style={styles.between}>
        <View style={styles.miniRow}>
          <Icon source={foodArt(flavor)} size={34} />
          <Text style={styles.ink}>{recipes[flavor].name}</Text>
        </View>
        <View style={styles.bundleStepper}><Stepper label={'묶음 ' + fish.flavors[flavor] + ' 개수'} value={(items[flavor] ?? 0) + '개'}
          down={(items[flavor] ?? 0) > 0} up={pieceCount(items) < fish.mixedBundle.maxPieces}
          less={() => setItems(previous => ({ ...previous, [flavor]: (previous[flavor] ?? 0) - 1 }))}
          more={() => setItems(previous => ({ ...previous, [flavor]: (previous[flavor] ?? 0) + 1 }))} /></View>
      </View>)}
      <View style={styles.between}>
        <Text style={styles.ink}>할인율</Text>
        <View style={styles.bundleStepper}>
          <Stepper label="묶음 할인율" down={discount > minRegisteredDiscount} up={discount < maxRegisteredDiscount}
            less={() => setPercent(String(Math.max(minRegisteredDiscount, Math.min(maxRegisteredDiscount, discount - discountStep))))}
            more={() => setPercent(String(discount + discountStep))}
            value={<View style={styles.inputRow}>
              <TextInput accessibilityLabel="묶음 할인율 입력" value={percent} onChangeText={value => setPercent(value.replace(/[^0-9]/g, ''))}
                style={styles.input} keyboardType="number-pad" maxLength={2} editable={!busy} />
              <Text style={styles.ink}>%</Text>
            </View>} />
        </View>
      </View>
      {valid && <Skin source={art.popup_total_tile} style={styles.warningRow}>
        <Icon source={art.popup_icon_basket} size={19} />
        <Text style={styles.highlight}>묶음 판매가 {won(bundlePrice)}</Text>
      </Skin>}
      {valid && <Text style={styles.small}>정가 {won(subtotal(draft))} · 할인 {won(subtotal(draft) - bundlePrice)} · 재료비 {won(ingredientCost)}</Text>}
      {valid && bundlePrice < ingredientCost && <Text style={styles.warning}>적자 판매 · 재료비보다 {won(ingredientCost - bundlePrice)} 낮아요.</Text>}
      {(!valid || duplicate) && <Skin source={art.popup_warning} style={styles.warningRow}>
        <Icon source={art.popup_icon_warning} size={15} />
        <Text style={styles.small}>{duplicate ? '같은 구성의 묶음이 이미 등록돼 있어요.'
          : !compositionValid ? '서로 다른 맛을 2종 이상 담아 주세요.'
          : '할인율은 ' + minRegisteredDiscount + '~' + maxRegisteredDiscount + '%로 입력해 주세요.'}</Text>
      </Skin>}
      {editing && <Action label="수정 취소" disabled={busy} onPress={() => setEditing(null)} />}
    </Card>
    {preview && <Card>
      <Text style={styles.heading}>설정 적용 시 예상 영업</Text>
      <Text style={styles.small}>묶음 {Math.round(preview.bundleChance * 100)}% · 개별 {Math.round(preview.individualChance * 100)}%</Text>
      <Text style={styles.small}>예상 판매 · {active.map(id => recipes[id].short + ' ' + (preview.soldByFlavor[id] ?? 0) + '개').join(' · ')}</Text>
      <Text style={styles.small}>매출 {won(preview.revenue)} · 할인 {won(preview.discount)}</Text>
      <Text style={styles.small}>재료비 {won(preview.ingredientCost)} · 순이익 {won(preview.profit)}</Text>
    </Card>}
    </>
  </Window>;
}

const ink = '#522713';
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(24, 12, 8, 0.53)', justifyContent: 'center', padding: 12 },
  window: { width: '100%', maxWidth: 850, maxHeight: '100%', alignSelf: 'center' },
  wood: { position: 'absolute', top: 42, bottom: 9, left: 9, right: 9 },
  leftRail: { position: 'absolute', top: 48, bottom: 8, left: 2, width: 12 },
  rightRail: { position: 'absolute', top: 48, bottom: 8, right: 2, width: 12 },
  header: { height: 67, alignItems: 'center', paddingTop: 14, flexShrink: 0 },
  sign: { width: 280, height: 49, flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center' },
  title: { color: ink, fontSize: 20, fontFamily: 'PrepBold', includeFontPadding: false },
  close: { position: 'absolute', right: 12, top: 17, width: 44, height: 44 },
  lantern: { position: 'absolute', top: 18, left: 18, width: 30, height: 39, zIndex: 1 },
  scroll: { flex: 1, marginHorizontal: 9, minHeight: 0 },
  body: { paddingBottom: 9, gap: 7 },
  notice: { minHeight: 32, width: '92%', alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 7 },
  subtitle: { color: ink, textAlign: 'center', fontFamily: 'PrepBold', fontSize: 14 },
  card: { padding: 10, gap: 5 },
  row: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  stacked: { gap: 7 },
  miniRow: { flexDirection: 'row', gap: 2, alignItems: 'center' },
  grow: { flex: 1, minWidth: 0 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 3 },
  heading: { color: ink, fontFamily: 'PrepBold', fontSize: 15 },
  ink: { color: ink, fontFamily: 'PrepBold', fontSize: 13 },
  small: { color: ink, fontFamily: 'PrepBold', fontSize: 11 },
  highlight: { color: '#B32F1B', paddingHorizontal: 3, fontFamily: 'PrepBold', fontSize: 16 },
  badge: { flexDirection: 'row', gap: 3, alignItems: 'center', paddingHorizontal: 5, minHeight: 22 },
  warning: { color: '#8b2819', backgroundColor: '#ffc299', borderRadius: 5, padding: 4, fontFamily: 'PrepBold', fontSize: 11 },
  warningRow: { minHeight: 25, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7 },
  footer: { position: 'relative', flexShrink: 0, height: 62, flexDirection: 'row', gap: 8, paddingHorizontal: 17, paddingTop: 3, paddingBottom: 8 },
  bottomWood: { position: 'absolute', bottom: 0, left: 2, right: 2, height: 22 },
  footerRays: { position: 'absolute', width: 20, height: 16, right: 14, top: -3 },
  action: { flex: 1, minHeight: 44, minWidth: 39 },
  primary: { flex: 1.65 },
  square: { flexGrow: 0, flexShrink: 0, flexBasis: 44, minWidth: 44, padding: 3 },
  image: { width: '100%', height: '100%' },
  fill: { flex: 1, flexDirection: 'row', gap: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  white: { color: '#fff6dc', fontFamily: 'PrepBold', fontSize: 18 },
  controlText: { color: '#fff6dc', fontFamily: 'PrepBold', fontSize: 22, includeFontPadding: false },
  buttonText: { color: ink, fontFamily: 'PrepBold', fontSize: 14 },
  faded: { opacity: 0.48 },
  stepper: { flexDirection: 'row', gap: 2, alignItems: 'center' },
  value: { flex: 1, minWidth: 0, justifyContent: 'center', minHeight: 36 },
  valueText: { color: ink, fontFamily: 'PrepBold', fontSize: 16, textAlign: 'center' },
  range: { position: 'relative', height: 18, marginHorizontal: 7, marginTop: 3 },
  track: { position: 'absolute', left: 0, right: 0, top: 7, height: 6 },
  selectedTrack: { position: 'absolute', top: 7, height: 6 },
  marker: { position: 'absolute', top: 2, width: 15, height: 15, marginLeft: -7.5 },
  timeBubble: { minHeight: 23, minWidth: 43, alignItems: 'center', justifyContent: 'center', paddingBottom: 2 },
  chart: { height: 68, flexDirection: 'row', gap: 3, alignItems: 'stretch', marginTop: 3 },
  barColumn: { flex: 1, alignItems: 'stretch', justifyContent: 'flex-end' },
  bar: { backgroundColor: '#ffa944', borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  peak: { backgroundColor: '#da581b' },
  tick: { textAlign: 'center', color: ink, fontSize: 9, borderTopWidth: 1, borderColor: '#c69065' },
  priceCard: { minHeight: 103, justifyContent: 'center' },
  reactionCard: { minHeight: 111, justifyContent: 'center' },
  priceArt: { width: '27%', height: 76 },
  bundleArt: { width: '23%', height: 73 },
  discount: { minHeight: 20, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 7 },
  inputRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  input: { flex: 1, minWidth: 0, minHeight: 36, color: ink, fontFamily: 'PrepBold', textAlign: 'center', fontSize: 16 },
  bundleStepper: { width: '55%' },
  bundleActions: { width: 57, gap: 2 },
});
