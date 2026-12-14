// Use calendar dates supplied by the app/server (Asia/Shanghai). No free text enters this snapshot.
export function weekSnapshot(entries, goal, today) {
  const end = Date.parse(today + 'T00:00:00Z');
  const days = Array.from({ length: 7 }, (_, index) => ({
    date: new Date(end - (6 - index) * 86400000).toISOString().slice(0, 10),
    exerciseMinutes: null,
    mealEntries: null,
    sleepHours: null,
    weightKg: null,
    fatigue: null
  }));
  const calendar = new Map(days.map((day) => [day.date, day]));
  const latest = new Map();
  for (const { date, kind, data, created_at = '' } of entries) {
    const day = calendar.get(date);
    if (!day) continue;
    if (kind === 'training') day.exerciseMinutes = (day.exerciseMinutes ?? 0) + data.duration;
    if (kind === 'nutrition') day.mealEntries = (day.mealEntries ?? 0) + 1;
    if (kind === 'sleep') day.sleepHours = Math.round(((day.sleepHours ?? 0) + data.duration) * 100) / 100;
    if (kind === 'body' || kind === 'recovery') {
      const key = date + kind;
      if (latest.has(key) && latest.get(key) >= created_at) continue;
      latest.set(key, created_at);
      if (kind === 'body') day.weightKg = data.weight;
      else day.fatigue = data.fatigue;
    }
  }
  return { focus: goal.mode ?? null, days };
}

export function loggedDays({ days }) {
  return days.filter(
    (day) =>
      day.exerciseMinutes != null ||
      day.mealEntries != null ||
      day.sleepHours != null ||
      day.weightKg != null ||
      day.fatigue != null
  ).length;
}

export function reportTitle(snapshot, language) {
  const range = snapshot.days[0].date + ' – ' + snapshot.days[6].date;
  return (language === 'en' ? 'Weekly review' : '近 7 天报告') + ' · ' + range;
}
