import { useContext, useMemo, useState } from 'react';
import { useAssets } from 'expo-asset';
import { TextInput, View } from 'react-native';
import { Box, Control, Label, MaterialList, MaterialScale, Picture, center, pale, red } from '../components/MaterialLayout';
import { SalesWindow, filters, salesAssets } from '../components/SalesWindow';
import { Art, type Rect } from '../components/ScaledArt';
import { materialArt as a } from '../components/materialArt';
import { priceArt as art } from '../components/priceArt';
import { dishes } from '../components/sellingMenuArt';
import { won } from '../components/ui';
import { balance } from '../config/balance';
import { foods } from '../config/foods';
import { recipes, type RecipeId } from '../config/progression';
import { forecastShift, getUnitPrices } from '../engine/game';
import { recipeState } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';

export const priceAssets = [...salesAssets, ...Object.values(art), a.quantity_field,
  a.quantity_minus, a.quantity_minus_disabled, a.quantity_plus, a.quantity_plus_disabled];
const tabs: Rect[] = [[55,98,107,27], [168,98,103,27], [278,98,99,27], [383,98,102,27]];
const { minUnitPrice: min, maxUnitPrice: max, unitPriceStep: step, unitPrices: bases } = balance.fish;
const validPrice = (value: number) => Number.isInteger(value) && value >= min && value <= max;
const middle = { justifyContent: 'center' } as const;
const pitch = 50.5;

export function PriceEditor({ save, close }: { save: Save; close(): void }) {
  const { schedule, busy } = useGame();
  const [assets, error] = useAssets(priceAssets);
  const [filter, setFilter] = useState<typeof filters[number]>('all');
  const { active } = recipeState(save);
  const current = getUnitPrices(save.schedule);
  const [draft, setDraft] = useState(() => Object.fromEntries(active.map(id => [id, String(Math.round(current[id]))])));
  const [failed, setFailed] = useState(false);
  const visible = active.filter(id => filter === 'all' || recipes[id].product === filter);
  const prices = { ...current, ...Object.fromEntries(active.map(id => [id, Number(draft[id])])) };
  const valid = active.every(id => validPrice(prices[id]));
  const changed = active.some(id => prices[id] !== Math.round(current[id]));
  const disabled = busy || !valid || !changed;
  const before = useMemo(() => forecastShift(save), [save]);
  const next = { ...save.schedule, unitPrices: prices };
  const after = !valid ? null : changed ? forecastShift({ ...save, schedule: next }) : before;
  const apply = async () => {
    if (await schedule(next)) close();
    else setFailed(true);
  };

  if (!assets && !error) return null;
  return <SalesWindow save={save} close={close} busy={busy} title="판매 가격 설정">
    {s => {
      const band = { backgroundColor: '#ffca86', borderTopLeftRadius: 10*s, borderTopRightRadius: 10*s };
      return <>
        <Art source={a.list_panel} box={[38,52,459,333]} scale={s} caps={[1467,999,60,20]} overlap={0.4} />
        <Box at={[44,58,447,34]} style={band} />
        <Art source={art.icon_price_tag} box={[55,58,35,33]} scale={s} />
        <Box at={[96,58,223,34]} style={middle}><Label size={19}>판매 가격표</Label></Box>
        {filters.map((key, i) => {
          const name = key === 'all' ? '전체' : foods[key].name;
          return <Control key={key} at={tabs[i]!} source={key === filter ? a.filter_active : a.filter_idle}
            selected={key === filter} label={name} onPress={() => setFilter(key)}><Label size={15}>{name}</Label></Control>;
        })}
        <MaterialList key={filter} at={[48,132,432,202]} bar={8}>
          {!visible.length && <View style={[center, { height: 202*s }]}><Label size={15}>판매 중인 메뉴가 없어요.</Label></View>}
          {visible.map(id => <PriceRow key={id} id={id} busy={busy} current={Math.round(current[id])}
            input={draft[id] ?? ''} set={value => {
              setFailed(false);
              setDraft(prev => ({ ...prev, [id]: value.replace(/[^0-9]/g, '') }));
            }} />)}
        </MaterialList>
        <Control at={[51,340,165,31]} source={a.button_secondary} sliced={[357,96,30,10]} label="기준가로 초기화" disabled={busy}
          onPress={() => {
            setFailed(false);
            setDraft(Object.fromEntries(active.map(id => [id, String(bases[id])])));
          }}>
          <Picture source={art.icon_reset} w={22} h={21} /><Label size={15}>기준가로 초기화</Label>
        </Control>
        {(!valid || failed) && <Box at={[222,340,258,31]} style={center}>
          <Label color={red}>{!valid ? won(min) + ' ~ ' + won(max) + ' 사이로 입력해 주세요.' : '저장 실패 · 다시 시도해 주세요'}</Label>
        </Box>}
        <Art source={a.summary_panel} box={[499,52,308,333]} scale={s} caps={[831,1002,60,20]} overlap={0.4} />
        <Box at={[505,58,295,33]} style={band} />
        <Art source={art.icon_forecast_book} box={[510,57,50,32]} scale={s} />
        <Box at={[562,58,232,33]} style={middle}><Label size={19}>오늘의 장사 전망</Label></Box>
        <ForecastPanel before={before} after={after} />
        <Control at={[508,317,290,57]} source={disabled ? a.button_order_disabled : a.button_order}
          sliced={[774,171,84,28]} label="판매 가격 적용" disabled={disabled} onPress={apply}>
          <Label size={26} color={pale} style={{ textShadowColor: '#6c281a', textShadowOffset: { width: 0, height: s } }}>판매 가격 적용</Label>
        </Control>
      </>;
    }}
  </SalesWindow>;
}

