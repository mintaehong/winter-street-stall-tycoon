import { staffArt } from '../components/staffArt';
import { useContext, useRef, useState } from 'react';
import { useArtwork } from '../hooks/useArtwork';
import { Pressable, View, type GestureResponderEvent } from 'react-native';
import { Box, Control, Label, MaterialScale, Picture, center, green, pale, red, row } from '../components/MaterialLayout';
import { SalesWindow, salesAssets } from '../components/SalesWindow';
import { Art, rect } from '../components/ScaledArt';
import { hoursArt as art } from '../components/hoursArt';
import { materialArt as a } from '../components/materialArt';
import { bundleArt } from '../components/bundleArt';
import { overviewArt } from '../components/overviewArt';
import { time } from '../components/ui';
import { energyRules } from '../config/balance';
import { preview } from '../engine/energy';
import { operatingHours } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { useDayDemand } from './useDayDemand';

export const hoursAssets = [...salesAssets, ...Object.values(art), bundleArt.icon_info, overviewArt.icon_prep_warning,
  a.quantity_field, a.quantity_minus, a.quantity_minus_disabled, a.quantity_plus, a.quantity_plus_disabled];
const hour = (at: number) => time(at * 60);
const energyValue = (value: number) => Number(value.toFixed(1));
function duration(minutes: number) {
  const remainder = minutes % 60;
  return Math.floor(minutes / 60)+'시간'+(remainder ? ' '+remainder+'분' : '');
}
const split = { ...row, justifyContent: 'space-between' } as const;
const line = { backgroundColor: '#efb77e' };

type Endpoint = 'open' | 'close';
type Range = { open: number; close: number };
type Controls = { range: Range; change(key: Endpoint, value: number): void; busy: boolean };

export function TimeControl({ name, range, change, busy, min, max, staff }: Controls & {
  staff?: boolean; name: Endpoint; min: number; max: number;
}) {
  const s = useContext(MaterialScale);
  const opening = name === 'open';
  const label = staff ? (opening ? '출근' : '퇴근') : opening ? '개점' : '마감';
  const x = staff ? (opening ? 63 : 275) : opening ? 65 : 279;
  const y = staff ? 97 : 106;
  const field = staff ? 42 : 45;
  const width = staff ? 99 : 92;
  const value = range[name];
  return <>
    <Box at={staff ? [x+25,60,54,34] : opening ? [65,59,68,43] : [285,59,65,41]} source={opening ? art.sunrise : art.moon} />
    <Box at={staff ? [x+88,62,94,30] : [opening ? 134 : 354,64,104,30]} style={row}><Label size={staff ? 17 : 18}>{label} 시간</Label></Box>
    <Art source={a.quantity_field} box={[x+field,y,width,staff ? 34 : 35]} scale={s} caps={[129,93,27,9]} overlap={0.4} />
    <Box at={[x+field,y-1,width,35]} style={center}><Label size={20}>{hour(value)}</Label></Box>
    {[-1,1].map(delta => {
      const minus = delta < 0;
      const disabled = busy || (minus ? value <= min : value >= max);
      const source = minus ? (disabled ? a.quantity_minus_disabled : a.quantity_minus)
        : (disabled ? a.quantity_plus_disabled : a.quantity_plus);
      return <Pressable key={delta} accessibilityRole="button" accessibilityLabel={label + (minus ? ' 낮추기' : ' 높이기')}
        disabled={disabled} accessibilityState={{ disabled }} onPress={() => change(name, value + delta)}
        style={({ pressed }) => [rect([x+(minus ? 0 : staff ? 146 : 141)-(staff ? 3.5 : 2.5),y-4.5,44,44],s), { opacity: pressed ? 0.75 : 1 }]}>
        <Box at={staff ? [3.5,4.5,37,34] : [2.5,4.5,39,35]} source={source} />
      </Pressable>;
    })}
  </>;
}

