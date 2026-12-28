import { flowerGrillArt } from '../components/flowerArt';
import { ItemIcon } from '../components/ItemIcon';
import { useState, type ReactNode } from 'react';
import { Image, Modal, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Heading, Note, Row, colors, won } from '../components/ui';
import { Action, Card, Label, Panel, green, muted, red, row } from './RewardPanel';
import { landscapeArt as art } from '../components/landscapeArt';
import { packageImage } from '../components/packageImage';
import { balance, ingredientLabels, type Ingredient } from '../config/balance';
import { equipmentTypes, flowerGrill } from '../config/equipment';
import { discounted, discountRates, items, policy } from '../config/items';
import { canExtend, offer, quotePrice, shortages, type AdResult, type Purchase } from '../engine/items';
import { expansionPreview } from '../engine/economy';
import { useGame } from '../stores/game';
import type { Save, Shift } from '../types/game';

function Dialog({ children, dismiss }: { children: ReactNode; dismiss(): void }) {
  return <Modal transparent supportedOrientations={['landscape-left', 'landscape-right']} onRequestClose={dismiss}>
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0d0917ce', justifyContent: 'center', alignItems: 'center' }}>
      <ScrollView style={{ flexGrow: 0, width: '90%', maxWidth: 510, maxHeight: '95%',
        backgroundColor: colors.panel, borderRadius: 16, borderColor: colors.gold, borderWidth: 1 }}
        contentContainerStyle={{ padding: 18, gap: 12 }}>{children}</ScrollView>
    </SafeAreaView>
  </Modal>;
}

// Test adapter. Only its completion callback can authorize this transaction.
function TestAd({ done }: { done(result: AdResult): void }) {
  return <Dialog dismiss={() => done('declined')}>
    <Heading>테스트 광고</Heading>
    <Note>시청을 완료하면 안내한 거래 또는 지원이 즉시 적용됩니다.</Note>
    <Row>
      <Button onPress={() => done('completed')}>시청 완료</Button>
      <Button secondary onPress={() => done('failed')}>시청 실패</Button>
      <Button secondary onPress={() => done('declined')}>그만두기</Button>
    </Row>
  </Dialog>;
}

