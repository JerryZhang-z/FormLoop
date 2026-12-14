// A personalised shuffled rotation: stable for one Beijing calendar day,
// different on consecutive days, identical across devices, no AI calls or storage.
const messages = Object.freeze([
  'Focus on improving yourself, not proving yourself.',
  'Progress over perfection.',
  'Excuses won’t build your future.',
  'Start before you feel ready.',
  'Work on you, for you.',
  'Do something today that your future self will thank you for.',
  'Some things bloom later than you planned.',
  'Discipline makes room for the life you want.',
  'Accept what you can’t change. Change what you can’t accept.',
  'No one else can take the first step for you.',
  'A mile begins with the quiet tying of a lace.',
  'Let your pace be yours, even in a crowd.',
  'The first lap is a question. Run it with curiosity.',
  'You can begin again on an ordinary Tuesday.',
  'Leave a little light on for tomorrow.',
  'Trust the work that no one sees.',
  'Even the longest run is made of small, familiar steps.',
  'Rest belongs in the rhythm.',
  'Your body has a voice. Give it a quiet moment.',
  'Practice is a promise you keep in small ways.',
  'A missed day leaves the next one wide open.',
  'Keep a little wonder in the repetition.',
  'Let the numbers tell a story, not pass a verdict.',
  'The road looks different once you’re on it.',
  'Strength can be quiet, too.',
  'The finish line can wait. Notice the morning.',
  'Choose a pace you’d be glad to return to.',
  'Make a habit of coming back.',
  'Your best effort has a different shape each day.',
  'There is courage in a lighter weight, too.',
  'A single breath can bring you back to this moment.',
  'Sometimes progress is knowing when to stop.',
  'Give yourself the patience you offer a friend.',
  'A steady hand draws the longest line.',
  'Let the next step be small enough to take.',
  'The empty court is yours to fill with sound.',
  'Take the long view, then take a short walk.',
  'The mirror misses so much of what you’ve gained.',
  'Start where your feet are.',
  'Keep a promise small enough to keep on a hard day.'
]);

export function dailyMessage(userId, calendarDate) {
  const timestamp = Date.parse(`${calendarDate}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(calendarDate) ||
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !== calendarDate
  )
    throw new RangeError('Expected a valid calendar date.');
  let seed = 2166136261;
  for (const character of String(userId || 'guest'))
    seed = Math.imul(seed ^ character.codePointAt(0), 16777619) >>> 0;
  const shuffled = [...messages];
  const random = () => {
    seed += 0x6d2b79f5;
    let n = seed;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const day = Math.floor(timestamp / 86400000);
  return shuffled[((day % shuffled.length) + shuffled.length) % shuffled.length];
}
