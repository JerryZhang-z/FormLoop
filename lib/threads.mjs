import { randomUUID } from 'node:crypto';

export function threadStore(db, problem) {
  const list = owner => db.prepare(
    'SELECT id,title,updated_at FROM chat_threads WHERE user_id=? ORDER BY updated_at DESC,rowid DESC'
  ).all(owner);

  function create(owner, title = '') {
    const id = randomUUID();
    db.prepare('INSERT INTO chat_threads(id,user_id,title,updated_at) VALUES(?,?,?,?)')
      .run(id, owner, title, new Date().toISOString());
    return id;
  }

  function requireThread(owner, id) {
    if (typeof id !== 'string' || !db.prepare('SELECT id FROM chat_threads WHERE user_id=? AND id=?').get(owner, id)) {
      throw problem(409, '对话已变更，请重新选择。');
    }
    return id;
  }

  function change(owner, method, id, title) {
    if (method === 'POST') return create(owner, title);
    requireThread(owner, id);
    if (method === 'PUT') {
      db.prepare('UPDATE chat_threads SET title=? WHERE id=? AND user_id=?').run(title, id, owner);
      return id;
    }
    db.prepare('DELETE FROM messages WHERE user_id=? AND thread_id=?').run(owner, id);
    db.prepare('DELETE FROM chat_threads WHERE user_id=? AND id=?').run(owner, id);
    return list(owner)[0]?.id ?? create(owner);
  }

  function append(owner, id, messages) {
    // The chat may have been deleted in another tab during generation.
    requireThread(owner, id);
    for (const m of messages) {
      db.prepare('INSERT INTO messages(id,user_id,role,content,created_at,thread_id) VALUES(?,?,?,?,?,?)')
        .run(m.id, owner, m.role, m.content, m.created_at, id);
    }
    db.prepare('UPDATE chat_threads SET updated_at=? WHERE id=? AND user_id=?')
      .run(messages.at(-1).created_at, id, owner);
  }

  const history = (owner, id) => db.prepare(
    'SELECT role,content,thread_id FROM messages WHERE user_id=? AND thread_id=? ORDER BY created_at DESC,rowid DESC LIMIT 8'
  ).all(owner, id).reverse();

  return { create, list, requireThread, change, append, history };
}