type Pending = { expected: Save; order: Purchase; price: number; cost?: number; watching?: boolean; resolve(value: boolean): void };
export function useCheckout(save: Save) {
  const [pending, set] = useState<Pending>();
  const [failed, setFailed] = useState(false);
  const checkout = useGame(state => state.checkout);
  const buy = (order: Purchase) => {
    const price = quotePrice(save, order);
    const cost = order.target === 'expansion' ? discounted(price, 'expansion') : offer(save, order.target, price);
    if (cost === undefined && order.target !== 'equipment') return checkout(save, order, 'normal');
    return new Promise<boolean>(resolve => set({ expected: save, order, price, cost, resolve }));
  };
  const finish = async (result: AdResult | 'normal') => {
    if (!pending) return;
    set(undefined);
    if (result === 'failed') setFailed(true);
    pending.resolve(await checkout(pending.expected, pending.order, result));
  };
  const cost = pending?.cost;
  const expansion = pending?.order.target === 'expansion' ? pending.order : undefined;
  const flower = pending?.order.target === 'equipment' && pending.order.quote.type === flowerGrill.type;
  const stallPurchase = !!expansion || pending?.order.target === 'equipment';
  const preview = expansion && pending && expansionPreview(pending.expected);
  const balanceAfter = pending ? pending.expected.cash - (cost ?? pending.price) : 0;
  const normalBalance = pending ? pending.expected.cash - pending.price : 0;
  const discountedShortfall = preview && balanceAfter >= 0 ? Math.max(0, preview.reserve - balanceAfter) : 0;
  const normalShortfall = preview && normalBalance >= 0 ? Math.max(0, preview.reserve - normalBalance) : 0;
  const warning = discountedShortfall ? '운영 예비금 ' + won(discountedShortfall) + ' 부족'
    : normalShortfall ? '정상가 확장 시 운영 예비금 ' + won(normalShortfall) + ' 부족' : undefined;
  const prompt = failed ? <Dialog dismiss={() => setFailed(false)}>
    <Heading>광고 시청 실패</Heading>
    <Note>결제되지 않았습니다. 다시 구매할 때 할인 여부를 선택할 수 있어요.</Note>
    <Button onPress={() => setFailed(false)}>확인</Button>
  </Dialog> : !pending ? null : pending.watching ? <TestAd done={finish} /> :
    <Panel title={expansion ? '가게 확장' : pending.order.target === 'equipment' ? equipmentTypes[pending.order.quote.type].name + ' 구매' : '특별 할인 기회!'}
      width={546} height={expansion ? 408 : cost === undefined ? 268 : 352} dismiss={() => void finish('declined')}>
      {s => <View style={{ marginTop: 9*s }}>
        {expansion && <View style={{ height: 24*s, alignItems: 'center' }}>
          <Label size={18}>Lv.{expansion.from} → Lv.{expansion.to}</Label>
        </View>}
        {cost === undefined ? <Card height={96}>
          {flower && <Image source={flowerGrillArt} resizeMode="contain" style={{ width: 120*s, height: 80*s }} />}
          <View style={{ flex: 1 }}><Label size={18}>정상 가격</Label></View>
          <Label size={30}>{won(pending.price)}</Label>
        </Card> : <Card height={132}>
          <View style={{ width: 165*s, alignItems: 'center', borderRightWidth: 1, borderColor: '#c9a06d' }}>
            {flower ? <Image source={flowerGrillArt} resizeMode="contain" style={{ width: 100*s, height: 55*s }} />
              : stallPurchase && <Label size={16} color={muted}>광고 시청 완료 시</Label>}
            <Label size={stallPurchase ? 42 : 50} color={red}>{discountRates[pending.order.target]}%</Label>
            <Label size={17} color={red}>{stallPurchase ? '할인 적용' : '할인'}</Label>
          </View>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Label strike color={muted} size={18}>정상 가격 {won(pending.price)}</Label>
            <Label size={15}>{stallPurchase ? '광고 시청 후 가격' : '할인 가격'}</Label>
            <Label size={37} color={red}>{won(cost)}</Label>
          </View>
        </Card>}
        <View style={[row, { height: 42*s, paddingHorizontal: 10*s, gap: 5*s }]}>
          <Image source={art.prep_icon_cash} style={{ width: 26*s, height: 26*s }} />
          {cost !== undefined && <View style={{ flex: 1 }}><Label color={green} size={18}>{won(pending.price - cost)} 절약</Label></View>}
          <View style={{ flex: 1.25, alignItems: 'flex-end' }}>
            <Label size={18}>
              {expansion ? '확장' : '구매'} 후 잔액 {won(balanceAfter)}
            </Label>
          </View>
        </View>
        {expansion && <View style={[row, { height: 24*s, gap: 5*s, paddingHorizontal: 10*s }]}>
          {warning && <>
            <Image source={art.prep_icon_warning} resizeMode="contain" style={{ width: 18*s, height: 18*s }} />
            <Label size={14} color={red}>{warning}</Label>
          </>}
        </View>}
        {cost !== undefined && <Action disabled={balanceAfter < 0} onPress={() => set({ ...pending, watching: true })}>
          {expansion ? '광고 보고 확장하기' : '▶ 광고 보고 구매하기'}
        </Action>}
        <View style={[row, { gap: 10*s, marginTop: 8*s }]}>
          <Action secondary height={38} style={{ flex: 1 }} disabled={normalBalance < 0} onPress={() => void finish('normal')}>
            {expansion ? '정상가 확장' : '정상가 구매'}
          </Action>
          <Action secondary height={38} style={{ flex: 1 }} onPress={() => void finish('declined')}>취소</Action>
        </View>
      </View>}
    </Panel>;
  return { buy, prompt };
}

