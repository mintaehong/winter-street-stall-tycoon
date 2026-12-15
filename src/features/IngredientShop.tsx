import { landscapeArt } from '../components/landscapeArt';
import { useState } from 'react';
import { Asset, useAssets } from 'expo-asset';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, type ImageProps, type ImageSourcePropType, type TextProps } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { balance, ingredientKeys, ingredientLabels, type Ingredient } from '../config/balance';
import { packageKg, storage, ingredientOrderCost, ingredientPrices, ingredientWeek, nearestExpiration } from '../engine/game';
import { recipes } from '../config/progression';
import { recipeArt, recipePackAssets } from '../components/recipeArt';
import { recipeState } from '../engine/progression';
import { useGame } from '../stores/game';
import { won } from '../components/ui';
import type { IngredientOrder, Save } from '../types/game';

const art = {
  background: landscapeArt.service_alley,
  banner: require('../../assets/pocha/ingredients/order_banner.png'),
  board: require('../../assets/pocha/ingredients/order_board_body.png'),
  shelf: require('../../assets/pocha/ingredients/wooden_shelf.png'),
  hud: require('../../assets/pocha/ingredients/status_wood_frame.png'),
  close: require('../../assets/pocha/ingredients/close_button.png'),
  active: require('../../assets/pocha/ingredients/tab_selected.png'),
  idle: require('../../assets/pocha/ingredients/tab_unselected.png'),
  paper: require('../../assets/pocha/ingredients/order_row_paper.png'),
  stock: require('../../assets/pocha/ingredients/inventory_info_board.png'),
  production: require('../../assets/pocha/ingredients/production_summary_board.png'),
  step: require('../../assets/pocha/ingredients/quantity_stepper_button.png'),
  count: require('../../assets/pocha/ingredients/quantity_value_field.png'),
  footer: require('../../assets/pocha/ingredients/order_summary_panel.png'),
  action: require('../../assets/pocha/ingredients/primary_action_button.png'),
  shortage: require('../../assets/pocha/ingredients/badge_shortage.png'),
  expiry: require('../../assets/pocha/ingredients/badge_expiry.png'),
  normal: require('../../assets/pocha/ingredients/badge_normal.png'),
  calendar: require('../../assets/pocha/ingredients/icon_calendar.png'),
  coin: require('../../assets/pocha/ingredients/icon_coin.png'),
  clock: require('../../assets/pocha/ingredients/icon_clock.png'),
  warning: require('../../assets/pocha/ingredients/icon_warning.png'),
  success: require('../../assets/pocha/ingredients/icon_success.png'),
  batter: require('../../assets/pocha/ingredients/batter_5kg.png'),
  beans: require('../../assets/pocha/ingredients/red_bean_3kg.png'),
  cream: require('../../assets/pocha/ingredients/custard_1kg.png'),
};
const emptyOrder = (): IngredientOrder => ({});
const packageImage = (id: Ingredient) => id === 'batter' || id === 'beans' || id === 'cream' ? art[id] : recipeArt(id)?.pack;
const tabs = ['재료 주문', '보유 재고'] as const;
const weight = (ingredient: Ingredient, quantity: number) => packageKg(ingredient) * quantity / balance.fish.purchaseLot;
const kg = (value: number) => Number(value.toFixed(2)) + 'kg';

function Label({ bold, style, ...props }: TextProps & { bold?: boolean }) {
  return <Text {...props} style={[bold ? styles.bold : styles.regular, style]} />;
}

const artwork = [...Object.values(art), landscapeArt.order_disabled, landscapeArt.storage_track, landscapeArt.storage_warning, ...recipePackAssets];

export function preloadIngredientShop() {
  return Asset.loadAsync(artwork);
}

function ArtImage(props: ImageProps) {
  return <Image fadeDuration={0} {...props} />;
}

function Frame({ source, cover = false }: { source: ImageSourcePropType; cover?: boolean }) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <ArtImage source={source} resizeMode={cover ? 'cover' : 'stretch'} style={styles.frameImage} accessible={false} />
  </View>;
}

