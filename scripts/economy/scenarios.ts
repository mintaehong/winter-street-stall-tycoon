import { defaultStats, type Stats } from '../../src/config/balance';

export type Scenario = {
  name: string;
  stats: Stats;
  tapMs: number;
  early: number;
  slow: number;
  buffer: number;
};

const normal: Omit<Scenario, 'name'> = { stats: defaultStats, tapMs: 450, early: 0.08, slow: 0.04, buffer: 2 };
export const scenarios: Scenario[] = [
  { ...normal, name: 'beginner', tapMs: 900, early: 0.30, slow: 0.15, buffer: 1 },
  { ...normal, name: 'normal' },
  { ...normal, name: 'expert', tapMs: 200, early: 0.01, slow: 0.005, buffer: 3 },
  { ...normal, name: 'lean', buffer: 0 },
  { ...normal, name: 'cooking', stats: { ...defaultStats, cooking: 10, capital: 2, luck: 3 } },
  { ...normal, name: 'traffic', stats: { looks: 10, location: 10, capital: 2, luck: 2, personality: 3, cooking: 4, diligence: 4 } },
  { ...normal, name: 'long', stats: { ...defaultStats, diligence: 10, capital: 2, luck: 3 } },
];


scenarios.push(
  { ...normal, name: 'capital', stats: { ...defaultStats, capital: 10, luck: 2, looks: 3 } },
  { ...normal, name: 'personality', stats: { ...defaultStats, personality: 10, luck: 2, capital: 3 } },
  { ...normal, name: 'luck', stats: { ...defaultStats, luck: 10, looks: 2, capital: 3 } },
);
