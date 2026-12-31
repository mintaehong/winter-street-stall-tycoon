import { Pressable, StyleSheet, Text, View, type TextProps } from 'react-native';
import { Image } from '../components/GameImage';
import { Skin } from '../components/PhoneSkin';
import { phoneArt as a } from '../components/phoneArt';
import { center, row } from '../components/MaterialLayout';
import { winterDate } from '../engine/calendar';
import { channels } from '../engine/news';
import { PhoneBanner } from './PhoneBanner';
import { postText, tone, type Post, type shortcut } from './phoneNews';

export const colors = { gain: '#226D30', loss: '#B72D1B', past: '#756154', conditional: '#8B5000' };
export const brown = '#855234';
export function Label({ size, color = '#492412', style, ...props }: TextProps & { size: number; color?: string }) {
  return <Text adjustsFontSizeToFit numberOfLines={1} {...props} style={[{ fontFamily: 'ItemExtraBold', color,
    fontSize: size, letterSpacing: -0.3, flexShrink: 1 },style]} />;
}

export function Icon({ source, size }: { source: number; size: number }) {
  return <Image source={source} resizeMode="contain" style={{ width: size, height: size }} />;
}

export function Today({ small }: { small: boolean }) {
  return <View style={[center,{ width: small ? 50 : 66, height: small ? 18 : 21 }]}>
    <Skin name="today" /><Label color="#AD4900" size={small ? 10 : 12}>오늘 종료</Label>
  </View>;
}

