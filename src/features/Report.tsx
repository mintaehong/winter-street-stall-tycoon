import { useState } from 'react';
import { stageAt } from '../engine/fame';
import { fameEnabled } from '../config/fame';
import { Image, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Button, won } from '../components/ui';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { art } from '../components/reportArt';
import { titleArt } from '../components/titleArt';
import { recipeArt } from '../components/recipeArt';
import { Action, Fold, Label, Label as Note, Paper, Picture, Plate, cream, ink, line, muted, red, spread, tone } from '../components/Ledger';
import { winterDay } from '../engine/calendar';
import { balance } from '../config/balance';
import { statKeys, statLabels } from '../config/balance';
import { recipes, titles } from '../config/progression';
import { dailyExpenses } from '../engine/economy';
import { comparison, report } from '../engine/report';
import type { Save } from '../types/game';

const missing = '데이터 없음';
type Value = number | undefined;
const format = (n: Value, unit = '원') => n === undefined ? missing :
  n.toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + unit;
const signed = (n: number, unit = '원') => (n > 0 ? '+' : '') + format(n, unit);
const sections = ['경영 실적 상세', '손익 및 현금 흐름', '상품별 판매 실적', '레시피 및 칭호', '전년 비교'];
const fields = [
  ['revenue', '매출', '원'], ['operating', '영업이익', '원'], ['profit', '순이익', '원'],
  ['sold', '판매량', '개'], ['cash', '마감 자금', '원'], ['averageVisits', '일평균 방문', '명'], ['mandatory', '필수 지출', '원'],
] as const;

function Lines({ rows }: { rows: [string, Value, string?][] }) {
  return <View style={{ gap: 5, padding: 12, backgroundColor: '#efc28c77', borderRadius: 8 }}>
    {rows.map(([label, value, unit]) => <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <Note>{label}</Note>
      <Text style={{ color: value !== undefined && value < 0 ? red : ink, fontWeight: '800' }}>{format(value, unit)}</Text>
    </View>)}
  </View>;
}

type Summary = ReturnType<typeof report>;
function Period({ previous, current }: { previous: Summary; current: Summary }) {
  return <Label center size={13} color={muted}>전년 {previous.days}일 전체 · 올해 {current.days}일 누적
    {previous.days !== current.days ? '\n집계 기간이 달라 증감률은 표시하지 않습니다.' : ''}</Label>;
}

