import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from '../components/GameImage';
import { materialArt } from '../components/materialArt';
import { center, row } from '../components/MaterialLayout';
import { overviewArt } from '../components/overviewArt';
import { phoneArt as a } from '../components/phoneArt';
import { Skin } from '../components/PhoneSkin';
import { PrepHeaderButton } from '../components/PrepHeaderButton';
import { operatingYear, winterDate } from '../engine/calendar';
import { channels } from '../engine/news';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { IngredientShop } from './IngredientShop';
import { SellingMenu } from './SellingMenu';
import { postIcon } from './PhoneBanner';
import { Action, brown, colors, Detail, Icon, Label, Today } from './PhoneDetail';
import { cardEffect, inbox, occurrence, postText, shortcut, tone, type Post, type Tab } from './phoneNews';

export const phoneImages = [...Object.values(a), materialArt.winter_street];

export function PhoneButton({ compact, unread, open }: { compact: boolean; unread: number; open(): void }) {
  return <PrepHeaderButton label="스마트폰" accessibilityLabel={unread ? '휴대전화 · 새 소식' : '휴대전화'}
    compact={compact} weight={1.4} onPress={open}
    icon={<Icon source={overviewArt.icon_smartphone} size={compact ? 17 : 26} />}
    accessory={unread > 0 && <View style={[center, { position: 'absolute', top: 0, right: 0,
      borderWidth: 1, borderColor: '#641901', borderRadius: 12, backgroundColor: '#e02313', minWidth: 19, height: 19 }]}>
      <Label size={11} color="white">{unread}</Label>
    </View>} />;
}

function Card({ post, selected, press, small, day }: {
  post: Post; selected: boolean; press(): void; small: boolean; day: number;
}) {
  const text = postText(post);
  const { title } = text;
  const pending = post.result === 'pending';
  const { remaining } = post.event;
  const long = !remaining && (small || operatingYear(day) !== operatingYear(post.start));
  const effect = cardEffect(post, small, text);
  const listTitle = title.replace(' 속재료','').replace(' 인기 급상승!', ' 유행');
  const period = <Label size={small ? 10 : 11.5} color={brown} style={{flexShrink:0}}>
    {!remaining ? occurrence(post,day) : pending ? '오늘 방문 예정' : remaining + '일 남음'}</Label>;
  return <Pressable accessibilityRole="button" accessibilityState={{selected}} onPress={press}
    accessibilityLabel={title + (post.read ? '' : ' · 미확인')}
    style={[row,{height:(small ? 51 : 56.5)+(long ? 14 : 0),marginBottom:2,paddingHorizontal:small ? 6 : 9,gap:small ? 4 : 7}]}>
    <Skin name={selected ? 'list_sel' : 'list_card'} />
    <Icon source={postIcon(post)} size={small ? 32 : 40} />
    <View style={{flex:1,gap:small ? 3 : 5}}>
      <View style={[row,{gap:3}]}>
        <Label adjustsFontSizeToFit={false} size={small ? 11.5 : 13.5} style={{flex:1}}>{listTitle}</Label>
        {!post.read && <Icon source={a.unread_dot} size={9} />}
      </View>
      <View style={[row,{gap:3}]}>
        <Label size={small ? 10.5 : 11.5} style={{flex:1}} color={colors[tone(post)]}
          numberOfLines={'kind' in post.event && post.event.kind === 'trend' ? 1 : effect.length > (small ? 10 : 15) ? 2 : 1}>{effect}</Label>
        {!long && (remaining === 1 && !pending ? <Today small={small} /> : period)}
      </View>
      {long && period}
    </View>
  </Pressable>;
}

