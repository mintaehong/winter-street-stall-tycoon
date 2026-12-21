import { offer } from '../engine/items';
import { useCheckout } from './Rewards';
import { landscapeArt } from '../components/landscapeArt';
import { MenuRibbon } from '../components/MenuRibbon';
import { SafeAreaView } from 'react-native-safe-area-context';
import { forecastShift } from '../engine/game';
import { recentBusiness } from '../engine/report';
import { fameEnabled, stages } from '../config/fame';
import { stageAt, influx } from '../engine/fame';
import { Image, Modal, ScrollView, View } from 'react-native';
import { useState } from 'react';
import { Button, Heading, Note, won } from '../components/ui';
import { baseStorageKg, stallAt } from '../config/stalls';
import { equipmentTypes, grill, slotLayout, usedSpace } from '../config/equipment';
import { equipmentQuote, dailyExpenses, expansionPreview } from '../engine/economy';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';

export function StallManager({ save, close }: { save: Save; close: () => void }) {
  const { buy, prompt } = useCheckout(save);
  const { busy, error } = useGame();
  const [approval, setApproval] = useState<Save>();
  const [message, setMessage] = useState('');
  const [quote, setQuote] = useState<ReturnType<typeof equipmentQuote>>();
  const slots = slotLayout(save.equipment).length;
  const remaining = save.cash - grill.price;
  const current = stallAt(save.stallLevel);
  const free = current.maxCookingEquipment - usedSpace(save.equipment);
  const [planned, setPlanned] = useState(0);
  const preview = expansionPreview(save, planned);
  const next = preview?.next;
  const expansionAd = next && offer(save, 'expansion', next.cost);
  const equipmentAd = offer(save, 'equipment', grill.price);
  const now = dailyExpenses(save);
  const after = preview?.expenses;
  const cash = preview?.afterExpansion ?? save.cash;
  const recent = preview?.recent ?? recentBusiness(save);
  const upcoming = stages.find(s => s.min > save.fame.score);
  const metric = (value: number | undefined, unit: string) => value === undefined ? '기록 없음' : value.toFixed(1) + unit;
  const reviewing = approval === save && !quote && preview && next && after;
  const cancel = () => { setApproval(undefined); setPlanned(0); };
  const purchases = save.equipment.filter(item => item.transaction);
  return <Modal transparent supportedOrientations={['landscape-left', 'landscape-right']}
    onRequestClose={() => { if (!busy) reviewing ? cancel() : close(); }}>
    <SafeAreaView style={{ flex: 1, backgroundColor: '#140e18bd', justifyContent: 'center' }}>
      <View style={{ width: '96%', maxWidth: 850, height: '94%', alignSelf: 'center', borderRadius: 16,
        backgroundColor: '#262135', borderColor: '#a76337', borderWidth: 2, padding: 12, gap: 8 }}>
        <View style={{ alignItems: 'center', justifyContent: 'center', minHeight: 44 }}>
          <MenuRibbon title={reviewing ? '가게 확장' : '가게 관리'} height={42}>
            <Image source={landscapeArt.prep_icon_stall} style={{ width: 24, height: 24 }} resizeMode="contain" />
          </MenuRibbon>
          <View style={{ position: 'absolute', right: 0 }}>
            {reviewing ? <Note>확장비 {won(next.cost)}</Note>
              : <Button compact secondary disabled={busy} onPress={close}>닫기</Button>}
          </View>
        </View>
        {!!error && <Note error>{error}</Note>}
        {reviewing ? <>
          <ScrollView key="review" style={{ flex: 1 }} contentContainerStyle={{ gap: 7 }}>
            <Heading>Lv.{current.level} {current.name} → Lv.{next.level} {next.name}</Heading>
            <Note>설치 {current.maxCookingEquipment} → {next.maxCookingEquipment}대 · 대기 {current.maxQueueSize} → {next.maxQueueSize}명 · 보관 {baseStorageKg * current.storageMultiplier} → {baseStorageKg * next.storageMultiplier}kg</Note>
            <Note>수요 ×{current.influx} → ×{next.influx} · 하루 유지비 {won(now.upkeep)} → {won(after.upkeep)}</Note>
            <Note>보유 {won(save.cash)} → 확장 직후 잔액 {won(cash)}</Note>
            <Note>추가 틀 구매 계획 {preview.count}대 ({won(preview.equipment)}) · 별도 결제</Note>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <Button compact secondary disabled={busy || !preview.count}
                onPress={() => setPlanned(preview.count - 1)}>계획 −1대</Button>
              <Button compact secondary disabled={busy || preview.count >= preview.available}
                onPress={() => setPlanned(preview.count + 1)}>계획 +1대</Button>
            </View>
            <Note>장비 구매 포함 예상 잔액 {won(preview.balanceAfter)}</Note>
            {after.employeeWages > 0 && <Note>직원 급여 {won(after.employeeWages)} 포함 · 추가 고용 없음</Note>}
            <Note>권장 운영 예비금 {won(preview.reserve)} · 하루 필수 지출 {won(after.total)}</Note>
            <Note>{recent.spending === undefined ? '발주 기록 없음 · 필수 지출 7일분만 반영한 임시 예비금'
              : '필수 지출 7일분 + 최근 하루 평균 발주액 ' + won(Math.round(recent.spending)) + ' × 3일'}</Note>
            <Note>확장 후 축소·환불 불가 · 예비금은 생존을 보장하지 않습니다.</Note>
          </ScrollView>
          <Note error={preview.shortfall > 0}>장비 포함 예상 잔액 기준 · 예비금 대비 {preview.shortfall > 0
            ? won(preview.shortfall) + ' 부족' : won(preview.surplus) + ' 여유'}</Note>
          <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end' }}>
            <Button secondary disabled={busy} onPress={cancel}>확장 보류</Button>
            <Button disabled={busy || (cash < 0 && expansionAd === undefined)} onPress={async () => {
              if (useGame.getState().save !== save) return;
              if (await buy({ target: 'expansion', from: current.level, to: next.level })) {
                setApproval(undefined);
                setPlanned(0);
                setMessage('Lv.' + next.level + ' ' + next.name + ' 확장 완료');
              }
            }}>{expansionAd !== undefined ? '광고 할인 · ' + won(expansionAd) + ' 확장 검토' : won(next.cost) + ' 결제하고 Lv.' + next.level + ' 확장 확정'}</Button>
          </View>
        </> : <ScrollView key="management" style={{ flex: 1 }} contentContainerStyle={{ gap: 8 }}>
          {!!message && <Note>{message}</Note>}
          <Heading>Lv.{current.level} {current.name}</Heading>
          {next ? <Button disabled={busy} onPress={() => {
            setMessage(''); setQuote(undefined); setApproval(save);
          }}>확장 검토</Button> : <Note>최대 규모에 도달했습니다.</Note>}
          {cash < 0 && <Note error>확장비 {won(-cash)} 부족</Note>}
          <Note>보유 자금 {won(save.cash)} · 하루 필수 지출 {won(now.total)}</Note>
          <Note>생활비 {won(now.living)} · 유지비 {won(now.upkeep)}</Note>
          <Note>조리기구 {save.equipment.length}/{current.maxCookingEquipment}대 · 빈 공간 {free}곳 · 제조 {slots}칸</Note>
          <Note>대기 {current.maxQueueSize}명 · 공용 보관 {baseStorageKg * current.storageMultiplier}kg</Note>
          {save.equipment.map(item => <Note key={item.id}>{item.position}번 · {equipmentTypes[item.type].name} · {equipmentTypes[item.type].slots}칸</Note>)}
          {free >= grill.space ? <>
            <Note>빈 공간 {equipmentQuote(save).position}번 · {grill.name} {won(grill.price)}</Note>
            <Note>구매 후 {won(remaining)} · 총 {slots + grill.slots}칸 · 추가 유지비 없음</Note>
            {remaining < now.total && <Note>{remaining < 0 ? '구매 자금 부족' : '주의 · 남는 자금이 오늘 필수 지출보다 적습니다.'}</Note>}
            {quote && approval === save ? <>
              <Button disabled={busy} onPress={async () => {
                if (useGame.getState().save !== save) return;
                if (await buy({ target: 'equipment', quote })) {
                  setMessage(quote.position + '번 붕어빵 틀 설치 완료');
                  setQuote(undefined);
                  setApproval(undefined);
                }
              }}>{equipmentAd !== undefined ? '광고 할인 · ' + won(equipmentAd) + ' 설치 검토' : won(grill.price) + ' 결제하고 ' + quote.position + '번에 설치'}</Button>
              <Button secondary disabled={busy} onPress={() => { setApproval(undefined); setQuote(undefined); }}>취소</Button>
            </> : <Button disabled={busy || (remaining < 0 && equipmentAd === undefined)} onPress={() => {
              setMessage(''); setApproval(save); setQuote(equipmentQuote(save));
            }}>붕어빵 틀 구매 검토</Button>}
          </> : <Note>{next ? '추가 설치하려면 가게를 확장하세요.' : '모든 설치 공간을 사용 중입니다.'}</Note>}
          {fameEnabled && <>
            <Heading>유명세 {save.fame.score} · {stageAt(save.fame.score).name}</Heading>
            <Note>최고 유명세 {save.fame.peak} · {upcoming ? '다음 단계 ' + upcoming.name + '까지 ' + (upcoming.min - save.fame.score) + '점' : '최고 단계'}</Note>
          </>}
          <Note>오늘 예상 방문 {forecastShift(save).visitors}명 · 수요 ×{Number(influx(save).multiplier.toFixed(3))}</Note>
          <Heading>최근 7일 경영 실적</Heading>
          <Note>{recent.days ? recent.days + '일 평균 순이익 ' + (recent.profit === undefined ? '기록 없음' : won(Math.round(recent.profit))) +
            ' · 평균 발주 ' + (recent.spending === undefined ? '기록 없음' : won(Math.round(recent.spending))) : '완료한 영업 없음'}</Note>
          <Note>평균 방문 {metric(recent.visits, '명')} · 평균 판매 {metric(recent.sold, '개')} · 주문 완료율 {metric(recent.completion, '%')}</Note>
          <Heading>확장 및 장비 투자 이력</Heading>
          {!save.expansions.length && !purchases.length && <Note>투자 이력 없음</Note>}
          {save.expansions.map(e => <Note key={e.id}>{e.day}일차 · Lv.{e.from} → Lv.{e.to} 확장 · {won(e.cost)}</Note>)}
          {purchases.map(e => <Note key={e.id}>{e.day}일차 · {e.position}번 {equipmentTypes[e.type].name} 설치 · {won(e.price)}</Note>)}
        </ScrollView>}
      </View>
    </SafeAreaView>
    {prompt}
  </Modal>;
}
