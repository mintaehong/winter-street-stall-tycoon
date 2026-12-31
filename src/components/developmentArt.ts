import type { Stat } from '../config/balance';
import dialogue from '../config/developmentDialogue.json';

export const developmentArt = {
  growth_ring: require('../../assets/pocha/preparation/self_development/growth_ring.png'),
  result_panel: require('../../assets/pocha/preparation/self_development/result_panel.png'),
  summary_panel: require('../../assets/pocha/preparation/self_development/summary_panel.png'),
  cap_preview: require('../../assets/pocha/preparation/self_development/cap_preview.png'),
  shortfall_inset: require('../../assets/pocha/preparation/self_development/shortfall_inset.png'),
} as const;

export const scenes = {
  looks: { dialogue: dialogue.salon,
    male: require('../../assets/pocha/preparation/self_development/salon_male.png'),
    female: require('../../assets/pocha/preparation/self_development/salon_female.png') },
  capital: { dialogue: dialogue.part_time,
    male: require('../../assets/pocha/preparation/self_development/part_time_male.png'),
    female: require('../../assets/pocha/preparation/self_development/part_time_female.png') },
  luck: { dialogue: dialogue.wish,
    male: require('../../assets/pocha/preparation/self_development/wish_male.png'),
    female: require('../../assets/pocha/preparation/self_development/wish_female.png') },
  personality: { dialogue: dialogue.service,
    male: require('../../assets/pocha/preparation/self_development/service_male.png'),
    female: require('../../assets/pocha/preparation/self_development/service_female.png') },
  cooking: { dialogue: dialogue.cooking,
    male: require('../../assets/pocha/preparation/self_development/cooking_male.png'),
    female: require('../../assets/pocha/preparation/self_development/cooking_female.png') },
  stamina: { dialogue: dialogue.exercise,
    male: require('../../assets/pocha/preparation/self_development/exercise_male.png'),
    female: require('../../assets/pocha/preparation/self_development/exercise_female.png') },
} satisfies Record<Stat, { dialogue: string; male: number; female: number }>;
