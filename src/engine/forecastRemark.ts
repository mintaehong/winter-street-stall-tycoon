import { balance } from '../config/balance';
import type { forecastShift } from './game';
import type { Schedule } from '../types/game';

type Outlook = Pick<ReturnType<typeof forecastShift>, 'expectedUnpaid' | 'profit' | 'periods'>;

// Use unrounded demand, including partial time bands. Equal rates keep the earlier band.
export function forecastPeak(periods: Outlook['periods'], schedule: Pick<Schedule, 'open' | 'close'>) {
  const hours = schedule.close - schedule.open;
  const total = periods.reduce((sum, p) => sum + p.expected, 0);
  if (total <= 0 || hours <= 0) return;
  const threshold = total / hours * balance.customer.forecastPeakRatio;
  let peak;
  let best = 0;
  for (const p of periods) {
    if (p.to <= p.from) continue;
    const rate = p.expected / (p.to - p.from);
    if (rate >= threshold && rate > best) {
      best = rate;
      peak = p.label;
    }
  }
  return peak;
}

export function forecastRemark(f: Outlook, schedule: Pick<Schedule, 'open' | 'close'>, shortage: string | undefined, bonus: number) {
  if (f.expectedUnpaid > 0) return '이대로라면 장사를 버티기 어렵겠는데… 자금부터 확인해야겠다.';
  if (shortage) {
    const particle = (shortage.charCodeAt(shortage.length - 1) - 0xac00) % 28 ? '이' : '가';
    return shortage + particle + ' 부족하네. 장사 시작 전에 더 준비해야겠다.';
  }
  if (f.profit < 0) return '이대로라면 적자겠네… 가격이랑 영업시간을 다시 살펴봐야겠다.';
  if (bonus > 0) return '어제 할인 행사가 효과가 있었나 봐! 손님맞이 준비를 해야겠다.';
  const peak = forecastPeak(f.periods, schedule);
  if (peak) return peak + '에 손님이 많이 오겠네. 미리 준비해 둬야지!';
  if (f.profit > 0) return '오늘은 제법 벌 수 있겠는데? 열심히 해 보자!';
  return '자, 오늘도 장사를 시작해 볼까?';
}
