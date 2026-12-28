import { useContext, useState } from 'react';
import { useAssets } from 'expo-asset';
import { Pressable, TextInput, View } from 'react-native';
import { Box, Control, Label, MaterialList, MaterialScale, Picture, center, green, pale, red, row } from '../components/MaterialLayout';
import { SalesWindow, salesAssets } from '../components/SalesWindow';
import { Art, rect, type Rect } from '../components/ScaledArt';
import { BundlePack } from '../components/BundlePack';
import { bundleArt as art } from '../components/bundleArt';
import { materialArt as a } from '../components/materialArt';
import { priceArt } from '../components/priceArt';
import { dishes } from '../components/sellingMenuArt';
import { won } from '../components/ui';
import { balance } from '../config/balance';
import { recipes, recipeIds } from '../config/progression';
import { canPromoteBundle } from '../engine/bundlePromotion';
import { totalOperatingDays } from '../engine/calendar';
import { bundlePauseReason, bundleChoicePreview, missingBundleIngredients, bundleKey, estimateBundleCost,
  getBundles, getUnitPrices, orderPrice, orderSubtotal, validBundle } from '../engine/game';
import { pieceCount, recipeName, recipeState } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Bundle, Save } from '../types/game';

export const bundleAssets = [...salesAssets, ...Object.values(art), priceArt.icon_reset, priceArt.icon_coin_pouch,
  priceArt.profit_panel, a.quantity_field, a.quantity_minus, a.quantity_minus_disabled, a.quantity_plus, a.quantity_plus_disabled];
const rules = balance.fish.mixedBundle;
// The handoff shows five slots. Existing schedules have no registration limit.
const displaySlots = 5;
const split = { ...row, justifyContent: 'space-between' } as const;
const middle = { justifyContent: 'center' } as const;
const selected = (bundle: Bundle) => recipeIds.filter(id => bundle[id]);
const pct = (value: number) => (value*100).toFixed(1) + '%';

function Divider({ x, y, width }: { x: number; y: number; width: number }) {
  return <Box at={[x,y,width,1]} style={{ backgroundColor: '#e9b27b' }} />;
}

function BundleCard({ bundle, index, save, edit, busy }: {
  bundle: Bundle; index: number; save: Save; edit(): void; busy: boolean;
}) {
  const s = useContext(MaterialScale);
  const ids = selected(bundle);
  const count = pieceCount(bundle);
  const reason = bundlePauseReason(save, bundle);
  const price = orderPrice(save.schedule, { items: bundle });
  const profit = price - estimateBundleCost(save, bundle);
  const discount = 100 - bundle.pricePercent;
  const shortage = !reason && missingBundleIngredients(save, bundle).length > 0;
  return <Pressable accessibilityRole="button" accessibilityLabel={recipeName(bundle) + ' 묶음 수정 · ' + (reason ?? '판매 중')}
    disabled={busy} onPress={edit} style={({ pressed }) => ({ width: 246*s, height: 268*s, opacity: pressed ? .8 : 1 })}>
    <Box at={[0,0,246,268]} source={art.product_card} />
    <BundlePack bundle={bundle} index={index} />
    <Box at={[8,7,reason ? 77 : 69,22]} source={reason ? art.badge_paused : art.badge_selling} style={center}>
      <Label size={15} color="white">{reason ? '판매 중지' : '판매 중'}</Label>
    </Box>
    {(reason || shortage) && <Box at={[88,7,125,22]} style={middle}>
      <Label size={12} color={red}>{!reason ? '재료 부족' : validBundle(bundle) ? '구성 메뉴 미편성' : '구성 수정 필요'}</Label>
    </Box>}
    <Art source={art.icon_edit} scale={s} box={[214,7,21,21]} />
    {ids.slice(0,2).map((id,i) => {
      const rest = i === 1 && ids.length > 2;
      return <Box key={id} at={[22,139+i*20,202,20]} style={split}>
        <Label size={15}>{rest ? '그 외 메뉴 ' + (ids.length-1) + '종' : recipes[id].name}</Label>
        <Label size={15}>{rest ? count - bundle[ids[0]!]! : bundle[id]}개</Label>
      </Box>;
    })}
    <Box at={[18,182,211,25]} source={art.quantity_strip} style={{ ...row, ...center, gap: 9*s }}>
      <Label size={14}>총 {count}개  ·</Label>
      <View style={[center, { width: 76*s, height: 20*s }]}>
        {discount > 0 ? <Box at={[0,0,76,20]} source={art.badge_discount} />
          : <Box at={[0,0,76,20]} style={{ backgroundColor: '#e3c8a1', borderRadius: 10*s }} />}
        <Label color={discount > 0 ? 'white' : '#604629'} size={14}>{discount > 0 ? discount + '% 할인' : '할인 없음'}</Label>
      </View>
    </Box>
    <Divider x={14} y={212} width={218} />
    <Box at={[21,213,204,23]} style={split}><Label size={15}>묶음 판매가</Label><Label size={18}>{won(price)}</Label></Box>
    <Box at={[21,237,204,25]} style={split}><Label size={15}>세트당 이익</Label><Label size={19} color={profit < 0 ? red : green}>{won(profit)}</Label></Box>
  </Pressable>;
}

