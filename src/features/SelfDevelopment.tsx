import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { landscapeArt as art } from '../components/landscapeArt';
import { Art, rect, type Rect } from '../components/ScaledArt';
import { PrepHeaderButton } from '../components/PrepHeaderButton';
import { won } from '../components/ui';
import { primaryEffectPreview } from './abilityEffects';
import { growthCaps, statKeys, statLabels, type Stat } from '../config/balance';
import { activities, developmentRule } from '../config/selfDevelopment';
import { forecastShift } from '../engine/game';
import { developedStat, developmentIssue } from '../engine/selfDevelopment';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';

const order: Stat[] = ['looks', 'capital', 'luck', 'personality', 'cooking', 'stamina'];
const icons: Record<Stat, number> = {
  looks: require('../../assets/pocha/preparation/self_development/icon_self_development_haircut.png'),
  capital: art.prep_icon_cash,
  luck: require('../../assets/pocha/preparation/self_development/icon_self_development_luck.png'),
  personality: art.prep_icon_visitors,
  cooking: require('../../assets/pocha/food/bungeoppang/fish_cooked.png'),
  stamina: require('../../assets/pocha/preparation/self_development/icon_self_development_exercise.png'),
};

const closeArt = require('../../assets/pocha/preparation/popups/popup_red_square.png');
const ink = '#4c2d1b', muted = '#79553b', light = '#fff4da', red = '#9e4b35';
// Place shared icons by their visible bounds, excluding transparent padding.
function iconBox([x, y, width, height]: Rect, canvas: [number, number], [left, top, artWidth, artHeight]: Rect): Rect {
  const fit = Math.min(width / artWidth, height / artHeight);
  return [
    x + (width - artWidth * fit) / 2 - left * fit,
    y + (height - artHeight * fit) / 2 - top * fit,
    canvas[0] * fit,
    canvas[1] * fit,
  ];
}

const cardIconBoxes: Record<Stat, Rect> = {
  looks: [10.5, 9.5, 60, 60],
  capital: iconBox([14, 12, 53, 55], [96, 96], [16, 18, 63, 60]),
  luck: [10.5, 9.5, 60, 60],
  personality: iconBox([14, 12, 53, 55], [96, 96], [13, 19, 69, 57]),
  cooking: iconBox([14, 12, 53, 55], [324, 216], [2, 21, 320, 174]),
  stamina: [10.5, 9.5, 60, 60],
};
const chanceIconBox = iconBox([78, 72, 34, 31], [96, 96], [5, 3, 86, 90]);
const cashIconBox = iconBox([597, 73, 31, 31], [96, 96], [16, 18, 63, 60]);

