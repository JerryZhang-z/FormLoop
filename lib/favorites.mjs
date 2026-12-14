import { randomUUID } from 'node:crypto';
import { exerciseKey, exerciseTemplate } from '../public/exercise.js';

export function favoriteStore(db) {
  return {
    list(userId) {
      return db.prepare(
        'SELECT id, data FROM favorites WHERE user_id = ? ORDER BY updated_at DESC, id'
      ).all(userId).map(row => ({ id: row.id, data: JSON.parse(row.data) }));
    },

    save(userId, data) {
      // Only called with a validated training entry. A favorite survives edits to that entry.
      db.prepare(`
        INSERT INTO favorites (id, user_id, exercise_key, data, updated_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT (user_id, exercise_key) DO UPDATE
        SET data = excluded.data, updated_at = excluded.updated_at
      `).run(randomUUID(), userId, exerciseKey(data), JSON.stringify(exerciseTemplate(data)), new Date().toISOString());
    },

    remove(userId, id) {
      return db.prepare('DELETE FROM favorites WHERE user_id = ? AND id = ?').run(userId, id).changes;
    }
  };
}