export function BundleEditor({ save, close }: { save: Save; close(): void }) {
  const { schedule, busy } = useGame();
  const [assets, error] = useAssets(bundleAssets);
  const [index, setIndex] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const bundles = getBundles(save.schedule);
  const original = index === null ? undefined : bundles[index];
  const leave = () => {
    setFailed(false);
    if (index === null) close();
    else setIndex(null);
  };
  const commit = async (draft?: Bundle) => {
    const next = bundles.slice();
    if (index === null) return;
    if (draft) next[index] = draft;
    else next.splice(index, 1);
    if (await schedule({ ...save.schedule, bundles: next, bundle: undefined, mixedDiscount: 0 })) leave();
    else setFailed(true);
  };
  if (!assets && !error) return null;
  return <SalesWindow save={save} close={leave} busy={busy} title={index === null ? '묶음 판매 관리' : original ? '묶음 수정' : '묶음 만들기'}>
    {s => index !== null ? <Composition {...{ save, index, original, busy, failed, commit, leave }} /> : <>
      <Art source={a.list_panel} box={[38,52,768,333]} scale={s} caps={[1467,999,60,20]} overlap={.4} />
      <Box at={[45,58,755,40]} style={{ backgroundColor: '#ffca86', borderTopLeftRadius: 12*s, borderTopRightRadius: 12*s }} />
      <Art source={art.icon_registered} box={[65,56,40,40]} scale={s} />
      <Box at={[115,58,500,40]} style={middle}>
        <Label size={21}>등록된 묶음 {bundles.length}{bundles.length <= displaySlots ? '/' + displaySlots : '개'}</Label>
      </Box>
      <Control at={[636,60,157,36]} source={a.button_order} label="묶음 추가" disabled={busy} onPress={() => setIndex(bundles.length)}>
        <Label size={19} color={pale}>＋ 묶음 추가</Label>
      </Control>
      {!bundles.length ? <>
        <Art source={art.icon_box} box={[369,166,106,100]} scale={s} />
        <Box at={[120,271,604,32]} style={center}><Label size={17}>{save.schedule.mixedDiscount ? '이전 조합 할인 적용 중' : '아직 등록한 묶음이 없어요.'}</Label></Box>
      </> : <MaterialList at={[46,102,752,273]}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4*s, rowGap: 6*s, paddingLeft: 4*s, paddingTop: 4*s }}>
          {bundles.map((bundle,i) => <BundleCard key={bundleKey(bundle)} bundle={bundle} index={i} save={save} busy={busy} edit={() => setIndex(i)} />)}
        </View>
      </MaterialList>}
    </>}
  </SalesWindow>;
}