function Details({ save, year, r, initialSection = -1 }: { save: Save; year?: number; r: Summary; initialSection?: number }) {
  const [open, setOpen] = useState(initialSection);
  const previous = year && year > 1 ? report(save, year - 1) : undefined;
  const average = (n: Value) => n === undefined || !r.days ? undefined : Math.round(n / r.days);
  const initial = save.career?.initialStats ?? save.character.stats;
  const list = (names?: string[]) => names?.join(' · ') || (names && (!year || r.tracked) ? '없음' : missing);
  const hints = ['영업일 · 고객 · 판매 수량', '수입 · 지출 · 현금 변화', '상품별 판매량과 매출',
    year && !r.tracked ? '기록된 획득 내역 보기' : '레시피 ' + format(r.recipes?.length, '종') + ' · 칭호 ' + format(r.titles?.length, '개'), '매출 · 이익 · 판매 · 자금'];
  const icons = [art.receipt_icon, art.cash_icon, art.sales_icon, art.recipe_icon, art.profit_icon];
  return <>
    {sections.map((label, index) => index === 4 && !previous ? null :
      <Fold key={label} title={year && index === 3 ? '신규 ' + label : label} hint={hints[index]!} icon={icons[index]!}
        expanded={open === index} toggle={() => setOpen(open === index ? -1 : index)}>
          {index === 0 && <Lines rows={[
            ['완료 영업일', r.days, '일'], ['생존 영업일', r.survived, '일'], ['판매', r.sold, '개'], ['입장', r.visits, '명'], ['구매', r.buyers, '명'], ['입장 후 이탈', r.lost, '명'],
            ['방문 시도', r.attempts, '명'], ['만석', r.overflow, '명'], ['시간 초과', r.timedOut, '명'],
            ['마감 미처리', r.closing, '명'], ['주문 완료율', r.completion, '%'],
            ['제조 성공', r.made, '개'], ['제조 실패', r.failed, '개'], ['제조 성공률', r.success, '%'],
            ['최고 품질', r.best, '개'], ['폐기 (실패 포함)', r.waste, '개'], ['흑자', r.positive, '일'], ['적자', r.negative, '일'],
            ['일평균 방문', r.averageVisits, '명'], ['일평균 매출', average(r.revenue)], ['일평균 순이익', average(r.profit)],
            ['최고 일매출', r.peakRevenue], ['최고 일영업이익', r.peakOperating], ['최고 일순이익', r.peakProfit],
          ]} />}
          {index === 0 && fameEnabled && <>
            <Lines rows={[
              [year ? '연초 유명세' : '시작 유명세', r.fameStart, '점'],
              [year ? '연말 유명세' : '종료 유명세', r.fameEnd, '점'],
              ['유명세 변화', r.fameChange, '점'], [year ? '연간 최고 유명세' : '회차 최고 유명세', r.famePeak, '점'],
            ]} />
            <Note>최고 단계 · {r.famePeak === undefined ? missing : stageAt(r.famePeak).name}</Note>
            {year && <Note>회차 최고 · {r.runPeak === undefined ? missing : r.runPeak + '점 (' + stageAt(r.runPeak).name + ')'}</Note>}
          </>}
          {index === 0 && (r.levels?.map(v => <Note key={v.level}>Lv.{v.level} · {v.days}일 · 입장 {v.visits}명 · 구매 {v.buyers}명 · 만석 {v.overflow}명 · 매출 {format(v.revenue)}</Note>) ?? <Note>규모별 실적 데이터 없음</Note>)}
          {index === 1 && <>
            <Note>손익 · 실패와 폐기 손실은 재료 원가에 포함됩니다.</Note>
            <Lines rows={[
              ['누적 매출', r.revenue], ['재료 원가', r.ingredients], ['그중 실패·폐기', r.loss], ['재료 만료', r.expired], ['영업이익', r.operating],
              ['생활비', r.living], ['가게 유지비', r.upkeep], ['기타 고정비', r.fixed], ['필수 지출 합계', r.mandatory], ['순이익', r.profit],
            ]} />
            <Note>현금 흐름</Note>
            <Lines rows={[
              ['시작 자금', r.opening], ['매출', r.revenue], ['제조 실패 환급', r.refunds], ['재료 구매', r.purchases],
              ['가게 확장', r.expansion], ['조리기구 구매 ' + r.equipmentPurchases.length + '회', r.equipmentCost],
              ['레시피 구매', r.investment], ['기타 투자', r.otherInvestment], ['투자 합계', r.totalInvestment], ['필수 지출 납부', r.paid], ['마감 자금', r.cash],
            ]} />
            <Note>가게 Lv.{r.startLevel} → Lv.{r.endLevel} · 확장 {r.expansions.length}회</Note>
            <Note>마감 기준 보유 · {r.owned.map(item => '붕어빵 틀 ' + item.position).join(', ')}</Note>
            {r.equipmentPurchases.map(item => <Note key={item.id}>누적 {item.day}일 · 붕어빵 틀 {item.position} 구매 · {won(item.price)}</Note>)}
            {r.expansions.map(e => <Note key={e.id}>{e.year}년 차 겨울 {e.winterDay}일 · Lv.{e.from} → {e.to} · {won(e.cost)} · 잔액 {won(e.cashAfter)}</Note>)}
          </>}
          {index === 2 && <>
            <Note>묶음 결제액은 상품별 정상가 비중으로 나눕니다. 속재료를 넣기 전 폐기는 전체 수량에만 포함됩니다.</Note>
            {r.products.filter(p => p.sold || p.made || p.discarded || p.revenue).map(p => <View key={p.id}>
              <View style={line}><Picture source={recipeArt(p.id)?.finished ?? (p.id === 'beans' ? art.food_red_bean : art.food_custard)} />
                <Note>{recipes[p.id].name}</Note></View>
              <Lines rows={[[ '판매', p.sold, '개'], ['매출', p.revenue], ['제조 성공', p.made, '개'],
                ['폐기 (실패 포함)', p.discarded, '개'], ['실패', p.failed, '개']]} />
            </View>)}
            {!r.products.some(p => p.sold || p.made || p.discarded || p.revenue) &&
              <Note>{r.sold === 0 && r.made === 0 && r.waste === 0 ? '상품 실적 없음' : missing}</Note>}
          </>}
          {index === 3 && <>
            {year && r.tracked && !r.recipes?.length && !r.titles?.length ? <Note>이번 연차에 새로 획득한 항목 없음</Note> : null}
            {year && !r.tracked ? <Note>획득 시점이 기록된 항목만 표시합니다.</Note> : null}
            <Note>{year ? '신규 해금' : '보유 레시피'} · {list(r.recipes?.map(id => recipes[id].name))}</Note>
            <Note>획득 칭호 · {list(r.titles?.map(id => titles[id].name))}</Note>
            {!year && <><Note>능력치 · 초기 → 최종</Note>
              {statKeys.map(k => <Note key={k}>{statLabels[k]}　{initial[k]} → {save.currentStats[k]}</Note>)}</>}
          </>}
          {index === 4 && previous && <>
            <Period previous={previous} current={r} />
            <Note>전년 → 올해 · 증감 (전년 절댓값 기준)</Note>
            {fields.map(([key, name, unit]) => {
              const c = comparison(r[key], previous[key]);
              return <View key={key}>
                <Note>{name}　{format(previous[key], unit)} → {format(r[key], unit)}</Note>
                {c && <Text style={{ color: tone(c.delta) }}>{signed(c.delta, unit)} {previous.days === r.days && c.percent !== undefined ? '(' + signed(c.percent, '%') + ')' : ''}</Text>}
              </View>;
            })}
          </>}
      </Fold>)}
  </>;
}

