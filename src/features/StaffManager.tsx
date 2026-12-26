import { memo, useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { landscapeArt as art } from '../components/landscapeArt';
import { salesArt } from '../components/salesArt';
import { recipeArt } from '../components/recipeArt';
import { time, won } from '../components/ui';
import { recipes } from '../config/progression';
import { stallAt } from '../config/stalls';
import { operatingHours, recipeState } from '../engine/progression';
import { fitShift, staffLimit, wage } from '../engine/staff';
import { useGame } from '../stores/game';
import { Action as PopupAction, DemandChart, demandColors, Stepper, useDayDemand } from './PrepEditor';
import type { Employee, Save } from '../types/game';

const portrait = require('../../assets/pocha/preparation/staff/staff_default_portrait.png');
const ink = '#593820', muted = '#795232', red = '#9A4634', light = '#FFF1D9';
const food = (menu: keyof typeof recipes) => menu === 'beans' ? art.fish_cut_redbean :
  menu === 'cream' ? art.fish_cut_custard : recipeArt(menu)?.cut;

// React Native Web and Android ignore capInsets. Clip the same nine regions on every platform.
const Frame = memo(function Frame({ edge = 14 }: { edge?: number }) {
  const span = { width: edge };
  const stretch = { flex: 1 };
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    {[{ height: edge }, stretch, { height: edge * 0.6 }].map((row, y) =>
      <View key={y} style={[row, { flexDirection: 'row' }]}>
        {[span, stretch, span].map((column, x) =>
          <View key={x} style={[column, { overflow: 'hidden' }]}>
            <Image accessible={false} fadeDuration={0} source={art.prep_forecast_ledger} resizeMode="stretch"
              style={{ position: 'absolute', width: x === 1 ? '125%' : '1000%', height: y === 1 ? '125%' : '1000%',
                left: x === 0 ? 0 : x === 1 ? '-12.5%' : '-900%', top: y === 0 ? 0 : y === 1 ? '-12.5%' : '-900%' }} />
          </View>)}
      </View>)}
  </View>;
});

function CloseButton({ onPress }: { onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onPress}
    style={({ pressed }) => [s.row, { width: 44, height: 44, opacity: pressed ? 0.7 : 1 }]}>
    <Image source={salesArt.close_button} resizeMode="contain" style={{ position: 'absolute', width: 36, height: 36 }} />
    <Image source={salesArt.close} resizeMode="contain" style={{ width: 21, height: 21 }} />
  </Pressable>;
}

function Action({ title, label, icon, disabled, hire, danger, selected, onPress, size = 15, height = 44 }:
  { title: string; label?: string; icon?: number; disabled?: boolean; hire?: boolean; danger?: boolean;
    selected?: boolean; onPress: () => void; size?: number; height?: number }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label ? label + ' ' + title : title}
    accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={{ height, justifyContent: 'center' }}>
    {({ pressed }) => <>
      {label && <Text numberOfLines={1} adjustsFontSizeToFit style={[s.text, { fontSize: danger ? 10 : 11, color: danger ? red : muted }]}>{label}</Text>}
      <View style={[s.row, { height: hire ? height : label && height === 44 ? 27 : 32, paddingHorizontal: 6 }]}>
        <Image style={s.fill} resizeMode="stretch" source={hire
          ? disabled ? art.prep_start_button_disabled : pressed ? art.prep_start_button_pressed : art.prep_start_button
          : disabled ? art.prep_menu_button_disabled : pressed ? art.prep_menu_button_pressed : art.prep_menu_button_default} />
        {!!icon && <Image source={icon} resizeMode="contain" style={{ width: 24, height: 23 }} />}
        <Text adjustsFontSizeToFit numberOfLines={1} style={[s.text, { fontSize: size,
          color: hire ? light : disabled ? '#73695d' : danger ? red : ink }]}>{selected ? '✓ ' : ''}{title}</Text>
        {label && <Text style={[s.text, { fontSize: 10 }]}>▼</Text>}
      </View>
    </>}
  </Pressable>;
}

