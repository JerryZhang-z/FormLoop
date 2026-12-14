// Shared identity for a saved movement. Different sports can use the same name.
export function exerciseKey({ type, name }) {
  const normalized = name.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
  return JSON.stringify([type, normalized]);
}

export function exerciseTemplate({ type, name, part, weight, duration, intensity }) {
  return { type, name, part, weight, duration, intensity };
}
