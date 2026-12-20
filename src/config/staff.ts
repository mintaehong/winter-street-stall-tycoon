export const h1 = { wage: 4000, duration: 330000, target: 30, failure: 0.08 };
export const staffPeriod = Math.round(h1.duration * (1 - h1.failure) / h1.target);
declare const __DEV__: boolean;
export const staffEnabled = typeof __DEV__ === 'undefined' || __DEV__;