export function Demand({ save, allowed, range, change, busy, staff, off }: Controls & { staff?: boolean; off?: boolean; save: Save; allowed: Range }) {
  const s = useContext(MaterialScale);
  const { open, close } = range;
  const span = allowed.close - allowed.open;
  const periods = useDayDemand(save, allowed.open, allowed.close);
  const rate = (p: typeof periods[number]) => p.expected / (p.to - p.from);
  const peakIn = (window: Range) => periods.filter(p => p.from < window.close && p.to > window.open && p.expected > 0)
    .sort((a,b) => rate(b) - rate(a))[0];
  const peak = peakIn(range);
  // Keep demand colors tied to store hours while the employee's shift changes.
  const business = staff ? save.schedule : range;
  const colorPeak = staff ? peakIn(business) : peak;
  const highest = Math.max(0, ...periods.map(rate));
  const average = periods.reduce((sum,p) => sum + p.expected, 0) / span;
  const left = staff ? 73 : 64.67;
  const baseline = staff ? 265 : 278;
  const pad = staff ? 1.6 : 1;
  const step = 384 / span;
  const xAt = (at: number) => left + (at - allowed.open)*step;
  const start = xAt(open);
  const end = xAt(close);
  // Keep a 44pt touch target even when the artwork scales down.
  const radius = Math.max(22, 22/s);
  const drag = useRef<{ key: Endpoint; origin: number } | null>(null);
  function move({ nativeEvent }: GestureResponderEvent) {
    if (!drag.current) return;
    const { key, origin } = drag.current;
    change(key, allowed.open + Math.round((nativeEvent.pageX - origin)/(s*step)));
  }
  function grab(event: GestureResponderEvent) {
    const { locationX, pageX } = event.nativeEvent;
    const x = locationX/s - radius;
    const key = x < (start+end)/2-left ? 'open' : 'close';
    const knob = xAt(range[key])-left;
    // Keep the grab offset on a handle, but jump to the nearest hour on a track tap.
    drag.current = { key, origin: pageX - s*(Math.abs(x-knob) <= radius ? knob : x) };
    move(event);
  }
  const ticks = [open, close];
  for (const at of staff ? [allowed.open, allowed.close, save.schedule.open, save.schedule.close, 12, 17, 20] : [allowed.open, allowed.close, 12, 16, 20]) {
    if (at >= allowed.open && at <= allowed.close && ticks.every(t => Math.abs(xAt(t)-xAt(at)) >= 36)) ticks.push(at);
  }
  return <>
    {staff ? <>
      <Box at={[58,144,79,29]} source={art.customers} />
      <Box at={[146,146,200,26]} style={row}><Label size={14.5}>시간대별 예상 방문 수요</Label></Box>
      <Box at={[346,149,126,22]} style={{ ...row, justifyContent: 'flex-end' }}><Label size={10.5}>손잡이를 끌어 조절하세요</Label></Box>
      <Art box={[xAt(save.schedule.open),180,(save.schedule.close-save.schedule.open)*step,19]} source={staffArt.period_outside} scale={s} caps={[234,57,24,8]} overlap={0.4} />
      {!off && <>
        <Art box={[start,180,end-start,19]} source={staffArt.period_work} scale={s} caps={[234,57,24,8]} overlap={0.4} />
        {([[xAt(save.schedule.open),start,'출근 전'],[start,end,'직원 근무'],[end,xAt(save.schedule.close),'퇴근 후']] as const)
          .map(([x,to,label]) => to-x >= 43 && <Box key={label} at={[x,180,to-x,19]} style={center}>
            <Label size={11.2} color={x === start ? pale : undefined}>{label}</Label>
          </Box>)}
      </>}
    </> : <>
    <Box at={[49,151,115,42]} source={art.customers} />
    <Box at={[169,160,174,26]} style={row}><Label size={15}>시간대별 예상 방문 수요</Label></Box>
    <Box at={[348,163,118,22]} style={row}><Label size={11}>손잡이를 끌어 조절하세요</Label></Box>
    </>}
    {!off && <Box at={staff ? [start,199,end-start,68] : [start,201,end-start,81]} source={art.selection} />}
    {Array.from({ length: span }, (_, i) => {
      const at = allowed.open+i;
      const p = periods.find(item => item.from <= at && at < item.to);
      if (!p || !p.expected) return null;
      const demand = rate(p);
      const height = (staff ? 60 : 72)*demand/highest;
      const trading = at >= business.open && at < business.close;
      const working = !off && at >= open && at < close;
      const source = !trading ? art.bar_off : colorPeak && demand === rate(colorPeak)
        ? art.bar_peak : demand > average ? art.bar_busy : art.bar_normal;
      return <View key={at} accessible accessibilityLabel={hour(at)+' 예상 '+demand.toFixed(1)+'명'}
        style={rect([xAt(at)+pad,baseline-height,step-2*pad,height],s)}>
        <Box at={[0,0,step-2*pad,height]} style={{ opacity: trading && !working ? 0.55 : 1 }} source={source} />
      </View>;
    })}
    <Box at={[left,staff ? 265 : 277.5,384,5]} source={art.track} />
    {!off && <>
    <Box at={[start,staff ? 265 : 277.5,end-start,5]} source={art.track_active} />
    {[start,end].map(x => <Box key={x} at={staff ? [x-1,198,2,67] : [x-1,202.67,2,76]} source={art.guide} />)}
    {[start,end].map(x => <Box key={x} at={[x-10,staff ? 252 : 264.67,20,28]} source={art.handle} />)}
    </>}
    {ticks.map(at => {
      const active = at === open || at === close;
      const offset = close-open === 1 && active ? (at === open ? -6 : 6) : 0;
      return <Box key={at} at={[xAt(at)-18+offset,staff ? 281.5 : 292,36,17]} style={center}>
        <Label size={11.5} color={active && !off ? '#ae410e' : '#745139'}>{hour(at)}</Label>
      </Box>;
    })}
    <View style={{ ...rect([left-radius,baseline+1-radius,384+2*radius,2*radius],s), ...{ touchAction: 'none' } }}
      accessibilityLabel={'선택 시간 '+hour(open)+' ~ '+hour(close)}
      onStartShouldSetResponder={() => !busy && !off} onResponderGrant={grab} onResponderMove={move}
      onResponderRelease={() => { drag.current = null; }} onResponderTerminate={() => { drag.current = null; }} />
    <Box at={staff ? [52,301,426,62] : [45,310.5,424,64]} source={art.hours_summary} />
    <Box at={staff ? [67,306,22,22] : [67,315,26,26]} source={art.clock} />
    <Box at={staff ? [67,333,22,24] : [67,345,26,27]} source={art.peak} />
    <Box at={staff ? [98,303.5,362,27] : [99,313,351,27]} style={split}>
      <Label size={staff ? 14 : 15}>{staff ? '총 근무시간' : '총 영업시간'}</Label>
      <Label size={16}>{off ? 0 : close-open}시간{!staff && ' / 최대 '+span+'시간'}</Label>
    </Box>
    <Box at={staff ? [98,331.5,362,27] : [99,344,351,27]} style={split}>
      <Label size={15}>손님이 많은 시간</Label>
      <Label size={17} color="#d73c0c">{off ? '—' : peak ? hour(Math.max(open,peak.from))+' ~ '+hour(Math.min(close,peak.to)) : '방문 예측 없음'}</Label>
    </Box>
  </>;
}

