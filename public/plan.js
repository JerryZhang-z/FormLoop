import { moveDay } from './calendar.js';
import { weekSnapshot } from './week.js';

export const choices = {
  focus: ['减脂', '增肌', '保持状态'],
  sport: ['健身', '跑步', '篮球', '混合训练'],
  experience: ['刚开始', '有一定经验', '长期规律训练'],
  equipment: ['徒手', '哑铃与弹力带', '健身房器械', '户外或球场']
};

export const weekDates = start => Array.from({ length: 7 }, (_, i) => moveDay(start, i));

export function preferences(input, today) {
  if (!input || !Array.isArray(input.dates)) return null;
  const clean = {};
  for (const [name, options] of Object.entries(choices)) {
    if (!options.includes(input[name])) return null;
    clean[name] = input[name];
  }
  if (!Number.isInteger(input.minutes) || input.minutes < 10 || input.minutes > 180) return null;
  const dates = weekDates(today).filter(date => input.dates.includes(date));
  if (!dates.length || dates.length !== input.dates.length) return null;
  return { ...clean, minutes: input.minutes, dates };
}

// Only these previewed fields may leave the server. No names, notes, pain text or chat history.
export function planSnapshot(entries, settings, today) {
  const days = weekSnapshot(entries, {}, today).days.map(({ date, exerciseMinutes, sleepHours, fatigue }) =>
    ({ date, exerciseMinutes, sleepHours, fatigue, effort: null, soreness: null, painReported: false, sports: [] }));
  const byDate = new Map(days.map(day => [day.date, day]));
  for (const { date, kind, data } of entries) {
    const day = byDate.get(date);
    if (!day) continue;
    if (kind === 'training') {
      day.effort = Math.max(day.effort ?? 0, data.intensity);
      if (['健身', '跑步', '篮球', '其他'].includes(data.type) && !day.sports.includes(data.type)) day.sports.push(data.type);
    }
    if (kind === 'recovery') {
      day.soreness = Math.max(day.soreness ?? 0, data.soreness);
      if (data.pain?.trim()) day.painReported = true;
    }
  }
  return { settings, days };
}

// Report only explicit arithmetic. Free-form prose may omit setup time or transitions.
export function timingMismatch({ details, minutes }) {
  const parts = details.match(/热身\s*(\d+)\s*分钟.*?主训练\s*(\d+)\s*分钟.*?放松\s*(\d+)\s*分钟/s);
  if (!parts) return false;
  if (parts.slice(1).reduce((sum, n) => sum + Number(n), 0) !== minutes) return true;
  const interval = details.match(/主训练\s*\d+\s*分钟[：:]([^，。；\n]+)[，,](?:各做|共做|共)(\d+)轮[，,]每(?:个)?动作(\d+)秒[、，,]休息(\d+)秒/);
  if (!interval) return false;
  const [, moves, rounds, work, rest] = interval;
  const count = moves.split('、').length;
  return count > 1 && count * Number(rounds) * (Number(work) + Number(rest)) !== Number(parts[2]) * 60;
}

// A session status is a planning decision, never evidence of a logged workout.
export function movableDates(plan, date, today) {
  const row = plan.sessions.find(item => item.date === date);
  if (!row?.minutes || date < today || plan.statuses?.[date]) return [];
  return weekDates(plan.start).filter(day => day >= today && !plan.settings.dates.includes(day));
}

export function adjustmentSnapshot(entries, plan, today) {
  if (!plan) return null;
  const schedule = plan.sessions.map(({ date, minutes }) => ({
    date, minutes, status: minutes ? plan.statuses?.[date] || 'unmarked' : 'rest'
  }));
  const dates = schedule.filter(row => row.date >= today && row.status === 'unmarked').map(row => row.date);
  if (!dates.length) return null;
  const settings = preferences({ ...plan.settings, dates }, today);
  return settings ? { ...planSnapshot(entries, settings, today), schedule } : null;
}