export function SelfDevelopment({ save, compact }: { save: Save; compact: boolean }) {
  const [open, setOpen] = useState(false);
  const [selection, select] = useState<{ stat: Stat; save: Save }>();
  const [result, setResult] = useState('');
  const busy = useGame(s => s.busy);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scale = Math.min((width - insets.left - insets.right) / 844, (height - insets.top - insets.bottom) / 390);
  const available = save.development?.available ?? 0;
  const { interval, maximum } = developmentRule;
  const allGranted = (save.development?.granted ?? 0) >= maximum;
  const survived = save.survivedDays ?? save.day - 1;
  const elapsed = allGranted ? interval : Math.max(0, Math.min(interval, survived - (save.development?.lastDay ?? 0)));
  const awards = statKeys.filter(stat => save.initialLimitAwards?.[stat] === save.day).map(stat => statLabels[stat]);
  const notice = result || (awards.length ? awards.join(' · ') + ' 초기 배분 상한 +1'
    : save.day > 1 && save.development?.lastDay === save.day - 1 ? '새 기회 +1 획득!' : '');
  const selectedActivity = selection && activities[selection.stat];
  const expectedUnpaid = selection && selectedActivity &&
    forecastShift({ ...selection.save, cash: selection.save.cash + selectedActivity.cash }).expectedUnpaid;

  function close() {
    if (busy) return;
    if (selection) select(undefined);
    else { setOpen(false); setResult(''); }
  }

  async function confirmActivity() {
    if (!selection || busy) return;
    const { stat, save: before } = selection;
    const ok = await useGame.getState().develop(before, stat);
    const after = useGame.getState().save;
    const expanded = after?.initialLimitAwards?.[stat] !== before.initialLimitAwards?.[stat];
    select(undefined);
    setResult(ok ? '활동 완료 · 능력치 +1' + (expanded ? ' · 초기 배분 상한 +1' : '') : '실행하지 못했습니다. 상태를 확인하세요.');
  }

  function label(value: string, box: Rect, size: number, color = ink, align: 'left' | 'center' | 'right' = 'left', bold = true) {
    return <View style={[rect(box, scale), styles.middle]}>
      <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1}
        style={[styles.text, { fontFamily: bold ? 'MarketBold' : 'MarketRegular', fontSize: size * scale, color, textAlign: align }]}>{value}</Text>
    </View>;
  }

  function button(title: string, box: Rect, onPress: () => void, disabled = false, accessibilityLabel = title) {
    return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled }}
      disabled={disabled} onPress={onPress} style={rect(box, scale)}>
      {({ pressed }) => <>
        {title === '×'
          ? <Art source={closeArt} box={[0, 0, box[2], box[3]]} scale={scale} />
          : <Art source={disabled ? art.prep_start_button_disabled : pressed ? art.prep_start_button_pressed : art.prep_start_button}
            box={[0, 0, box[2], box[3]]} scale={scale} caps={[492, 186, 38, 9]} />}
        {label(title, [0, 0, box[2], box[3]], title === '×' ? 24 : disabled ? 13.8 : 15, light, 'center')}
      </>}
    </Pressable>;
  }

  function statChange(currentSave: Save, stat: Stat) {
    const current = currentSave.currentStats[stat];
    return statLabels[stat] + ' ' + current + (current < growthCaps[stat] ? ' → ' + developedStat(current, stat) : '');
  }

  function money(cash: number) {
    return (cash > 0 ? '보상  ' : '비용  ') + won(Math.abs(cash));
  }

  return <>
    <PrepHeaderButton label="자기계발" accessibilityLabel={`자기계발 · 보유 ${available}회`} weight={1.65}
      compact={compact} onPress={() => setOpen(true)}
      icon={<Image source={require('../../assets/pocha/recipes/navigation/recipe_closed_book_trimmed.png')}
        resizeMode="contain" style={{ width: compact ? 13 : 21, height: compact ? 17 : 24 }} />}
      accessory={<Text style={[styles.count, available > 0 && styles.available, { fontSize: compact ? 10 : 13 }]}>{available}</Text>} />
    <Modal supportedOrientations={['landscape-left', 'landscape-right']} visible={open} transparent onRequestClose={close}>
      <View style={[styles.backdrop, { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }]}>
        <View accessibilityViewIsModal style={{ width: 844 * scale, height: 390 * scale }}>
          <View pointerEvents={selection ? 'none' : 'auto'} accessibilityElementsHidden={!!selection} importantForAccessibility={selection ? 'no-hide-descendants' : 'auto'} style={StyleSheet.absoluteFill}>
            <Art source={art.prep_forecast_ledger} box={[47, 9, 750, 371]} scale={scale} caps={[900, 396, 61, 20]} />
            <Art source={art.prep_header} box={[271, 19, 302, 35]} scale={scale} caps={[642, 114, 30, 9]} />
            {label('자기계발', [271, 19, 302, 35], 23, light, 'center')}
            {button('×', [751, 24, 28, 28], close, busy, '자기계발 닫기')}
            <View style={[rect([68, 62, 708, 49], scale), styles.summary, { borderRadius: 7 * scale, borderWidth: 0.8 * scale }]} />
            <View style={[rect([218, 71, 0.67, 32], scale), styles.divider]} />
            <View style={[rect([585, 71, 0.67, 32], scale), styles.divider]} />
            <Art source={art.prep_icon_recipe} box={chanceIconBox} scale={scale} />
            {label('보유 기회', [121, 66, 90, 20], 12.5, muted)}
            {label(available + '회', [121, 82, 65, 26], 22)}
            {available === 0 && label('기회 부족', [158, 86, 57, 19], 10.5, red)}
            {label(allGranted ? '기회 지급 완료' : '다음 기회까지', [232, 65, 106, 23], 13.2, muted)}
            {!allGranted && label(interval - elapsed + '일', [338, 65, 70, 23], 16.5)}
            {label(`${elapsed} / ${interval}일`, [455, 65, 116, 23], 12.7, muted, 'right', false)}
            <Art source={art.prep_survival_gauge_empty} box={[232, 91, 339, 9]} scale={scale} caps={[720, 30, 12, 4]} />
            {elapsed > 0 && <Art source={art.prep_survival_gauge_filled} box={[232, 91, 339 * elapsed / interval, 9]} scale={scale} caps={[720, 30, 12, 4]} />}
            <Art source={art.prep_icon_cash} box={cashIconBox} scale={scale} />
            {label('보유 자금', [638, 66, 120, 20], 12.5, muted)}
            {label(won(save.cash), [638, 84, 120, 24], 19, ink, 'right')}
            {order.map((stat, index) => {
              const x = 68 + index % 3 * 239;
              const y = 117 + Math.floor(index / 3) * 125;
              const { name, cash } = activities[stat];
              const issue = developmentIssue(save, stat);
              const effect = primaryEffectPreview(save, stat);
              const title = issue === '성장 상한 도달' ? '최대 도달' : available > 0 && issue ? issue : '선택';
              return <View key={stat} style={rect([x, y, 230, 117], scale)}>
                <Art source={art.prep_menu_button_default} box={[0, 0, 230, 117]} scale={scale} caps={[492, 90, 32, 10.5]} />
                <Art source={icons[stat]} box={cardIconBoxes[stat]} scale={scale} />
                {label(name, [79, 6, 138, 24], 16)}
                {label(statChange(save, stat), [79, 26, 138, 18], 12.7, '#64462e', 'left', false)}
                {!!effect && label(effect, [79, 44, 138, 16], 11.6, '#426f41', 'left', false)}
                {label(money(cash), [79, 60, 138, 18], 12.8, cash > 0 ? '#4c7241' : red)}
                {button(title, [12, 81, 206, 28], () => { select({ stat, save }); setResult(''); }, busy || !!issue, name + ' ' + title)}
              </View>;
            })}
            <View accessibilityLiveRegion="polite" style={rect([68, 359, 708, 15], scale)}>
              {!!notice && label(notice, [0, 0, 708, 15], 10.5, ink, 'center')}
            </View>
          </View>
          {selection && selectedActivity && <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.confirmBackdrop]}>
            <Art source={art.prep_forecast_ledger} box={[205, 111, 434, 168]} scale={scale} caps={[900, 396, 61, 20]} />
            {label(selectedActivity.name, [227, 125, 390, 26], 21, ink, 'center')}
            {label(statChange(selection.save, selection.stat) + '  ·  ' + money(selectedActivity.cash), [227, 153, 390, 24], 15, ink, 'center')}
            {label('활동 후 남은 기회 ' + ((selection.save.development?.available ?? 0) - 1) + '회', [227, 177, 390, 22], 13, muted, 'center')}
            {!!expectedUnpaid && label('활동 후 필수 지출 미납이 예상됩니다.', [227, 201, 390, 21], 13, red, 'center')}
            {button('취소', [240, 232, 170, 30], close, busy)}
            {button('확정', [434, 232, 170, 30], confirmActivity, busy)}
          </View>}
        </View>
      </View>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(26,18,28,0.54)' },
  confirmBackdrop: { backgroundColor: 'rgba(26,18,28,0.54)' },
  middle: { justifyContent: 'center' },
  text: { includeFontPadding: false },
  summary: { backgroundColor: '#ecd1a4', borderColor: '#b8905a' },
  divider: { backgroundColor: '#c39c6a' },
  count: { color: '#66442f', fontFamily: 'MarketBold', borderWidth: 1, borderColor: '#b89972',
    borderRadius: 6, backgroundColor: '#f4dfbd', paddingHorizontal: 4, textAlign: 'center' },
  available: { color: '#4a2516', borderColor: '#a66c27', backgroundColor: '#ffce72' },
});
