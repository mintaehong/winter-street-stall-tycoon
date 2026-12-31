import { useContext, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Caption, Divider, ItemDialog, itemType } from '../components/ItemDialog';
import { Box, Control, Label, MaterialList, MaterialScale, Picture, center, green, pale, red, row } from '../components/MaterialLayout';
import { SalesWindow } from '../components/SalesWindow';
import { Art, rect, type Rect } from '../components/ScaledArt';
import { bundleArt } from '../components/bundleArt';
import { hoursArt } from '../components/hoursArt';
import { itemArt } from '../components/itemArt';
import { materialArt as a } from '../components/materialArt';
import { overviewArt } from '../components/overviewArt';
import { dishes } from '../components/sellingMenuArt';
import { shopArt } from '../components/shopArt';
import { portraits, staffArt as art } from '../components/staffArt';
import { time, won } from '../components/ui';
import type { Flavor } from '../config/balance';
import { equipmentImage } from '../components/ShopScene';
import { equipmentTypes, type Equipment } from '../config/equipment';
import { recipes } from '../config/progression';
import { stalls, stallAt } from '../config/stalls';
import { operatingHours } from '../engine/progression';
import { assignedMenus, availableMenus, fitShift, menuLabel, staffLimit, wage } from '../engine/staff';
import { useGame } from '../stores/game';
import type { Employee, Save } from '../types/game';
import { Demand, TimeControl } from './HoursEditor';

const roles = '직원은 조리를, 사장님은 판매를 맡아요.';
const promise = '영업을 일찍 마쳐도 약속한 급여는 지급돼요.';
const staffName = (save: Save, index: number) => save.employees?.[index]?.name || '직원 '+(index+1);
const hours = (open: number, close: number, sep = '~') => time(open*60)+sep+time(close*60);
const grill = (item: Equipment) => equipmentImage[item.type];
const deviceName = (item: Equipment) => equipmentTypes[item.type].name+' '+item.position+'호';
const assigned = (save: Save, e: Employee) =>
  assignedMenus(e).filter(id => availableMenus(save,e.equipmentId).includes(id));

function Photo({ at, source }: { at: Rect; source: number }) {
  return <Box at={at} style={center}><Picture source={source} w={at[2]} h={at[3]} /></Box>;
}

function MenuPhotos({ menus, shift }: { menus: Flavor[]; shift?: boolean }) {
  return <>{menus.map((id,i) => <Photo key={id} source={dishes[id]} at={shift
    ? menus.length === 1 ? [517,215,62,38] : [507+36*i,221,40,26]
    : menus.length === 1 ? [18,2,60,36] : [12+28*i,8,36,24]} />)}</>;
}

type Actions = { busy: boolean; close(): void; error?: string | null };
type Editor = Actions & { save: Save; employee: Employee; index: number; apply(e: Employee): void };

function Buttons({ cancel, confirm, label, disabled, submit, busy, close }: Actions & {
  cancel: Rect; confirm: Rect; label: string; disabled?: boolean; submit(): void;
}) {
  const blocked = busy || disabled;
  return <>
    <Control at={cancel} label="취소" source={a.button_secondary} onPress={close} disabled={busy}>
      <Label size={16} style={itemType.extra}>취소</Label>
    </Control>
    <Control at={confirm} label={label} source={blocked ? a.button_order_disabled : a.button_order} onPress={submit} disabled={blocked}>
      <Label size={17.5} color={pale} style={itemType.extra}>{label}</Label>
    </Control>
  </>;
}

