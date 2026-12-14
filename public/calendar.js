// Treat dates as Beijing calendar labels. UTC arithmetic avoids local DST shifts.
const iso = date => date.toISOString().slice(0, 10);
const utc = date => new Date(date + 'T00:00:00Z');
export const mondayOffset = date => (utc(date).getUTCDay() + 6) % 7;

export function moveDay(date, days) {
  const result = utc(date);
  result.setUTCDate(result.getUTCDate() + days);
  return iso(result);
}

export function moveMonth(date, months) {
  const result = utc(date);
  const day = result.getUTCDate();
  result.setUTCMonth(result.getUTCMonth() + months + 1, 0);
  result.setUTCDate(Math.min(day, result.getUTCDate()));
  return iso(result);
}

export function yearDays(year) {
  const first = year + '-01-01';
  const count = (utc(year + '-12-31') - utc(first)) / 86400000 + 1;
  return Array.from({ length: count }, (_, index) => moveDay(first, index));
}

export function trainingIndex(entries, restDays, today) {
  const days = new Map();
  for (const date of restDays) if (date <= today) days.set(date, { rest: true });
  for (const { date, kind, data } of entries) {
    if (kind !== 'training' || date > today) continue;
    const previous = days.get(date);
    days.set(date, {
      minutes: (previous?.minutes ?? 0) + data.duration,
      sessions: (previous?.sessions ?? 0) + 1
    });
  }
  return days;
}

export function totals(index, prefix) {
  let days = 0, minutes = 0, sessions = 0;
  for (const [date, day] of index) {
    if (!date.startsWith(prefix) || day.rest) continue;
    days++;
    minutes += day.minutes;
    sessions += day.sessions;
  }
  return { days, minutes, sessions };
}

export function level(day) {
  if (!day) return 'empty';
  if (day.rest) return 'rest';
  return day.minutes < 30 ? 1 : day.minutes < 60 ? 2 : day.minutes < 90 ? 3 : 4;
}