function Meter({ y, value, max, color }: { y: number; value: number; max: number; color: number }) {
  return <Box at={[498.67,y,290.2,11]}>
    {Array.from({ length: 10 }, (_, i) => {
      const width = 28*Math.min(1,Math.max(0,10*value/max-i));
      return <Box key={i} at={[i*43.7/1.5,0,28,11]} source={art.cell_empty}>
        {width > 0 && <Box at={[0,0,width,11]} style={{ overflow: 'hidden' }}>
          <Box at={[0,0,28,11]} source={color} />
        </Box>}
      </Box>;
    })}
  </Box>;
}

function Energy({ p, error }: { p: ReturnType<typeof preview>; error?: string | null }) {
  const s = useContext(MaterialScale);
  const minutes = Math.round(p.possibleHours*60);
  const warning = error || (p.forced ? '체력 부족 · 강제 휴무' : p.blocked ? '체력 부족 · 개점을 늦추세요'
    : !p.end ? '체력 소진 마감 예상 · 약 '+duration(minutes)+' 영업 가능' : '');
  const amount = (value: number) => energyValue(value)+' / '+p.max;
  const next = p.end+p.nextRecovery;
  return <>
    <Box at={[485,58,314,28]} source={art.hours_header} />
    <Box at={[501,57,27,31]} source={art.bolt} />
    <Box at={[532,59,246,26]} style={row}><Label size={18}>오늘의 체력</Label></Box>
    <Box at={[499,88,291,19]} style={split}>
      <Label size={14}>개점 체력</Label><Label size={16}>{amount(p.start)}</Label>
    </Box>
    <Meter y={109.5} value={p.start} max={p.max} color={p.blocked ? art.cell_red : art.cell_yellow} />
    <Box at={[499,129,291,20]} style={split}>
      <Label size={14}>마감 체력</Label><Label size={16}>{amount(p.end)}</Label>
    </Box>
    <Box at={[567,131,38,16]} source={art.badge_loss} style={center}>
      <Label size={12} color={red}>{energyValue(p.end-p.start)}</Label>
    </Box>
    <Meter y={150.17} value={p.end} max={p.max} color={p.blocked || !p.end ? art.cell_red : art.cell_yellow} />
    <Box at={[485,175,314,28]} source={art.hours_header} />
    <Box at={[497,165,58,43]} source={art.sleep} />
    <Box at={[559,176,222,26]} style={row}><Label size={18}>휴식 및 회복</Label></Box>
    <Box at={[499,207,291,25]} style={split}>
      <Label size={14}>예상 휴식시간</Label><Label size={16}>{duration(24*60-minutes)}</Label>
    </Box>
    <Box at={[499,243,291,21]} style={split}>
      <Label size={14}>내일 개점 체력</Label><Label size={16}>{amount(next)}</Label>
    </Box>
    <Box at={[598,246,38,16]} source={art.badge_gain} style={center}>
      <Label size={12} color={green}>+{energyValue(p.nextRecovery)}</Label>
    </Box>
    <Meter y={266.17} value={next} max={p.max} color={art.cell_green} />
    <Box at={[488,291,306,24]} style={{ ...row, ...center, gap: 6*s }}>
      <Picture source={warning ? overviewArt.icon_prep_warning : bundleArt.icon_info} w={18} />
      <Label accessibilityLiveRegion="polite" color={warning ? red : undefined} size={12}>
        {warning || '내일 같은 시간에 개점할 경우'}
      </Label>
    </Box>
    {[124.5,166.5,240,285].map(y => <Box key={y} at={[497,y,294,0.9]} style={line} />)}
  </>;
}