function ShiftEditor({ save, employee, index, apply, busy, close, error }: Editor) {
  const s = useContext(MaterialScale);
  const [draft,setDraft] = useState(employee);
  const fitted = fitShift(save.schedule,draft);
  const forced = !!fitShift(save.schedule,{ ...draft,off:false }).off;
  const open = forced ? draft.shiftOpen! : fitted.shiftOpen!;
  const end = forced ? draft.shiftClose! : fitted.shiftClose!;
  const off = !!fitted.off;
  const range = { open, close: end };
  const limits = { open: { min: save.schedule.open, max: end-1 }, close: { min: open+1, max: save.schedule.close } };
  const item = save.equipment.find(e => e.id === employee.equipmentId)!;
  const menus = assigned(save,employee);
  function change(key: 'open'|'close', value: number) {
    const { min,max } = limits[key];
    const next = Math.max(min,Math.min(value,max));
    if (!off && next !== range[key]) setDraft({ ...draft, [key === 'open' ? 'shiftOpen' : 'shiftClose']: next });
  }
  const unchanged = !!employee.off === !!draft.off && draft.shiftOpen === employee.shiftOpen && draft.shiftClose === employee.shiftClose;
  const toggle = off ? '오늘 미근무' : '오늘 근무';
  return <>
    <Box at={[42,52,446,322]} source={a.list_panel} />
    <Box at={[491,52,311,322]} source={a.summary_panel} />
    <Divider at={[264,65,1,69]} />
    {[140,174].map(y => <Divider key={y} at={[56,y,417,0.8]} />)}
    <Box at={[0,0,490,140]} style={{ opacity: off ? 0.55 : 1 }}>
      {(['open','close'] as const).map(name => <TimeControl key={name} staff name={name} range={range}
        {...limits[name]} change={change} busy={busy || off} />)}
    </Box>
    <Demand staff save={save} allowed={operatingHours(save)} {...{ range, change, busy, off }} />
    <Photo at={[513,63,81,100]} source={portraits[index]!} />
    <Caption at={[611,70,65,34]} align="left" size={Math.min(21,64/staffName(save,index).length)}>{staffName(save,index)}</Caption>
    <Pressable accessibilityRole="switch" accessibilityLabel={toggle} accessibilityState={{ checked: !off, disabled: busy || forced }}
      disabled={busy || forced} style={[rect([676,65,111,44],s),row]} onPress={() => setDraft({ ...draft, off: !off })}>
      <Caption at={[0,0,62,44]} align="right" size={off ? 11 : 12} color={off ? '#77675b' : green}>{toggle}</Caption>
      <Box at={[70,13,36,18]} source={off ? art.shift_off : art.shift_on} />
    </Pressable>
    <Caption at={[615,107,166,20]} align="left" size={12}>가게 영업시간</Caption>
    <Caption at={[615,127,166,26]} align="left" size={17}>{hours(save.schedule.open,save.schedule.close,' ~ ')}</Caption>
    <Divider at={[505,163,282,0.8]} />
    <Photo at={[509,171,78,35]} source={grill(item)} />
    <MenuPhotos shift menus={menus} />
    {['담당 조리기구','담당 메뉴'].map((label,i) => <Box key={label} at={[602,169+i*47,181,40]}>
      <Caption at={[0,0,181,18]} align="left" size={11} color="#874124">{label}</Caption>
      <Caption at={[0,16,181,22]} align="left" size={i && menuLabel(menus).length > 12 ? 11.5 : 15.5}>{i ? menuLabel(menus) : deviceName(item)}</Caption>
    </Box>)}
    <Box at={[502,259,289,40]} source={hoursArt.hours_summary} />
    <Photo at={[511,266,26,26]} source={a.icon_prep_cash} />
    <Caption at={[542,259,123,40]} size={13.4} align="left">오늘의 예상 급여</Caption>
    <Caption at={[665,259,117,40]} size={21} color={red} align="right">{won(wage(save,draft))}</Caption>
    <Box at={[512,300,269,24]} style={{ ...row,...center,gap: 5*s }}>
      <Picture source={bundleArt.icon_info} w={14} />
      <Label size={11.4} plain>{error || (forced ? '영업시간과 겹치는 근무시간이 1시간 미만이에요.' : off ? '오늘은 출근하지 않아요. 급여도 발생하지 않아요.' : promise)}</Label>
    </Box>
    <Buttons {...{ busy,close }} cancel={[502,325,90,39]} confirm={[597,324,194,41]} label="근무시간 적용"
      disabled={unchanged} submit={() => apply(draft)} />
  </>;
}

