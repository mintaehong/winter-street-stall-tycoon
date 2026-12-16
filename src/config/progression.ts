import { fameEnabled } from './fame';

export type Unlock =
  | { kind: 'basic' }
  | { kind: 'purchase'; cost: number }
  | { kind: 'mastery'; metric: 'sold' | 'best'; count: number; alternativeMade?: number }
  | { kind: 'event'; event: 'grandmotherRecipe' | 'chocolateTrend'; requirement: string };

export type Recipe = {
  product: string; name: string; short: string; ingredient: string; image: string;
  unlock: Unlock; cost: number; price: number; demand: number; sns: number; shelfLife: number;
  preferences?: Record<string, number>;
};

export const recipes = {
  beans: { product: 'fish', name: '팥 붕어빵', short: '팥', ingredient: '팥앙금', image: 'beans',
    unlock: { kind: 'basic' }, cost: 200, price: 700, demand: 100, sns: 1, shelfLife: 7 },
  cream: { product: 'fish', name: '슈크림 붕어빵', short: '슈크림', ingredient: '슈크림', image: 'cream',
    unlock: { kind: 'basic' }, cost: 220, price: 800, demand: 95, sns: 1.2, shelfLife: 4 },
  chocolate: { product: 'fish', name: '초코 붕어빵', short: '초코', ingredient: '초콜릿 속재료', image: 'chocolate',
    unlock: { kind: 'purchase', cost: 30000 }, cost: 350, price: 1500, demand: 75, sns: 1.4, shelfLife: 7 },
  cheese: { product: 'fish', name: '치즈 붕어빵', short: '치즈', ingredient: '치즈', image: 'cheese',
    unlock: { kind: 'purchase', cost: 60000 }, cost: 500, price: 2000, demand: 65, sns: 1.3, shelfLife: 4 },
  pizza: { product: 'fish', name: '피자 붕어빵', short: '피자', ingredient: '피자 속재료', image: 'pizza',
    unlock: { kind: 'purchase', cost: 100000 }, cost: 700, price: 2500, demand: 60, sns: 1.5, shelfLife: 4 },
  sweetPotato: { product: 'fish', name: '고구마 붕어빵', short: '고구마', ingredient: '고구마 앙금', image: 'sweetPotato',
    unlock: { kind: 'mastery', metric: 'sold', count: 300 }, cost: 400, price: 1500, demand: 70, sns: 0.9, shelfLife: 7 },
  creamCheese: { product: 'fish', name: '크림치즈 붕어빵', short: '크림치즈', ingredient: '크림치즈', image: 'creamCheese',
    unlock: { kind: 'mastery', metric: 'best', count: 200, alternativeMade: 500 }, cost: 800, price: 3000, demand: 50, sns: 1.5, shelfLife: 4 },
  injeolmi: { product: 'fish', name: '인절미 붕어빵', short: '인절미', ingredient: '인절미 속재료', image: 'injeolmi',
    unlock: { kind: 'event', event: 'grandmotherRecipe', requirement: '단골 할머니의 레시피 전수' },
    cost: 450, price: 2000, demand: 65, sns: 1.2, shelfLife: 5 },
  dubai: { product: 'fish', name: '두바이 초콜릿 붕어빵', short: '두바이 초콜릿', ingredient: '두바이 초콜릿 속재료', image: 'dubai',
    unlock: { kind: 'event', event: 'chocolateTrend', requirement: '초콜릿 SNS 유행 이벤트 완료' },
    cost: 1500, price: 4500, demand: 30, sns: 2.5, shelfLife: 7 },
} as const satisfies Record<string, Recipe>;

export type RecipeId = keyof typeof recipes;
export const recipeIds = Object.keys(recipes) as RecipeId[];
export const productRecipes = (product: string) => recipeIds.filter(id => recipes[id].product === product);
export const basicRecipes = (product: string) => productRecipes(product).filter(id => recipes[id].unlock.kind === 'basic');
export const defaultRecipes = basicRecipes('fish');
export const recipeMaterials = (id: RecipeId) => ({ batter: 1, [id]: 1 });
export const recipeDefinition = (id: RecipeId): Recipe => recipes[id];
export const progression = { menuLimitsByCooking: [2, 2, 2, 3, 3, 4, 4, 6, 6, 8], grandmotherAffinity: 80, bestQuality: 90 } as const;

