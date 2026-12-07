import type { CurrencyCode, Language } from '../types';

export function getTodayStr(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLast7Days(): Array<{ date: string; shortLabel: string; dayNum: string }> {
  const result: Array<{ date: string; shortLabel: string; dayNum: string }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const shortLabel = d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2);
    const dayNum = String(d.getDate());
    result.push({ date, shortLabel, dayNum });
  }
  return result;
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const localeMap: Record<CurrencyCode, string> = {
    INR: 'en-IN',
    USD: 'en-US',
    EUR: 'de-DE',
    GBP: 'en-GB',
  };
  return new Intl.NumberFormat(localeMap[currency], {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'INR' ? 0 : 2,
  }).format(amount);
}

export function formatReadableDate(dateStr: string, lang: Language): string {
  if (!dateStr) return '';
  const parsed = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function computeHabitStreak(completedDates: string[]): { current: number; best: number } {
  const dateSet = new Set(completedDates);
  const today = getTodayStr(0);
  const yesterday = getTodayStr(-1);

  let current = 0;
  let startOffset = dateSet.has(today) ? 0 : dateSet.has(yesterday) ? -1 : 999;
  if (startOffset !== 999) {
    while (dateSet.has(getTodayStr(startOffset - current))) {
      current++;
    }
  }

  const sorted = [...dateSet].sort();
  let best = 0;
  let run = 0;
  let prevTime: number | null = null;

  for (const ds of sorted) {
    const t = new Date(`${ds}T00:00:00`).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prevTime = t;
  }

  return { current, best };
}

export function getDailySeed(dateStr: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    hash ^= dateStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