export function Action({ title, icon, press }: { title: string; icon?: number; press(): void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={press}
    style={({pressed}) => [center,row,{alignSelf:'center',height:44,width:icon ? 198 : 180,gap:8,opacity:pressed ? 0.8 : 1}]}>
    <View style={[StyleSheet.absoluteFill,{marginVertical:2}]}><Skin name="button_order" /></View>
    {icon && <Icon source={icon} size={22} />}<Label size={15} color="white">{title}</Label>
  </Pressable>;
}

function Status({ post, small }: {post: Post; small: boolean}) {
  const [title, fill, text] = post.result === 'missed' ? ['미달성','#80695B'] :
    !post.event.remaining ? ['종료','#777674'] : post.result === 'pending' ? ['방문 예정','#FFCC43','#593400'] :
    post.result === 'earned' ? ['달성','#287F3E'] : ['진행 중','#087F79'];
  return <View style={[center,{width:small ? 59 : 72,height:small ? 19 : 22}]}>
    <Skin name="status_mask" tintColor={fill} /><Label size={small ? 11 : 12} color={text ?? 'white'}>{title}</Label>
  </View>;
}

function Effect({ post, small }: { post: Post; small: boolean }) {
  const {label,value} = postText(post);
  const {remaining} = post.event;
  const pending = post.result === 'pending';
  const earned = post.result === 'earned';
  const visit = !('product' in post) && post.event.kind === 'influencer' && 'traffic' in post.effect ? post.effect : undefined;
  const color = colors[tone(post)];
  const size = small ? 11 : 13;
  const line = [row,{flex:1,gap:small ? 4 : 9}] as const;
  return <View style={{height:visit || !remaining ? small ? 63 : 70 : 42,paddingHorizontal:small ? 8 : 14,paddingVertical:4}}>
    <Skin name={`panel_${tone(post)}`} />
    {(visit || !remaining) && <>
      <View style={line}>
        {visit && <>
          {earned && <Icon source={a.check} size={16} />}
          <Label size={size} color={earned ? colors.gain : color}>{earned ? '달성' : pending ? '달성 조건' : '미달성'}</Label>
          <Label size={size}>인플루언서 만족도 {visit.threshold}점 이상</Label>
        </>}
        {!visit && <Label size={size} color={color}>종료일</Label>}
        <View style={{flex:1}} />
        <Label size={size} color={color}>{!remaining ? (visit ? '종료일 ' : '') + winterDate(post.end) : pending ? '방문 예정일 오늘' : '달성 완료'}</Label>
      </View>
      <Image source={a.rule} resizeMode="stretch" style={{height:1,width:'100%'}} />
    </>}
    <View style={line}>
      {pending && <View style={{backgroundColor:'#ffc744',borderRadius:6,padding:3}}><Label size={size}>성공 시</Label></View>}
      <Label size={size+1} color={color} numberOfLines={2} style={{flex:1}}>
        {!remaining && post.result !== 'missed' ? '당시 ' : ''}{label.length > (small ? 12 : 15)
          ? label.replace(' 신규 발주','\n신규 발주').replace(' 주문 선호도','\n주문 선호도') : label}</Label>
      <Label size={small ? 17 : 22} color={color}>{value}</Label>
      {!!remaining && <>
        <View style={{backgroundColor:'#dbae71',height:20,width:1,marginHorizontal:small ? 0 : 6}} />
        {pending ? <Label size={size} color={color}>내일부터 {visit?.rewardDays}일간</Label> : <>
          {!small && <Icon source={a.icon_prep_calendar} size={20} />}
          <Label size={size}>남은 기간</Label>
          {remaining === 1 ? <Today small={small} /> : <Label size={size+4}>{remaining}일</Label>}
        </>}
      </>}
    </View>
  </View>;
}

export function Detail({ post, small, target, open }: {
  post: Post; small: boolean; target: ReturnType<typeof shortcut>; open(): void;
}) {
  const { title, description } = postText(post);
  const supplier = post.channel === 'supplier';
  const visit = 'kind' in post.event && post.event.kind === 'influencer';
  const twoRows = visit || !post.event.remaining;
  const trend = 'kind' in post.event && post.event.kind === 'trend';
  const height = target ? (trend ? (small ? 62 : 92) : (small ? 52 : 77))
    : twoRows ? (small ? 62 : 88) : (small ? 78 : 104);
  return <View style={{flex:1,paddingHorizontal:small ? 8 : 12,paddingBottom:target ? 4 : small ? 7 : 10}}>
    <Skin name="detail" />
    <View style={[row,{height:small ? 26 : 34,gap:small ? 4 : 7}]}>
      <Icon source={supplier ? a.icon_prep_inventory : a.msg} size={small ? 16 : 20} />
      <Label size={small ? 11 : 14}>{channels[post.channel]}</Label>
      <View style={{flex:1}} />
      <Label size={small ? 10 : 12} color={brown}>{supplier ? '수신' : visit && post.result !== 'pending' ? '방문' : '발생'} {winterDate(post.start)}</Label>
      <Status post={post} small={small} />
    </View>
    <PhoneBanner key={post.id} post={post} height={height} />
    <View style={{flex:1,marginVertical:3,justifyContent:'center',alignItems:supplier ? 'flex-start' : 'center',
      gap:small ? 1 : 3,paddingHorizontal:supplier ? 13 : 0,paddingTop:supplier ? 4 : 0}}>
      {supplier && <Skin name="supplier_note" />}
      <Label size={small ? 15 : 18} numberOfLines={2} style={{textAlign:supplier ? 'left' : 'center'}}>
        {title}</Label>
      <Label size={small ? 11.5 : 13.5} numberOfLines={2} style={{textAlign:supplier ? 'left' : 'center'}}>{description}</Label>
      {'kind' in post.event && post.event.kind === 'delay' &&
        <Label size={small ? 11 : 13} color="#195D91">기존에 보유한 재료는 정상적으로 사용할 수 있어요.</Label>}
    </View>
    <Effect post={post} small={small} />
    {target && ('ingredient' in target ? <Action title="재료 주문하기" icon={a.basket} press={open} /> :
      <Action title="판매 메뉴 관리" icon={a.icon_sales_menu} press={open} />)}
  </View>;
}