export function HoursEditor({ save, close }: { save: Save; close(): void }) {
  const { schedule, error, busy } = useGame();
  const artReady = useArtwork(hoursAssets);
  const allowed = operatingHours(save);
  const [range, setRange] = useState<Range>(() => ({
    open: Math.max(allowed.open, Math.ceil(save.schedule.open)),
    close: Math.min(allowed.close, Math.floor(save.schedule.close)),
  }));
  const p = preview(save,range.open,range.close);
  const limits = {
    open: { min: allowed.open, max: Math.min(energyRules.latest,range.close-1) },
    close: { min: range.open+1, max: allowed.close },
  };
  function change(key: Endpoint, value: number) {
    const { min, max } = limits[key];
    const at = Math.min(max, Math.max(min,value));
    if (range[key] !== at) setRange({ ...range, [key]: at });
  }
  const disabled = busy || p.blocked || (range.open === save.schedule.open && range.close === save.schedule.close);
  if (!artReady) return null;
  return <SalesWindow title="영업시간 설정" save={save} close={close} busy={busy}>
    {s => <View testID="hours-editor" pointerEvents="box-none" style={rect([0,0,844,390],s)}>
      <Box at={[38,52,439,333]} source={a.list_panel} />
      <Box at={[478,52,329,333]} source={a.summary_panel} />
      <Box at={[260.5,66,1,79]} style={line} />
      {[154,193].map(y => <Box key={y} at={[50,y,414,0.9]} style={line} />)}
      <TimeControl name="open" {...limits.open} {...{ range, change, busy }} />
      <TimeControl name="close" {...limits.close} {...{ range, change, busy }} />
      <Demand {...{ save, allowed, range, change, busy }} />
      <Energy p={p} error={error} />
      <Control at={[486,326,105,46]} label="취소" source={a.button_secondary} disabled={busy} onPress={close}>
        <Label size={19}>취소</Label>
      </Control>
      <Control at={[595,323,205,52]} label="영업시간 적용" source={disabled ? a.button_order_disabled : a.button_order}
        disabled={disabled} onPress={async () => { if (await schedule({ ...save.schedule, ...range })) close(); }}>
        <Label size={22} color={pale}>영업시간 적용</Label>
      </Control>
    </View>}
  </SalesWindow>;
}
