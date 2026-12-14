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
