import { View } from 'react-native';
import { useState } from 'react';
import { Button, Note, won } from '../components/ui';
import { baseStorageKg, stallAt, stalls } from '../config/stalls';
import { equipmentTypes, grill, slotLayout, usedSpace } from '../config/equipment';
import { equipmentQuote, dailyExpenses } from '../engine/economy';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';

export function StallManager({ save }: { save: Save }) {
  const { purchaseEquipment, expand, busy, error } = useGame();
  const [open, setOpen] = useState(false);
  const [approval, setApproval] = useState<Save>();
  const [message, setMessage] = useState('');
  const [quote, setQuote] = useState<ReturnType<typeof equipmentQuote>>();
  const slots = slotLayout(save.equipment).length;
  const remaining = save.cash - grill.price;
  const current = stallAt(save.stallLevel);
  const free = current.maxCookingEquipment - usedSpace(save.equipment);
  const next = stalls.at(current.level);
  const now = dailyExpenses(save);
  const after = next && dailyExpenses({ ...save, stallLevel: next.level });
  const cash = save.cash - (next?.cost ?? 0);
  return <>
    <Button secondary disabled={busy} onPress={() => { setOpen(!open); setQuote(undefined); setApproval(undefined); }}>
      가게 관리 · Lv.{current.level} {current.name} {open ? '닫기' : '열기'}
    </Button>
    {open && <>
      <View style={{ flexDirection: 'row', gap: 14 }}>
      <View style={{ flex: 1, gap: 6 }}>
      {!!message && <Note>{message}</Note>}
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
            if (await purchaseEquipment(quote)) {
              setMessage(quote.position + '번 붕어빵 틀 설치 완료');
              setQuote(undefined);
              setApproval(undefined);
            }
          }}>{won(grill.price)} 결제하고 {quote.position}번에 설치</Button>
          <Button secondary disabled={busy} onPress={() => { setApproval(undefined); setQuote(undefined); }}>취소</Button>
        </> : <Button disabled={busy || remaining < 0} onPress={() => {
          setMessage(''); setApproval(save); setQuote(equipmentQuote(save));
        }}>붕어빵 틀 구매 검토</Button>}
      </> : <Note>{next ? '추가 설치하려면 가게를 확장하세요.' : '모든 설치 공간을 사용 중입니다.'}</Note>}
      {!!error && <Note>{error}</Note>}
      </View>
      <View style={{ flex: 1, gap: 6 }}>
      {next && after ? <>
        <Note>Lv.{next.level} {next.name} · 확장비 {won(next.cost)}</Note>
        <Note>확장 후 잔액 {won(cash)} · 하루 필수 지출 {won(after.total)}</Note>
        <Note>오늘부터 유지비 {won(after.upkeep)} (+{won(after.upkeep - now.upkeep)})</Note>
        <Note>{cash < 0 ? '자금 부족 · ' + won(-cash) + ' 더 필요' :
          '잔액으로 하루 필수 지출 약 ' + (cash / after.total).toFixed(1) + '일분을 감당할 수 있습니다.'}</Note>
        <Note>장비비·재료비·미래 매출 제외. 확장 후 축소와 환불은 불가능합니다.</Note>
        <Note>확장 시 설치 공간이 늘어납니다. 장비는 별도 구매하며 방문 확률은 그대로입니다.</Note>
        <Note>조리기구 +{next.maxCookingEquipment - current.maxCookingEquipment}대 · 대기 +{next.maxQueueSize - current.maxQueueSize}명 · 보관 +{baseStorageKg * (next.storageMultiplier - current.storageMultiplier)}kg</Note>
        <Note>개발 예정 · 음식 분류 {next.maxFoodTypes}종 · 직원 {next.maxEmployees}명</Note>
        {!quote && approval === save ? <>
          <Button disabled={busy} onPress={async () => {
            if (useGame.getState().save !== save) return;
            if (await expand(current.level, next.level)) {
              setApproval(undefined);
              setMessage('Lv.' + next.level + ' ' + next.name + ' 확장 완료');
            }
          }}>{won(next.cost)} 결제하고 Lv.{next.level} 확장 확정</Button>
          <Button secondary disabled={busy} onPress={() => setApproval(undefined)}>취소</Button>
        </> : <Button disabled={busy || cash < 0} onPress={() => { setMessage(''); setQuote(undefined); setApproval(save); }}>확장 검토</Button>}

      </> : <Note>최대 규모에 도달했습니다.</Note>}
      </View></View>
    </>}
  </>;
}
