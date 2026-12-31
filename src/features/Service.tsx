import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from '../components/GameImage';
import { weatherIcons } from '../components/sellingMenuArt';
import { overviewArt } from '../components/overviewArt';
import { counterArt } from '../components/counterArt';
import { time, won } from '../components/ui';
import { balance } from '../config/balance';
import { winterDate } from '../engine/calendar';
import { rates } from '../engine/energy';
import { currentWeather } from '../engine/game';
import { recipeState } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Save, Shift } from '../types/game';
import { Art, Label, styles as s } from './CounterParts';
import { Cooking } from './ServiceCooking';
import { Orders, Warmer } from './ServiceSales';
import { serviceLayout, type Layout } from './serviceLayout';
import { RescueDialog } from './Rewards';

const serviceTime = (minutes: number) => minutes > 1440 ? '+' + time(minutes - 1440) : time(minutes);
type Props = { save: Save; shift: Shift };

function Header({ save, shift, layout }: Props & { layout: Layout }) {
  const { busy, paused, pause, close } = useGame();
  const { hud, font, compact, width } = layout;
  const minutes = save.schedule.open * 60 + shift.elapsed * balance.clock.gameMinutes / balance.clock.realMs;
  const ratio = (shift.energy?.remaining ?? 0) / rates(save.currentStats.stamina).max;
  const weather = weatherIcons[save.weather ?? 'clear'];
  const ended = shift.elapsed >= shift.duration || !!shift.energy?.rest;
  function field(icon: number, label: string, flex: number, progress?: number, color?: string) {
    return <View accessible accessibilityLabel={(icon === weather ? currentWeather(save).label + ' ' : '') + label}
      style={[s.row, s.paper, { height: hud - 3, flex: flex * 10, paddingHorizontal: 3, gap: 3 }]}>
      <Image source={icon} style={{ width: font * 1.5, height: font * 1.5 }} resizeMode="contain" />
      <View style={{ flex: 1 }}>
        <Label size={font} color={color}>{label}</Label>
        {progress !== undefined && <View style={{ height: 4, borderRadius: 3, overflow: 'hidden', backgroundColor: '#d7b08a' }}>
          <View style={{ height: 4, width: `${Math.min(1, Math.max(0, progress)) * 100}%`, backgroundColor: color ?? (icon === overviewArt.icon_prep_clock ? '#ffa618' : '#83c529') }} />
        </View>}
      </View>
    </View>;
  }
  return <View style={[s.row, { position: 'absolute', top: 0, width, height: Math.max(hud, 44), alignItems: 'flex-start', paddingTop: 1.5, gap: compact ? 2 : 5, paddingHorizontal: compact ? 6 : 12 }]}>
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, width, height: hud, backgroundColor: '#803010' }} />
    {field(weather, winterDate(save.day), 1.24)}
    {field(overviewArt.icon_prep_clock, serviceTime(minutes) + ' → ' + serviceTime(save.schedule.close * 60), 1.18, shift.elapsed / shift.duration)}
    {field(overviewArt.icon_prep_cash, '매출 ' + won(shift.stats.revenue), 1.08)}
    {field(require('../../assets/pocha/preparation/sales_price/icon_coin_pouch.png'), '보유 ' + won(shift.cash), 1.13)}
    {field(overviewArt.icon_prep_energy, shift.energy?.rest ? '휴무' : '체력 ' + Math.ceil(shift.energy?.remaining ?? 0), .79, ratio, ratio <= .2 ? '#bf3114' : undefined)}
    <View style={[s.row, { gap: 1, marginTop: -1.5 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={paused ? '영업 재개' : '일시 정지'} onPress={pause} disabled={busy || ended}
        style={{ width: 44, height: Math.max(44, hud), paddingTop: 1.5 }}>
        <View style={[s.paper, { height: hud - 3, backgroundColor: '#ffce36' }]}>
          <Label size={font * 1.15}>{paused ? '▶' : '❚❚'}</Label></View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="영업 마감" disabled={busy} onPress={() => void close()}
        style={{ width: compact ? 44 : 60, height: Math.max(44, hud), paddingTop: 1.5 }}>
        <View style={[s.paper, { height: hud - 3, backgroundColor: '#e73312', borderColor: '#ffbd7e' }]}>
          <Label size={font} color="white">{busy ? '저장 중' : ended ? '재저장' : '마감'}</Label></View>
      </Pressable>
    </View>
  </View>;
}

export function Service({ save, shift }: Props) {
  const [size, resize] = useState({ width: 0, height: 0 });
  const [id, select] = useState<number>();
  const { busy, paused } = useGame();
  const layout = serviceLayout(size.width, size.height);
  const selected = shift.customers.find(c => c.id === id);
  const blocked = paused || busy || shift.elapsed >= shift.duration || !!shift.energy?.rest;
  const props = { save, shift, layout, selected, blocked, active: recipeState(save).active };
  return <View style={{ flex: 1, backgroundColor: '#673014' }} onLayout={e => resize(e.nativeEvent.layout)}>
    {size.width > 0 && <>
      <View style={{ height: layout.top }}>
        <Art source={counterArt.alley} />
        <Orders {...props} schedule={save.schedule} select={select} />
        <Header {...props} />
      </View>
      <View style={{ height: layout.lower, flexDirection: 'row' }}>
        <Art source={counterArt.wood} />
        <Cooking {...props} />
        <Warmer {...props} />
      </View>
    </>}
    <RescueDialog />
  </View>;
}
