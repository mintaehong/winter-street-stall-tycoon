declare const __DEV__: boolean;
// Node engine tests and simulations use the development rules.
export const fameEnabled = typeof __DEV__ === 'undefined' || __DEV__;

export const stages = [
  { min: 0, name: '무명의 노점', multiplier: 1 },
  { min: 100, name: '입소문 난 노점', multiplier: 1.25 },
  { min: 300, name: '동네 맛집', multiplier: 1.6 },
  { min: 600, name: '지역 명물', multiplier: 2.1 },
  { min: 1000, name: '전국구 맛집', multiplier: 2.8 },
];
export const fameRules = {
  buyersPerPoint: 4, salesCap: 4, minVisits: 10, completion: .8, highCompletion: .95,
  lowCompletion: .4, servicePenalty: 2, minSold: 15, qualityFloor: 80, qualityFull: 95,
  minAttempts: 10, failureRate: .3, failurePenalty: 1, gainCap: 6, lossCap: 5,
};
