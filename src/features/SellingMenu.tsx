import { MenuRibbon } from '../components/MenuRibbon';
import { useState } from 'react';
import { Asset } from 'expo-asset';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { salesArt as art } from '../components/salesArt';
import { recipes } from '../config/progression';
import { bundlePauseReason, getBundles } from '../engine/game';
import { editMenuSlot, menuIssue, recipeState, sellingLimit } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Flavor } from '../config/balance';
import type { Save } from '../types/game';

export const preloadSellingMenu = () => Asset.loadAsync(Object.values(art));
const occupied = (id: Flavor | null): id is Flavor => id !== null;

function frame(source: number) {
  // Resolve the full bounds before sizing the image inside a padded container.
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image accessible={false} source={source} resizeMode="stretch" fadeDuration={0} style={s.fill} />
  </View>;
}
function icon(source: number, size: number) {
  return <Image accessible={false} source={source} resizeMode="contain" fadeDuration={0} style={{ width: size, height: size }} />;
}
function label(value: string, fontSize = 13, color = '#391808') {
  return <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}
    style={{ fontFamily: 'MarketBold', color, fontSize, includeFontPadding: false,
      textShadowColor: color, textShadowOffset: { width: 0.45, height: 0 }, textShadowRadius: 0.3,
      textAlign: 'center', flexShrink: 1 }}>{value}</Text>;
}