export function StaffManager({ save, close }: { save: Save; close: () => void }) {
  const { staff, busy, error } = useGame();
  const [picker, pick] = useState<{ index: number; field: 'menu' | 'equipment' | 'shift' }>();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const h = Math.min(480, height - inset.top - inset.bottom);
  const small = h < 380 || width - inset.left - inset.right < 730;
  const frameWidth = Math.min(1020, width - inset.left - inset.right - (small ? 12 : 40));
  const team = save.employees ?? [];
  const menus = recipeState(save).active;
  const free = save.equipment.filter(item => !team.some(w => w.equipmentId === item.id));
  const level = stallAt(save.stallLevel);
  const canHire = team.length < staffLimit(save);
  const pay = wage(save);
  const font = small ? 13 : 16;
  const guideSize = small ? 11 : 13;
  const side = small ? 13 : 17;
  const face = small ? 35 : Math.min(56, h - 335);
  const fieldHeight = small ? 44 : h >= 420 ? 56 : 45;
  const dismiss = () => {
    if (picker?.field === 'shift' && busy) return;
    if (picker) pick(undefined);
    else close();
  };
  const selected = picker && team[picker.index];
  const managerBusy = busy && picker?.field !== 'shift';
  const margin = small ? 18 : 24;
  const gap = small ? 6 : 12;
  const capacity = level.maxEmployees;
  const cardWidth = Math.min(310, (frameWidth - 2 * margin - gap * (capacity - 1)) / Math.max(capacity, 1));
  const card = { width: cardWidth, paddingHorizontal: side, paddingTop: small ? 7 : 10, paddingBottom: small ? 7 : 9 };
  const emptyCount = Math.max(0, capacity - team.length - 1);
  const [hired, setHired] = useState<number>();
  useEffect(() => {
    if (!hired) return;
    const timer = setTimeout(() => setHired(undefined), 2000);
    return () => clearTimeout(timer);
  }, [hired]);

  async function hire() {
    const equipment = free.findLast(item => menus.some(id => recipes[id].product === item.foodId));
    const menu = menus.find(id => recipes[id].product === equipment?.foodId);
    if (!canHire || !equipment || !menu) return;
    setHired(undefined);
    if (await staff([...team, { equipmentId: equipment.id, menu }])) setHired(team.length + 1);
  }

  return <Modal transparent supportedOrientations={['landscape-left', 'landscape-right']} onRequestClose={dismiss}>
    <View style={[s.overlay, { paddingLeft: inset.left, paddingRight: inset.right, paddingTop: inset.top, paddingBottom: inset.bottom }]}>
      <View style={{ width: frameWidth, height: h, paddingTop: small ? 6 : 14, paddingBottom: small ? 4 : 9 }}>
        <View accessibilityElementsHidden={!!picker} importantForAccessibility={picker ? 'no-hide-descendants' : 'auto'}
          style={{ flex: 1, paddingHorizontal: margin }}>
          <Frame edge={22} />
          <View style={{ height: small ? 39 : 45, alignItems: 'flex-end' }}>
            {!picker && <View style={{ top: small ? -2 : 0, right: 0 }}>
              <CloseButton onPress={close} />
            </View>}
          </View>
          <View pointerEvents="none" style={[s.row, { position: 'absolute', alignSelf: 'center',
            width: small ? 166 : 236, height: small ? 38 : 46, top: small ? -5 : -10 }]}>
            <Image source={art.prep_header} style={s.fill} resizeMode="stretch" />
            <Image source={art.prep_icon_visitors} resizeMode="contain"
              style={{ width: small ? 26 : 32, height: small ? 26 : 32, marginRight: 3 }} />
            <Text style={[s.text, { color: light, fontSize: small ? 18 : 22 }]}>직원 관리</Text>
          </View>
          <View style={[s.row, s.summary, { height: small ? 28 : 36, marginBottom: gap }]}>
            {([['고용 인원', team.length + ' / ' + capacity + '명', art.prep_icon_visitors],
              ['예상 급여', won(team.reduce((sum, e) => sum + wage(save, e), 0)), art.prep_icon_cash]] as const).map(([title, value, icon], i) =>
              <View key={title} style={[s.row, { flex: 1, gap: small ? 5 : 9 }, i === 1 && s.divider]}>
                <Image source={icon} style={{ width: font + 6, height: font + 6 }} resizeMode="contain" />
                <Text style={[s.text, { color: muted, fontSize: font - 2 }]}>{title}</Text>
                <Text style={[s.text, { fontSize: font + 1 }]}>{value}</Text>
              </View>)}
          </View>
          <View style={[s.row, { flex: 1, alignItems: 'stretch', justifyContent: capacity ? 'flex-start' : 'center', gap }]}>
            {!level.maxEmployees && <Text style={[s.text, { alignSelf: 'center', fontSize: font + 2 }]}>Lv.3 작은 포장마차부터 직원을 고용할 수 있어요.</Text>}
            {team.map((worker, index) => {
              const inactive = !menus.includes(worker.menu);
              const position = save.equipment.find(item => item.id === worker.equipmentId)?.position;
              return <View key={index} style={card}>
                <Frame />
                <ScrollView>
                <View style={[s.row, { gap: small ? 6 : 11, flex: 1, paddingBottom: small ? 3 : 6 }]}>
                  <View style={{ backgroundColor: '#ebcf9f', borderRadius: 12 }}>
                    <Image source={portrait} resizeMode="contain" style={{ width: face, height: face }} />
                  </View>
                  <View style={{ flex: 1, gap: small ? 2 : 5 }}>
                    <Text accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit
                      style={[s.text, { fontSize: font + 3 }, hired === index + 1 && {
                        fontSize: small ? 11 : 14, color: '#325332', backgroundColor: '#dce3b3',
                        paddingVertical: 2, borderRadius: 5, textAlign: 'center' }]}>
                      {hired === index + 1 ? '직원 ' + hired + ' 고용 완료' : '직원 ' + (index + 1)}
                    </Text>
                    <Text numberOfLines={1} adjustsFontSizeToFit style={[s.text, { fontSize: font - 1, color: muted }]}>일급 {won(wage(save, worker))}</Text>
                  </View>
                </View>
                <View style={[s.fields, { paddingVertical: small ? 1 : 3 }]}>
                  <Action title={worker.off ? '당일 미근무' : (worker.shiftOpen ?? save.schedule.open) + '시~' + (worker.shiftClose ?? save.schedule.close) + '시 · ' + ((worker.shiftClose ?? save.schedule.close) - (worker.shiftOpen ?? save.schedule.open)) + '시간'} disabled={managerBusy} onPress={() => pick({ index, field: 'shift' })} />
                  <Action label="담당 조리기구" title={(recipes[worker.menu].product === 'fish' ? '붕어빵 틀 ' : '국화빵 틀 ') + position} size={font} height={fieldHeight}
                    disabled={managerBusy} onPress={() => pick({ index, field: 'equipment' })} />
                  <Action label={inactive ? '판매 제외 · 제조 중단(급여 지급)' : '담당 메뉴'} danger={inactive}
                    title={recipes[worker.menu].short} icon={food(worker.menu)} size={font} height={fieldHeight}
                    disabled={managerBusy} onPress={() => pick({ index, field: 'menu' })} />
                </View>
                <Action title="해고" danger size={font} disabled={managerBusy} onPress={() => {
                  setHired(undefined);
                  void staff(team.filter(w => w !== worker));
                }} />
                </ScrollView>
              </View>;
            })}
            {team.length < level.maxEmployees && <View style={[card, { alignItems: 'center', justifyContent: 'center', gap: small ? 5 : 7 }]}>
              <Frame />
              <View style={[s.plus, { width: small ? 42 : 50, height: small ? 38 : 44 }]}>
                <Text style={[s.text, { fontSize: small ? 32 : 44, color: muted }]}>+</Text>
              </View>
              <Text style={[s.text, { fontSize: font + 2 }]}>직원 추가 고용</Text>
              <Text numberOfLines={2} adjustsFontSizeToFit style={[s.text, { color: canHire ? muted : red,
                textAlign: 'center', fontSize: canHire ? font - 1 : font - 2 }]}>
                {canHire ? '예상 일급 ' + won(pay) : '배정할 조리기구가 없어요.\n가게 관리에서 틀 추가'}
              </Text>
              <View style={{ width: '100%' }}>
                <Action hire disabled={managerBusy || !canHire} title="고용하기" size={font + 3} height={small ? 44 : 52}
                  onPress={hire} />
              </View>
            </View>}
            {Array.from({ length: emptyCount }, (_, i) =>
              <View key={'empty-' + i} style={[s.vacant, { width: cardWidth }]}>
                <Image source={portrait} resizeMode="contain" style={{ width: face, height: face, tintColor: muted, opacity: 0.28 }} />
                <Text style={[s.text, { fontSize: guideSize, color: muted, opacity: 0.8 }]}>빈 고용 자리</Text>
              </View>)}
          </View>
          <View style={[s.row, s.footer, { height: small ? 38 : 46, marginTop: small ? 4 : 6 }]}>
            {error ? <Text accessibilityLiveRegion="polite" style={[s.text, { color: red, fontSize: font }]}>{error}</Text>
              : ['자동 제조 · 직접 판매', '급여는 개점 시 확정 (조기 마감 시에도 동일)'].map(note =>
                <Text key={note} numberOfLines={1} adjustsFontSizeToFit style={[s.text, { fontSize: guideSize, color: muted }]}>{note}</Text>)}
          </View>
        </View>
        {picker && picker.field !== 'shift' && selected && <View style={s.overlay}>
          <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="선택 취소" onPress={dismiss} />
          <View style={{ width: Math.min(360, frameWidth - 20), maxHeight: '94%', padding: 19 }}>
            <Frame />
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={[s.text, { fontSize: 17 }]}>직원 {picker.index + 1} · 담당 {picker.field === 'menu' ? '메뉴' : '조리기구'}</Text>
              <CloseButton onPress={dismiss} />
            </View>
            <ScrollView style={{ flexShrink: 1 }}>
              {picker.field === 'menu' ? menus.filter(id => recipes[id].product === recipes[selected.menu].product).map(menu =>
                <Action key={menu} title={recipes[menu].name} icon={food(menu)} selected={selected.menu === menu}
                  disabled={busy} onPress={() => {
                    void staff(team.map(w => w === selected ? { ...w, menu } : w));
                    pick(undefined);
                  }} />) : save.equipment.map(item => {
                const current = item.id === selected.equipmentId;
                const taken = !current && !free.includes(item);
                const menu = recipes[selected.menu].product === item.foodId ? selected.menu
                  : menus.find(id => recipes[id].product === item.foodId);
                return <Action key={item.id} title={(item.foodId === 'fish' ? '붕어빵 틀 ' : '국화빵 틀 ') + item.position + (taken ? ' · 다른 직원 담당 중' : '')}
                  selected={current} disabled={busy || taken || !menu} onPress={() => {
                    if (!menu) return;
                    void staff(team.map(w => w === selected ? { ...w, menu, equipmentId: item.id } : w));
                    pick(undefined);
                  }} />;
              })}
            </ScrollView>
          </View>
        </View>}
      </View>
      {picker?.field === 'shift' && selected && <View style={[s.overlay, {
        paddingLeft: inset.left, paddingRight: inset.right, paddingTop: inset.top, paddingBottom: inset.bottom,
      }]}>
        <ShiftPopup save={save} employee={selected} index={picker.index} close={dismiss} busy={busy}
          width={Math.min(720, Math.max(420, (width - inset.left - inset.right) * 0.65),
            width - inset.left - inset.right - 20)} height={Math.min(420, Math.max(278, h * 0.91), h - 12)}
          error={error} update={patch => void staff(team.map(worker => worker === selected ? { ...worker, ...patch } : worker))} />
      </View>}
    </View>
  </Modal>;
}