function Assignment({ save, employee, index, apply, busy, close, error }: Editor) {
  const s = useContext(MaterialScale);
  const [device,setDevice] = useState(employee.equipmentId);
  const [menus,setMenus] = useState(() => assigned(save,employee));
  const options = availableMenus(save,device);
  const limit = save.equipment.find(e => e.id === device)?.foodId === 'roastedSweetPotato' ? 1 : 2;
  const unchanged = device === employee.equipmentId && menus.length === assignedMenus(employee).length &&
    menus.every(id => assignedMenus(employee).includes(id));
  const owner = save.equipment.find(item => !save.employees?.some(e => e.equipmentId === item.id));
  function choose(id: Flavor) {
    if (menus.includes(id)) setMenus(menus.filter(m => m !== id));
    else if (menus.length < limit) setMenus([...menus,id]);
  }
  function choice(item: Equipment | Flavor, i: number) {
    const equipment = typeof item !== 'string';
    const taken = equipment ? save.employees!.findIndex(e => e.equipmentId === item.id) : -1;
    const locked = taken >= 0 && taken !== index;
    const selected = equipment ? item.id === device : menus.includes(item);
    const status = locked ? staffName(save,taken)+' 담당' : selected ? '선택 중' : item === owner ? '사장님 사용 중' : '배정 가능';
    const label = equipment ? deviceName(item) : recipes[item].name;
    const disabled = busy || locked || (!equipment && !selected && menus.length === limit);
    return <Control key={equipment ? item.id : item} at={[(i%2)*182,Math.floor(i/2)*115,176,108]}
      source={selected ? shopArt.card_selected : shopArt.card} selected={selected} disabled={disabled}
      label={equipment ? label+' '+status : label} onPress={() => {
        if (!equipment) return choose(item);
        setDevice(item.id);
        setMenus(menus.filter(id => availableMenus(save,item.id).includes(id)));
      }}>
      {selected && <Box at={[0,0,176,108]} source={art.choice_outline} />}
      {equipment ? <Photo at={[34,8,108,47]} source={grill(item)} /> : <Photo at={[37,10,102,63]} source={dishes[item]} />}
      {locked && <Box at={[0,0,176,108]} source={art.choice_disabled_overlay} />}
      {selected && <Box at={[7,7,20,20]} source={shopArt.selected_check} />}
      <Caption at={[6,equipment ? 57 : 77,164,24]} size={equipment ? 14.2 : 15} color={locked ? '#77675b' : undefined}>{label}</Caption>
      {equipment && <Box at={[6,80,164,20]} style={{ ...row,...center,gap: 5*s }}>
        <Label size={11.3}>제조 칸 {equipmentTypes[item.type].slots}개</Label>
        <View style={{ width:s,height:12*s,backgroundColor:'#bc8652' }} />
        <Label size={11.3} color={locked ? '#77675b' : selected || item === owner ? '#a54014' : green}>{status}</Label>
      </Box>}
    </Control>;
  }
  return <>
    {[save.equipment,options].map((items,i) => <Box key={i} at={[42+383*i,51,377,273]} source={a.list_panel}>
      <Box at={[7,7,363,29]} source={hoursArt.hours_header} style={center}>
        <Label size={15}>{i ? '담당 메뉴 '+menus.length+'/'+limit+'종' : '담당 조리기구'}</Label>
      </Box>
      <MaterialList key={i ? device : 'devices'} at={[9,41,358,223]} bar={4}>
        <View style={{ height: Math.max(223,Math.ceil(items.length/2)*115-7)*s, ...center }}>
          {items.map(choice)}
          {!items.length && <Label size={14}>판매 편성된 메뉴가 없어요.</Label>}
        </View>
      </MaterialList>
    </Box>)}
    <Box at={[42,329,377,43]} source={a.status_panel} style={{ ...row,gap:7*s,paddingHorizontal:14*s }}>
      <Picture source={bundleArt.icon_info} w={17} />
      <Label size={12.4} plain>{error || (!menus.length && options.length ? '담당 메뉴를 선택해 주세요.' :
        '직원 한 명은 조리기구 1대와 메뉴 '+limit+'종까지 맡을 수 있어요.')}</Label>
    </Box>
    <Buttons {...{busy,close}} cancel={[425,329,116,43]} confirm={[546,328,256,45]} label="담당 업무 적용"
      disabled={!menus.length || unchanged} submit={() => apply({ ...employee,equipmentId:device,menu:menus[0]!,secondMenu:menus[1] })} />
  </>;
}