function PriceRow({ id, input, current, set, busy }: {
  id: RecipeId; input: string; current: number; set(value: string): void; busy: boolean;
}) {
  const s = useContext(MaterialScale);
  const [editing, setEditing] = useState(false);
  const { name } = recipes[id];
  const base = bases[id];
  const value = Number(input);
  const valid = validPrice(value);
  const price = valid ? value : current;
  const lower = busy || price <= min;
  const higher = busy || price >= max;
  const diff = value - base;
  const ratio = !valid ? '범위 초과' : !diff ? '기준가' : (diff > 0 ? '▲ ' : '▼ ') + (Math.abs(diff)*100/base).toFixed(1) + '%';
  return <View style={{ height: pitch*s, borderBottomColor: '#dea868', borderBottomWidth: s }}>
    <Art source={dishes[id]} box={[6,3,79,45]} scale={s} />
    <Box at={[91,7,100,19]} style={middle}><Label size={Math.min(15, 103/name.length)}>{name}</Label></Box>
    <Box at={[91,28,100,15]} style={middle}><Label size={12}>기준가 {won(base)}</Label></Box>
    <Control at={[193,12,32,29]} source={lower ? a.quantity_minus_disabled : a.quantity_minus}
      label={name + ' 가격 낮추기'} disabled={lower} onPress={() => set(String(Math.max(min, price-step)))} />
    <Art source={a.quantity_field} box={[229,12,78,29]} scale={s} caps={[129,93,24,8]} overlap={0.4} />
    <Box at={[229,12,78,29]} style={center}>
      <TextInput accessibilityLabel={name + ' 판매가 입력'} value={input} onChangeText={set}
        onFocus={() => setEditing(true)} onBlur={() => setEditing(false)}
        keyboardType="number-pad" maxLength={5} editable={!busy} selectTextOnFocus
        style={{ width: '100%', height: '100%', padding: 0, fontFamily: 'MarketBold', fontSize: 16*s,
          color: editing ? '#412111' : 'transparent', textAlign: 'center' }} />
      {!editing && <View pointerEvents="none" style={{ position: 'absolute' }}>
        <Label color={valid ? '#412111' : red} size={value >= 10000 ? 14 : 16}>{input ? won(value) : '—'}</Label>
      </View>}
    </Box>
    <Control at={[311,12,32,29]} source={higher ? a.quantity_plus_disabled : a.quantity_plus}
      label={name + ' 가격 높이기'} disabled={higher} onPress={() => set(String(Math.min(max, price+step)))} />
    <Box at={[352,13,1,26]} style={{ backgroundColor: '#dea868' }} />
    <Box at={[356,14,76,24]} style={center}>
      <Label size={Math.min(15, 120/ratio.length)} color={!valid ? red : diff > 0 ? '#a44a0c' : diff < 0 ? '#185ca6' : '#63382a'}>{ratio}</Label>
    </Box>
  </View>;
}

type Forecast = ReturnType<typeof forecastShift>;
const metrics: [string, number, Rect, (f: Forecast) => number][] = [
  ['방문 고객', art.icon_visitors, [511,94,66,31], f => f.visitors],
  ['예상 매출', art.icon_revenue, [518,126,57,25], f => f.revenue],
  ['재료 원가', art.icon_cost, [523,151,48,29], f => f.ingredientCost],
  ['필수 지출', art.icon_expenses, [527,181,36,27], f => f.expenses.total],
];

function ForecastPanel({ before, after }: { before: Forecast; after: Forecast | null }) {
  const s = useContext(MaterialScale);
  const profit = after ? won(after.profit) : '—';
  const change = after ? after.profit - before.profit : 0;
  const gain = change ? (change > 0 ? '+' : '') + won(change) : '—';
  return <>
    {metrics.map(([label, icon, box, read], i) => {
      const y = 110 + 28*i;
      const format = i === 0 ? (n: number) => n + '명' : won;
      const value = after ? format(read(after)) : '—';
      const diff = after ? read(after) - read(before) : 0;
      const delta = diff ? (diff > 0 ? '▲' : '▼') + format(Math.abs(diff)) : '—';
      return <View key={label}>
        <Art source={icon} box={box} scale={s} />
        <Box at={[583,y-13,68,26]} style={middle}><Label size={14}>{label}</Label></Box>
        <Box at={[653,y-13,71,26]} style={middle}>
          <Label size={Math.min(15, 104/value.length)} style={{ textAlign: 'right' }}>{value}</Label>
        </Box>
        <Box at={diff ? [730,y-9,62,18] : [740,y-9,51,18]} style={center}
          source={diff > 0 ? art.delta_up : diff < 0 ? art.delta_down : art.delta_flat}>
          <Label size={Math.min(13, 81/delta.length)} color={diff > 0 ? '#b62f17' : diff < 0 ? '#135494' : '#412111'}>{delta}</Label>
        </Box>
      </View>;
    })}
    <Box at={[506,216,293,75]} source={art.profit_panel} />
    <Art source={art.icon_coin_pouch} box={[528,235,54,45]} scale={s} />
    <Box at={[606,223,94,21]} style={center}><Label size={16}>예상 순이익</Label></Box>
    <Box at={[706,223,82,21]} style={center} source={change > 0 ? art.profit_up : change < 0 ? art.profit_down : art.delta_flat}>
      <Label color={change ? pale : '#412111'} size={Math.min(15, 111/gain.length)}>{gain}</Label>
    </Box>
    <Box at={[605,245,183,41]} style={middle}>
      <Label size={Math.min(34, 269/profit.length)} color={after && after.profit < 0 ? red : '#103f09'}
        style={{ textAlign: 'right' }}>{profit}</Label>
    </Box>
    <Box at={[511,296,286,18]} style={center}><Label size={12}>실제 결과와 다를 수 있어요.</Label></Box>
  </>;
}