export function SellingMenu({ save, close }: { save: Save; close: () => void }) {
  const { menu, busy } = useGame();
  const { active, unlocked } = recipeState(save);
  const limit = sellingLimit(save);
  const [slots, setSlots] = useState<(Flavor | null)[]>(() =>
    Array.from({ length: Math.max(active.length, limit) }, (_, i) => active[i] ?? null));
  const [target, select] = useState<number | null>(null);
  const draft = slots.filter(occupied);
  const issue = menuIssue(save, draft);
  const changed = draft.length !== active.length || draft.some((id, i) => active[i] !== id);
  const disabled = busy || !!issue || !changed;
  const preview = { ...save, recipes: { ...recipeState(save), active: draft } };
  const paused = changed ? getBundles(save.schedule).filter(bundle =>
    !bundlePauseReason(save, bundle) && bundlePauseReason(preview, bundle)).length : 0;
  const warning = issue || (paused ? `메뉴 변경으로 묶음 상품 ${paused}종의 판매가 중단됩니다.` : '');
  const hint = draft.length > limit ? '한도를 초과한 메뉴를 제거하세요'
    : target !== null ? (slots[target] ? '교체할 메뉴를 선택하세요' : '추가할 메뉴를 선택하세요')
    : '판매 슬롯을 누른 뒤 보유 레시피를 선택하세요.';

  function edit(index: number, id: Flavor | null) {
    // Empty slots can be filled out of order. The engine stores only occupied slots.
    const position = slots.slice(0, index).filter(occupied).length;
    const result = editMenuSlot(save, draft, slots[index] ? position : draft.length, id);
    if (result === draft) return;
    const next = slots.map((current, i) => i === index ? id : current);
    setSlots(next.length > limit ? next.filter(occupied) : next);
    select(null);
  }

  const window = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const left = Math.max(12, inset.left);
  const right = Math.max(12, inset.right);
  const width = Math.min(1050, window.width * 0.94, window.width - left - right);
  const height = Math.min(465, window.height - inset.top - Math.max(5, inset.bottom));
  const compact = height < 350;
  const narrow = width < 650;
  const scale = Math.min(1.22, height / 385);
  const title = compact ? 35 : Math.round(50 * scale);
  const summary = compact ? 25 : Math.round(35 * scale);
  const gap = compact ? 3 : 6;
  const gutter = narrow ? 8 : 13;
  const panelWidth = width - gutter * 2;
  const inside = panelWidth - 2 * gutter;
  const sign = Math.round(inside * 0.2);
  const upper = Math.max(100, Math.round(104 * scale));
  const slotHeight = upper - 12;
  const columns = Math.min(3, Math.floor((inside - sign) / 129));
  const slotWidth = Math.floor((inside - sign) / Math.max(1, columns)) - gap;
  const cardWidth = Math.floor((inside + gap) / Math.max(1, Math.min(4, Math.floor((inside + gap) / 120)))) - gap;
  const lower = height - title - summary - upper - 44 - gap * 4;
  const ribbon = compact ? 20 : Math.round(27 * scale);
  const notice = compact ? 19 : 26;
  const cardHeight = lower - ribbon - notice - 7;
  const choose = (i: number) => select(target === i ? null : i);
  return <Modal transparent supportedOrientations={['landscape-left', 'landscape-right']}
    onRequestClose={() => { if (!busy) close(); }}>
    <View style={[s.center, { flex: 1, backgroundColor: '#210c1c55', paddingTop: inset.top,
      paddingBottom: Math.max(5, inset.bottom), paddingLeft: left, paddingRight: right }]}>
      <View style={{ width, height, alignItems: 'center', gap }}>
        <View style={[s.wood, { top: title * 0.37 }]}>
          {texture(art.modal_frame, 0.68)}
        </View>
        <View style={{ marginBottom: -gap }}>
          <MenuRibbon title="판매 메뉴 관리" height={title}>{icon(art.menu, title * 0.56)}</MenuRibbon>
        </View>
        <View style={[s.paper, s.row, { width: '89%', height: summary, gap: narrow ? 5 : 10 }]}>
          {texture()}
          {icon(art.cooking, summary * 0.82)}{label('제조 실력', 16 * scale)}
          {label(String(save.currentStats.cooking), 23 * scale, '#ba2010')}
          <View style={{ width: 2, borderRadius: 1, height: '65%', marginHorizontal: narrow ? 12 : 25, backgroundColor: '#853811' }} />
          {icon(art.menu, summary * 0.85)}{label('판매 메뉴', 16 * scale)}
          {label(String(draft.length), 23 * scale, '#ba2010')}{label(`/ ${limit}종`, 16 * scale)}
        </View>
        <View style={[s.paper, s.row, { width: panelWidth, height: upper, paddingHorizontal: gutter - 2, gap }]}>
          {texture()}
          <View style={[s.sign, { width: sign, height: slotHeight * 0.62, marginTop: 9 }]}>
            {texture(art.modal_frame, 0.36)}
            <View style={s.awning}>
              {Array.from({ length: 9 }, (_, i) => <View key={i} style={[s.stripe,
                { backgroundColor: i % 2 ? '#fff2cd' : '#da3915' }]} />)}
            </View>
            {label('현재 판매 메뉴', Math.min(sign * 0.123, 19), '#fff9ec')}
          </View>
          <ScrollView horizontal style={{ height: slotHeight }} contentContainerStyle={{ gap }}>
            {slots.map((id, i) => {
              const selected = target === i;
              const name = id ? recipes[id].name : '메뉴 추가';
              const blocked = busy || draft.length > limit;
              return <View key={i} style={[s.slot, { width: slotWidth }, !id && s.empty, selected && s.selected]}>
                {id && <View pointerEvents="none" style={s.shine} />}
                <Pressable accessibilityRole="button" accessibilityLabel={`${i + 1}번 ${name}`}
                  accessibilityState={{ selected }} disabled={blocked} onPress={() => choose(i)}
                  style={[s.center, { flex: 1, paddingHorizontal: 3 }]}>
                  {id ? <>
                    <View style={[s.center, { height: slotHeight - 26 }]}>
                      {icon(art[id], Math.min(slotWidth - 60, (slotHeight - 26) * 1.08))}
                    </View>
                    <View style={s.name}>{label(name, slotWidth < 153 ? 10 : 12 * scale)}</View>
                  </> : <>
                    <View style={[s.key, { width: 42, height: 35, marginBottom: 5 }]}>{icon(art.plus, 30)}</View>
                    {label('메뉴 추가', 15 * scale)}
                  </>}
                </Pressable>
                {id && <View style={{ width: 46, justifyContent: 'center', marginRight: 3 }}>
                  {(['교체', '제거'] as const).map(action => {
                    const remove = action === '제거';
                    const off = remove ? busy || draft.length <= 1 : blocked;
                    return <Pressable key={action} accessibilityRole="button" accessibilityLabel={name + ' ' + action}
                      disabled={off} onPress={() => remove ? edit(i, null) : choose(i)}
                      style={({ pressed }) => [s.center, { height: 44, opacity: off ? 0.32 : pressed ? 0.65 : 1 }]}>
                      <View style={[s.key, { width: 41, height: 35 }]}>
                        <View pointerEvents="none" style={s.shine} />
                        <Image source={remove ? art.remove : art.replace} resizeMode="contain"
                          style={{ width: remove ? 22 : 29, height: remove ? 22 : 29, tintColor: '#632709' }} />
                        {remove && <View pointerEvents="none" style={s.binLines} />}
                      </View>
                    </Pressable>;
                  })}
                </View>}
              </View>;
            })}
          </ScrollView>
        </View>
        <View style={[s.paper, { width: panelWidth, height: lower, paddingHorizontal: gutter - 2 }]}>
          {texture()}
          <View style={[s.row, { height: ribbon, top: -4 }]}>
            <View style={s.rule} />
            <View style={[s.row, s.paper, { height: ribbon + 2, width: 180 * scale, borderRadius: 20 }]}>
              {texture()}{icon(art.book, ribbon * 0.94)}{label('보유 레시피', 16 * scale)}
            </View>
            <View style={s.rule} />
          </View>
          <ScrollView horizontal style={{ height: cardHeight, flexGrow: 0 }} contentContainerStyle={{ gap }}>
            {unlocked.map(id => {
              const selling = draft.includes(id);
              const status = selling ? '판매 중' : '선택 가능';
              return <Pressable key={id} accessibilityRole="button" accessibilityLabel={recipes[id].name + ' ' + status}
                disabled={busy || selling || target === null} onPress={() => target !== null && edit(target, id)}
                style={[s.row, s.card, { width: cardWidth }, selling && s.selling]}>
                <View pointerEvents="none" style={s.shine} />
                {icon(art[id], Math.min(cardHeight - 3, cardWidth * 0.41))}
                <View style={[s.center, { flex: 1, gap: compact ? 2 : 5 }]}>
                  {label(cardWidth < 146 && recipes[id].product === "fish" ? recipes[id].short : recipes[id].name, cardWidth < 146 ? 11 : 13 * scale)}
                  <View style={[s.badge, selling && s.green, { height: Math.min(26, cardHeight * 0.4) }]}>
                    {label(selling ? '✓ 판매 중' : status, cardWidth < 146 ? 10 : 12 * scale, selling ? '#fffbd4' : '#592306')}
                  </View>
                </View>
              </Pressable>;
            })}
          </ScrollView>
          <View style={[s.row, s.notice, { height: notice, backgroundColor: warning ? '#ffcd67' : '#ffdf9e' }]}>
            {!!warning && <View style={s.alert}>{label('!', 13, 'white')}</View>}
            {label(warning || hint, compact ? 11 : 13, warning ? '#531903' : '#794016')}
          </View>
        </View>
        <View style={[s.row, { width: '89%', height: 44, gap: 8 }]}>
          <Pressable accessibilityRole="button" style={({ pressed }) => [s.footer, pressed && s.pressed]} disabled={busy} onPress={close}>
            {texture()}{label('취소', 17 * scale)}
          </Pressable>
          <Pressable accessibilityRole="button" style={({ pressed }) => [s.footer, s.apply, disabled && s.disabled, pressed && s.pressed]}
            disabled={disabled} onPress={async () => { if (await menu(draft)) select(null); }}>
            {texture(art.button_primary, disabled ? 0.09 : 0.72)}{label('판매 메뉴 적용', 17 * scale, '#fffbed')}
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" disabled={busy} onPress={close}
          style={[s.center, { position: 'absolute', top: 2, right: width * (compact ? 0.012 : 0.027), width: 44, height: 44 }]}>
          {frame(art.close_button)}{icon(art.close, 27)}
        </Pressable>
      </View>
    </View>
  </Modal>;
}

