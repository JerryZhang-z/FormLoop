import { exerciseKey } from './exercise.js';
import { moveDay } from './calendar.js';

// Compare like with like. A logged load is neither a 1RM nor total volume.
export function series(entries, metric) {
  const points = [];
  let best = null;
  for (const entry of entries) {
    const value = entry.data[metric];
    if (!Number.isFinite(value) || value <= 0) continue;
    const point = { entry, value, improvement: best && value > best.value ? value - best.value : null };
    if (!best || value > best.value) best = point;
    points.push(point);
  }
  const latest = points.at(-1);
  return {
    points, best, latest,
    change: points.length > 1 ? latest.value - points[0].value : null
  };
}

export function trainingProgress(entries, today) {
  const since = moveDay(today, -6);
  const dates = new Set();
  const groups = new Map();
  let recent = 0, monthMinutes = 0;
  const workouts = entries.filter(e => e.kind === 'training' && e.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date)
      || (a.data.time || '').localeCompare(b.data.time || '')
      || a.created_at.localeCompare(b.created_at)
      || a.id.localeCompare(b.id));
  for (const entry of workouts) {
    dates.add(entry.date);
    if (entry.date >= since) recent++;
    if (entry.date.startsWith(today.slice(0, 7))) monthMinutes += entry.data.duration;
    const key = exerciseKey(entry.data);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }
  const exercises = Array.from(groups, ([key, items]) => {
    const last = items.at(-1);
    return {
      key, last,
      weight: series(items, 'weight'),
      duration: series(items, 'duration')
    };
  }).sort((a, b) => b.last.date.localeCompare(a.last.date));
  return { exercises, days: dates.size, recent, monthMinutes };
}

export function newRecord(entries, id, today) {
  const entry = entries.find(e => e.id === id && e.kind === 'training');
  if (!entry) return null;
  const item = trainingProgress(entries, today).exercises.find(e => e.key === exerciseKey(entry.data));
  return ['weight', 'duration'].find(metric => {
    const best = item?.[metric].best;
    return best?.entry.id === id && best.improvement != null;
  });
}
