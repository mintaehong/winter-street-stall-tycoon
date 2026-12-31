import { PhoneFocus } from '../components/PhoneSkin';
import { useContext, useState } from 'react';
import { useArtwork, preloadArtwork } from '../hooks/useArtwork';
import { Pressable, View } from 'react-native';
import { SalesWindow, filters, salesAssets } from '../components/SalesWindow';
import { Box, Control, Label, MaterialList, MaterialScale, Picture, center, pale, red, row } from '../components/MaterialLayout';
import { materialArt as a } from '../components/materialArt';
import { dishes, menuArt as art } from '../components/sellingMenuArt';
import { Art, type Rect } from '../components/ScaledArt';
import { foods } from '../config/foods';
import { recipes, recipeIds, type RecipeId } from '../config/progression';
import { isFoodUnlocked } from '../engine/foods';
import { bundlePauseReason, getBundles } from '../engine/game';
import { editMenuSlot, menuIssue, recipeState, sellingLimit } from '../engine/progression';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { RecipePanel } from './RecipePanel';

const artwork = [...Object.values(art), ...salesAssets, a.quantity_plus];
export const preloadSellingMenu = () => preloadArtwork(artwork);
const tabs: Rect[] = [[58,98,114,28], [178,98,111,28], [296,98,102,28], [405,98,105,28]];
const occupied = (id: RecipeId | null): id is RecipeId => id !== null;
type Props = { focus?: RecipeId; save: Save; close(): void };

export function SellingMenu({ save, close, focus }: Props) {
  const artReady = useArtwork(artwork);
  const { menu, busy } = useGame();
  const { active, unlocked } = recipeState(save);
  const limit = sellingLimit(save);
  const [slots, setSlots] = useState<(RecipeId | null)[]>(() =>
    Array.from({ length: Math.max(active.length, limit) }, (_, i) => active[i] ?? null));
  const [filter, setFilter] = useState<typeof filters[number]>('all');
  const [book, setBook] = useState(false);
  const visible = recipeIds.filter(id => unlocked.includes(id) && isFoodUnlocked(recipes[id].product, save.foodProgress)
    && (filter === 'all' || recipes[id].product === filter));
  const draft = slots.filter(occupied);
  const issue = menuIssue(save, draft);
  const changed = draft.length !== active.length || draft.some((id, i) => active[i] !== id);
  const disabled = busy || !!issue || !changed;
  const preview = { ...save, recipes: { ...recipeState(save), active: draft } };
  const paused = changed ? getBundles(save.schedule).filter(bundle =>
    !bundlePauseReason(save, bundle) && bundlePauseReason(preview, bundle)).length : 0;
  const warning = issue || (paused ? `묶음 상품 ${paused}종의 판매가 중단돼요.` : '');
  const hint = draft.length >= limit ? '메뉴를 해제하면 자리가 생겨요.' : '레시피를 누르면 빈칸에 추가돼요.';

  function toggle(id: RecipeId) {
    const removing = draft.includes(id);
    const slot = slots.indexOf(removing ? id : null);
    if (slot < 0) return;
    const position = slots.slice(0, slot).filter(occupied).length;
    if (editMenuSlot(save, draft, removing ? position : draft.length, removing ? null : id) === draft) return;
    const next = [...slots];
    next[slot] = removing ? null : id;
    setSlots(next.length > limit ? next.filter(occupied) : next);
  }

  if (!artReady) return null;
  return <SalesWindow save={save} close={close} busy={busy} title="판매 메뉴 관리"
    overlay={book && <RecipePanel save={save} close={() => setBook(false)} />}>
    {s => {
      const header = { backgroundColor: '#ffca86', borderTopLeftRadius: 10*s, borderTopRightRadius: 10*s };
      const rule = { backgroundColor: '#d98f4a', width: s, height: 16*s };
      return <>
        <Box at={[38,52,489,333]} source={a.list_panel} />
        <Box at={[44,58,477,34]} style={header} />
        <Art source={art.icon_recipe_book} box={[58,58,45,32]} scale={s} />
        <Box at={[107,58,150,34]} style={{ justifyContent: 'center' }}><Label size={18}>보유 레시피</Label></Box>
        <Control at={[393,61,115,27]} label="레시피 도감" disabled={busy} source={a.button_secondary}
          onPress={() => setBook(true)}><Label size={15}>레시피 도감 ›</Label></Control>
        {filters.map((key, i) => {
          const name = key === 'all' ? '전체' : foods[key].name;
          return <Control key={key} at={tabs[i]!} source={key === filter ? a.filter_active : a.filter_idle}
            selected={key === filter} label={name} onPress={() => setFilter(key)}><Label size={15}>{name}</Label></Control>;
        })}
        <MaterialList key={filter} at={[52,133,458,240]} bar={7}
          initialY={focus && filter === 'all' ? Math.floor(visible.indexOf(focus)/3)*117 : 0}>
          <View style={{ height: Math.max(240, 4 + Math.ceil(visible.length/3)*117)*s }}>
            {!visible.length && <Box at={[0,0,458,240]} style={center}><Label size={15}>보유한 레시피가 없어요.</Label></Box>}
            {visible.map((id, i) => {
              const selling = draft.includes(id);
              const missing = !save.equipment.some(e => e.foodId === recipes[id].product);
              return <RecipeCard key={id} focus={id === focus && filter === 'all'} id={id} index={i} selling={selling} missing={missing}
                disabled={busy || (selling ? draft.length <= 1 : missing || draft.length >= limit)} toggle={toggle} />;
            })}
          </View>
        </MaterialList>
        <Box at={[530,52,277,334]} source={a.summary_panel} />
        <Box at={[535,57,266,34]} style={header} />
        <Art source={art.icon_sales_list} box={[546,54,36,38]} scale={s} />
        <Box at={[587,57,210,34]} style={{ justifyContent: 'center' }}><Label size={18}>오늘의 판매 메뉴</Label></Box>
        <Box at={[544,94,249,24]} style={{ ...row, ...center, gap: 11*s }}>
          <View style={row}><Picture source={art.icon_cooking_skill} w={28} h={25} />
            <Label size={14}> 제조 실력 {save.currentStats.cooking}</Label></View>
          <View style={rule} /><Label size={14}>판매 메뉴 {draft.length}/{limit}종</Label>
        </Box>
        <Box at={[542,120,252,1]} style={{ backgroundColor: '#f6c78d' }} />
        <MaterialList at={[539,126,259,155]} bar={4}>
          <View style={{ height: (slots.length*53-4)*s }}>
            {slots.map((id, i) => <Box key={i} at={[1,1+53*i,257,47]} source={id ? art.slot_filled : art.slot_empty} style={center}>
              {id ? <>
                <Art source={dishes[id]} box={[8,4,61,39]} scale={s} />
                <Box at={[76,3,120,41]} style={{ justifyContent: 'center' }}>
                  <Label numberOfLines={2} size={recipes[id].name.length > 8 ? 14 : 16}>{recipes[id].name}</Label>
                </Box>
                <Pressable accessibilityRole="button" accessibilityLabel={recipes[id].name + ' 해제'}
                  disabled={busy || draft.length <= 1} onPress={() => toggle(id)}
                  style={({ pressed }) => ({ position: 'absolute', right: 0, width: 63*s, height: 47*s,
                    opacity: draft.length === 1 ? 0.5 : pressed ? 0.75 : 1 })}>
                  <Art source={a.button_secondary} box={[6,8,51,29]} scale={s} caps={[357,96,27,9]} overlap={0.4} />
                  <Box at={[6,8,51,29]} style={center}><Label size={14}>해제</Label></Box>
                </Pressable>
              </> : <Label size={32} color="#ce7621">+</Label>}
            </Box>)}
          </View>
        </MaterialList>
        <Box at={[542,281,252,35]} style={center}>
          <Label numberOfLines={2} size={warning ? 11 : 13} color={warning ? red : '#412111'}
            style={{ textAlign: 'center' }}>{warning || hint}</Label>
        </Box>
        <Control at={[540,317,258,57]} label="판매 메뉴 적용" source={disabled ? a.button_order_disabled : a.button_order}
          disabled={disabled} onPress={() => menu(draft)}><Label color={pale} size={23}>판매 메뉴 적용</Label></Control>
      </>;
    }}
  </SalesWindow>;
}

