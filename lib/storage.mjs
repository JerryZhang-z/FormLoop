export function initializeStorage(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,password_hash TEXT NOT NULL,salt TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'user',consent_at TEXT NOT NULL,consent_version TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS password_resets(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS entries(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,kind TEXT NOT NULL,date TEXT NOT NULL,data TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS entries_owner_date ON entries(user_id,date);
CREATE TABLE IF NOT EXISTS entry_receipts (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  submission_id TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  entry_id TEXT NOT NULL,
  PRIMARY KEY(user_id, submission_id)
);
CREATE TABLE IF NOT EXISTS training_plans (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot TEXT NOT NULL CHECK(slot IN ('draft','active')),
  data TEXT NOT NULL,
  PRIMARY KEY(user_id, slot)
);
CREATE TABLE IF NOT EXISTS rest_days (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  PRIMARY KEY(user_id, date)
);
CREATE TABLE IF NOT EXISTS favorites (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exercise_key TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(user_id, exercise_key)
);
CREATE TABLE IF NOT EXISTS goals(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,data TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS goal_history(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,data TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS user_limits(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,monthly_limit INTEGER NOT NULL CHECK(monthly_limit>=0 AND monthly_limit<=1000));
CREATE TABLE IF NOT EXISTS chat_threads(
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS threads_owner ON chat_threads(user_id,updated_at);
CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,role TEXT NOT NULL,content TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ai_requests(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,month TEXT NOT NULL,status TEXT NOT NULL,created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ai_owner_month ON ai_requests(user_id,month);
CREATE TABLE IF NOT EXISTS audit(id TEXT PRIMARY KEY,actor_id TEXT NOT NULL,target_id TEXT NOT NULL,action TEXT NOT NULL,created_at TEXT NOT NULL);
`);
  if (!db.prepare('PRAGMA table_info(messages)').all().some(c => c.name === 'thread_id')) {
    db.exec('ALTER TABLE messages ADD COLUMN thread_id TEXT');
  }
  // Restart-safe backfill: keep a single original conversation for each existing user.
  db.exec(`CREATE INDEX IF NOT EXISTS messages_thread ON messages(user_id,thread_id,created_at);
    INSERT INTO chat_threads(id,user_id,title,updated_at)
      SELECT lower(hex(randomblob(16))),u.id,'',COALESCE((SELECT MAX(created_at) FROM messages WHERE user_id=u.id),u.created_at)
      FROM users u WHERE NOT EXISTS (SELECT 1 FROM chat_threads WHERE user_id=u.id);
    UPDATE messages SET thread_id=(SELECT id FROM chat_threads WHERE user_id=messages.user_id LIMIT 1)
      WHERE thread_id IS NULL;`);
  if (!db.prepare('PRAGMA table_info(users)').all().some(c => c.name === 'email_verified_at')) db.exec('ALTER TABLE users ADD COLUMN email_verified_at TEXT');
  db.exec('CREATE TABLE IF NOT EXISTS email_codes(email TEXT NOT NULL,purpose TEXT NOT NULL,id TEXT NOT NULL,code_hash TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,expires_at INTEGER NOT NULL,created_at INTEGER NOT NULL,ready INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(email,purpose))');
}

export function pruneExpiredPrivateData(db) {
  db.prepare('DELETE FROM audit WHERE created_at<?').run(new Date(Date.now() - 30 * 86400000).toISOString());
  db.prepare('DELETE FROM email_codes WHERE expires_at<?').run(Date.now());
}
