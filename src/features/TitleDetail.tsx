import { Caption, Frame } from '../components/CollectionLayout';
import { Box, Label, Picture, green, pale, red } from '../components/MaterialLayout';
import { Icon } from '../components/ShopScene';
import { collectionArt as a } from '../components/collectionArt';
import { hoursArt } from '../components/hoursArt';
import { itemArt } from '../components/itemArt';
import { materialArt as m } from '../components/materialArt';
import { overviewArt } from '../components/overviewArt';
import { shopArt as shop } from '../components/shopArt';
import { titleArt, titleStatusArt, titleCollectionArt as t } from '../components/titleArt';
import { events } from '../config/events';
import { marketingRule, titles, titleTargets, type TitleId } from '../config/progression';
import { winterDay } from '../engine/calendar';
import { careerState, longDays, masteryProgress } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';

const brown = '#8b431d';
const date = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
function acquiredDate(value: string) {
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? date.format(d).split('/').reverse().join('.') : '—';
}
function summary(id: TitleId) {
  return titles[id].effect ? titles[id].passive : '특별한 효과 없음';
}

export function Effect({ id, popup = false, compact = false }: { id: TitleId; popup?: boolean; compact?: boolean }) {
  const h = popup ? 39 : compact ? 36 : 43;
  const text = summary(id);
  const value = text.match(/[+]?\d+%(?: 감소| 할인| 완화| 환급)?$/)?.[0];
  const label = value ? text.slice(0,-value.length).trim() : text;
  const icon = id === 'noSleep' ? hoursArt.bolt : id === 'marketing' ? overviewArt.icon_prep_visitors : undefined;
  const x = !popup && icon ? 37 : 5;
  const w = popup ? 354 : 322;
  const start = popup ? 114 : x+76;
  const end = w-(value ? value.length > 4 ? 72 : 66 : 8);
  return <Frame at={popup ? [245,275,w,h] : [470,compact ? 172 : 201,w,h]}
    source={popup ? a.badge_equipment : hoursArt.hours_summary} slice={popup ? [1164,126,12] : [1272,192,10]}>
    {!popup && icon && <Icon source={icon} at={[8,(h-24)/2,24,24]} />}
    <Caption at={[x,0,popup ? 100 : 78,h]} color={brown} size={popup ? 15 : 12.5}>장착 시 효과</Caption>
    {popup && <Box at={[109,7,0.8,25]} style={{backgroundColor:'#ddab72'}} />}
    <Caption at={[start,0,end-start,h]}
      size={Math.min(popup ? 16 : 14,(end-start)/(0.87*label.length))}>{label}</Caption>
    {value && <Caption at={[end,0,w-end-5,h]} size={value.length > 4 ? 15 : 19} color={green}>{value}</Caption>}
  </Frame>;
}

function Progress({ id, save }: { id: TitleId; save: Save | null }) {
  if (id === 'marketing') {
    const initial = save && careerState(save).initialStats.looks;
    const matched = initial === marketingRule.looks;
    const boom = save?.event?.kind === marketingRule.event;
    return <>
      <Caption at={[477,254,307,26]} color={matched ? green : brown}>
        초기 외모 {initial ?? '—'} / {marketingRule.looks} · {matched ? '달성' : '미달성'}
      </Caption>
      <Caption at={[477,281,307,26]} color={boom ? green : brown}>
        {events[marketingRule.event].name} · {boom ? '발생' : '현재 미발생'}
      </Caption>
    </>;
  }
  const days = id === 'noSleep';
  const target = days ? titleTargets.longDays : 1;
  const unit = days ? '일' : '개';
  const current = !save ? 0 : days ? longDays(save) : masteryProgress(save,'sold');
  const ratio = target > 0 ? Math.max(0,Math.min(1,current/target)) : 0;
  const left = Math.max(0,target-current);
  return <>
    <Caption at={[475,254,53,22]} color={brown}>진행도</Caption>
    <Caption at={[529,254,95,22]} size={14}>{current} / {target}{unit}</Caption>
    <Caption at={[734,254,51,22]} size={15} color={red}>{Math.round(ratio*100)}%</Caption>
    <Frame at={[477,277,307,11]} source={shop.fame_track} slice={[1140,42,6]} />
    {ratio > 0 && <Box at={[477,277,307*ratio,11]} style={{overflow:'hidden'}}>
      <Frame at={[0,0,307,11]} source={shop.fame_fill} slice={[1140,42,6]} />
    </Box>}
    <Caption at={[477,289,307,25]} color="#9d3715">{!current ? '첫 도전을 시작해 보세요! · '+target+unit+' 남음'
      : left === 1 ? '이제 1'+unit+'만 더 달성하면 돼요!' : left+unit+' 더 달성하면 칭호를 획득할 수 있어요!'}</Caption>
  </>;
}

function needsTwoLines(id?: TitleId) {
  return id && (titles[id].name.length > 6 || summary(id).length > 12);
}