export function CrisisButton({ save, shift, trigger }: {
  save: Save; shift?: Shift; trigger?: (open: () => void, busy: boolean) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [watch, setWatch] = useState<{ id?: Ingredient }>();
  const [failed, setFailed] = useState(false);
  const { crisis, paused, busy, pause, rescue, error } = useGame();
  const [index, select] = useState(0);
  const extend = !shift && canExtend(save);
  const missing: Ingredient[] = shift ? shortages(save, shift) : [];
  const target = missing[index] ?? missing[0];
  if (rescue || (shift && shift.elapsed >= shift.duration) || (!extend && !target)) return null;
  function dismiss() {
    setOpen(false);
    setWatch(undefined);
  }
  function show() {
    if (shift && !paused) pause();
    select(0);
    setOpen(true);
    setFailed(false);
  }
  return <>
    {trigger ? trigger(show, busy) : <Action secondary height={32} size={14} disabled={busy} onPress={show}>
      {shift ? '재료 지원' : '재료 보존'}
    </Action>}
    {watch ? <TestAd done={async result => {
      setWatch(undefined);
      setFailed(result === 'failed');
      if (result === 'completed' && await crisis(watch.id ? 'supply' : 'extension', watch.id, result)) dismiss();
    }} /> : open && <Panel title={shift ? '재료 긴급 지원' : '재료 보존'} width={480} height={shift ? 286 : 277}
      close dismiss={dismiss} shade={shift ? '76' : '73'} error={error || (failed ? '시청에 실패해 지원이 적용되지 않았습니다.' : undefined)}>
      {s => <View style={{ gap: 10*s }}>
        {shift ? <View style={{ alignItems: 'center', height: 22*s }}>
          <Label color={muted} size={15}>영업을 일시 정지했습니다.</Label>
        </View> : <View style={{ height: 5*s }} />}
        <Card height={shift ? 110 : 120}>
          {missing.length > 1 && <Action secondary label="이전 재료" style={{width: 40*s}} onPress={() => select((index+missing.length-1)%missing.length)}>‹</Action>}
          {target ? <Image source={packageImage(target)} resizeMode="contain" style={{ width: 95*s, height: 95*s }} />
            : <ItemIcon id="preserve" size={94*s} />}
          <View style={{ flex: 1, gap: 6*s, alignItems: 'center' }}>
            {target ? <>
              <Label size={23}>{ingredientLabels[target]} {policy.supplyPacks}봉</Label>
              <Label size={18} color={muted}>{balance.fish.purchaseLot * policy.supplyPacks}개 제조 분량</Label>
            </> : <>
              <Label size={19}>오늘 만료되는 재료</Label>
              <Label size={23} color={green}>유통기한 {items.preserve.days}일 연장</Label>
            </>}
          </View>
          {missing.length > 1 && <Action secondary label="다음 재료" style={{width: 40*s}} onPress={() => select((index+1)%missing.length)}>›</Action>}
        </Card>
        <Action height={39} disabled={busy} onPress={() => setWatch({ id: target })}>
          {shift ? '▶ 광고 보고 지원받기' : '▶ 광고 보고 보존하기'}
        </Action>
        <View style={{ alignItems: 'center' }}><Label size={13} color={muted}>{policy.period}영업일당 1회 지원 가능</Label></View>
      </View>}
    </Panel>}
  </>;
}

export function RescueDialog() {
  const { rescue, close, busy, error } = useGame();
  const [watch, setWatch] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!rescue) return null;
  if (watch) return <TestAd done={result => {
    setWatch(false);
    setFailed(result === 'failed');
    if (result === 'completed') void close('waiver');
  }} />;
  const both = rescue.waiver > 0 && rescue.grants > 0;
  return <Panel title="폐업 위기" width={562} height={both ? 366 : 287} dismiss={() => {}} shade="8e"
    error={error || (failed ? '광고 시청 실패 · 유지비가 면제되지 않았습니다.' : undefined)}>
    {s => <View style={{ marginTop: 7*s, gap: 8*s }}>
      <Card height={83}>
        {[
          { name: '보유 자금', amount: rescue.available },
          { name: '필수 지출', amount: rescue.available + rescue.unpaid },
          { name: '부족 금액', amount: rescue.unpaid, color: red },
        ].map(({name, amount, color}, i) => <View key={name} style={{ flex: 1, alignItems: 'center', gap: 4*s,
          borderLeftWidth: i ? 1 : 0, borderColor: '#c9a06d' }}>
          <Label color={color ?? muted}>{name}</Label>
          <Label color={color} size={21}>{won(amount)}</Label>
        </View>)}
      </Card>
      {rescue.waiver > 0 && <Card height={71}>
        <Image source={art.prep_icon_cash} style={{ width: 46*s, height: 46*s }} />
        <View style={{ flex: 1 }}>
          <Label size={18}>가게 유지비 지원</Label>
          <Label size={14} color={muted}>당일 {won(rescue.waiver)} 면제 · 연차당 1회</Label>
        </View>
        <Action size={15} style={{width: 187*s}} disabled={busy} onPress={() => setWatch(true)}>▶ 광고 보고 지원받기</Action>
      </Card>}
      {rescue.grants > 0 && <Card height={71}>
        <ItemIcon id="grant" size={46*s} />
        <View style={{ flex: 1 }}>
          <Label size={18}>긴급 생계 지원금</Label>
          <Label size={14} color={muted}>부족액 전액 지원 · 보유 {rescue.grants}개</Label>
        </View>
        <Action size={15} style={{width: 187*s}} disabled={busy} onPress={() => void close('grant')}>지원금 사용하기</Action>
      </Card>}
      <Action secondary height={35} style={{width: 258*s, alignSelf: 'center'}} disabled={busy} onPress={() => void close('decline')}>지원 없이 폐업</Action>
    </View>}
  </Panel>;
}

