import { balance } from '../config/balance';
import { events, type DailyEvent } from '../config/events';
import type { Save } from '../types/game';
import { totalOperatingDays } from './calendar';

export const channels = { sns: 'SNS 소식', supplier: '거래처 메시지' };
export type News = {
  id: string;
  channel: keyof typeof channels;
  start: number;
  end: number;
  event: DailyEvent;
  effect: { traffic: number; threshold?: number; rewardDays?: number } |
    { price: number } | { weight: number } | { blocked: true };
  read: boolean;
  result: 'pending' | 'earned' | 'missed' | 'applied';
};

function snapshot(e: DailyEvent): News['effect'] {
  const rule = events[e.kind];
  if (e.kind === 'influencer') return {
    traffic: events.influencer.traffic, rewardDays: events.influencer.rewardDays,
    threshold: balance.customer.returnVisit.minimumSatisfaction,
  };
  if ('traffic' in rule) return { traffic: rule.traffic };
  if ('weight' in rule) return { weight: rule.weight };
  if ('price' in rule) return { price: rule.price };
  return { blocked: true };
}

// An older settlement already carries tomorrow's remaining duration.
export function restoreNews(save: Save): Save {
  const e = save.event;
  if (!e || save.phase === 'runComplete' || save.news?.some(n => n.event.remaining > 0)) return save;
  const day = save.day + Number(save.phase !== 'prep');
  const earned = e.kind === 'influencer' && e.reward;
  const elapsed = events[e.kind].days + (earned ? events.influencer.rewardDays : 0) - e.remaining;
  const start = Math.max(1, day - elapsed);
  const item: News = {
    id: [save.runId ?? 'legacy', start, e.kind].join('-'), channel: 'ingredient' in e ? 'supplier' : 'sns',
    start, end: Math.min(totalOperatingDays, day + e.remaining - 1), event: { ...e }, effect: snapshot(e),
    read: false, result: e.kind === 'influencer' ? earned ? 'earned' : 'pending' : 'applied',
  };
  return { ...save, news: [item, ...(save.news ?? [])] };
}

export function closeNews(save: Save, next: Save, satisfied = false): Save {
  if (!save.event) return next;
  const news = restoreNews(save).news?.map((item): News => {
    if (!item.event.remaining) return item;
    const decision = item.result === 'pending';
    return { ...item, event: next.event ?? { ...item.event, remaining: 0 },
      end: Math.min(totalOperatingDays, save.day + (next.event?.remaining ?? 0)),
      result: decision ? (satisfied ? 'earned' : 'missed') : item.result,
      read: decision ? false : item.read };
  });
  return { ...next, news };
}

export function readNews(save: Save, id: string): Save {
  if (save.phase !== 'prep' || !save.news?.some(n => n.id === id && !n.read)) return save;
  return { ...save, news: save.news.map(n => n.id === id ? { ...n, read: true } : n) };
}
