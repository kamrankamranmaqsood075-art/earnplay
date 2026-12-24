// EarnPlay defines its daily reward limit by Pakistan Standard Time (UTC+05:00).
export function pakistanDayStartUnix(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);
  const part = (type: string) => parts.find(item => item.type === type)?.value ?? '';
  const midnight = Date.parse(`${part('year')}-${part('month')}-${part('day')}T00:00:00+05:00`);
  if (!Number.isFinite(midnight)) throw new Error('Could not calculate Pakistan reward-day boundary');
  return Math.floor(midnight / 1000);
}
