import { fameEnabled, fameRules as rules, stages } from '../config/fame';
import { stallAt } from '../config/stalls';
import type { Save } from '../types/game';

export type Fame = { qualityCarry?: number; score: number; peak: number; reached: Record<number, number> };
export const initialFame = (day: number): Fame => ({ qualityCarry: 0, score: 0, peak: 0, reached: { 0: day } });
export const stageAt = (score: number) => stages.filter(s => score >= s.min).at(-1) ?? stages[0]!;

export function influx(save: Save) {
  const score = save.fame.score;
  const size = fameEnabled ? stallAt(save.stallLevel).influx : 1;
  const fame = fameEnabled ? stageAt(score).multiplier : 1;
  return { day: save.day, score, size, fame, multiplier: size * fame };
}

export const qualityCredit = (quality: number) =>
  Math.min(1, Math.max(0, (quality - rules.qualityFloor) / (rules.qualityFull - rules.qualityFloor)));

type DailyPerformance = {
  visits: number; buyers: number; sold: number; made: number; failed: number;
  qualityCount?: number; qualitySum?: number;
};

export function scoreDay(state: Fame, day: number, performance: DailyPerformance, gainMultiplier = 1) {
  const { visits, buyers, sold, made, failed, qualityCount = 0, qualitySum = 0 } = performance;
  const eligible = buyers > 0 && sold > 0;
  const rate = visits ? buyers / visits : 0;
  const sales = eligible ? Math.min(rules.salesCap, Math.floor(buyers / rules.buyersPerPoint)) : 0;
  const service = visits < rules.minVisits ? 0 : rate < rules.lowCompletion ? -rules.servicePenalty
    : !eligible ? 0 : rate >= rules.highCompletion ? 2 : rate >= rules.completion ? 1 : 0;
  // A legacy shift may have additional sales without recorded quality. Never reconstruct those.
  const credit = eligible && qualityCount >= rules.minSold ? qualitySum / qualityCount : 0;
  const accrued = (state.qualityCarry ?? 0) + credit;
  const quality = Number(accrued >= 1 - 1e-10);
  const qualityCarry = Math.max(0, accrued - quality);
  const failure = made + failed >= rules.minAttempts && failed / (made + failed) >= rules.failureRate
    ? -rules.failurePenalty : 0;
  const gain = Math.round(Math.min(rules.gainCap, sales + Math.max(service, 0) + quality) * gainMultiplier);
  const loss = Math.min(rules.lossCap, Math.abs(failure) + Math.max(0, -service));
  const start = state.score;
  const score = Math.max(0, Math.min(stages.at(-1)!.min, start + gain - loss));
  const reached = { ...state.reached };
  for (const stage of stages) if (start < stage.min && score >= stage.min) reached[stage.min] ??= day;
  return {
    state: { score, peak: Math.max(state.peak, score), reached, qualityCarry },
    change: { start, sales, service, quality, qualityCarry, failure, gain, loss, score, delta: score - start },
  };
}