type Position = { offset: number };
function List({ posts, selected, select, day, small, position, tab }: {
  posts: Post[]; selected: Post; select(post: Post): void; day: number; small: boolean; position: Position; tab: Tab;
}) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [height, resize] = useState(0);
  const [content, measure] = useState(0);
  const [offset, move] = useState(position.offset);
  const overflow = content - height;
  const thumb = Math.max(25,height*height/Math.max(1,content));
  const card = (post: Post) => <Card key={post.id} post={post} day={day} small={small}
    selected={post.id === selected.id} press={() => select(post)} />;
  return <View style={{flex:1}} onLayout={e => resize(e.nativeEvent.layout.height)}>
    <ScrollView ref={scroll} showsVerticalScrollIndicator={false} scrollEventThrottle={16}
      onContentSizeChange={(_,h) => {
        measure(h);
        const y = Math.min(position.offset,Math.max(0,h-height));
        scroll.current?.scrollTo({y,animated:false});
      }}
      onScroll={({nativeEvent:e}) => {
        position.offset = Math.max(0,Math.min(e.contentOffset.y,e.contentSize.height-e.layoutMeasurement.height));
        move(position.offset);
      }}>
      {tab === 'past' ? posts.map(card) : (['sns','supplier'] as const).map(channel => {
        const group = posts.filter(p => p.channel === channel);
        return !!group.length && <View key={channel}>
          <View style={[row,{height:small ? 21 : 26,gap:5,paddingLeft:4}]}>
            <Icon source={channel === 'sns' ? a.msg : a.icon_prep_inventory} size={small ? 15 : 18} />
            <Label size={small ? 11 : 13}>{channels[channel]}</Label>
          </View>
          {group.map(card)}
        </View>;
      })}
    </ScrollView>
    {overflow > 1 && <View pointerEvents="none" style={{position:'absolute',right:-7,width:6,height}}>
      <Skin name="scroll_track" />
      <View style={{height:thumb,top:Math.min(1,offset/overflow)*(height-thumb)}}><Skin name="scroll_thumb" /></View>
    </View>}
  </View>;
}

function Empty({ female, history, none, showPast, small }: {
  female: boolean; history: boolean; none: boolean; showPast(): void; small: boolean;
}) {
  return <View style={[center,{flex:1,gap:5,paddingVertical:small ? 6 : 12}]}>
    <Skin name="detail" />
    <Image source={female ? a.owner_female : a.owner_male} resizeMode="contain" style={{width:'68%',flex:1,maxHeight:138}} />
    <Label size={small ? 14 : 16}>{none ? '아직 도착한 소식이 없어요.' : history ? '아직 지난 소식이 없어요.' : '지금은 진행 중인 소식이 없어요.'}</Label>
    <Label size={small ? 11 : 13} color={brown} numberOfLines={2} style={{textAlign:'center'}}>
      {none ? '장사를 하다 보면 SNS 소식이나\n거래처 메시지가 도착할 거예요!'
        : history ? '종료된 소식은 여기에 모여요.' : '새로운 소식이 도착하면 알려드릴게요!'}</Label>
    {!none && !history && <Action title="지난 소식 보기" press={showPast} />}
  </View>;
}