const panel = { paddingHorizontal: 16, paddingVertical: 12, justifyContent: 'center' } as const;
const amount = (n: Value) => n === undefined ? missing : signed(n);
function Delta({ current, previous, samePeriod = true }: { current: Value; previous: Value; samePeriod?: boolean }) {
  const c = comparison(current, previous);
  return <Label center size={13} color={tone(c?.delta)}>{!c ? '비교 불가' :
    amount(c.delta) + (!samePeriod ? '' : c.percent === undefined ? ' (비율 비교 불가)' : ' (' + signed(c.percent, '%') + ')')}</Label>;
}

function MetricPair({ children }: { children: React.ReactNode }) {
  const { width, fontScale } = useWindowDimensions();
  return <View style={width * 0.58 < 360 || fontScale > 1.15 ? { gap: 3 } : line}>{children}</View>;
}

function Metric({ icon, name, value, change }: { icon: number; name: string; value: Value; change?: boolean }) {
  const text = change ? amount(value) : format(value);
  const { width, fontScale } = useWindowDimensions();
  const stacked = width * 0.58 < 360 || fontScale > 1.15;
  const narrow = width * 0.58 < 370;
  return <Paper style={{ ...line, flex: stacked ? undefined : 1, minHeight: stacked ? 64 : 72, paddingHorizontal: 10, paddingVertical: 12, gap: 2 }}>
    <Picture source={icon} size={narrow ? 25 : 38} />
    <View style={{ flex: 1, gap: 4 }}>
      <Label size={12}>{name}</Label>
      <Label size={Math.max(12, Math.min(18, (stacked ? 235 : narrow ? 120 : 155) / text.length))} color={change ? tone(value) : ink}>{text}</Label>
    </View>
  </Paper>;
}