function Adjust({ label, minus, plus, down, up, change }: {
  label: string; minus: Rect; plus: Rect; down: boolean; up: boolean; change(step: number): void;
}) {
  return <>
    <Control label={label + ' 감소'} at={minus} source={down ? a.quantity_minus : a.quantity_minus_disabled}
      disabled={!down} onPress={() => change(-1)} />
    <Control label={label + ' 증가'} at={plus} source={up ? a.quantity_plus : a.quantity_plus_disabled}
      disabled={!up} onPress={() => change(1)} />
  </>;
}

function Composition({ save, index, original, busy, failed, commit, leave }: {
  save: Save; index: number; original?: Bundle; busy: boolean; failed: boolean; commit(bundle?: Bundle): void; leave(): void;
}) {
  const s = useContext(MaterialScale);
  const { active } = recipeState(save);
  const prices = getUnitPrices(save.schedule);
  const [items, setItems] = useState<Bundle>(() => original ?? {
    beans: 0, cream: 0, [active[0] ?? 'beans']: 2, ...(active[1] ? { [active[1]]: 1 } : {}),
    pricePercent: 100 - rules.defaultRegisteredDiscount,
  });
  const [percent, setPercent] = useState(String(100 - items.pricePercent));
  const [info, setInfo] = useState(false);
  const discount = Number(percent);
  const draft = { ...items, pricePercent: 100 - discount };
  const ids = selected(draft);
  const flavors = [...active, ...ids.filter(id => !active.includes(id))];
  const count = pieceCount(draft);
  const countOK = count >= rules.minPieces && count <= rules.maxPieces;
  const bundles = getBundles(save.schedule);
  const key = bundleKey(draft);
  const duplicate = bundles.some((b,i) => i !== index && bundleKey(b) === key);
  // Count a matching offer once, at the draft discount, even when saving is blocked.
  const previewBundles = bundles.filter((b,i) => i !== index && bundleKey(b) !== key);
  previewBundles.push(draft);
  const valid = !!percent && validBundle(draft);
  const disabled = busy || !valid || duplicate;
  const subtotal = Math.round(orderSubtotal(save.schedule, draft));
  const price = orderPrice({ ...save.schedule, bundles: [draft] }, { items: draft });
  const cost = estimateBundleCost(save, draft);
  const profit = price - cost;
  const amounts = [['단품 합계', subtotal], ['할인 금액', price - subtotal], ['묶음 판매가', price], ['재료 원가', cost]] as const;
  const choice = valid ? bundleChoicePreview(save, previewBundles, draft).find(c => c.id === 'resident') : undefined;
  const missing = missingBundleIngredients(save, draft);
  const eligible = valid && !bundlePauseReason(save, draft) && save.day < totalOperatingDays && canPromoteBundle(draft, subtotal, price);
  const warning = failed ? '저장 실패 · 다시 시도해 주세요' : duplicate ? '같은 구성이 이미 등록돼 있어요'
    : !percent || discount > rules.maxRegisteredDiscount ? '할인율을 ' + rules.minRegisteredDiscount + '~' + rules.maxRegisteredDiscount + '%로 입력해 주세요'
    : active.length < 2 && !original ? '판매 메뉴를 먼저 2종 이상 편성해 주세요'
    : !countOK || ids.length < 2 ? '왼쪽의 두 가지 조건을 충족해 주세요'
    : bundlePauseReason(save, draft) ?? (missing.length ? '재료 부족 · ' + missing.join(', ') : '');
  const action = original ? '변경사항 저장' : '묶음 추가하기';
  const summary = ids.map(id => (recipes[id].product === 'fish' ? recipes[id].short : recipes[id].name) + ' ' + draft[id] + '개');
  return <>
    <Art source={a.list_panel} box={[38,52,438,333]} scale={s} caps={[1467,999,60,20]} overlap={.4} />
    <Box at={[44,58,426,40]} style={{ backgroundColor: '#ffca86', borderTopLeftRadius: 11*s, borderTopRightRadius: 11*s }} />
    <Art source={art.icon_box} box={[54,57,46,40]} scale={s} />
    <Box at={[109,58,230,40]} style={middle}><Label size={21}>상품 구성</Label></Box>
    <Control at={[349,63,116,31]} source={a.button_secondary} label="구성 초기화" disabled={busy}
      onPress={() => { setItems({ beans: 0, cream: 0, pricePercent: 100 - rules.defaultRegisteredDiscount }); setPercent(String(rules.defaultRegisteredDiscount)); }}>
      <Picture source={priceArt.icon_reset} w={19} /><Label size={14}>구성 초기화</Label>
    </Control>
    <MaterialList at={[48,99,409,236]} bar={8}>
      {flavors.map((id,i) => {
        const value = draft[id] ?? 0;
        const enabled = active.includes(id);
        const name = recipes[id].name;
        return <View key={id} style={{ height: 59*s }}>
          {i > 0 && <Divider x={0} y={0} width={405} />}
          <Art source={dishes[id]} box={[8,3,85,53]} scale={s} />
          <Box at={[102,9,122,22]} style={middle}><Label size={17}>{name}</Label></Box>
          <Box at={[102,32,122,20]} style={middle}><Label size={14} color={enabled ? undefined : red}>{enabled ? '개당 ' + won(Math.round(prices[id])) : '판매 메뉴 미편성'}</Label></Box>
          <Adjust label={name} minus={[228,15,37,32]} plus={[355,15,37,32]} down={!busy && value > 0} up={!busy && enabled && count < rules.maxPieces}
            change={step => setItems({ ...items, [id]: value + step })} />
          <Box at={[271,15,79,32]} source={a.quantity_field} style={center}><Label size={18}>{value}개</Label></Box>
        </View>;
      })}
    </MaterialList>
    <Box at={[46,338,417,34]} style={{ ...row, backgroundColor: '#ffe3b5', borderWidth: s, borderColor: '#ed9b4e', borderRadius: 12*s }}>
      <View style={[row,center,{ width: 187*s, gap: 4*s }]}>
        <Picture source={countOK ? art.check_pass : art.check_pending} w={22} />
        <Label size={15}>총 {count}개 / {rules.minPieces}~{rules.maxPieces}개</Label>
      </View>
      <View style={{ height: 17*s, width: s, backgroundColor: '#e59343' }} />
      <View style={[row,center,{ flex: 1, gap: 4*s }]}>
        <Picture source={ids.length >= 2 ? art.check_pass : art.check_pending} w={22} />
        <Label size={15}>서로 다른 메뉴 2종 이상</Label>
      </View>
    </Box>
    <Art source={a.summary_panel} box={[478,52,329,333]} scale={s} caps={[831,1002,60,20]} overlap={.4} />
    <BundlePack bundle={draft} index={index} preview />
    <Box at={[629,63,114,23]} source={art.preview_label} style={center}><Label size={15}>묶음 미리보기</Label></Box>
    <Box at={[628,87,166,23]} style={middle}><Label size={14}>{ids.length > 2 ? summary[0] + ' 외 ' + (ids.length-1) + '종' : summary.join(' · ') || '메뉴를 담아 주세요'}</Label></Box>
    <Divider x={628} y={111} width={166} />
    <Box at={[629,118,45,27]} style={middle}><Label size={14}>할인율</Label></Box>
    <Adjust label="묶음 할인율" minus={[676,118,29,27]} plus={[765,118,29,27]} down={!busy && discount > rules.minRegisteredDiscount}
      up={!busy && discount < rules.maxRegisteredDiscount}
      change={step => setPercent(String(Math.max(rules.minRegisteredDiscount, Math.min(rules.maxRegisteredDiscount, discount + step*rules.discountStep))))} />
    <Box at={[709,118,51,27]} source={a.quantity_field} style={{ ...row, ...center }}>
      <TextInput accessibilityLabel="묶음 할인율 입력" editable={!busy} selectTextOnFocus keyboardType="number-pad" maxLength={2}
        value={percent} onChangeText={v => setPercent(v.replace(/\D/g,''))}
        style={{ position: 'relative', zIndex: 1, width: 23*s, height: 26*s, padding: 0, textAlign: 'right', color: '#421e10', fontFamily: 'MarketBold', fontSize: 15*s }} />
      <Label size={15}>%</Label>
    </Box>
    {amounts.map(([name,value],i) => <Box key={name} at={[502,154+19*i,281,19]} style={split}>
      <Divider x={0} y={0} width={281} />
      <Label size={14}>{name}</Label><Label size={14}>{won(value)}</Label>
    </Box>)}
    <Box at={[486,234,314,36]} source={priceArt.profit_panel} />
    <Art source={priceArt.icon_coin_pouch} box={[500,235,40,33]} scale={s} />
    <Box at={[552,236,235,32]} style={split}><Label size={17}>세트당 이익</Label><Label size={24} color={profit < 0 ? red : green}>{won(profit)}</Label></Box>
    <Box at={[502,272,282,22]} style={split}>
      <Label size={14}>묶음 구매 확률</Label>
      {choice ? <View style={row}><Label size={15}>{pct(choice.base)} → </Label><Label size={17} color={green}>{pct(choice.current)}</Label></View> : <Label>—</Label>}
    </Box>
    <Divider x={502} y={294} width={282} />
    <Pressable accessibilityRole="button" accessibilityLabel="묶음 산정 상세" onPress={() => setInfo(!info)}
      style={[rect([490,295,305,26],s),row,center,{gap: 4*s}]}>
      <Picture source={art.icon_info} w={18} />
      <Label size={12} color={warning ? red : undefined}>{warning || (eligible ? '입소문으로 내일 손님이 늘 수 있어요' : '할인과 입소문 효과 알아보기')}</Label>
    </Pressable>
    {info && <Pressable accessibilityRole="button" accessibilityLabel="산정 상세 닫기" onPress={() => setInfo(false)}
      style={[rect([485,59,315,234],s),{ backgroundColor: '#fff0d6', borderRadius: 12*s, padding: 13*s, justifyContent: 'space-evenly' }]}>
      <Label size={17}>묶음 산정 상세</Label>
      <Label numberOfLines={3}>세트당 이익은 묶음 판매가에서 보유 재료의 구입 원가와 부족분의 현재 시세를 뺀 금액이에요.</Label>
      <Label numberOfLines={2}>{choice ? choice.pieces + '개 구매 예정 주민의 할인 전후 선택 확률이에요.' : '유효한 묶음을 구성하면 구매 확률을 볼 수 있어요.'}</Label>
      <Label numberOfLines={3}>기준가보다 저렴한 실제 할인 판매 실적에 따라 내일 신규 손님 수요가 최대 {rules.wordOfMouth.cap*100}% 늘 수 있어요.</Label>
      <Label color={green} style={{ textAlign: 'center' }}>눌러서 닫기</Label>
    </Pressable>}
    <Control at={[486,327,104,45]} source={a.button_secondary} label={original ? '삭제' : '취소'} disabled={busy}
      onPress={original ? () => commit() : leave}><Label size={19} color={original ? red : undefined}>{original ? '삭제' : '취소'}</Label></Control>
    <Control at={[595,324,205,48]} source={disabled ? a.button_order_disabled : a.button_order} label={action} disabled={disabled}
      onPress={() => commit(draft)}><Label size={23} color={pale}>{action}</Label></Control>
  </>;
}
