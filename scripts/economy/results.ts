export const periods = [1, 7, 14, 30, 60, 120, 180, 240, 300];
export type Metrics = Record<string, number | undefined>;
export const header = 'model,scenario,days,runs,base_seed,metric,samples,mean,p10,median,p90';

export function summarize(model: string, scenario: string, runs: Metrics[][], seed: number) {
  const longest = runs.reduce((best, run) => run.length > best.length ? run : best, [] as Metrics[]);
  return periods.slice(0, longest.length).flatMap((day, index) =>
    Object.keys(longest[index]!).map(metric => {
      const sorted = runs.map(run => run[index]?.[metric]).filter((value): value is number => value !== undefined)
        .sort((a, b) => a - b);
      const percentile = (q: number) => {
        const at = (sorted.length - 1) * q;
        const low = Math.floor(at);
        return sorted[low]! + (sorted[Math.ceil(at)]! - sorted[low]!) * (at - low);
      };
      const estimates = sorted.length
        ? [sorted.reduce((sum, x) => sum + x, 0) / sorted.length, percentile(.1), percentile(.5), percentile(.9)]
          .map(value => value.toFixed(4)) : ['', '', '', ''];
      return [model, scenario, day, runs.length, seed, metric, sorted.length, ...estimates].join(',');
    }));
}