// Crop the paper grain inside a fixed-width rim so corners never stretch.
function texture(source = art.panel, opacity = 0.55) {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.texture]}>
    <Image accessible={false} source={source} resizeMode="cover" fadeDuration={0}
      style={{ width: '112%', height: '120%', opacity }} />
  </View>;
}

const s = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  wood: { ...StyleSheet.absoluteFill, backgroundColor: '#c46b21', borderWidth: 3, borderBottomWidth: 5,
    borderColor: '#532006', borderRadius: 24, overflow: 'hidden' },
  texture: { overflow: 'hidden', borderRadius: 11, alignItems: 'center', justifyContent: 'center',
    borderColor: '#fff4be99', borderWidth: 1.5 },
  paper: { borderRadius: 14, borderWidth: 2, borderColor: '#8b400e', backgroundColor: '#ffd389' },
  sign: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#592306',
    backgroundColor: '#843207', borderRadius: 11, paddingTop: 6 },
  awning: { position: 'absolute', flexDirection: 'row', top: -11, width: '94%' },
  stripe: { flex: 1, height: 19, borderBottomLeftRadius: 7, borderBottomRightRadius: 7,
    borderWidth: 1, borderBottomWidth: 2, borderColor: '#732908' },
  slot: { flexDirection: 'row', borderRadius: 12, borderWidth: 2, borderColor: '#c1742c', backgroundColor: '#ffe0ad' },
  empty: { borderStyle: 'dashed', backgroundColor: '#ffdaa1' },
  selected: { borderColor: '#eb7900', backgroundColor: '#ffca54' },
  binLines: { position: 'absolute', bottom: 7, width: 7, height: 9, borderColor: '#ffe6b9', borderLeftWidth: 2, borderRightWidth: 2 },
  shine: { ...StyleSheet.absoluteFill, borderRadius: 9, borderWidth: 1.5, borderTopWidth: 2.5,
    borderColor: '#ffffff70', borderBottomColor: '#bf661d40', borderTopColor: '#fff9d9' },
  key: { alignItems: 'center', justifyContent: 'center', borderColor: '#b8621c', borderWidth: 1.5,
    borderBottomWidth: 3, borderRadius: 10, backgroundColor: '#ffe5b7' },
  name: { width: '96%', alignItems: 'center', paddingVertical: 1, borderRadius: 10, borderWidth: 1,
    borderColor: '#db8836', backgroundColor: '#fff0c9' },
  rule: { height: 1.5, backgroundColor: '#a05629', flex: 1, marginHorizontal: 8 },
  card: { borderRadius: 11, borderWidth: 1.6, borderColor: '#c98e53', backgroundColor: '#ffe8c3', paddingHorizontal: 5, gap: 1 },
  selling: { backgroundColor: '#f0edb2', borderColor: '#a8a756' },
  badge: { width: '92%', maxWidth: 104, alignItems: 'center', justifyContent: 'center', borderRadius: 9,
    borderColor: '#df8212', backgroundColor: '#ffcc5a', borderWidth: 1.3, borderBottomWidth: 2 },
  green: { backgroundColor: '#368413', borderColor: '#235b07' },
  notice: { alignSelf: 'center', width: '82%', borderRadius: 18, marginTop: 3, borderWidth: 1, borderColor: '#fff1cc' },
  alert: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#de3816' },
  footer: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 44, backgroundColor: '#ffdc9f',
    borderRadius: 12, borderWidth: 2, borderBottomWidth: 4, borderColor: '#632100' },
  apply: { flex: 1.26, backgroundColor: '#ef3010' },
  disabled: { backgroundColor: '#956649' },
  pressed: { transform: [{ translateY: 1 }], opacity: 0.85 },
});
