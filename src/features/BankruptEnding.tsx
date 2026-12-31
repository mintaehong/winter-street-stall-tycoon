import { Image } from '../components/GameImage';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { landscapeArt as art } from '../components/landscapeArt';
import { art as reports } from '../components/reportArt';
import { totalOperatingDays, winterDay } from '../engine/calendar';
import { stageAt } from '../engine/fame';
import type { report } from '../engine/report';
import type { Save } from '../types/game';
import { defaultRecipes } from '../config/progression';

const background = require('../../assets/pocha/reports/daily/bg_preparation.png');
const titleIcon = require('../../assets/pocha/preparation/dashboard/icon_title.png');
const missed = require('../../assets/pocha/reports/daily/icon_daily_settlement_missed_customers.png');
const ink = '#56351F', loss = '#8E4834', green = '#285A32', cream = '#FFF4D9';
type Value = number | undefined;
const format = (v: Value, unit = '원', signed = false) => v === undefined ? '—' :
  (signed && v > 0 ? '+' : '') + v.toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + unit;
const tone = (v: Value) => !v ? ink : v > 0 ? green : loss;
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const rule = { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#BD8B56' };
// Native percentage sizing subtracts the parent's padding. Resolve the outer
// edges first so artwork spans the full panel, including its text insets.
const frame = (source = art.prep_forecast_ledger, mode: 'stretch' | 'cover' = 'stretch') =>
  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image accessible={false} source={source} resizeMode={mode} style={{ width: '100%', height: '100%' }} />
  </View>;

// Stretch only the center of the ledger so its wooden edges stay narrow.
function LedgerPaper({ width, height, edge }: { width: number; height: number; edge: number }) {
  const middle = width - 2*edge;
  const slices = [
    [edge, edge*10, 0],
    [middle, middle/0.8, -middle/8],
    [edge, edge*10, -edge*9],
  ] as const;
  return <View pointerEvents="none" style={{ flexDirection: 'row' }}>
    {slices.map(([span, imageWidth, left], index) =>
      <View key={index} style={{ width: span, height, overflow: 'hidden' }}>
        <Image accessible={false} source={art.prep_forecast_ledger} resizeMode="stretch"
          style={{ width: imageWidth, height, left }} />
      </View>)}
  </View>;
}

type Props = {
  save: Save; r: ReturnType<typeof report>; proceed?: () => void; title?: () => void;
  busy?: boolean; error?: string | null;
};

export function BankruptEnding({ save, r, proceed, title, busy, error }: Props) {
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const w = Math.min(1100, screen.width - insets.left - insets.right);
  const h = Math.min(screen.height - insets.top - insets.bottom, w * 0.59);
  const small = w <= 700 || h <= 340;
  const x = w / (small ? 568 : 844);
  const footer = Math.max(44, 48 * h / 390);
  const y = (h - footer) / (small ? 276 : 342);
  const scale = Math.min(x, y);
  const size = (normal: number, compact: number) => (small ? compact : normal) * scale;
  const box = (left: number, top: number, width: number, height: number) => ({
    position: 'absolute' as const, left: left*x, top: top*y, width: width*x, height: height*y,
  });
  const text = (value: string, fontSize: number, color = ink, right = false, lines = 1) =>
    <Text allowFontScaling={false} adjustsFontSizeToFit numberOfLines={lines}
      style={{ fontFamily: 'MarketBold', fontSize, color, includeFontPadding: false,
        flexShrink: 1, textAlign: right ? 'right' : 'left', fontVariant: ['tabular-nums'] }}>{value}</Text>;
  const icon = (source: number, width: number) =>
    <Image accessible={false} source={source} resizeMode="contain" style={{ width, height: width }} />;
  const head = (source: number, label: string) =>
    <View style={[row, rule, { height: (small ? 21 : 29)*y, gap: 4*scale }]}>
      {icon(source, size(23,16))}{text(label, size(17,13))}
    </View>;
  const day = save.bankruptcyDay ?? save.day;
  const unpaid = save.history.find(v => v.day === day)?.payment?.unpaid;
  const average = r.days && r.profit !== undefined ? Math.round(r.profit / r.days) : undefined;
  const finance = [
    ['누적 매출', format(r.revenue), ink],
    ['누적 영업이익', format(r.operating,'원',true), tone(r.operating)],
    ['누적 필수 지출', format(r.mandatory), ink],
    ...(r.wages ? [['직원 급여 합계', format(r.wages), ink] as const] : []),
    ['누적 투자금', format(r.totalInvestment), ink],
    ['최고 일일 순이익', format(r.peakProfit,'원',true), tone(r.peakProfit)],
  ] as const;
  const operations = [
    [art.fish_cooked, '누적 판매량', format(r.sold,'개'), ink],
    [art.prep_icon_visitors, '누적 구매 고객', format(r.buyers,'명'), ink],
    [missed, '놓친 손님', format(r.lost,'명'), loss],
    [art.prep_icon_normal, '제조 성공률', format(r.success,'%'), r.success === undefined ? ink : green],
    [art.fish_burnt, '누적 폐기량', format(r.waste,'개'), loss],
    [art.prep_icon_cash, '일평균 순이익', format(average,'원',true), tone(average)],
  ] as const;
  const unlocked = new Set([...Object.keys(save.growth?.recipes ?? {}),
    ...save.history.flatMap(v => v.unlockedRecipes ?? [])]);
  defaultRecipes.forEach(id => unlocked.delete(id));
  const titles = new Set(save.runTitles ?? Object.keys(save.growth?.titles ?? {}));
  const growth: [number,string,string][] = [
    [art.prep_icon_stall, '최고 가게 규모', 'Lv.' + save.stallLevel],
    [art.prep_icon_fame, '최고 유명세', stageAt(save.fame.peak).name],
  ];
  if (unlocked.size) growth.push([art.prep_icon_recipe, '신규 해금 레시피', unlocked.size + '종']);
  if (titles.size) growth.push([titleIcon, '신규 획득 칭호', titles.size + '개']);

  const upper = small ? box(0,42,568,176) : box(0,55,844,202);
  const lower = small ? box(0,222,568,46) : box(0,263,844,61);
  const divider = { backgroundColor: '#AE7749', opacity: 0.72 };
  // Keep all three totals on the same baseline above the wooden sill.
  const bottomInset = (small ? 25 : 31)*y;
  const totalHeight = (small ? 22 : 26)*y;
  const bodyBottom = upper.height - bottomInset;
  const totalRow = { height: totalHeight };
  const main = (left: number, width: number) => ({
    ...box(left, small ? 42 : 55, width, small ? 176 : 202),
    paddingTop: (small ? 9 : 8)*y, paddingBottom: bottomInset,
    paddingHorizontal: (small ? 15 : 26)*x,
  });
  const photoWidth = (small ? 52 : 81)*x;
  const photoHeight = (small ? 66 : 83)*y;
  // Center the source viewbox [0,410,1170,1358] inside the photo.
  const crop = Math.max(photoWidth / 1170, photoHeight / 1358);
  const track = (small ? 144 : 204)*x;
  const fill = Math.max(0, Math.min(1, r.survived / totalOperatingDays));
  const labelSize = size(12.2,9.5);
  // Web does not implement adjustsFontSizeToFit. Reserve space for the sign and currency.
  const fit = (value: string, preferred: number, width: number) =>
    Math.min(preferred, width / (value.length*0.65 + 0.7));
  const net = format(r.profit, '원', true);
  const netWidth = (small ? 150 : 226)*x - 5.5*labelSize;
  const netSize = fit(net, size(18.5,13), netWidth);
  const button = (retry: boolean) => {
    const width = (retry ? small ? 182 : 240 : small ? 93 : 129)*x;
    const action = retry ? proceed : title;
    const label = retry ? '다시 도전하기' : '타이틀로';
    return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={busy || !action}
      onPress={action} style={{ width, height: footer, alignItems: 'center', justifyContent: 'center' }}>
      {({ pressed }) => <>
        <View style={{ position: 'absolute', width, height: retry || small ? footer : footer*0.86 }}>
          {frame(retry ? busy ? art.prep_start_button_disabled : pressed ? art.prep_start_button_pressed : art.prep_start_button
            : pressed ? art.prep_menu_button_pressed : art.prep_menu_button_default)}
        </View>
        {text(label, retry ? size(18.5,15) : size(15.2,12), retry ? cream : ink)}
      </>}
    </Pressable>;
  };
  return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: insets.top,
    paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }}>
    {frame(background, 'cover')}
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#171A2A18' }]} />
    <View style={{ width: w, height: h }}>
      <View style={[small ? box(162,5,244,32) : box(275,6,294,43), { alignItems: 'center', justifyContent: 'center' }]}>
        {frame(art.prep_header)}{text('폐업 · 영업 종료', size(21,16), cream)}
      </View>
      {[upper, lower].map((panel, index) =>
        <View key={index} style={panel}>
          <LedgerPaper width={panel.width} height={panel.height} edge={(small ? 23 : 32)*x} />
        </View>)}
      <View style={[small ? box(185,55,1,138) : box(263,70,1,156), divider]} />
      <View style={[small ? box(377,55,1,138) : box(552,70,1,156), divider]} />
      <View style={[small ? box(185,228,1,32) : box(263,271,1,42), divider]} />
      <View style={small ? box(12,42,170,176) : box(18,55,242,202)}>
        <View style={[small ? box(11,13,52,66) : box(16,14,81,83), { overflow: 'hidden', borderRadius: 4,
          backgroundColor: '#795338' }]}>
          <Image source={reports.bg_ending_bankrupt} style={{ width: 1170*crop, height: 2520*crop,
            left: (photoWidth-1170*crop)/2, top: photoHeight/2-1089*crop }} />
          <View style={[StyleSheet.absoluteFill, { borderRadius: 4, borderWidth: 2, borderColor: '#795338' }]} />
        </View>
        <View style={[small ? box(65,13,92,66) : box(100,14,121,83), { justifyContent: 'space-evenly', alignItems: 'center' }]}>
          {text('생존 기간', size(14,11))}
          {text(r.survived+'일', size(34,27))}
          {text('/ '+totalOperatingDays+'일', size(15,12),'#795233')}
        </View>
        <View style={small ? box(13,82,144,7) : box(18,100,204,8)}>
          {frame(art.prep_survival_gauge_empty)}
          <View style={{ width: track*fill, height: '100%', overflow: 'hidden' }}>
            <Image source={art.prep_survival_gauge_filled} resizeMode="stretch" style={{ width: track, height: '100%' }} />
          </View>
        </View>
        <View style={[small ? box(15,90,140,0) : box(22,109,196,0), { height: bodyBottom - (small ? 90 : 109)*y }]}>
          {['폐업 시점','폐업 원인','미납 금액'].map((label,i) =>
            <View key={label} style={[row, i === 0 && rule, i === 2 ? totalRow : { flex: 1 }, { justifyContent: 'space-between' }]}>
              <View style={row}>
                {i === 2 && icon(art.prep_icon_bankruptcy,size(21,14))}
                {text(label,labelSize)}
              </View>
              {text([save.year+'년 차 겨울 '+winterDay(day)+'일','필수 지출 미납',format(unpaid)][i]!,
                i === 2 ? fit(format(unpaid),size(19.5,13),(small ? 84 : 120)*x) : size(12.5,10), i ? loss : ink,true)}
            </View>)}
        </View>
      </View>
      <View style={small ? main(188,186) : main(267,282)}>
        {head(art.prep_icon_yesterday,'경영 성과')}
        {finance.map(([label,value,color],i) =>
          <View key={label} style={{ flex: 1, flexDirection: small && (i === 2 || value.length > 10) ? 'column' : 'row',
            alignItems: small && (i === 2 || value.length > 10) ? 'stretch' : 'center', justifyContent: 'space-between' }}>
            <View style={row}>{text(label,labelSize)}{i === 2 && text('  (청구액)',size(9,8),'#795233')}</View>
            {text(value,small ? size(14.1,11) : fit(value,14.1*scale, (i === 2 ? 116 : 133)*x),color,true)}
          </View>)}
        <View style={[row, { ...totalRow, paddingHorizontal: 7*x, marginHorizontal: -7*x, justifyContent: 'space-between' }]}>
          {frame(art.prep_profit_strip)}
          <View>{text('누적 순이익',labelSize)}</View>
          {text(net,netSize,tone(r.profit),true)}
        </View>
      </View>
      <View style={small ? main(380,176) : main(556,271)}>
        {head(art.prep_icon_forecast,'영업 성과')}
        {operations.map(([source,label,value,color],i) =>
          <View key={label} style={[row, i === operations.length - 1 ? totalRow : { flex: 1 }, { gap: 3*scale }]}>
            {icon(source,size(20,13))}
            <View style={{ flex: 1, flexDirection: small && value.length > 9 ? 'column' : 'row', justifyContent: 'space-between' }}>
              <View>{text(label,labelSize)}</View>{text(value,small ? 11*scale : fit(value,14.4*scale,108*x),color,true)}
            </View>
          </View>)}
      </View>
      <View style={[small ? box(12,222,170,46) : box(18,263,242,61),
        { paddingHorizontal: (small ? 15 : 22)*x, justifyContent: 'center', paddingBottom: 3*y }]}>
        {text('사장님의 한마디',size(12.2,10),'#795233')}
        {text('“이번에는 여기까지인가 봐.\n다음에는 더 오래 버텨보자.”',size(12.4,10),ink,false,2)}
      </View>
      <View style={[small ? box(188,222,368,46) : box(267,263,560,61),
        { paddingHorizontal: (small ? 15 : 26)*x, justifyContent: 'center', paddingBottom: 3*y }]}>
        {text('이번 도전의 성장',size(12.2,10))}
        <View style={row}>
          {growth.map(([source,label,value]) => <View key={label} style={[row, { flex: 1, gap: 3*scale }]}>
            {icon(source,size(25,13))}
            <View style={{ flex: 1 }}>
              {text(label,size(10.3,8.9))}{text(value,size(14.6,11.5),ink,false,2)}
            </View>
          </View>)}
        </View>
      </View>
      <View style={[row,{ position: 'absolute', bottom: (small ? 5 : 10)*y, alignSelf: 'center', gap: 9*x }]}>
        {button(true)}{button(false)}
      </View>
      {!!error && <View style={{ position: 'absolute', top: 0, backgroundColor: ink }}>{text(error,13,cream,false,2)}</View>}
    </View>
  </View>;
}