export const titles = {
  firstSale: { name: '첫 손님', icon: 'receipt', hidden: false, condition: '붕어빵 1개 판매', passive: '없음', effect: 0 },
  marketing: { name: '얼굴이 곧 마케팅', icon: 'spark', hidden: false, condition: '초기 외모 10으로 SNS 대유행 달성', passive: '신규 고객 유입률 +10%', effect: 0.10 },
  goldenHands: { name: '금손의 기적', icon: 'hand', hidden: false, condition: '초기 제조 실력 1에서 제조 실력 10 달성', passive: '최고 품질 판정 시간 +15%', effect: 0.15 },
  comebackCapital: { name: '흙수저의 반란', icon: 'coin', hidden: true, condition: '초기 자본 1로 순자산 1억원 달성', passive: '재료 구매 비용 5% 할인', effect: 0.05, hint: '가진 것 없이 시작한 장사가 어디까지 커질 수 있을까?' },
  goodLuck: { name: '하늘이 돕는 장사', icon: 'star', hidden: true, condition: '긍정적인 랜덤 이벤트 5회 연속', passive: '긍정적 이벤트 가중치 +15%', effect: 0.15, hint: '좋은 일이 계속되는 건 정말 우연일까?' },
  snowSeller: { name: '눈이 와도 장사한다', icon: 'snow', hidden: true, condition: '폭설 날 목표 매출 달성', passive: '악천후 고객 감소량 20% 완화', effect: 0.20, hint: '모두가 문을 닫는 날, 누군가는 따뜻한 불을 밝힌다.' },
  angel: { name: '사장님은 천사', icon: 'heart', hidden: false, condition: '어려운 손님에게 무료 음식 10회 제공', passive: '단골 전환율 +10%', effect: 0.10 },
  noSleep: { name: '잠은 죽어서 자는 것', icon: 'clock', hidden: false, condition: '최대 영업시간으로 30일 연속 영업', passive: '개점·마감 가능 범위 양쪽 30분 확장', effect: 0.5 },
  failure: { name: '실패는 성공의 어머니', icon: 'fish', hidden: true, condition: '붕어빵 제조 실패 100회', passive: '제조 실패 원가의 20% 환급', effect: 0.20, hint: '새까맣게 타버린 붕어빵에도 언젠가는 의미가 생긴다.' },
  wordOfMouth: { name: '은둔 고수', icon: 'visitors', hidden: true, condition: '초기 위치 1로 높은 가게 인지도 달성', passive: '입소문 신규 고객 유입률 +15%', effect: 0.15, hint: '아무도 찾아오지 않던 골목에 사람들이 줄을 서기 시작했다.' },
  recovery: { name: '망할 줄 알았지?', icon: 'wallet', hidden: true, condition: '보유금 1만원 미만에서 100만원까지 회복', passive: '일일 생활비 10% 감소', effect: 0.10, hint: '마지막 동전까지 떨어져도 장사는 끝나지 않았다.' },
} as const;

export type TitleId = keyof typeof titles;
export const titleIds = Object.keys(titles) as TitleId[];
export const plannedTitles: readonly TitleId[] = ['goldenHands', 'marketing', 'angel', 'goodLuck', ...(fameEnabled ? [] : ['wordOfMouth'] as const)];
export const normalTitles = ['goldenHands', 'noSleep', 'angel', 'marketing'] as const satisfies readonly TitleId[];
export const hiddenTitles = ['comebackCapital', 'snowSeller', 'failure', 'recovery', 'goodLuck', 'wordOfMouth'] as const satisfies readonly TitleId[];
export const titleTargets = { snowRevenue: 50000, assets: 100000000, failure: 100, longDays: 30,
  lowCash: 10000, recoveredCash: 1000000, returnFreeMeals: 10, positiveEvents: 5, recognition: 100 } as const;