function Annual({ save, r, history }: { save: Save; r: Summary; history: () => void }) {
  const [costs, setCosts] = useState(false);
  const final = save.phase === 'runComplete';
  const now = dailyExpenses(save);
  const next = final ? undefined : dailyExpenses(save, save.day + 1);
  return <>
    <Pressable accessibilityRole="button" onPress={history} style={{ minHeight: 44, paddingTop: 9, justifyContent: 'center' }}>
      <Label center color={muted}>연차별 경영 기록 보기 ›</Label>
    </Pressable>
    <MetricPair>
      <Metric icon={art.revenue_icon} name="연간 매출" value={r.revenue} />
      <Metric icon={art.profit_icon} name="연간 순이익" value={r.profit} change />
    </MetricPair>
    <MetricPair>
      <Metric icon={art.cash_icon} name="연말 보유 자금" value={r.cash} />
      <Metric icon={!r.change ? art.neutral_icon : r.change > 0 ? art.increase_icon : art.decrease_icon}
        name="연초 대비 자금" value={r.change} change />
    </MetricPair>
    <View style={{ paddingVertical: 2 }}>
      <Label regular center size={13}>연초 {format(r.opening)} → 연말 {format(r.cash)}</Label>
      {r.change !== undefined && <Delta current={r.cash} previous={r.opening} />}
    </View>
    <Plate>경영 장부</Plate>
    <Details save={save} year={save.year} r={r} />
    {next ? <Pressable accessibilityRole="button" accessibilityLabel="다음 해 필수 지출" accessibilityState={{ expanded: costs }} onPress={() => setCosts(!costs)}>
      <Paper style={{ ...panel, minHeight: 105 }}>
        <View style={line}><Picture source={art.calendar_icon} size={28} /><Label size={17}>다음 해 필수 지출</Label>
          <Picture source={costs ? art.collapse_icon : art.expand_icon} size={20} /></View>
        <View style={spread}><Label size={13}>하루 {signed(next.total - now.total)}</Label><Label size={22} color={red}>{won(next.total)}</Label></View>
        <Label regular size={13}>매출 없이 납부 후 예상 잔액 {won(Math.max(0, save.cash - next.total))}</Label>
        {costs && <View style={{ paddingTop: 10, gap: 5 }}>
          <Label heading>다음 해 일일 필수 지출</Label>
          <Label>생활비 {won(now.living)} → {won(next.living)}</Label>
          <Label>유지비 {won(now.upkeep)} → {won(next.upkeep)}</Label>
          <Label>현재 보유 자금 {won(save.cash)}</Label>
          {save.cash < next.total && <Label color={red}>부족액 {won(next.total - save.cash)}</Label>}
        </View>}
      </Paper>
    </Pressable> : <Paper style={{ ...panel, minHeight: 105 }}>
      <Label>{save.year}년 차 영업 완료</Label><Label center size={22} color={tone(1)}>최종 결산으로 이동</Label>
      <Label size={13}>다음 연차 없음</Label>
    </Paper>}
  </>;
}

function History({ save, year, r }: { save: Save; year: number; r: Summary }) {
  const previous = year > 1 ? report(save, year - 1) : undefined;
  const max = Math.max(r.revenue ?? 0, previous?.revenue ?? 0, 1);
  const current = save.phase === 'prep' && year === save.year;
  return <>
    <View style={{ paddingTop: 22, paddingBottom: 6 }}>
      <Label center heading size={17}>{year}년 차 {current ? '경영 현황' : '경영 기록'} · {r.days}일</Label>
    </View>
    <Paper style={{ ...panel, minHeight: 110 }}>
      <View style={line}><Picture source={art.profit_icon} size={42} />
        <View style={{ flex: 1 }}>
          <Label size={13}>연간 순이익</Label><Label size={22} color={tone(r.profit)}>{amount(r.profit)}</Label>
          <Label color={tone(r.profit)}>{r.profit === undefined ? '' : r.profit > 0 ? '▲ 흑자' : r.profit < 0 ? '▼ 적자' : '= 손익 균형'}</Label>
        </View>
      </View>
      {previous ? <><Period previous={previous} current={r} /><Delta samePeriod={previous.days === r.days} current={r.profit} previous={previous.profit} /></> : <Label center size={13}>첫해 · 전년 비교 없음</Label>}
    </Paper>
    <Plate>상세 경영 기록</Plate>
    <Paper style={panel}>
      <View style={spread}><Label>연간 매출</Label><Label size={18}>{format(r.revenue)}</Label></View>
      {previous && <>
        {[r.revenue, previous.revenue].map((n, i) => <View key={i} style={line}>
          <Label size={13}>{i ? '전년' : '올해'}</Label>
          <View style={{ flex: 1 }}>{n === undefined ? <Label size={12}>{missing}</Label> :
            <View style={{ height: 11, borderRadius: 6, backgroundColor: i ? '#ae8b69' : '#e49d37', width: `${100 * n / max}%` }} />}</View>
        </View>)}
        <Delta samePeriod={previous.days === r.days} current={r.revenue} previous={previous.revenue} />
      </>}
    </Paper>
    <MetricPair>
      <Metric icon={art.cash_icon} name="마감 자금" value={r.cash} />
      <Metric icon={art.profit_icon} name="자금 변화" value={r.change} change />
    </MetricPair>
    <Details save={save} year={year} r={r} />
  </>;
}

