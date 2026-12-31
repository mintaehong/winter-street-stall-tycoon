import { useRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Image } from '../components/GameImage';
import { roasterArt as art } from '../components/roasterArt';
import { rawFor, recipes, toppingFor, type RecipeId } from '../config/progression';
import { freePortions } from '../engine/progression';
import { slotStatus, roastTiming, type SlotInput } from '../engine/game';
import { useGame } from '../stores/game';
import type { Shift, Slot } from '../types/game';
import { Art, Label, gold, styles, useTapGuard } from './CounterParts';
import { drawerGrid, drawerHit, type Layout } from './serviceLayout';

const basketPositions = [['17%','13%'],['43%','19%'],['24%','28%']] as const;
type Props = { layout: Layout; shift: Shift; selected?: RecipeId; blocked: boolean };
export function Baskets({ layout, shift, selected, blocked, menu, choose, offset, scroll }: Props & {
  menu: RecipeId[]; choose(id: RecipeId): void; offset: number; scroll(y: number): void;
}) {
  const { side, lower, font } = layout;
  const height = (lower - 46) / Math.max(1, Math.min(2, menu.length));
  const tap = useTapGuard();
  return <ScrollView style={{ height: lower - 46, flexGrow: 0 }} contentOffset={{ x: 0, y: offset }}
    onScroll={e => scroll(e.nativeEvent.contentOffset.y)} scrollEventThrottle={16} onScrollBeginDrag={tap.cancel}>
    {!menu.length && <Label size={font} color="white">판매 메뉴 없음</Label>}
    {menu.map(id => {
      const raw = rawFor(id), topping = toppingFor(id);
      const count = shift.ingredients[raw] ?? 0;
      const extra = topping && freePortions(shift, topping);
      const empty = !count || extra === 0;
      return <Pressable key={id} disabled={blocked || empty} accessibilityRole="button" accessibilityState={{ selected: selected === id }}
        onTouchStart={e => tap.begin(id,e)} onTouchMove={tap.move} onTouchCancel={tap.cancel}
        onPress={() => { if (tap.take() === id) choose(id); }}
        style={{ height, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: Math.min(side, (height - (topping ? 35 : 24))*480/510), aspectRatio: 480/510, opacity: empty ? .55 : 1 }}>
          <Art source={art.basket} />
          {basketPositions.slice(0, count).map(([left,top],i) =>
            <Image key={i} source={art.raw} style={{ position:'absolute', width:'43%', height:'20%', left, top }} />)}
        </View>
        <View style={[styles.paper, { width: '94%', backgroundColor: selected === id ? gold : '#fff3d9' }]}>
          <Label size={font} color={empty ? '#b52811' : undefined}>{recipes[raw].ingredient} {count}</Label>
          {topping && <Label size={font}>+ {recipes[topping].ingredient} {extra}</Label>}
        </View>
      </Pressable>;
    })}
  </ScrollView>;
}

export function Drawers({ layout, shift, selected, blocked, tabs, slots, automatic, skill, grace }: Props & {
  tabs: number; slots: Slot[]; automatic(slot: Slot): boolean; skill: number; grace: number;
}) {
  const grid = drawerGrid(layout, tabs);
  const { width, row, left, gap, top } = grid;
  const { font } = layout;
  const status = (slot: Slot) => slotStatus(slot, shift.elapsed, skill, grace);
  const tap = useTapGuard();
  const pending = useRef<Slot | undefined>(undefined);
  function target(x: number, y: number) {
    const hit = drawerHit(grid, x, y);
    if (!hit || blocked) return;
    const slot = slots[hit.index]!;
    if (automatic(slot)) return;
    const stage = status(slot);
    const action: SlotInput | undefined = stage === 'burnt' ? 'discard' : stage === 'ready' ? 'collect' :
      stage === 'filled' && hit.button ? 'roast' : stage === 'empty' || stage === 'filled' ? selected : undefined;
    if (action) return { slot, action, key: [slot.slotId, stage, action].join('/') };
  }
  return <View style={{ flex: 1 }}>
    <Art source={art.base} />
    <View style={{ position: 'absolute', left, top, width: width * 2 + gap, height: row * 2 }}
      onStartShouldSetResponder={() => true}
      onResponderGrant={e => {
        const hit = target(e.nativeEvent.locationX, e.nativeEvent.locationY);
        pending.current = hit?.slot;
        if (hit) tap.begin(hit.key,e);
      }}
      onResponderMove={tap.move} onResponderTerminate={tap.cancel}
      onResponderRelease={e => {
        const hit = target(e.nativeEvent.locationX, e.nativeEvent.locationY);
        if (hit && tap.take() === hit.key && pending.current === hit.slot) useGame.getState().slot(hit.slot, hit.action);
        pending.current = undefined;
      }}>
      {slots.map((slot,i) => {
        const stage = status(slot), auto = automatic(slot);
        const units = slot.batch ?? [], count = units.length;
        const loading = stage === 'filled', failed = stage === 'burnt', done = stage === 'ready';
        const remaining = 'since' in slot ? Math.ceil((slot.since + roastTiming(skill,grace).ready - shift.elapsed)/1000) : 0;
        const label = failed ? '실패' : done ? '완성' : loading ? '굽기' : remaining ? remaining+'초' : '';
        const size = count === 3 ? 196 : 254;
        const centers = count === 3 ? [177,378,579] : count === 2 ? [234,522] : [378];
        return <View key={slot.slotId} pointerEvents="none" accessible
          accessibilityLabel={[(i+1)+'번', auto ? '자동' : '직접', count+'개', label, ...units.map(u => recipes[u.flavor].name)].join(' ')}
          style={{ position: 'absolute', left: i%2*(width+gap), top: i < 2 ? 0 : row, width, height: row }}>
          <Art source={art.drawer} />
          {units.map(({ flavor },j) => <View key={j} style={{ position:'absolute', left: (centers[j]!-size/2)*width/756,
            top: (149-size/2)*row/276, width: size*width/756, height: size*row/552 }}>
            <Art source={failed ? art.burnt : done ? art.done : art.raw} />
            {flavor !== 'roastChestnut' && <View style={styles.plaque}><Label size={font*.8} color="white">{recipes[flavor].short}</Label></View>}
          </View>)}
          <View style={{ position:'absolute', top: row*.59, left: width*.09, width: width*.13, height: row*.32,
            backgroundColor: '#ffc558', borderRadius: 12, justifyContent:'center' }}><Label size={font}>{i+1}</Label></View>
          <View style={{ position:'absolute', top: row*.59, left: width*.34, width: width*.32, height: row*.32, justifyContent:'center' }}>
            <Label size={font} color="white">{count}개</Label>
          </View>
          {!!label && <View style={{ position:'absolute', right: loading ? 0 : width*.035, width: loading ? 44 : width*.21,
            top: loading ? (row-44)/2 : row*.57, height: loading ? 44 : row*.35, borderRadius: 9, justifyContent:'center',
            backgroundColor: loading ? '#ffc239' : failed ? '#c32b0e' : done ? '#348500' : '#55270f' }}>
            <Label size={font} color={loading ? '#49220f' : 'white'}>{label}</Label>
          </View>}
        </View>;
      })}
    </View>
  </View>;
}