export function IngredientShop({ save, onClose }: { save: Save; onClose: () => void }) {
  const [assets, assetError] = useAssets(artwork);
  const { orderIngredients, busy, error } = useGame();
  const [tab, setTab] = useState<typeof tabs[number]>('재료 주문');
  const [cart, setCart] = useState(emptyOrder);
  const [receipt, setReceipt] = useState('');
  const [compact, setCompact] = useState(false);
  const [wide, setWide] = useState(false);
  const { purchaseLot, shelfLifeDays, orderUnit } = balance.fish;
  const orderTotal = ingredientOrderCost(save, cart);
  const recipeProgress = recipeState(save);
  const availableKeys: Ingredient[] = ['batter', ...recipeProgress.active,
    ...recipeProgress.unlocked.filter(id => !recipeProgress.active.includes(id))];
  const visibleKeys = tab === tabs[0] ? availableKeys
    : [...new Set([...availableKeys, ...ingredientKeys.filter(id => (save.ingredients[id] ?? 0) > 0)])];
  const orderCount = availableKeys.reduce((sum, ingredient) => sum + (cart[ingredient] ?? 0), 0);
  const prices = ingredientPrices(save);
  const expired = save.expiredIngredients;
  const count = (ingredient: Ingredient) => save.ingredients[ingredient] ?? 0;
  const short = ['batter' as const, ...recipeProgress.active].filter(ingredient => count(ingredient) < orderUnit);
  const expiresToday = ingredientKeys.filter(ingredient => nearestExpiration(save, ingredient) === save.day);
  const { used: storageKg, ordered: orderKg, max, remaining } = storage(save, cart);
  const shopping = tab === '재료 주문';
  const shortCash = orderTotal > save.cash;
  const canOrder = remaining >= 0 && !busy && orderCount > 0 && !shortCash;

  function adjust(ingredient: Ingredient, delta: number) {
    setReceipt('');
    setCart(previous => ({ ...previous, [ingredient]: Math.max(0, (previous[ingredient] ?? 0) + delta) }));
  }

  async function purchase() {
    if (await orderIngredients(cart)) {
      setCart(emptyOrder());
      setReceipt(orderCount + '봉을 주문했어요.');
    }
  }

  function shopForShortages() {
    setReceipt('');
    setCart(previous => {
      const next = { ...previous };
      for (const ingredient of short) next[ingredient] = Math.max(next[ingredient] ?? 0, 1);
      return next;
    });
    setTab('재료 주문');
  }

  const closeButton = <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose}
    style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
    <Frame source={art.close} />
    <Label bold style={styles.closeText}>×</Label>
  </Pressable>;

  if (!assets && !assetError) return null;
  return <Modal supportedOrientations={['landscape-left', 'landscape-right']} visible animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
    <SafeAreaProvider style={styles.safeProvider}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.screen} accessibilityViewIsModal
          onLayout={({ nativeEvent }) => { setCompact(nativeEvent.layout.height < 790); setWide(nativeEvent.layout.width >= 760); }}>
          <Frame source={art.background} cover />
          <View style={styles.hud}>
            <View style={[styles.hudItem, styles.date]}>
              <Frame source={art.hud} />
              <ArtImage source={art.calendar} style={styles.hudIcon} />
              <View>
                <Label bold style={styles.hudText}>겨울 {save.day}일차</Label>
                <Label style={styles.hudLabel}>재료 시세 · {ingredientWeek(save.day)}주차</Label>
              </View>
            </View>
            <View style={[styles.hudItem, styles.wallet]}>
              <Frame source={art.hud} />
              <ArtImage source={art.coin} style={styles.hudIcon} />
              <View style={styles.walletText}>
                <Label style={styles.hudLabel}>보유 자금</Label>
                <Label bold style={styles.cash} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{won(save.cash)}</Label>
              </View>
            </View>
            {closeButton}
          </View>
          <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={{ flex: 1 }} key={tab}>
            <View style={[styles.banner, compact && styles.compactBanner]}>
              <Frame source={art.banner} />
              <Label bold accessibilityRole="header" accessibilityLabel="재료 주문 · 보유 재고" style={styles.bannerTitle}>{tab}</Label>
            </View>
            <View style={styles.tabs}>
              {tabs.map(name => <Pressable key={name} accessibilityRole="button" aria-selected={tab === name}
                onPress={() => setTab(name)} style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
                <Frame source={tab === name ? art.active : art.idle} />
                <Label bold style={styles.tabText}>{name}</Label>
              </Pressable>)}
            </View>
            <View style={styles.main}>
              <Frame source={art.board} />
              <View style={styles.storage}>
                <View style={styles.line}>
                  <Label style={styles.meta}>현재 {kg(storageKg)} / {kg(max)}</Label>
                  {shopping && <Label bold style={[styles.meta, remaining < 0 && styles.red]}>주문 후 {kg(storageKg + orderKg)}</Label>}
                </View>
                <View style={styles.bar}>
                  <Frame source={landscapeArt.storage_track} />
                  <View style={{ width: `${Math.min(100, storageKg / max * 100)}%`, backgroundColor: '#6b8848' }} />
                  {shopping && <View style={{ width: `${orderKg / max * 100}%`, backgroundColor: remaining < 0 ? '#d26b35' : '#efb33e' }} />}
                </View>
              </View>
              <ScrollView style={styles.scroll} contentContainerStyle={styles.rows}>
                {!shopping && <View style={[styles.production, compact && styles.compactProduction]}>
                  <Frame source={art.production} />
                  <Label bold style={styles.productionTitle}>현재 제조 가능 수량</Label>
                  <View style={styles.productionAmounts}>
                    {recipeProgress.active.map((id, index) => <View key={id} style={styles.productionItem}>
                      {index > 0 && <View style={styles.productionDivider} />}
                      <Label bold>{recipes[id].name}</Label>
                      <Label bold style={styles.productionNumber}>{Math.min(count('batter'), count(id))}</Label>
                    </View>)}
                  </View>
                  <Label style={styles.productionNote}>두 맛은 반죽을 함께 써요.</Label>
                </View>}
                {visibleKeys.map(ingredient => {
                  const name = ingredientLabels[ingredient];
                  const held = count(ingredient);
                  const expires = nearestExpiration(save, ingredient);
                  const days = expires === undefined ? 0 : expires - save.day + 1;
                  const status = held < orderUnit ? 'shortage' : days === 1 ? 'expiry' : 'normal';
                  const cost = ingredientOrderCost(save, { [ingredient]: 1 });
                  const previous = save.previousMarketPrices?.[ingredient];
                  const change = previous === undefined ? 0 : (prices[ingredient] - previous) * purchaseLot;
                  const stock = <Label testID={ingredient + '-stock'} style={styles.meta}>보유 {kg(weight(ingredient, held))} · {held}개분</Label>;
                  if (!shopping) return <View key={ingredient} style={[styles.shelfRow, compact && styles.compactShelfRow]}>
                    <ArtImage source={art.shelf} resizeMode="stretch" style={styles.shelf} />
                    <ArtImage source={packageImage(ingredient)} resizeMode="contain" style={[styles.shelfPackage, compact && styles.compactShelfPackage]} />
                    <View style={[styles.shelfInfo, compact && styles.compactShelfInfo]}>
                      <Frame source={art.stock} />
                      <Label bold style={styles.itemName}>{ingredient === 'batter' ? '붕어빵 반죽' : recipes[ingredient].ingredient}</Label>
                      {stock}
                      <Label style={styles.small}>유통기한</Label>
                      <View style={styles.line}>
                        <Label bold style={days === 1 ? styles.red : undefined}>{days === 1 ? '오늘까지' : days ? days + '일 남음' : '보유분 없음'}</Label>
                        <View style={styles.status}>
                          <Frame source={art[status]} />
                          <ArtImage source={status === 'normal' ? art.success : status === 'expiry' ? art.clock : art.warning} style={styles.statusIcon} />
                          <Label bold style={[styles.statusText, status === 'normal' ? styles.green : styles.red]}>
                            {status === 'normal' ? '보관 중' : status === 'expiry' ? '오늘까지' : '부족함'}
                          </Label>
                        </View>
                      </View>
                    </View>
                  </View>;
                  return <View key={ingredient} style={[styles.orderRow, compact && styles.compactOrderRow, wide && { minHeight: 70, paddingVertical: 3 }]}>
                    <Frame source={art.paper} />
                    <ArtImage source={packageImage(ingredient)} resizeMode="contain" style={[styles.orderPackage, compact && styles.compactOrderPackage, wide && { height: 60 }]} />
                    <View style={[styles.orderInfo, wide && { minHeight: 62 }]}>
                      <View style={styles.line}>
                        <Label bold style={styles.itemName}>{ingredient === 'batter' ? '붕어빵 반죽' : recipes[ingredient].ingredient}</Label>
                        <Label bold style={styles.itemPrice}>{won(cost)}</Label>
                      </View>
                      {stock}
                      <Label style={styles.meta}>{packageKg(ingredient)}kg / {purchaseLot}개분 · 유통기한 {shelfLifeDays[ingredient]}일</Label>
                      <View style={wide ? { position: 'absolute', right: 0, bottom: -3, alignItems: 'flex-end' } : styles.quantityLine}>
                        <Label style={[styles.small, wide && change === 0 && { display: 'none' }, change > 0 ? styles.red : change < 0 ? styles.green : undefined]}>
                          {wide && change === 0 ? null : change === 0 ? (previous === undefined ? '첫 주 기준가' : '지난주와 동일')
                            : (change > 0 ? '▲ ' : '▼ ') + won(Math.abs(change))}
                        </Label>
                        <View style={styles.stepper}>
                          <QuantityButton ingredient={name} delta={-1} disabled={busy || !cart[ingredient]}
                            onPress={() => adjust(ingredient, -1)} />
                          <View style={styles.quantity}>
                            <Frame source={art.count} />
                            <Label bold style={styles.quantityText}>{cart[ingredient] ?? 0}</Label>
                          </View>
                          <QuantityButton ingredient={name} delta={1} disabled={busy}
                            onPress={() => adjust(ingredient, 1)} />
                        </View>
                      </View>
                    </View>
                  </View>;
                })}
              </ScrollView>
            </View>
          </View>
          <View style={{ width: wide ? '38%' : '41%' }}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
          <View style={[styles.footer, compact && styles.compactFooter]}>
            {shopping ? <View style={[styles.checkout, wide && { minHeight: 190, justifyContent: 'space-evenly' }]}>
              <Frame source={art.footer} />
              <Label bold style={{ textAlign: 'center', fontSize: 17 }}>주문 요약</Label>
              {[
                ['총 주문 수량', orderCount + '봉'], ['추가 보관량', '+' + kg(orderKg)],
                ['총 주문 금액', won(orderTotal)], ['주문 후 잔액', won(save.cash - orderTotal)],
                ['현재 보관량', kg(storageKg) + ' / ' + kg(max)],
                ['주문 후 보관량', kg(storageKg + orderKg) + ' / ' + kg(max)],
              ].map(([name, value], i) => <View key={name} style={styles.line}>
                <Label style={styles.meta}>{name}</Label>
                <Label bold style={[styles.meta, i === 3 && (shortCash ? styles.red : styles.green), (i === 2 || i === 5 && remaining < 0) && styles.red]}>{value}</Label>
              </View>)}
            </View> : <View style={styles.notice}>
              <Frame source={art.footer} />
              <View style={styles.noticeLine}>
                <ArtImage source={short.length ? art.warning : art.success} style={styles.noticeIcon} />
                <Label bold style={short.length ? styles.red : styles.green}>
                  {short.length ? '부족한 재료 · ' + short.map(key => ingredientLabels[key]).join(', ') : '보유 재료 충분'}
                </Label>
              </View>
              {expiresToday.length > 0 && <Label style={styles.meta}>유통기한 임박 · {expiresToday.map(key => ingredientLabels[key]).join(', ')}</Label>}
              {expired && <Label style={styles.meta}>오늘 만료 · {ingredientKeys.filter(key => (expired.quantities[key] ?? 0) > 0)
                .map(key => ingredientLabels[key] + ' ' + expired.quantities[key] + '개분').join(' · ')}</Label>}
            </View>}
            {shopping && <View style={{ padding: 7, alignItems: 'center' }}>
              <Frame source={landscapeArt.storage_warning} />
              <Label accessibilityLiveRegion="polite" bold style={[styles.footerNote, (remaining < 0 || shortCash) && styles.red]}>
                {remaining < 0 ? '! 보관 용량 ' + kg(-remaining) + ' 초과' : remaining === 0 ? '보관 한도 도달' : '남은 용량 ' + kg(remaining)}
                {shortCash ? ' · 자금 ' + won(orderTotal - save.cash) + ' 부족' : ''}
              </Label>
              {(remaining < 0 || shortCash) && <Label style={styles.footerNote}>{storageKg > max
                ? '기존 재료는 유지됩니다. 재고를 사용해 공간을 확보하세요.' : '주문 수량을 줄여 주세요.'}</Label>}
            </View>}
            {(receipt || error) && shopping && <Label accessibilityLiveRegion="polite" style={[styles.receipt, error ? styles.red : styles.green]}>
              {error ?? receipt}
            </Label>}
          </View>
          </ScrollView>
            <Pressable accessibilityRole="button" disabled={shopping && !canOrder}
              accessibilityState={{ disabled: shopping && !canOrder }} onPress={shopping ? () => void purchase() : shopForShortages}
              style={({ pressed }) => [styles.action, shopping && !canOrder && styles.inactiveAction, pressed && styles.pressed]}>
              <Frame source={shopping && !canOrder ? landscapeArt.order_disabled : art.action} />
              <Label bold style={styles.actionText}>{shopping ? '주문하기' : short.length ? '부족한 재료 주문하기' : '재료 주문 열기'}</Label>
            </Pressable>
          </View></View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  </Modal>;
}