function Ending({ save, r, history }: { save: Save; r: Summary; history: () => void }) {
  const bankrupt = save.endReason === 'bankrupt';
  const last = save.history.find(row => row.day === save.day);
  const [detail, setDetail] = useState(-1);
  const icons = [
    ...(r.titles ?? []).slice(0, 3).map(id => titleArt[id]),
    ...(r.recipes ?? []).slice(0, 3).map(id => recipeArt(id)?.finished ?? (id === 'beans' ? art.food_red_bean : art.food_custard)),
  ];
  return <>
    <Plate>{bankrupt ? '마지막' : '최종'} 경영 장부</Plate>
    <Paper style={{ ...line, ...panel, minHeight: 62 }}>
      <Picture source={art.calendar_icon} />
      <View style={{ flex: 1 }}>
        <Label size={13}>{bankrupt ? '폐업 시점' : '생존 기간'}</Label>
        <View style={spread}>
          <Label size={17} color={bankrupt ? red : tone(1)}>{save.year}년 차 겨울 {winterDay(save.bankruptcyDay ?? save.day)}일</Label>
          <Label size={17}>생존 {r.survived}일</Label>
        </View>
      </View>
    </Paper>
    {bankrupt ? <>
      <Paper style={panel}>
        <View style={spread}><Label>필수 지출</Label><Label size={18}>{format(last?.expenses?.total)}</Label></View>
        <View style={spread}><Label>실제 납부액</Label><Label color={tone(1)} size={18}>{format(last?.payment?.paid)}</Label></View>
        <View style={{ ...spread, backgroundColor: '#f7c4a1' }}><Label color={red}>⚠ 미납액</Label><Label color={red} size={18}>{format(last?.payment?.unpaid)}</Label></View>
        <View style={spread}><Label>당일 순이익</Label><Label color={tone(last?.profit)}>{amount(last?.profit)}</Label></View>
      </Paper>
      <Paper style={panel}>
        <View style={spread}><Label>누적 매출</Label><Label>{format(r.revenue)}</Label></View>
        <View style={spread}><Label>누적 순이익</Label><Label color={tone(r.profit)}>{amount(r.profit)}</Label></View>
        <View style={spread}><Label>최종 보유 자금</Label><Label>{format(r.cash)}</Label></View>
      </Paper>
    </> : <>
      <MetricPair>
        <Metric icon={art.cash_icon} name="최종 보유 자금" value={r.cash} />
        <Metric icon={art.revenue_icon} name="누적 매출" value={r.revenue} />
      </MetricPair>
      <Paper style={{ ...spread, ...panel, justifyContent: 'space-between' }}>
        <View style={line}><Picture source={art.sales_icon} size={28} /><Label>누적 판매량</Label></View><Label size={19}>{format(r.sold, '개')}</Label>
      </Paper>
    </>}
    <Pressable accessibilityRole="button" accessibilityLabel="획득 기록" onPress={() => setDetail(detail === 3 ? -1 : 3)}>
      <Paper style={panel}>
        <View style={spread}><Label>획득 칭호 {format(r.titles?.length, '개')}</Label><Label>보유 레시피 {format(r.recipes?.length, '종')}</Label></View>
        <View style={spread}>{icons.map((source, i) => <Picture key={i} source={source} size={28} />)}</View>
      </Paper>
    </Pressable>
    <Fold title="상세 경영 기록" icon={art.receipt_icon} hint={save.character.owner + ' 사장님 · 완료 ' + r.days + '일'}
      expanded={detail >= 0} toggle={() => setDetail(detail < 0 ? 0 : -1)}>
      <Details key={detail} save={save} r={r} initialSection={detail} />
      {(!bankrupt || save.year > 1) && <Pressable accessibilityRole="button" onPress={history} style={{ paddingVertical: 14 }}>
        <Label center>연차별 경영 기록 보기 ›</Label>
      </Pressable>}
    </Fold>
    <Label center size={13}>{save.character.shop} · {save.character.owner} 사장님</Label>
    <Label center color={bankrupt ? muted : red}>{bankrupt ? '이번 겨울의 경험을 다음 도전에 이어가요.' : '다섯 번의 겨울, 정말 수고하셨습니다.'}</Label>
  </>;
}

