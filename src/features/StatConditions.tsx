import { useContext } from 'react';
import { View } from 'react-native';
import { Image } from '../components/GameImage';
import { Box, MaterialList, MaterialScale } from '../components/MaterialLayout';
import { rect } from '../components/ScaledArt';
import { Caption, brown, green, red } from '../components/StatLayout';
import { statArt as a } from '../components/statArt';
import { capitalBands, staminaBands } from './statDisplay';
import type { Stat } from '../config/balance';
import { naturalGrowth as rule } from '../config/naturalGrowth';
import type { Save } from '../types/game';

const [start,short,medium,long] = rule.looksHours;
const [[few,ok],[many,happy]] = rule.service;
const rows = {
  looks: [[start+'~'+short+'시간'],[short+'시간 초과~'+medium+'시간'],[medium+'시간 초과~'+long+'시간'],[long+'시간 초과']],
  stamina: staminaBands.map(band => [band.label]),
  capital: capitalBands.map(band => [band.label]),
  luck: [['당일 신규 랜덤 이벤트 발생'],['신규 이벤트 없음']],
  cooking: [...rule.production].reverse().map(n=>[n+'개 이상',rule.successRate*100+'% 이상']).concat([['최소 조건 미충족']]),
  personality: [[many+'명 이상',happy+' 이상','1명 이상'],[many+'명 이상',happy+' 이상','조건 없음'],
    [few+'명 이상',ok+' 이상','조건 없음'],['최소 조건 미충족']],
};
const descriptions = {
  looks:'짧게 영업할수록 외모가 성장하기 쉬워요.', stamina:'오래 영업할수록 체력이 성장하기 쉬워요.',
  capital:'영업 순이익에 따라 성장 기회가 달라져요.', luck:'새로운 랜덤 이벤트가 발생하면 성장할 수 있어요.',
  cooking:'직접 제조한 제품의 성공 개수와 성공률을 함께 봐요.', personality:'손님이 많고 만족도가 높을수록 성장하기 쉬워요.',
};

export function StatConditions({ stat, save }: {stat:Stat; save:Save}) {
  const scale = useContext(MaterialScale);
  const headers = stat==='personality'?['구매 손님','평균 만족도','신규 단골']:stat==='cooking'?['직접 제조 성공','직접 성공률']:[];
  const timed = stat==='looks'||stat==='stamina';
  const hours = save.schedule.close-save.schedule.open;
  const today = !timed || save.schedule.restToday ? -1 : stat==='looks'
    ? [short,medium,long,Infinity].findIndex(n=>hours<=n) : staminaBands.findIndex(band => hours >= band.min);
  const complex = headers.length>0;
  const top = complex?28:24;
  const col = 242/Math.max(1,headers.length);
  const data = rows[stat];
  return <>
    <Box at={[401,64,330,26]} source={a.natural_header} />
    <Box at={[408,66,23,22]} source={a.stall} />
    <Caption at={[431,64,71,26]} size={14}>자연 성장</Caption>
    <Box at={[652,67,72,20]} source={a.chance} />
    <Caption at={[652,67,72,20]} color="#FFF7DD">확률 성장</Caption>
    <MaterialList at={[401,90,330,169]}>
      <View style={{height:168*scale}}>
        <Caption at={[2,0,326,top]}>{descriptions[stat]}</Caption>
        <Box at={[0,top,330,complex?108:82]} source={a.conditions}>
          {complex && <>
            <Box at={[1,1,328,22]} source={a.table_heading} />
            <Caption at={[1,1,80,22]} color={brown}>성장 가능성</Caption>
            {headers.map((label,i)=><Box key={label} at={[83+i*col,1,col,22]}>
              {stat==='personality' && <Box at={[1,4,15,14]} source={[a.icon_prep_visitors,a.satisfaction,a.icon_stat_personality][i]} />}
              <Caption at={stat==='personality'?[16,0,col-16,22]:[0,0,col,22]} size={11} color={brown}>{label}</Caption>
            </Box>)}
          </>}
          {data.map((cells,i)=>{
            const tier = i===data.length-1?3:i;
            const tint = ['#83BE46','#FFC529','#FF8B35','#E7DECE'][tier]!;
            const h = complex?20:80/data.length;
            return <Box key={i} at={[0,(complex?24:1)+h*i,330,h]}>
              {i>0 && <Box at={[7,0,316,0.7]} style={{backgroundColor:'#D9AC77'}} />}
              {today===i && <>
                <Box at={[3,0,324,20]} source={a.today} />
                <Box at={[stat==='stamina'?132:106,1.5,stat==='stamina'?58:64,17]} source={a.today_tag} />
                <Caption at={[stat==='stamina'?132:106,1.5,stat==='stamina'?58:64,17]} size={10.5} color="#FFF7DD">{'오늘 '+hours+'시간'}</Caption>
              </>}
              {[0,1,2].map(n=><Image key={n} source={a.chance_step} resizeMode="stretch"
                style={[rect([(complex?7:195)+n*(complex?10:16),h/2-4,complex?9:14,8],scale),{tintColor:n<3-tier?tint:'#E7DECE'}]} />)}
              <Caption at={complex?[36,0,47,h]:[240,0,84,h]} color={[green,'#905100','#B44208','#75695D'][tier]} size={11.5}>
                {['높음','보통','낮음','성장 불가'][tier]!}
              </Caption>
              {cells.map((value,j)=><Caption key={j} at={complex?[83+j*col,0,242/cells.length,h]:[5,0,stat==='looks'?100:stat==='stamina'?125:186,h]}
                size={stat==='stamina'||stat==='capital'?10.6:11.5}>{value}</Caption>)}
            </Box>;
          })}
        </Box>
        {timed ? <>
          <Caption at={[0,107,330,19]} color={brown}>실제 영업시간에 따라 결과가 달라질 수 있어요.</Caption>
          <Caption at={[0,126,330,18]}>1건 이상 판매하고 정상 마감해야 해요.</Caption>
          <Caption at={[0,144,330,19]} color={red}>휴무일과 강제 마감일은 제외돼요.</Caption>
        </> : <Caption at={[0,complex?136:110,330,32]} size={11.5} lines={2} color={brown}>
          {stat==='personality'?'각 단계의 조건을 모두 충족하면\n가장 높은 단계가 적용돼요.':stat==='cooking'?'직원 제조는 제외해요.\n직접 성공률은 제조에 성공한 비율이에요.':stat==='luck'?'기존 이벤트가 다시 표시된 경우는 제외해요.':'충족한 조건 중 가장 높은 단계가 적용돼요.'}
        </Caption>}
      </View>
    </MaterialList>
  </>;
}
