// Shared by the preview and server. Only the server chooses the user's records.
export function selectContext(entries, today) {
  const start = new Date(today + 'T00:00:00Z');
  start.setUTCDate(start.getUTCDate() - 29);
  const since = start.toISOString().slice(0, 10);
  const sorted = [...entries].sort((a, b) =>
    b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)
  );
  const recentRecords = [];
  const bodyMeasurements = [];
  let characters = 0;
  let contextTruncated = false;
  for (const { kind, date, data } of sorted) {
    if (date > today) continue;
    const record = { kind, date, data };
    // Measurements may be infrequent. Include the latest six only once.
    if (kind === 'body') {
      if (bodyMeasurements.length < 6) bodyMeasurements.push(record);
      continue;
    }
    if (date < since || contextTruncated) continue;
    characters += JSON.stringify(record).length;
    if (recentRecords.length >= 120 || characters > 18000) {
      contextTruncated = true;
      continue;
    }
    recentRecords.push(record);
  }
  return { since, today, recentRecords, bodyMeasurements, contextTruncated };
}

// Freeze the exact values shown at render time, including edits that do not change counts.
export function currentThread(state) {
  return state.threadId ?? state.threads?.[0]?.id;
}

export function threadMessages(state) {
  const id = currentThread(state);
  return state.messages.filter(message => message.thread_id === id);
}

export function chatSnapshot(state, today) {
  const { entries, goal } = state;
  return {
    records: selectContext(entries, today),
    goal,
    threadId: currentThread(state),
    history: threadMessages(state).slice(-8).map(({ role, content }) => ({ role, content: content.slice(0, 2000) }))
  };
}

export function previewText(snapshot, owner, provider) {
  return JSON.stringify([owner, provider, snapshot]);
}

// Only the fingerprint crosses the wire, not another copy of the health records.
export async function previewId(snapshot, owner, provider) {
  const bytes = new TextEncoder().encode(previewText(snapshot, owner, provider));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}