function Equipped({ id }: { id?: TitleId }) {
  const long = needsTwoLines(id);
  return <Frame at={[469,62,324,long ? 43 : 32]} source={hoursArt.hours_header} slice={[942,84,10]}>
    <Icon source={overviewArt.icon_prep_fame} at={[6,long ? 10 : 4,24,24]} />
    <Caption at={[30,0,87,long ? 43 : 32]} size={12}>현재 장착 칭호</Caption>
    <Caption at={[118,0,long ? 198 : 82,long ? 22 : 32]} size={14}>{id ? titles[id].name : '없음'}</Caption>
    {id && <Caption at={long ? [118,20,198,21] : [200,0,120,32]} size={11.5} color={brown}>{summary(id)}</Caption>}
  </Frame>;
}

export function TitleDetail({ id }: { id: TitleId }) {
  const { save, shift, titles: owned, equip, busy, error } = useGame();
  const entry = owned[id];
  const def = titles[id];
  const current = save?.equippedTitle;
  const equipped = current === id;
  const expanded = needsTwoLines(current);
  const editable = save?.phase === 'prep' && !shift;
  const action = entry && !editable ? '영업 준비에서 장착 가능' : equipped ? '칭호 해제' : '칭호 장착';
  return <>
    <Equipped id={current} />
    {!entry && def.hidden ? <>
      <Icon source={titleStatusArt.locked} at={[569,101,124,124]} />
      <Caption at={[470,219,322,30]} size={23}>???</Caption>
      <Frame at={[588,252,86,22]} source={a.badge_hidden} slice={[234,57,9,8]}><Label>히든 칭호</Label></Frame>
      <Frame at={[470,285,322,73]} source={hoursArt.hours_summary} slice={[1272,192,10]}>
        <Caption at={[0,9,322,27]} size={15}>아직 발견하지 못한 히든 칭호예요.</Caption>
        <Caption at={[0,34,322,25]} size={13} color={brown}>특별한 조건을 달성하면 획득할 수 있어요.</Caption>
      </Frame>
    </> : <>
      <Icon source={titleArt[id]} at={entry ? expanded ? [475,105,96,96] : [471,96,105,105]
        : expanded ? [490,105,67,67] : [485,94,77,77]} />
      <Caption at={[570,entry ? 114 : 104,214,31]} size={18}>{def.name}</Caption>
      <Frame at={[597,entry ? 151 : 137,55,22]} source={def.hidden ? a.badge_hidden : t.badge_normal}
        slice={def.hidden ? [234,57,9,8] : [165,66,11,10]}><Label>{def.hidden ? '히든' : '일반'}</Label></Frame>
      <Frame at={[658,entry ? 151 : 137,104,22]} source={!entry ? t.badge_unearned : equipped ? t.badge_equipped : a.badge_owned}
        slice={!entry ? [216,60,10,9] : equipped ? [198,60,10,9] : [150,57,9,8]}>
        {!entry && <Picture source={shop.lock} w={16} />}
        <Label color={equipped ? pale : entry ? green : brown}>{entry ? equipped ? '장착 중' : '보유 · 미장착' : '미획득'}</Label>
      </Frame>
      <Effect id={id} compact={!entry} />
      <Caption at={[473,entry ? 246 : 210,62,entry ? 32 : 40]} color={brown}>획득 조건</Caption>
      <Box at={[546,entry ? 245 : 210,entry ? 214 : 237,entry ? 33 : 40]} style={{justifyContent:'center'}}>
        <Label numberOfLines={2} size={entry ? 12 : 13}>{def.condition}</Label>
      </Box>
      <Box at={[477,entry ? 279 : 252,307,0.75]} style={{backgroundColor:'#ddab72'}} />
      {entry ? <>
        <Icon source={itemArt.stamp_claimed} at={[763,252,18,18]} />
        <Icon source={m.icon_prep_calendar} at={[476,287,18,18]} />
        <Caption at={[496,281,57,31]} color={brown}>최초 획득</Caption>
        <Caption at={[553,281,102,31]}>{acquiredDate(entry.date)}</Caption>
        <Caption at={[658,281,128,31]}>{entry.year}년 차 겨울 {winterDay(entry.day)}일</Caption>
      </> : <Progress id={id} save={save} />}
      <Frame at={[470,316,322,46]} source={!entry || !editable ? m.button_order_disabled : equipped ? m.button_secondary : m.button_order}
        slice={equipped && editable ? [357,96,16,12] : [774,171,35,18]} label={action} disabled={!entry || !editable || busy}
        onPress={() => void equip(equipped ? undefined : id)}>
        <Label color={equipped && editable ? brown : pale} size={19}>{action}</Label>
      </Frame>
    </>}
    {error && <Caption at={[461,371,340,18]} color={pale}>{error}</Caption>}
  </>;
}
