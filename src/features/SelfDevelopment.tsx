import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Modal, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from '../components/GameImage';
import { MaterialScale, center } from '../components/MaterialLayout';
import { PrepHeaderButton } from '../components/PrepHeaderButton';
import { themes } from '../components/StatLayout';
import { titleCollectionArt } from '../components/titleArt';
import { developmentArt, scenes } from '../components/developmentArt';
import { statArt } from '../components/statArt';
import type { Stat } from '../config/balance';
import ui from '../config/developmentText.json';
import { developmentIssue } from '../engine/selfDevelopment';
import { preloadArtwork } from '../hooks/useArtwork';
import { useGame } from '../stores/game';
import type { Save } from '../types/game';
import { DevelopmentBoard, book } from './DevelopmentBoard';
import { DevelopmentComplete, DevelopmentConfirm } from './DevelopmentDialogs';
import { StatGrowth } from './StatGrowth';
import { activityPreview, activityResult } from './developmentDisplay';

export function SelfDevelopment({ save, compact }: { save: Save; compact: boolean }) {
  const [open, setOpen] = useState(false);
  const [bounce, setBounce] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [selection, select] = useState<{ stat: Stat; save: Save }>();
  const [notice, notify] = useState('');
  const locked = useRef(false);
  const change = useGame(s=>s.changes[0]);
  const busy = useGame(s=>s.busy);
  const { width, height } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  // The 844pt canvas already has 57pt side margins. Fit the visible board plus
  // 8pt per side instead of reserving the full margins inside the safe area.
  const safeHeight = height - safe.top - safe.bottom;
  const scale = Math.min((width - safe.left - safe.right) / (730 + 16), safeHeight / 390);
  const count = save.development?.available ?? 0;
  const hidden = !!selection || !!change;

  useEffect(()=>{
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);
    return ()=>sub.remove();
  },[]);

  function show() {
    const granted = !!useGame.getState().developmentGranted;
    setBounce(granted);
    if (granted) useGame.setState({developmentGranted:false});
    setOpen(true);
  }

  function close() {
    if (locked.current || busy) return;
    if (change) return useGame.getState().dismissChange(change);
    if (selection) select(undefined);
    else { setOpen(false); notify(''); }
  }

  function choose(stat: Stat) {
    if (locked.current || busy || hidden || developmentIssue(save,stat)) return;
    const { ready, reward } = activityPreview(save,stat);
    const resultArt = ready
      ? [themes[stat][5],statArt.gold_ribbon,statArt.gold_star,statArt.sunburst,statArt.gold_laurel,
          statArt.step_max,statArt.max_badge,...(reward ? [statArt.hours_summary] : [])]
      : [scenes[stat][save.character.gender ?? 'male'],titleCollectionArt.soft_glow,
          developmentArt.growth_ring,developmentArt.result_panel];
    void preloadArtwork([statArt.sparkle,statArt.step_empty,themes[stat][3],...resultArt]);
    notify('');
    select({save,stat});
  }

  async function execute() {
    const state = useGame.getState();
    if (!selection || state.busy || locked.current || state.changes.length) return;
    const {stat} = selection;
    const latest = state.save;
    const issue = latest && developmentIssue(latest,stat);
    if (!latest || issue || state.shift) {
      select(undefined);
      notify(issue || '활동할 수 없습니다.');
      return;
    }
    if (selection.save !== latest) {
      select({save:latest,stat});
      return;
    }
    locked.current = true;
    try {
      const ok = await state.develop(latest,stat);
      if (!ok) notify(useGame.getState().error || '실행하지 못했습니다. 상태를 확인하세요.');
    } finally {
      select(undefined);
      locked.current = false;
    }
  }

  return <>
    <PrepHeaderButton label={ui.title} accessibilityLabel={ui.title+' · 보유 '+count+'회'} weight={1.65}
      compact={compact} onPress={show}
      icon={<Image source={book} resizeMode="contain" style={{width:compact?17:26,height:26}} />}
      accessory={<Text style={{color:'#af1e0e',fontFamily:'MarketBold',includeFontPadding:false,fontSize:compact?11:15}}>({count})</Text>} />
    {open && <Modal supportedOrientations={['landscape-left','landscape-right']} onRequestClose={close}>
      <Image source={statArt.winter_street} resizeMode="cover" style={{width,height,position:'absolute'}} />
      <MaterialScale.Provider value={scale}>
        <View style={[center,{flex:1,paddingLeft:safe.left,paddingRight:safe.right,paddingTop:safe.top,paddingBottom:safe.bottom}]}>
          <View style={{width:844*scale,height:390*scale}}>
            <View style={StyleSheet.absoluteFill} pointerEvents={hidden?'none':'auto'} accessibilityElementsHidden={hidden}
              importantForAccessibility={hidden?'no-hide-descendants':'auto'}>
              <DevelopmentBoard {...{save,close,choose,bounce,reduced,notice}} />
            </View>
            {change ? !change.max && <DevelopmentComplete {...{save,change,close,reduced}} /> :
              selection && <>
                <View style={{position:'absolute',left:-width,top:-height,width:3*width,height:3*height,backgroundColor:'#100F1BA8'}} />
                <DevelopmentConfirm safeHeight={safeHeight} {...selection} {...{close,execute,busy}} />
              </>}
          </View>
        </View>
      </MaterialScale.Provider>
      {change?.max && <StatGrowth change={change} paid={activityResult(save,change).paid} />}
    </Modal>}
  </>;
}
