// SQLite persistence using Node's built-in driver (no native deps).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(here, '..', 'data');
mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(process.env.DB_PATH ?? path.join(dataDir, 'ikigai.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS sessions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  mode         TEXT NOT NULL,
  topic        TEXT,
  question_ids TEXT NOT NULL,          -- JSON array, in play order
  started_at   TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at  TEXT
);

CREATE TABLE IF NOT EXISTS attempts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id  INTEGER REFERENCES sessions(id) ON DELETE SET NULL,
  question_id TEXT NOT NULL,
  answer      TEXT NOT NULL,           -- JSON of what the user submitted
  score       REAL NOT NULL,           -- 0..1
  time_ms     INTEGER,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_attempts_question ON attempts(question_id, created_at);
CREATE INDEX IF NOT EXISTS idx_attempts_session  ON attempts(session_id);

-- Spaced-repetition state per question (SM-2).
CREATE TABLE IF NOT EXISTS review_state (
  question_id   TEXT PRIMARY KEY,
  ease          REAL    NOT NULL DEFAULT 2.5,
  interval_days REAL    NOT NULL DEFAULT 0,
  reps          INTEGER NOT NULL DEFAULT 0,
  lapses        INTEGER NOT NULL DEFAULT 0,
  due_at        TEXT    NOT NULL DEFAULT (datetime('now')),
  last_score    REAL
);

-- Notes you write to yourself on a question ("I always forget X").
CREATE TABLE IF NOT EXISTS notes (
  question_id TEXT PRIMARY KEY,
  body        TEXT NOT NULL,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

/**
 * SM-2 update. score is 0..1; mapped to quality 0..5.
 * A failed recall resets the interval so it comes back tomorrow.
 */
export function updateReview(questionId, score) {
  const q = Math.round(score * 5);
  const cur = db.prepare('SELECT * FROM review_state WHERE question_id = ?').get(questionId)
    ?? { ease: 2.5, interval_days: 0, reps: 0, lapses: 0 };

  let { ease, interval_days: interval, reps, lapses } = cur;
  if (q < 3) {
    reps = 0;
    lapses += 1;
    interval = 1;
  } else {
    reps += 1;
    interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.round(interval * ease);
  }
  ease = Math.max(1.3, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));

  db.prepare(`
    INSERT INTO review_state (question_id, ease, interval_days, reps, lapses, due_at, last_score)
    VALUES (?, ?, ?, ?, ?, datetime('now', ?), ?)
    ON CONFLICT(question_id) DO UPDATE SET
      ease = excluded.ease, interval_days = excluded.interval_days, reps = excluded.reps,
      lapses = excluded.lapses, due_at = excluded.due_at, last_score = excluded.last_score
  `).run(questionId, ease, interval, reps, lapses, `+${interval} days`, score);

  return { ease, interval, reps, lapses };
}
