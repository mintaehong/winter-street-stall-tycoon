import { useState } from 'react';
import { dishes as finished } from '../components/sellingMenuArt';
import { flavorLayout, silhouettes } from '../components/flavorLayout';
import type { RecipeId } from '../config/progression';
import { View, type DimensionValue } from 'react-native';
import { Image } from '../components/GameImage';
import { pack } from '../components/materialProduct';
import { phoneArt as a } from '../components/phoneArt';
import type { Post } from './phoneNews';

function artwork(n: Post) {
  if ('product' in n) return n.product === 'sns'
    ? [a.reel, n.fish ? a.banner_reels : a.banner_viral] : [a.fame, a.banner_fame];
  const e = n.event;
  switch (e.kind) {
    case 'boom': return [a.fish_red_bean, a.banner_boom];
    case 'viral': return [a.viral, a.banner_viral];
    case 'review': return [a.review, a.banner_review];
    case 'influencer': return [a.profile, n.result === 'missed' ? a.visit_missed :
      n.result === 'earned' ? a.visit_earned : a.visit_pending];
    case 'trend': return finished[e.flavor] && silhouettes[e.flavor]
      ? [finished[e.flavor], a.banner_flavor_stage] : [a.msg, a.banner_fame];
    default: return [pack(e.ingredient) ?? a.icon_prep_inventory, e.kind === 'delay' ? a.road : a.warehouse];
  }
}

export const postIcon = (n: Post) => artwork(n)[0];

// Feather the ellipse over 3.5pt on both axes, including platforms without native blur filters.
const feather = [-1.75, -1.16, -0.58, 0, 0.58, 1.16, 1.75];
function TrayFood({ id, height }: { id: RecipeId; height: number }) {
  const [width, setWidth] = useState(0);
  const [failed, setFailed] = useState(false);
  const { image, shadow } = flavorLayout(width, height, silhouettes[id]);
  if (failed) return <Image source={a.banner_fame} resizeMode="cover" style={{width:'100%', height}} />;
  return <View pointerEvents="none" style={{height}} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
    {width > 0 && <>
      {feather.map(radius => {
        const diameter = shadow.width + radius * 2;
        return <View key={radius} style={{ position: 'absolute', backgroundColor: '#652D12', opacity: 0.035,
          width: diameter, height: diameter, borderRadius: diameter / 2,
          left: shadow.center - diameter / 2, top: shadow.y - diameter / 2,
          transform: [{ scaleY: (shadow.height + radius * 2) / diameter }] }} />;
      })}
      <Image source={finished[id]} resizeMode="contain" style={{position:'absolute', ...image}}
        onError={() => { console.warn('인기 급상승 음식 이미지 로드 실패', id); setFailed(true); }} />
    </>}
  </View>;
}

export function PhoneBanner({ post, height }: { post: Post; height: number }) {
  const [icon, background] = artwork(post);
  const e = post.event;
  const percent = (ratio: number): DimensionValue => `${ratio*100}%`;
  const layer = (source: number, x: number, y: number, w: number, h: number, base = 309) =>
    <Image source={source} resizeMode="contain" style={{ position: 'absolute',
      left: percent((x-w/2)/1254), top: percent((y-h/2)/base),
      width: percent(w/1254), height: percent(h/base) }} />;
  const truckHeight = height*290/308;
  const truckWidth = truckHeight*430/343;
  return <View style={{ height, borderRadius: 12, overflow: 'hidden' }}>
    <Image source={background} resizeMode="cover" style={{position:'absolute',width:'100%',height:'100%'}} />
    {'kind' in e && e.kind === 'trend' && background === a.banner_flavor_stage &&
      <TrayFood id={e.flavor} height={height} />}
    {'ingredient' in e && <>
      {/* Sale pack ends at x=403, before the tag at x=411 in the 1254px stage. */}
      {e.kind === 'sale' ? layer(icon,245,154,316,290) : layer(icon,262,154,268,246)}
      {layer(e.kind === 'delay' ? a.clock : e.kind === 'sale' ? a.discount_tag : a.price_rise,515,157,208,174)}
      {e.kind !== 'delay' ? layer(e.kind === 'sale' ? a.staff_sale : a.staff_surge,872,154,385,290) :
        <View style={{ position: 'absolute', left: '69.54%', top: '50%', marginTop: -truckHeight/2,
          marginLeft: -truckWidth/2, width: truckWidth, height: truckHeight }}>
          <Image source={a.truck} style={{position:'absolute',width:'100%',height:'100%'}} resizeMode="contain" />
          <Image source={a.driver} resizeMode="contain" style={{ position: 'absolute', left: '16.98%', top: '18.66%',
            width: '29.53%', height: '36.44%' }} />
        </View>}
    </>}
  </View>;
}