function RecipeCard({ focus, id, index, selling, missing, disabled, toggle }: {
  focus: boolean; id: RecipeId; index: number; selling: boolean; missing: boolean; disabled: boolean; toggle(id: RecipeId): void;
}) {
  const s = useContext(MaterialScale);
  const name = recipes[id].name;
  const status = selling ? '판매 메뉴에서 빼기' : missing ? '조리기구 미설치' : '판매 메뉴에 넣기';
  const frame = selling ? art.card_selling : missing ? art.card_no_equipment : art.card_available;
  return <Box at={[[2,156,309][index%3]!,4+117*Math.floor(index/3),146,110]} source={frame}>
    <Pressable accessibilityRole="button" accessibilityLabel={name + ' ' + status}
      accessibilityState={{ selected: selling, disabled }} disabled={disabled} onPress={() => toggle(id)}
      style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.7 : 1 })}>
      <Art source={dishes[id]} box={missing ? [13,27,120,58] : [16,18,114,68]} scale={s} />
      {selling || missing ? <Box at={selling ? [5,4,66,20] : [5,4,111,22]}
        source={selling ? art.badge_selling : art.badge_no_equipment} style={{ ...center, paddingLeft: 18*s }}>
        <Label size={11} color="white">{selling ? '판매 중' : '조리기구 미설치'}</Label>
      </Box> : <Box at={[112,4,27,24]} source={a.quantity_plus} style={{ opacity: disabled ? 0.45 : 1 }} />}
      <Box at={[4,85,138,22]} style={center}><Label size={name.length > 9 ? 13 : 15}>{name}</Label></Box>
    </Pressable>
    {focus && <PhoneFocus />}
  </Box>;
}
