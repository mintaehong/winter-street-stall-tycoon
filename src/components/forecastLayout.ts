import type { Rect } from './ScaledArt';

// Approved artwork coordinates, in pixels.
export const boxes = {
  winter_street: [0, 0, 2532, 1170],
  datePanel: [136, 24, 704, 100],
  icon_prep_calendar: [164, 40, 64, 64],
  weather: [594, 40, 70, 66],
  material_sign: [920, 2, 692, 140],
  cashPanel: [1716, 24, 544, 100],
  icon_prep_cash: [1744, 38, 72, 68],
  close: [2290, 20, 104, 104],
  ledger: [138, 150, 894, 856],
  icon_self_development: [184, 178, 62, 62],
  profit: [174, 610, 822, 124],
  profitIcon: [200, 636, 68, 68],
  info: [188, 902, 50, 50],
  forecast: [1060, 150, 1334, 384],
  icon_forecast: [1102, 176, 62, 62],
  availability: [2008, 180, 50, 50],
  icon_prep_visitors: [1114, 264, 98, 98],
  icon_sales_menu: [1540, 264, 98, 98],
  icon_prep_energy: [1966, 264, 98, 98],
  energyGauge: [1106, 464, 940, 32],
  materials: [1060, 558, 1334, 272],
  icon_prep_inventory: [1102, 586, 62, 62],
  stockGauge: [1106, 738, 672, 42],
  enough: [1844, 592, 510, 202],
  icon_success: [1964, 624, 58, 58],
  single: [1842, 588, 514, 104],
  singlePack: [1858, 596, 94, 88],
  pair: [1842, 578, 514, 122],
  pairPack1: [1850, 616, 78, 74],
  pairPack2: [2096, 616, 78, 74],
  summary: [1842, 578, 514, 122],
  order: [1842, 706, 514, 100],
  icon_cart: [1886, 724, 70, 64],
  ownerPanel: [1060, 854, 1334, 152],
  ownerTall: [1088, 836, 210, 294],
  ownerShared: [1086, 840, 204, 236],
  bubble: [1334, 870, 1038, 120],
  msg: [1364, 880, 44, 44],
  confirm: [972, 1032, 588, 116],
} satisfies Record<string, Rect>;

export type ForecastAction = 'close' | 'confirm' | 'order';

export function actionBounds(kind: ForecastAction, k: number) {
  const [x,y,w,h] = boxes[kind];
  const width = Math.max(44,w*k), height = Math.max(44,h*k);
  const dx = kind === 'close' ? width-w*k : (width-w*k)/2;
  // Keep the full hit area inside the canvas even on a 568pt screen.
  const dy = Math.min(y*k, Math.max((height-h*k)/2, y*k+height-1170*k));
  return { target: [x*k-dx,y*k-dy,width,height] as Rect, image: [dx,dy,w*k,h*k] as Rect };
}