type BookProps = {
  save: Save; mode: 'annual' | 'final' | 'records'; back: () => void;
  proceed?: () => void; title?: () => void; busy?: boolean; error?: string | null;
};
const fonts = {
  LedgerRegular: require('../../assets/pocha/common/fonts/NanumSquareRoundR.ttf'),
  LedgerBold: require('../../assets/pocha/common/fonts/NanumSquareRoundB.ttf'),
};

export function Book({ save, mode, back, proceed, title, busy, error }: BookProps) {
  const [loaded, fontError] = useFonts(fonts);
  const completed = Math.floor((save.survivedDays ?? 0) / balance.run.daysPerYear);
  const [selected, select] = useState<number | undefined>(mode === 'records' ? save.year : undefined);
  const history = selected !== undefined;
  const ending = !history && mode === 'final';
  const bankrupt = save.endReason === 'bankrupt';
  const year = selected ?? save.year;
  const r = report(save, ending ? undefined : year);
  const width = Math.min(390, useWindowDimensions().width * 0.42);
  const scale = width / 390;
  const hero = (ending ? 287 : 137) * scale;
  const bg = !ending ? art.bg_year_end_report : bankrupt ? art.bg_ending_bankrupt : art.bg_ending_survived;
  const header = !ending ? art.year_end_report_header : bankrupt ? art.ending_bankrupt_header : art.ending_survived_header;
  const close = () => history && mode !== 'records' ? select(undefined) : back();
  const action = ending ? bankrupt ? '다시 도전하기' : '새로운 게임' : save.phase === 'runComplete' ? '최종 생존 결과 보기' : '다음 해 시작';
  if (!loaded && !fontError) return <View style={{ flex: 1, backgroundColor: '#201622' }} />;
  const banner = <View style={{ height: hero }}>
          <Image source={header} resizeMode="contain" style={{ position: 'absolute', width: '100%', height: (ending ? 105 : 125) * scale, top: (ending ? 16 : 9) * scale }} />
          {!ending && <View style={{ position: 'absolute', top: 22 * scale, left: '38%', right: '31%' }}>
            <Text numberOfLines={1} style={{ textAlign: 'center', fontFamily: 'LedgerBold', color: ink, fontSize: 14 * scale }}>{save.character.shop}</Text>
          </View>}
          <View style={{ marginTop: (ending ? 46 : 56) * scale, gap: (ending ? 6 : 16) * scale }}>
            <Label heading center color={cream} size={(history ? 23 : 27) * scale}
              label={ending ? bankrupt ? '포장마차의 불이 꺼졌습니다.' : '5년간의 겨울 장사를 마쳤습니다!' : history ? '연차별 경영 기록' : year + '년 차 연말 정산'}>
              {ending ? bankrupt ? '폐업 · 영업 종료' : '5년 생존 성공!' : history ? '연차별 경영 기록' : '연말 정산'}
            </Label>
            <Label center size={13} color={cream}>{ending ? bankrupt ? '필수 지출을 모두 납부하지 못했어요' : '5년간의 겨울 장사를 마쳤습니다!' :
              history ? '겨울 장부를 확인해요' : year + '년차 겨울 영업 종료 · ' + r.days + '일'}</Label>
          </View>
          {ending && <>
            {!bankrupt && <View style={{ position: 'absolute', bottom: 10, right: 10 }}><Picture source={art.ending_owner_happy} size={108 * scale} /></View>}
            <View style={{ position: 'absolute', bottom: 5, left: 12 }}><Picture source={bankrupt ? art.bankrupt_icon : art.survived_icon} size={68 * scale} /></View>
          </>}
        </View>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: '#201622', flexDirection: 'row' }}>
    <View style={{ width: '42%', alignItems: 'center', overflow: 'hidden' }}>
      <ScrollView style={{ flex: 1, width: '100%' }} contentContainerStyle={{ alignItems: 'center' }}>
      <Image source={bg} style={{ position: 'absolute', width: '100%', height: 840 * scale }} resizeMode="cover" />
      <View style={{ width }}>{banner}</View>
      {history && <View style={{ ...line, width: '100%', paddingHorizontal: 4, paddingVertical: 4, backgroundColor: '#271821bb' }}>
        {Array.from({ length: balance.run.years }, (_, i) => {
          const active = year === i + 1 && year <= completed;
          const locked = i >= completed;
          return <Pressable key={i} disabled={locked} accessibilityState={{ disabled: locked, selected: active }}
            accessibilityRole="button" accessibilityLabel={i + 1 + '년차'} onPress={() => select(i + 1)}
            style={{ flex: 1, height: 44, justifyContent: 'center', opacity: locked ? 0.65 : 1 }}>
            <Image resizeMode="contain" style={{ position: 'absolute', width: '100%', height: '100%' }} source={active ? art.year_select_tab_active :
              locked ? art.year_select_tab_inactive : art.year_select_tab_available} />
            <View style={{ paddingTop: 9 }}><Label center size={13}>{i + 1}년차</Label></View>
            {locked && <View style={{ position: 'absolute', right: 1, top: 1 }}><Picture source={art.lock_icon} size={14} /></View>}
          </Pressable>;
        })}
      </View>}
      </ScrollView>
      {error && <Label center color={cream}>{error}</Label>}
      <View style={{ ...line, height: 74, alignItems: 'stretch', paddingVertical: 5, width: '100%', paddingHorizontal: 5, backgroundColor: '#341f16dd' }}>
        <Action title={history ? '이전 화면으로' : action} disabled={busy} onPress={history ? close : proceed!} />
        {ending && title && <Action title="타이틀로" secondary onPress={title} />}
      </View>
    </View>
      <ScrollView key={history ? year : mode} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 8 }}>
        <Paper kind="year_end_report_frame" style={{ paddingHorizontal: 13, paddingBottom: 34, gap: 3, minHeight: (ending ? 470 : 575) * scale }}>
          {history ? <History save={save} year={year} r={r} /> : ending ?
            <Ending save={save} r={r} history={() => select(completed)} /> :
            <Annual save={save} r={r} history={() => select(completed)} />}
          {save.character.shop.length > 7 && !ending && <Label center size={14}>{save.character.shop}</Label>}
          {!r.complete && <Label center size={13}>일부 일일 기록이 없어 확인 가능한 항목만 표시합니다.</Label>}
          {history && mode === 'records' && year !== save.year && <Pressable accessibilityRole="button" onPress={() => select(save.year)} style={{ padding: 14 }}>
            <Label center>이번 겨울 현황 보기</Label>
          </Pressable>}
          {!history && <Pressable accessibilityRole="button" onPress={back} style={{ padding: 12 }}>
            <Label center size={14}>하루 정산 다시 보기</Label>
          </Pressable>}
        </Paper>
      </ScrollView>
  </SafeAreaView>;
}

export function Records({ save }: { save: Save }) {
  const [visible, show] = useState(false);
  return <>
    <Button onPress={() => show(true)}>연차별 경영 기록</Button>
    {visible && <Modal supportedOrientations={['landscape-left', 'landscape-right']} onRequestClose={() => show(false)}><Book save={save} mode="records" back={() => show(false)} /></Modal>}
  </>;
}
