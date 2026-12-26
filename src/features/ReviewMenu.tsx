import { forecastShift, shiftDuration } from '../engine/game';
import { influx } from '../engine/fame';
import { durationLabel } from '../engine/calendar';
import { slotLayout } from '../config/equipment';
import { recipes } from '../config/progression';
import { recipeState } from '../engine/progression';
import type { Save } from '../types/game';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Button, Note, won } from '../components/ui';
import { baseStorageKg, stallAt, type StallLevel } from '../config/stalls';
import { useGame } from '../stores/game';

const labels = ['일차', '자금', '규모', '기구 수', '유명세', '입장 시도'];
export function ReviewMenu({ close }: { close: () => void }) {
  const { review, busy, testing, save } = useGame();
  const [fields, change] = useState(['61','3000000','5','6','600','15']);
  const [day,cash,level,count,score,load] = fields.map(Number) as [number,number,StallLevel,number,number,number];
  const stall = stallAt(level);
  const valid = fields.every(s => /^\d+$/.test(s) && Number.isSafeInteger(Number(s))) &&
    day >= 1 && day <= 300 && cash <= 999999999999 && stall && count >= 1 &&
    count <= stall.maxCookingEquipment && score <= 1000 && load <= 100;
  return <View style={{ gap: 8 }}>
    <Note>별도 검수 저장 · 새로 만들면 이전 검수 기록을 덮어씁니다. 앱 재시작 시 실제 회차로 돌아옵니다.</Note>
    <Note>1~300일 · 규모 1~5 · 기구 1~{stall?.maxCookingEquipment ?? '?'} · 유명세 0~1000 · 입장 시도 0~100명 (0은 일반 영업)</Note>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {labels.map((name,i) => <View key={name} style={{ width: '30%' }}>
        <Note>{name}</Note>
        <TextInput accessibilityLabel={name} keyboardType="number-pad" value={fields[i]}
          style={{ padding: 8, minHeight: 44, backgroundColor: '#fff2dd', color: '#241723', borderRadius: 6 }}
          onChangeText={v => change(old => old.map((s,j) => i===j ? v : s))} />
      </View>)}
    </View>
    <Button disabled={busy || !valid} onPress={async () => {
      if (await review({ day,cash,level,count,score,load })) close();
    }}>검수 회차 새로 만들기</Button>
    <Button secondary disabled={busy} onPress={async () => {
      if (await review(testing ? 'exit' : 'resume')) close();
    }}>{testing ? '실제 회차 복귀' : '검수 저장 이어하기'}</Button>
    {save && <ForecastDiagnostics save={save} />}
  </View>;
}

function ForecastDiagnostics({ save }: { save: Save }) {
  const f = forecastShift(save);
  const active = recipeState(save).active;
  const demand = active.reduce((total, id) => total + (f.demandByFlavor[id] ?? 0), 0);
  const slots = slotLayout(save.equipment).length;
  const limits = stallAt(save.stallLevel);
  const growth = influx(save);
  return <View style={{ gap: 4 }}>
    <Note>현재 회차 예상 영업 · 수요 / 판매</Note>
    {active.map(id => <Note key={id}>{(recipes[id].product === "fish" ? recipes[id].short : recipes[id].name)} · {f.demandByFlavor[id] ?? 0} / {f.soldByFlavor[id] ?? 0}개</Note>)}
    <Note>묶음 {Math.round(f.bundleChance * 100)}% · 개별 {Math.round(f.individualChance * 100)}% · 예상 할인 {won(f.discount)}</Note>
    <Note>영업 {durationLabel(shiftDuration(save.schedule))} · 기구 {save.equipment.length}대 · 동시 {slots}개 · 필요 {Math.ceil(demand / slots)}회</Note>
    <Note>대기 {limits.maxQueueSize}명 · 보관 {limits.storageMultiplier * baseStorageKg}kg</Note>
    <Note>유명세 {growth.score}점 · 규모 ×{growth.size} · 유명세 ×{growth.fame} · 적용 ×{Number(growth.multiplier.toFixed(3))}</Note>
  </View>;
}
