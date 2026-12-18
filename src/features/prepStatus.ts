type Status = 'bankruptcy' | 'deficit' | 'shortage' | 'profit' | 'breakeven';

export function prepStatus(unpaid: number, profit: number, shortage: boolean): Status {
  if (unpaid > 0) return 'bankruptcy';
  if (profit < 0) return 'deficit';
  if (shortage) return 'shortage';
  return profit > 0 ? 'profit' : 'breakeven';
}

function hasFinal(name: string) {
  return (name.charCodeAt(name.length - 1) - 0xac00) % 28 !== 0;
}

export function shortageMessage(missing: string[], compact: boolean) {
  const [first, second] = missing;
  if (!first) return '재료가 부족하네.';
  const subject = (name: string) => name + (hasFinal(name) ? '이' : '가');
  if (!second) return subject(first) + ' 부족하네.';
  const both = first + (hasFinal(first) ? '이랑 ' : '랑 ') + subject(second) + ' 부족하네.';
  // Reserve two lines for the message, including the final verb.
  if (missing.length === 2 && both.length <= (compact ? 20 : 26)) return both;
  return first + ' 외 ' + (missing.length - 1) + '종이 부족하네.';
}
