export const naturalGrowth = {
  basePercent: 15, stepPercent: 0.75,
  minimum: 0.5, normal: 1, excellent: 1.5,
  profit: [5000, 15000, 30000], production: [10, 25, 50],
  service: [[5, 70], [10, 80]], successRate: 0.7,
  looksHours: [1, 6, 9, 12], staminaHours: [10, 12, 14],
} as const;
export const growthHints = {
  looks: '1~12시간 영업하고 판매 후 정상 마감',
  capital: '영업 순이익 5,000원 이상',
  luck: '영업일에 새로운 랜덤 이벤트 발생',
  personality: '구매 손님 5명 이상 · 평균 만족도 70 이상',
  cooking: '직접 제조 10개 이상 성공 · 성공률 70% 이상',
  stamina: '10시간 이상 영업하고 판매 후 정상 마감',
};