function ShiftPopup({ save, employee, index, close, busy, width, height, error, update }:
  { save: Save; employee: Employee; index: number; close: () => void; busy: boolean; width: number; height: number;
    error?: string | null; update: (patch: Partial<Employee>) => void }) {
  const { shiftOpen = save.schedule.open, shiftClose = save.schedule.close, off } = fitShift(save.schedule, employee);
  const { open: dayStart, close: dayEnd } = operatingHours(save);
  const periods = useDayDemand(save, dayStart, dayEnd);
  const busyDemand = Math.max(0, ...periods.map(period => period.perHour));
  const compact = height < 330;
  const labelSize = compact ? 11 : 13;
  return <View accessibilityViewIsModal style={{ width, height,
    gap: compact ? 8 : 11, paddingHorizontal: compact ? 17 : 22,
    paddingTop: compact ? 12 : 16, paddingBottom: compact ? 32 : 38 }}>
    <Frame edge={20} />
    <View style={[s.row, s.spread]}>
      <View style={s.row}>
        <Image source={art.prep_icon_clock} resizeMode="contain" style={{ width: 22, height: 22 }} />
        <Text accessibilityRole="header" style={[s.text, { fontSize: compact ? 16 : 18 }]}>직원 {index + 1} · 근무시간</Text>
      </View>
      <View style={{ width: 34 }}>
        <PopupAction compact square label="×" accessibilityLabel="닫기" locked={busy} onPress={close} />
      </View>
    </View>
    <View style={[s.row, { width: '40%' }]}>
      {[false, true].map(rest => <PopupAction compact key={String(rest)} label={(!!off === rest ? '✓ ' : '') + (rest ? '휴무' : '출근')}
        accessibilityLabel={rest ? '휴무' : '출근'} primary={!!off === rest} selected={!!off === rest}
        locked={busy} onPress={() => { if (!!off !== rest) update({ off: rest }); }} />)}
    </View>
    <View style={[s.shiftGraphPanel, { paddingHorizontal: compact ? 8 : 12, paddingVertical: compact ? 5 : 8 }]}>
      <View style={[s.row, s.spread]}>
        <Text accessibilityRole="header" style={[s.text, { fontSize: labelSize }]}>시간대별 예상 고객 수</Text>
        <View style={[s.row, { gap: compact ? 9 : 16 }]}>
          {([[demandColors.active, '근무 시간'], [demandColors.peak, '혼잡'], [demandColors.outside, '근무 외']] as const)
            .map(([color, label]) => <View key={label} style={s.row}>
              <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: color }} />
              <Text style={[s.text, { fontSize: compact ? 10 : 12, color: muted }]}>{label}</Text>
            </View>)}
        </View>
      </View>
      <View style={s.shiftChart}>
        <DemandChart {...{ dayStart, dayEnd, periods, busyDemand }} open={shiftOpen} end={shiftClose} resting={!!off} staff />
      </View>
    </View>
    <View style={[s.row, s.shiftControls, { gap: compact ? 11 : 16 }]}>
      {(['shiftOpen', 'shiftClose'] as const).map(key => {
        const opening = key === 'shiftOpen';
        const label = opening ? '출근 시간' : '퇴근 시간';
        const value = opening ? shiftOpen : shiftClose;
        return <View key={key} style={s.shiftColumn}>
          {!opening && <View pointerEvents="none" style={[s.shiftDivider, { left: compact ? -6 : -9 }]} />}
          <Text style={[s.text, { fontSize: labelSize }]}>{label}</Text>
          <Stepper compact locked={busy} label={label} value={<Text style={[s.text, s.shiftTime, { fontSize: compact ? 16 : 18 }]}>{time(value * 60)}</Text>}
            down={!off && value - 1 >= (opening ? save.schedule.open : shiftOpen + 1)}
            up={!off && value + 1 <= (opening ? shiftClose - 1 : save.schedule.close)}
            less={() => update({ [key]: value - 1 })} more={() => update({ [key]: value + 1 })} />
        </View>;
      })}
    </View>
    <View accessibilityLiveRegion="polite" style={[s.row, s.shiftSummary]}>
      <View style={[s.row, s.spread, { flex: 1, paddingRight: 12 }]}>
        <Text style={[s.text, { fontSize: labelSize }]}>총 근무시간</Text>
        <Text style={[s.text, { fontSize: compact ? 16 : 18 }]}>{off ? 0 : shiftClose - shiftOpen}시간</Text>
      </View>
      <View style={[s.row, s.spread, s.divider, { flex: 1, paddingLeft: 12 }]}>
        <View style={s.row}>
          <Image source={art.prep_icon_cash} resizeMode="contain" style={{ width: 18, height: 18 }} />
          <Text style={[s.text, { fontSize: labelSize }]}>예상 급여</Text>
        </View>
        <Text style={[s.text, { fontSize: compact ? 16 : 18 }]}>{won(wage(save, employee))}</Text>
      </View>
    </View>
    {!!error && <Text accessibilityLiveRegion="polite" style={[s.text, { color: red, fontSize: 12 }]}>{error}</Text>}
  </View>;
}