function QuantityButton({ ingredient, delta, disabled, onPress }:
  { ingredient: string; delta: number; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }}
    accessibilityLabel={ingredient + (delta < 0 ? ' 주문 수량 줄이기' : ' 주문 수량 늘리기')} onPress={onPress}
    style={({ pressed }) => [styles.stepTarget, disabled && styles.disabledStep, pressed && styles.pressed]}>
    <View style={styles.step}><Frame source={art.step} />{delta < 0 ? <View style={{ width: 13, height: 3, borderRadius: 2, backgroundColor: ink }} /> : <Label bold style={styles.stepText}>+</Label>}</View>
  </Pressable>;
}

const ink = '#4e291a';
const red = '#9f2718';
const green = '#3c611f';

const styles = StyleSheet.create({
  safeProvider: { flex: 1, backgroundColor: '#211b27' },
  safe: { flex: 1, backgroundColor: '#211b27', alignItems: 'center' },
  screen: { flex: 1, width: '100%', maxWidth: 940, position: 'relative', backgroundColor: '#3e2a34' },
  frameImage: { width: '100%', height: '100%' },
  regular: { fontFamily: 'MarketRegular', color: ink, fontSize: 14, includeFontPadding: false },
  bold: { fontFamily: 'MarketBold', color: ink, fontSize: 14, includeFontPadding: false },
  hud: { height: 59, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8 },
  hudItem: { position: 'relative', height: 48, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9 },
  date: { flex: 3, minWidth: 105 },
  wallet: { flex: 5, minWidth: 0 },
  walletText: { flex: 1, minWidth: 0 },
  hudIcon: { width: 22, height: 22 },
  hudText: { color: '#fff2da', fontSize: 14 },
  hudLabel: { color: '#ffdaa3', fontSize: 10 },
  cash: { color: '#ffdc8b', textAlign: 'right', fontSize: 18, fontVariant: ['tabular-nums'] },
  close: { position: 'relative', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: '#fff1d9', fontSize: 30, lineHeight: 32 },
  banner: { position: 'relative', marginHorizontal: 7, aspectRatio: 3.76, justifyContent: 'center', alignItems: 'center', paddingTop: 9 },
  bannerTitle: { color: '#fff0cb', fontSize: 31, textShadowColor: '#6b281b',
    textShadowOffset: { width: 1, height: 2 }, textShadowRadius: 1 },
  tabs: { flexDirection: 'row', marginHorizontal: 15, marginTop: -9, zIndex: 2 },
  tab: { position: 'relative', flex: 1, minHeight: 45, alignItems: 'center', justifyContent: 'center', paddingTop: 4 },
  compactBanner: { height: 47, aspectRatio: undefined },
  compactOrderRow: { minHeight: 94, paddingVertical: 5 },
  compactOrderPackage: { height: 80 },
  compactShelfRow: { minHeight: 91 },
  compactShelfPackage: { height: 87 },
  compactShelfInfo: { minHeight: 88 },
  compactProduction: { minHeight: 96 },
  compactFooter: { paddingBottom: 6 },
  tabText: { fontSize: 18 },
  main: { flex: 1, marginHorizontal: 10, marginTop: -11, paddingHorizontal: 10, paddingBottom: 7 },
  storage: { gap: 3, marginTop: 10, paddingVertical: 4, paddingHorizontal: 8, backgroundColor: '#ffe4ba', borderRadius: 6 },
  bar: { height: 7, borderRadius: 4, overflow: 'hidden', flexDirection: 'row', backgroundColor: '#dab282' },
  scroll: { flex: 1, minHeight: 0 },
  rows: { gap: 5 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 3 },
  meta: { fontSize: 12, color: '#613923' },
  small: { fontSize: 11, color: '#6a4630' },
  red: { color: red },
  green: { color: green },
  orderRow: { position: 'relative', minHeight: 145, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 8, gap: 7 },
  orderPackage: { width: '18%', height: 98 },
  orderInfo: { flex: 1, minWidth: 0, gap: 2 },
  itemName: { fontSize: 17 },
  itemPrice: { color: red, fontSize: 17, fontVariant: ['tabular-nums'] },
  quantityLine: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 0, marginLeft: 'auto' },
  stepTarget: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  step: { position: 'relative', width: 32, height: 33, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 22, lineHeight: 24 },
  quantity: { position: 'relative', width: 49, height: 33, alignItems: 'center', justifyContent: 'center' },
  quantityText: { fontSize: 17, fontVariant: ['tabular-nums'] },
  disabledStep: { opacity: 0.52 },
  pressed: { opacity: 0.82, transform: [{ translateY: 1 }] },
  production: { position: 'relative', minHeight: 108, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 15, paddingTop: 7, gap: 4 },
  productionTitle: { fontSize: 15 },
  productionAmounts: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  productionItem: { flex: 1, alignItems: 'center' },
  productionDivider: { width: 1, height: 42, backgroundColor: '#c39469' },
  productionNumber: { fontSize: 26, lineHeight: 29, color: red },
  productionNote: { fontSize: 10 },
  shelfRow: { position: 'relative', minHeight: 112, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, gap: 6 },
  shelf: { position: 'absolute', width: '100%', height: 92, left: 0, bottom: -4 },
  shelfPackage: { width: '31%', height: 105 },
  shelfInfo: { position: 'relative', flex: 1, minHeight: 104, justifyContent: 'center', paddingHorizontal: 11, paddingTop: 7, gap: 2 },
  status: { position: 'relative', flexDirection: 'row', alignItems: 'center', gap: 3, minHeight: 24, paddingHorizontal: 5 },
  statusIcon: { width: 13, height: 13 },
  statusText: { fontSize: 11 },
  footer: { flexShrink: 0, marginHorizontal: 6, paddingTop: 4, paddingBottom: 13, gap: 6 },
  checkout: { position: 'relative', minHeight: 77, justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 6, gap: 3 },
  footerNote: { fontSize: 11, textAlign: 'center' },
  notice: { position: 'relative', paddingHorizontal: 12, paddingVertical: 8, minHeight: 67, justifyContent: 'center', gap: 3 },
  noticeLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  noticeIcon: { width: 18, height: 18 },
  receipt: { textAlign: 'center', fontSize: 12, backgroundColor: '#ffeed6', borderRadius: 4 },
  action: { position: 'relative', minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  inactiveAction: { marginHorizontal: 8 },
  actionText: { color: '#fff3d7', fontSize: 21, textAlign: 'center',
    textShadowColor: '#6b281b', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 1 },
});
