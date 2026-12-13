import { useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, colors, Heading, Note, Row, Split, time, won } from '../src/components/ui';
import { balance, defaultStats, products, statKeys, statLabels, type Stat } from '../src/config/balance';
import { hours, randomStats, remaining, validCharacter } from '../src/engine/character';
import { useGame } from '../src/stores/game';

const effects = {
  looks: '손님 유입', capital: '초기 자금', location: '유동 인구', luck: '방문 간격',
  personality: '만족도와 대기 시간', cooking: '조리 속도와 품질', diligence: '영업 가능 시간',
};

export default function Create() {
  const router = useRouter();
  const [owner, setOwner] = useState('');
  const [shop, setShop] = useState('');
  const [stats, setStats] = useState(defaultStats);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState(false);
  const { create, busy, error } = useGame();
  const left = remaining(stats);
  const { min, max, nameLimit } = balance.character;
  const available = hours(stats.diligence);
  const character = { owner, shop, stats };
  function adjust(key: Stat, direction: number) {
    setStats(current => {
      const next = current[key] + direction;
      return next < min || next > max || (direction > 0 && remaining(current) < direction)
        ? current : { ...current, [key]: next };
    });
  }
  async function finish() {
    if (selected && await create(character)) router.dismissTo('/game');
  }

  return <Split left={<>
    <Row><Button secondary onPress={() => selecting ? setSelecting(false) : router.dismissTo('/')}>뒤로</Button>
      <Heading>{selecting ? '주력 상품 선택' : '새 가게 만들기'}</Heading></Row>
    {!selecting && <>
      <TextInput accessibilityLabel="사장님 이름" style={local.input} placeholder="사장님 이름" placeholderTextColor={colors.muted}
        value={owner} onChangeText={setOwner} maxLength={nameLimit} />
      <TextInput accessibilityLabel="가게 이름" style={local.input} placeholder="가게 이름" placeholderTextColor={colors.muted}
        value={shop} onChangeText={setShop} maxLength={nameLimit} />
      <Note>남은 포인트 {left} / {balance.character.points}</Note>
      <Note>초기 자본금 {won(balance.finance.baseCash + (stats.capital - 1) * balance.finance.capitalStep)} · {time(available.open * 60)}–{time(available.close * 60)}</Note>
      <Row>
        <Button secondary onPress={() => setStats(defaultStats)}>능력치 초기화</Button>
        <Button secondary onPress={() => setStats(randomStats())}>랜덤 배분</Button>
      </Row>
      <Button disabled={!validCharacter(character)} onPress={() => setSelecting(true)}>상품 선택</Button>
    </>}
  </>}>
    {selecting ? <>
      {products.map((product, index) =>
        <Button key={product} disabled={index !== 0 || busy} secondary={index !== 0 || !selected}
          onPress={() => setSelected(true)}>{product}{index > 0 ? ' · 개발 예정' : selected ? ' · 선택됨' : ''}</Button>)}
      <Button disabled={!selected || busy} onPress={() => void finish()}>가게 개설</Button>
      {error && <Note error>{error}</Note>}
    </> : <>
      {statKeys.map(key => <View key={key} style={local.stat}>
        <View style={{ flex: 1 }}><Text style={local.name}>{statLabels[key]}</Text><Note>{effects[key]}</Note></View>
        <Button compact secondary disabled={stats[key] <= min} label={statLabels[key] + ' 감소'} onPress={() => adjust(key, -1)}>−</Button>
        <Text style={local.value}>{stats[key]}</Text>
        <Button compact secondary disabled={stats[key] >= max || left <= 0} label={statLabels[key] + ' 증가'} onPress={() => adjust(key, 1)}>+</Button>
      </View>)}
    </>}
  </Split>;
}

const local = StyleSheet.create({
  input: { color: colors.cream, backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1,
    borderRadius: 6, minHeight: 48, paddingHorizontal: 12, fontSize: 16 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 7, borderBottomWidth: 1, borderColor: colors.line },
  name: { color: colors.cream, fontWeight: '800', fontSize: 16 },
  value: { color: colors.gold, width: 24, textAlign: 'center', fontWeight: '900', fontSize: 17 },
});
