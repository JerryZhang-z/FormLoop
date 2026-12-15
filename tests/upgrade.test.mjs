import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { initializeStorage } from '../lib/storage.mjs';

test('旧版账户升级后各自保留对话、训练、登录和额度，重复启动不重复迁移', t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY, created_at TEXT NOT NULL);
    CREATE TABLE messages(id TEXT PRIMARY KEY, user_id TEXT, role TEXT, content TEXT, created_at TEXT);
    CREATE TABLE sessions(token_hash TEXT PRIMARY KEY, user_id TEXT, expires_at INTEGER);
    CREATE TABLE entries(id TEXT PRIMARY KEY, user_id TEXT, kind TEXT, date TEXT, data TEXT, created_at TEXT);
    CREATE TABLE user_limits(user_id TEXT PRIMARY KEY, monthly_limit INTEGER);
    INSERT INTO users VALUES ('a','2026-11-01'),('b','2026-11-02');
    INSERT INTO messages VALUES ('1','a','user','run','2026-11-03'),('2','b','user','swim','2026-11-04');
    INSERT INTO sessions VALUES ('hash','a',9999999999);
    INSERT INTO user_limits VALUES ('a',7);
    INSERT INTO entries VALUES ('e','b','exercise','2026-11-02','{}','2026-11-02');`);
  initializeStorage(db);
  const threads = () => db.prepare('SELECT * FROM chat_threads ORDER BY user_id').all();
  const first = threads();
  assert.equal(first.length, 2);
  initializeStorage(db);
  assert.deepEqual(threads(), first);
  const history = db.prepare(`SELECT t.user_id, m.content FROM messages m
    JOIN chat_threads t ON m.thread_id = t.id ORDER BY t.user_id`).all();
  assert.deepEqual(history.map(row => [row.user_id, row.content]), [['a', 'run'], ['b', 'swim']]);
  assert.equal(db.prepare("SELECT user_id FROM sessions WHERE token_hash='hash'").get().user_id, 'a');
  assert.equal(db.prepare("SELECT monthly_limit FROM user_limits WHERE user_id='a'").get().monthly_limit, 7);
  assert.equal(db.prepare("SELECT user_id FROM entries WHERE id='e'").get().user_id, 'b');
});