export function Phone({ save, close }: { save: Save; close(): void }) {
  const [tab, switchTab] = useState<Tab>('active');
  const positions = useRef<Record<Tab,Position>>({active:{offset:0},past:{offset:0}});
  const [target, navigate] = useState<ReturnType<typeof shortcut>>();
  const [size, measure] = useState({width:0,height:0});
  const busy = useGame(s => s.busy);
  const box = inbox(save);
  const posts = box[tab];
  const [selection, setSelection] = useState<Partial<Record<Tab,string>>>({});
  const current = posts.find(n => n.id === selection[tab]) ?? posts[0];
  function select(n: Post) {
    if (busy) return;
    setSelection(previous => ({...previous,[tab]:n.id}));
    if (!n.read) void useGame.getState().readNews(n.id);
  }
  function open() {
    const state = useGame.getState();
    if (!current || !state.save || state.busy || target) return;
    const next = shortcut(state.save,current.id);
    if (next) navigate(next);
  }
  const back = () => navigate(undefined);
  if (target) return 'ingredient' in target ? <IngredientShop save={save} focus={target.ingredient} onClose={back} />
    : <SellingMenu save={save} focus={target.flavor} close={back} />;
  const small = size.width < 720 || size.height < 366;
  const width = Math.min(size.width,773);
  const height = Math.min(size.height,373);
  const padding = small ? 6 : 11;
  const tabs = <View style={[row,{height:44,width:small ? 187 : 252}]}>
    <View style={[StyleSheet.absoluteFill,{marginVertical:4}]}><Skin name="tab_idle" /></View>
    {(['active','past'] as const).map(key =>
      <Pressable key={key} accessibilityRole="tab" accessibilityState={{selected:key===tab}}
        onPress={() => switchTab(key)} style={[center,row,{flex:1,height:44,gap:2}]}>
        {key === tab && <View style={[StyleSheet.absoluteFill,{marginVertical:4}]}><Skin name="tab_selected" /></View>}
        <Label size={small ? 11 : 13.5} color={key===tab ? '#492412' : brown}>
          {key==='active' ? '진행 중' : '지난 소식'} {box[key].length}건</Label>
        {box[key].some(n => !n.read) && <Icon source={a.unread_dot} size={9} />}
      </Pressable>)}
  </View>;
  return <Modal transparent supportedOrientations={['landscape-left','landscape-right']} onRequestClose={close}>
    <Image source={materialArt.winter_street} blurRadius={4} resizeMode="cover" style={{position:'absolute',width:'100%',height:'100%'}} />
    <SafeAreaView style={{flex:1,backgroundColor:'#10254488'}}>
      <View style={[center,{flex:1}]} onLayout={e => measure(e.nativeEvent.layout)}>
        {width > 0 && <View style={{width,height,paddingHorizontal:19,paddingTop:15,paddingBottom:13}}>
          <View style={{flex:1,borderRadius:25,overflow:'hidden',backgroundColor:'#fff2db'}}>
            <Skin name="screen" />
            <View style={[row,{height:small ? 44 : 48,paddingLeft:17,paddingRight:10,gap:small ? 6 : 11}]}>
              <Skin name="header" />
              <Icon size={small ? 23 : 29} source={a.msg} />
              <Label size={20} accessibilityRole="header">소식</Label>
              {!!box.unread && <View style={[center,{height:23,paddingHorizontal:12}]}>
                <Skin name="unread_badge" /><Label size={12} color="#c83214">미확인 {box.unread}건</Label>
              </View>}
              <View style={{flex:1}} />
              <Icon source={a.icon_prep_calendar} size={22} />
              <Label size={small ? 13 : 15}>{winterDate(save.day)}</Label>
              <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={close} style={[center,{width:44,height:44}]}>
                <Icon source={a.close} size={36} />
              </Pressable>
            </View>
            <View style={{flex:1,flexDirection:current ? 'row' : 'column',paddingHorizontal:padding,paddingTop:small ? 0 : 6,paddingBottom:padding}}>
              {current ? <>
                <View style={{width:small ? 187 : 252}}>
                  {tabs}
                  <List key={tab} posts={posts} day={save.day} position={positions.current[tab]} tab={tab}
                    selected={current} select={select} small={small} />
                </View>
                <View style={{backgroundColor:'#e8b779',width:1,marginHorizontal:small ? 9 : 12,marginTop:small ? 0 : -6,marginBottom:-padding}} />
                <View style={{flex:1,marginTop:small ? 2 : 4}}>
                  <Detail post={current} small={small} target={shortcut(save,current.id)} open={open} />
                </View>
              </> : <>
                {tabs}
                <Empty female={save.character.gender === 'female'} history={tab==='past'} none={!box.active.length && !box.past.length}
                  small={small} showPast={() => switchTab('past')} />
              </>}
            </View>
          </View>
          <Skin name="phone_frame" />
        </View>}
      </View>
    </SafeAreaView>
  </Modal>;
}