function Hire({ save, total, capacity, submit, busy, close, error }: Actions & {
  save: Save; total: number; capacity: number; submit(): void;
}) {
  const count = save.employees?.length ?? 0;
  const pay = wage(save);
  const { open,close: end } = save.schedule;
  return <ItemDialog hire title="직원 고용" close={close}>
    <Photo at={[216,76,123,123]} source={portraits[count]!} />
    <Caption at={[216,198,123,26]} size={16}>{staffName(save,count)}</Caption>
    <Caption at={[361,85,95,26]} size={13.5} align="left">고용 인원</Caption>
    <Caption at={[462,85,70,26]} size={14}>{count}/{capacity}명</Caption>
    <Caption at={[540,85,28,26]} size={16} color="#a54014">→</Caption>
    <Caption at={[569,85,55,26]} size={16} color={green} align="right">{count+1}/{capacity}명</Caption>
    {[117,178].map(y => <Divider key={y} at={[360,y,264,0.8]} />)}
    <Caption at={[361,126,99,26]} size={13.5} align="left">근무시간</Caption>
    <Caption at={[460,126,164,26]} size={16} align="right">{hours(open,end)}</Caption>
    <Caption at={[460,151,164,20]} size={12} align="right">총 {end-open}시간</Caption>
    <Caption at={[361,188,99,26]} size={13.5} align="left">예상 일급</Caption>
    <Photo at={[515,190,22,22]} source={a.icon_prep_cash} />
    <Caption at={[539,188,85,26]} size={18} align="right" color={red}>{won(pay)}</Caption>
    <Box at={[215,226,414,38]} source={itemArt.effect_strip} />
    <Caption at={[235,226,146,38]} size={14} align="left">오늘의 총 예상 급여</Caption>
    <Caption at={[387,226,96,38]} size={15}>{won(total)}</Caption>
    <Caption at={[486,226,28,38]} size={18} color="#a54014">→</Caption>
    <Caption at={[515,226,94,38]} size={19} color={red} align="right">{won(total+pay)}</Caption>
    <Caption at={[225,269,394,20]} weight="note" size={12.5}>{roles}</Caption>
    <Caption at={[225,287,394,20]} weight="note" size={12.5}>{error || '고용 후에도 근무시간과 담당 업무를 변경할 수 있어요.'}</Caption>
    <Buttons {...{busy,close,submit}} cancel={[229,310,149,40]} confirm={[386,309,229,42]} label="고용하기" />
  </ItemDialog>;
}

