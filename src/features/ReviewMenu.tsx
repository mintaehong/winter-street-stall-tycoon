import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Button, Note } from '../components/ui';
import { stallAt, type StallLevel } from '../config/stalls';
import { useGame } from '../stores/game';

const labels = ['일차', '자금', '규모', '기구 수', '유명세', '입장 시도'];
export function ReviewMenu({ close }: { close: () => void }) {
  const { review, busy, testing } = useGame();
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
  </View>;
}