const s = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#180f1ba8', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  text: { fontFamily: 'MarketBold', color: ink, flexShrink: 1, includeFontPadding: false },
  spread: { justifyContent: 'space-between' },
  shiftGraphPanel: { flex: 1, gap: 3, borderWidth: 1, borderColor: '#bf93596b',
    borderRadius: 8, backgroundColor: '#fff4d94d' },
  shiftChart: { flex: 1, gap: 3 },
  shiftControls: { paddingHorizontal: 2, paddingTop: 2 },
  shiftColumn: { flex: 1 },
  shiftDivider: { position: 'absolute', top: 2, bottom: 2, width: 1, backgroundColor: '#bd905e' },
  shiftTime: { textAlign: 'center' },
  shiftSummary: { borderTopWidth: 1, borderColor: '#bd905e', paddingTop: 7 },
  summary: { backgroundColor: '#ebcf9f99', borderColor: '#c69560', borderWidth: 1, borderRadius: 8, gap: 0 },
  divider: { borderLeftWidth: 1, borderLeftColor: '#bd905e' },
  fields: { borderColor: '#c6956099', borderTopWidth: 1, borderBottomWidth: 1 },
  vacant: { backgroundColor: '#a578501c', borderWidth: 1, borderColor: '#a5785066', borderRadius: 10,
    alignItems: 'center', justifyContent: 'center', gap: 6 },
  footer: { borderTopWidth: 1, borderColor: '#b18b56', justifyContent: 'space-between', paddingBottom: 18, paddingHorizontal: 6 },
  plus: { backgroundColor: '#efd9b6', borderStyle: 'dashed', borderColor: '#a57850', borderRadius: 10,
    borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