type Page = 'main'|'shift'|'assignment'|'hire';
export function StaffManager({ save, close }: { save: Save; close(): void }) {
  const { staff,busy,error } = useGame();
  const [page,show] = useState<Page>('main');
  const [index,select] = useState(0);
  const team = save.employees ?? [];
  const employee = team[index];
  const total = team.reduce((sum,e) => sum+wage(save,e),0);
  const capacity = Math.min(3,stallAt(save.stallLevel).maxEmployees);
  const free = save.equipment.filter(item => !team.some(e => e.equipmentId === item.id));
  const equipment = free.findLast(item => availableMenus(save,item.id).length > 0);
  const menu = equipment && availableMenus(save,equipment.id)[0];
  const canHire = !!menu && team.length < staffLimit(save);
  const back = () => { if (!busy) page === 'main' ? close() : show('main'); };
  async function commit(next: Employee[]) {
    if (!busy && await staff(next)) show('main');
  }
  function hire() {
    if (equipment && menu && canHire) void commit([...team,{ equipmentId: equipment.id,menu,name:staffName(save,team.length) }]);
  }
  const editor = { save,index,employee:employee!,busy,error,close:back,
    apply: (next: Employee) => void commit(team.map((e,i) => i === index ? next : e)) };
  const title = page === 'assignment' ? staffName(save,index)+' · 담당 업무 설정' : page === 'shift' ? '근무시간 설정' : '직원 관리';
  return <SalesWindow contentWidth={844} title={title} wideTitle={page === 'assignment'} save={save} close={back} busy={busy}
    overlay={page === 'hire' && canHire && <Hire {...{save,total,capacity,busy,error}} close={back} submit={hire} />}>
    {s => page === 'shift' ? <ShiftEditor {...editor} /> : page === 'assignment' ? <Assignment {...editor} /> : <>
      <Art scale={s} source={a.status_panel} box={[32,51,781,34]} caps={[738,102,39,13]} overlap={0.4} />
      <Box at={[183,55,38,25]} source={art.staff_count} />
      <Caption at={[224,51,76,34]} size={16}>고용 인원</Caption>
      <Caption at={[301,51,64,34]} size={18}>{team.length}/{capacity}명</Caption>
      <Divider at={[401,59,1,17]} />
      <Box at={[438,55,31,25]} source={a.icon_prep_cash} />
      <Caption at={[471,51,122,34]} size={16}>오늘의 예상 급여</Caption>
      <Caption at={[594,51,100,34]} size={18} color={red}>{won(total)}</Caption>
      {[32,293,553].map((x,i) => {
        const worker = team[i];
        const at: Rect = [x,89,260,257];
        if (!worker) {
          const locked = i >= capacity;
          const level = stalls.find(l => l.maxEmployees > i)?.level;
          const blocked = !canHire || i >= staffLimit(save);
          const lacksEquipment = free.length <= 1 || i >= staffLimit(save);
          const reason = lacksEquipment ? '조리기구가 부족해요.' : '판매 메뉴를 편성해 주세요.';
          return <Box key={i} at={at} source={locked ? art.hire_locked : blocked ? art.hire_blocked : art.hire_open}>
            {locked ? <>
              <Photo at={[107,59,46,46]} source={shopArt.lock} />
              <Caption at={[10,119,240,32]} size={20}>가게 확장 필요</Caption>
              <Caption at={[10,155,240,26]} size={15}>Lv.{level}부터 고용 가능</Caption>
            </> : <>
              {blocked ? <Photo at={[109,62,42,42]} source={overviewArt.icon_prep_warning} />
                : <Box at={[91,43,76,76]} source={art.hire_plus} />}
              <Caption at={lacksEquipment ? [10,108,240,28] : [10,120,240,34]} size={blocked ? 15 : 21} weight="extra">{blocked ? reason : '새 직원 고용'}</Caption>
              {lacksEquipment && <Caption at={[12,136,236,21]} size={12} weight="note" color="#795232">
                조리기구를 추가하면 고용할 수 있어요.
              </Caption>}
              <Control at={[50,164,161,46]} source={blocked ? a.button_order_disabled : a.button_order} label="고용하기"
                disabled={busy || blocked} onPress={() => show('hire')}>
                <Label size={20} style={itemType.extra} color={pale}>고용하기</Label>
              </Control>
            </>}
          </Box>;
        }
        const item = save.equipment.find(device => device.id === worker.equipmentId)!;
        const menus = assigned(save,worker);
        const { shiftOpen: start,shiftClose: end,off } = fitShift(save.schedule,worker);
        const shift = off ? '오늘 미근무' : hours(start!,end!)+' ('+(end!-start!)+'시간)';
        const name = staffName(save,i);
        return <Box key={i} at={at} source={art.staff_card}>
          <Photo at={[40,7,92,112]} source={portraits[i]!} />
          <Caption at={[141,20,111,40]} size={Math.min(24,108/name.length)} weight="extra">{name}</Caption>
          <Divider at={[149,65,96,1]} />
          <Caption at={[139,68,114,28]} size={16}>일급 {won(wage(save,worker))}</Caption>
          {[shift,deviceName(item),menuLabel(menus)].map((value,j) =>
            <Control key={j} at={[9,[121,161,203][j]!,242,[37,38,41][j]!]} source={art.setting_row}
              label={name+' '+['근무시간','담당 조리기구','담당 메뉴'][j]+' '+value} disabled={busy}
              onPress={() => { select(i); show(j ? 'assignment' : 'shift'); }}>
              {j === 0 ? <Photo at={[17,4,29,29]} source={hoursArt.clock} /> : j === 1 ?
                <Photo at={[12,4,70,30]} source={grill(item)} /> : <MenuPhotos menus={menus} />}
              <Caption at={j === 0 ? [64,0,155,37] : menus.length === 2 && j === 2 ? [83,0,137,41] : [97,0,123,39]}
                lines={j === 2 && value.length > 12 ? 2 : 1}
                size={j === 0 ? 14 : j === 2 && menus.length === 2 ? 12.5 : 15} align="left" weight="extra">{value}</Caption>
              <Box at={[224,12,9,14]} source={art.chevron} />
            </Control>)}
        </Box>;
      })}
      <Art scale={s} source={a.status_panel} box={[23,351,798,31]} caps={[738,102,39,12]} overlap={0.4} />
      <Box at={[140,356,21,21]} source={bundleArt.icon_info} />
      <Caption at={[166,351,250,31]} size={14}>{roles}</Caption>
      <Divider at={[430,360,1,14]} />
      <Caption at={[440,351,280,31]} size={14}>{error || promise}</Caption>
    </>}
  </SalesWindow>;
}
