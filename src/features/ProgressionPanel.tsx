import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { Image, useScreenReady } from '../components/GameImage';
import { Box, Label, MaterialList, Picture, green, pale } from '../components/MaterialLayout';
import { Caption, Frame } from '../components/CollectionLayout';
import { collectionArt as a } from '../components/collectionArt';
import { titleArt, titleStatusArt, titleCollectionArt as t } from '../components/titleArt';
import { hoursArt } from '../components/hoursArt';
import { itemArt } from '../components/itemArt';
import { materialArt as m } from '../components/materialArt';
import { overviewArt } from '../components/overviewArt';
import { menuArt } from '../components/sellingMenuArt';
import { shopArt as shop } from '../components/shopArt';
import { SalesWindow, salesAssets } from '../components/SalesWindow';
import { Icon } from '../components/ShopScene';
import { collectionIds, titles, type TitleId } from '../config/progression';
import { useArtwork } from '../hooks/useArtwork';
import { useGame } from '../stores/game';
import type { TitleCollection } from '../types/game';
import { TitleDetail } from './TitleDetail';

const artwork = [...salesAssets, t.badge_equipped, t.badge_normal, t.badge_unearned, t.gold_laurel,
  titleStatusArt.locked, shop.card, shop.card_selected, shop.selected_check, shop.lock, shop.fame_fill, shop.fame_track,
  a.selection_ring, a.badge_hidden, a.badge_owned, hoursArt.hours_header, hoursArt.hours_summary, hoursArt.bolt,
  itemArt.notification_dot, itemArt.stamp_claimed, overviewArt.icon_prep_fame, overviewArt.icon_prep_visitors, menuArt.icon_recipe_book];
const filters = ['전체','일반','히든'] as const;
const crown = overviewArt.icon_prep_fame;

function Card({ id, index, entry, equipped, selected, select }: {
  id: TitleId; index: number; entry: TitleCollection[TitleId]; equipped: boolean; selected: boolean; select(): void;
}) {
  const secret = titles[id].hidden && !entry;
  const locked = !secret && !entry;
  const name = secret ? '???' : titles[id].name;
  const status = secret ? '히든 칭호' : locked ? '미획득' : equipped ? '장착 중' : '보유';
  const w = secret ? 74 : locked ? 72 : equipped ? 66 : 50;
  return <Frame at={[index%3*131,Math.floor(index/3)*133,126,128]} slice={[573,453,14]}
    source={selected ? shop.card_selected : shop.card} selected={selected} onPress={select}
    label={name+' '+status+(entry?.unread ? ' 신규' : '')}>
    {selected && <>
      <Frame at={[0,0,126,128]} source={a.selection_ring} slice={[378,336,13]} />
      <Icon at={[6,6,18,18]} source={shop.selected_check} />
    </>}
    <Box at={[22,2,82,82]} style={locked && Platform.OS !== 'ios' ? {filter:'saturate(0.36) brightness(1.06)'} : {}}>
      <Picture source={secret ? titleStatusArt.locked : titleArt[id]} w={82} />
      {locked && Platform.OS === 'ios' && <Image source={titleArt[id]} accessible={false} resizeMode="contain"
        style={{position:'absolute',width:'100%',height:'100%',tintColor:'#999',mixBlendMode:'saturation',opacity:0.64}} />}
    </Box>
    <Caption at={[3,78,120,22]} size={Math.min(13,125/name.length)}>{name}</Caption>
    <Frame at={[(126-w)/2,102,w,20]} source={secret ? a.badge_hidden : locked ? t.badge_unearned : equipped ? t.badge_equipped : a.badge_owned}
      slice={secret ? [234,57,9,8] : locked ? [216,60,10,9] : equipped ? [198,60,10,9] : [150,57,9,8]}>
      {locked && <Picture source={shop.lock} w={15} />}
      <Label size={12} color={equipped ? pale : entry ? green : '#664021'}>{status}</Label>
    </Frame>
    {equipped && <Icon source={crown} at={selected ? [7,101,21,21] : [5,5,21,21]} />}
    {entry?.unread && <Icon at={[106,7,13,13]} source={itemArt.notification_dot} />}
  </Frame>;
}

export function TitleCollectionPanel({ close }: { close(): void }) {
  const { titles: owned, save, busy } = useGame();
  const ids = useMemo(() => {
    const rank = (id: TitleId) => titles[id].hidden ? owned[id] ? 2 : 3 : id === 'firstSale' ? 0 : 1;
    return [...collectionIds].sort((a,b) => rank(a)-rank(b));
  }, [owned]);
  const images = useMemo(() => [...artwork,...ids.filter(id => !titles[id].hidden || owned[id]).map(id => titleArt[id])], [ids,owned]);
  const ready = useArtwork(images);
  const equipped = save?.equippedTitle;
  const [selected, select] = useState<TitleId>(() => equipped && ids.includes(equipped) ? equipped :
    ids.find(id => owned[id] && !owned[id]?.unread) ?? 'firstSale');
  const [filter, setFilter] = useState<typeof filters[number]>('전체');
  const visible = ids.filter(id => filter === '전체' || titles[id].hidden === (filter === '히든'));
  const count = ids.filter(id => owned[id]).length;
  if (!ready) return null;
  return <SalesWindow compactHeader title="칭호 도감" save={save} close={close} busy={busy}>
    {s => <>
      <Frame at={[42,53,413,320]} source={m.list_panel} slice={[1467,999,17]} />
      <Frame at={[459,53,344,320]} source={m.summary_panel} slice={[831,1002,17]} />
      {count > 0 && count === ids.length && <Box at={[50,62,38,26]} source={t.gold_laurel} />}
      <Icon at={[54,63,30,25]} source={menuArt.icon_recipe_book} />
      <Caption at={[86,62,34,28]} size={14}>수집</Caption>
      <Caption at={[121,62,71,28]} size={15} color="#8b431d">{count} / {ids.length}종</Caption>
      {filters.map((label,i) => <Frame key={label} at={[202+81*i,61,77,29]} label={label}
        source={filter === label ? m.filter_active : m.filter_idle} slice={[filter === label ? 342 : 333,84,10]}
        selected={filter === label} onPress={() => setFilter(label)}><Label>{label}</Label></Frame>)}
      <MaterialList key={filter} at={[51,97,393,262]} bar={4}>
        <View style={{height:(Math.ceil(visible.length/3)*133-5)*s}}>
          {visible.map((id,index) => <Card key={id} {...{id,index}} selected={id === selected} entry={owned[id]}
            equipped={id === equipped} select={() => select(id)} />)}
        </View>
      </MaterialList>
      <ViewedTitle id={selected} />
    </>}
  </SalesWindow>;
}

function ViewedTitle({ id }: { id: TitleId }) {
  const { readTitle, busy, titles: owned } = useGame();
  const ready = useScreenReady();
  const unread = owned[id]?.unread;
  const attempted = useRef<TitleId | undefined>(undefined);
  useEffect(() => {
    if (attempted.current !== id) attempted.current = undefined;
    if (ready && unread && !busy && !attempted.current) {
      attempted.current = id;
      void readTitle(id);
    }
  }, [ready, unread, id, readTitle, busy]);
  return <TitleDetail id={id} />;
}
