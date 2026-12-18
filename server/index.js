import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, updateReview } from './db.js';
import { QUESTIONS, BY_ID, TOPICS, TYPE_LABELS, publicQuestion } from './content/index.js';
import { grade } from './grader.js';
import { review, describeError } from './claude.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '200kb' }));
app.use(express.static(path.join(here, '..', 'public')));

// ───────────────────────── helpers ─────────────────────────
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** Round-robin across topics so consecutive questions switch context (interleaving aids retention). */
function interleave(questions) {
  const byTopic = new Map();
  for (const q of shuffle(questions)) {
    if (!byTopic.has(q.topic)) byTopic.set(q.topic, []);
    byTopic.get(q.topic).push(q);
  }
  const queues = shuffle([...byTopic.values()]);
  const out = [];
  while (queues.some((qq) => qq.length)) for (const qq of queues) if (qq.length) out.push(qq.shift());
  return out;
}

function reviewStates() {
  const rows = db.prepare(`SELECT *, due_at <= datetime('now') AS is_due FROM review_state`).all();
  return new Map(rows.map((r) => [r.question_id, r]));
}

function buildSession(mode, topic, size) {
  const states = reviewStates();
  let pool = topic ? QUESTIONS.filter((q) => q.topic === topic) : QUESTIONS;

  const due = pool.filter((q) => states.get(q.id)?.is_due)
    .sort((a, b) => (states.get(a.id).last_score ?? 0) - (states.get(b.id).last_score ?? 0));
  const unseen = pool.filter((q) => !states.has(q.id));
  const weak = pool.filter((q) => states.has(q.id) && !states.get(q.id).is_due && (states.get(q.id).last_score ?? 0) < 0.8);
  const rest = pool.filter((q) => states.has(q.id) && !states.get(q.id).is_due && (states.get(q.id).last_score ?? 0) >= 0.8);

  let picked;
  switch (mode) {
    case 'gauntlet': // Full Phase-1 run: everything, interleaved by topic.
      picked = interleave(pool).slice(0, size);
      break;
    case 'weak':
      picked = [...due.filter((q) => (states.get(q.id).last_score ?? 0) < 0.8), ...interleave(weak)].slice(0, size);
      break;
    default: // 'daily' / 'topic': due reviews first, then new material, then weak spots.
      picked = [...due, ...interleave(unseen), ...interleave(weak), ...interleave(rest)].slice(0, size);
  }
  return picked;
}

/**
 * How strongly an answer counts toward the schedule. A right answer you guessed
 * is not knowledge yet, so it comes back tomorrow; a hesitant one grows slowly.
 */
const CONFIDENCE = ['sure', 'unsure', 'guess'];
function recallStrength(score, confidence) {
  if (confidence === 'guess') return Math.min(score, 0.4);
  if (confidence === 'unsure') return Math.min(score, 0.7);
  return score;
}
function calibration(score, confidence) {
  if (confidence === 'sure' && score < 1) return 'misconception';
  if (confidence === 'guess' && score >= 1) return 'lucky';
  return null;
}

const latestByQuestion = () => new Map(
  db.prepare(`
    SELECT question_id, score, created_at, json_extract(answer, '$.confidence') AS confidence FROM attempts a
    WHERE id = (SELECT MAX(id) FROM attempts b WHERE b.question_id = a.question_id)
  `).all().map((r) => [r.question_id, r]),
);

// ───────────────────────── API ─────────────────────────
app.get('/api/meta', (_req, res) => {
  const counts = {};
  for (const q of QUESTIONS) counts[q.topic] = (counts[q.topic] ?? 0) + 1;
  res.json({ topics: TOPICS, types: TYPE_LABELS, counts, total: QUESTIONS.length });
});

app.get('/api/stats', (_req, res) => {
  const states = reviewStates();
  const latest = latestByQuestion();

  const topics = Object.entries(TOPICS).map(([key, t]) => {
    const qs = QUESTIONS.filter((q) => q.topic === key);
    const seen = qs.filter((q) => latest.has(q.id));
    // What the schedule holds, so a lucky guess or a hesitant answer counts for less.
    const mastery = qs.reduce((s, q) => s + (states.get(q.id)?.last_score ?? 0), 0) / qs.length;
    return {
      key, label: t.label, group: t.group, total: qs.length, seen: seen.length,
      mastery: Math.round(mastery * 100),
      due: qs.filter((q) => states.get(q.id)?.is_due).length,
    };
  });

  const totals = db.prepare('SELECT COUNT(*) AS n, AVG(score) AS avg FROM attempts').get();
  const days = db.prepare(`SELECT date(created_at, 'localtime') AS d, COUNT(*) AS n, AVG(score) AS avg
                           FROM attempts GROUP BY d ORDER BY d DESC LIMIT 60`).all();

  // Streak: consecutive days with at least one attempt, ending today or yesterday.
  let streak = 0;
  const daySet = new Set(days.map((d) => d.d));
  const cursor = new Date();
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (!daySet.has(iso(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (daySet.has(iso(cursor))) { streak++; cursor.setDate(cursor.getDate() - 1); }

  // Weakest by what the schedule holds, so a lucky guess still shows up here.
  const weakest = [...states.values()]
    .filter((r) => (r.last_score ?? 0) < 0.8)
    .map((r) => ({ id: r.question_id, title: BY_ID.get(r.question_id)?.title, topic: BY_ID.get(r.question_id)?.topic, score: r.last_score ?? 0 }))
    .filter((w) => w.title)
    .sort((a, b) => a.score - b.score)
    .slice(0, 6);

  // Confidently wrong and not yet put right: the ones you would have shipped. A miss stays
  // listed until a correct answer that was not a guess, however many tries come in between.
  const misconceptions = db.prepare(`
    SELECT a.question_id AS id, MAX(a.id) AS last_id FROM attempts a
    WHERE json_extract(a.answer, '$.confidence') = 'sure' AND a.score < 1
      AND a.id > COALESCE((SELECT MAX(b.id) FROM attempts b WHERE b.question_id = a.question_id AND b.score >= 1
                           AND COALESCE(json_extract(b.answer, '$.confidence'), '') <> 'guess'), 0)
    GROUP BY a.question_id ORDER BY last_id DESC`).all()
    .map(({ id }) => ({ id, title: BY_ID.get(id)?.title, topic: BY_ID.get(id)?.topic, score: latest.get(id)?.score ?? 0 }))
    .filter((w) => w.title)
    .slice(0, 6);

  // When you say you're sure, how often are you right?
  const cal = db.prepare(`SELECT COUNT(*) AS n, AVG(score >= 1) AS right FROM attempts
                          WHERE json_extract(answer, '$.confidence') = 'sure'`).get();
  const lucky = db.prepare(`SELECT COUNT(*) AS n FROM attempts
                            WHERE json_extract(answer, '$.confidence') = 'guess' AND score >= 1`).get().n;

  res.json({
    attempts: totals.n,
    accuracy: totals.avg == null ? null : Math.round(totals.avg * 100),
    seen: latest.size,
    total: QUESTIONS.length,
    dueNow: [...states.values()].filter((s) => s.is_due).length,
    mastered: [...states.values()].filter((s) => s.interval_days >= 7).length,
    streak,
    days: days.reverse().slice(-14),
    topics,
    weakest,
    misconceptions,
    calibration: { sureAnswers: cal.n, sureRight: cal.right == null ? null : Math.round(cal.right * 100), lucky },
  });
});

app.post('/api/sessions', (req, res) => {
  const mode = ['daily', 'gauntlet', 'topic', 'weak'].includes(req.body?.mode) ? req.body.mode : 'daily';
  const topic = req.body?.topic && TOPICS[req.body.topic] ? req.body.topic : null;
  const defaultSize = { daily: 12, gauntlet: 60, topic: 10, weak: 10 }[mode];
  const size = Math.max(1, Math.min(Number(req.body?.size) || defaultSize, QUESTIONS.length));

  const picked = buildSession(mode, topic, size);
  if (!picked.length) return res.status(400).json({ error: mode === 'weak' ? 'No weak spots yet. Answer some questions first!' : 'No questions available.' });

  const ids = picked.map((q) => q.id);
  const { lastInsertRowid } = db.prepare('INSERT INTO sessions (mode, topic, question_ids) VALUES (?, ?, ?)')
    .run(mode, topic, JSON.stringify(ids));
  res.status(201).json({ id: Number(lastInsertRowid), mode, topic, questions: picked.map(publicQuestion) });
});

app.get('/api/sessions/:id', (req, res) => {
  const s = db.prepare('SELECT * FROM sessions WHERE id = ?').get(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  const attempts = db.prepare(`SELECT question_id, score, time_ms, json_extract(answer, '$.confidence') AS confidence
                                FROM attempts WHERE session_id = ? ORDER BY id`).all(s.id);
  const items = attempts.map((a) => {
    const q = BY_ID.get(a.question_id);
    return {
      id: a.question_id, title: q?.title, topic: q?.topic, type: q?.type, score: a.score, timeMs: a.time_ms,
      held: recallStrength(a.score, a.confidence),
      calibration: calibration(a.score, a.confidence),
    };
  });
  res.json({ ...s, question_ids: JSON.parse(s.question_ids), items });
});

app.post('/api/sessions/:id/finish', (req, res) => {
  db.prepare(`UPDATE sessions SET finished_at = datetime('now') WHERE id = ? AND finished_at IS NULL`).run(req.params.id);
  res.json({ ok: true });
});

app.get('/api/questions', (_req, res) => {
  const states = reviewStates();
  const latest = latestByQuestion();
  const counts = new Map(db.prepare('SELECT question_id, COUNT(*) AS n FROM attempts GROUP BY question_id').all().map((r) => [r.question_id, r.n]));
  res.json(QUESTIONS.map((q) => ({
    id: q.id, title: q.title, topic: q.topic, type: q.type, difficulty: q.difficulty,
    attempts: counts.get(q.id) ?? 0,
    lastScore: latest.get(q.id)?.score ?? null,
    held: states.get(q.id)?.last_score ?? null,
    dueAt: states.get(q.id)?.due_at ?? null,
    isDue: Boolean(states.get(q.id)?.is_due),
    intervalDays: states.get(q.id)?.interval_days ?? null,
  })));
});

app.get('/api/questions/:id', (req, res) => {
  const q = BY_ID.get(req.params.id);
  if (!q) return res.status(404).json({ error: 'Question not found' });
  const history = db.prepare('SELECT score, created_at FROM attempts WHERE question_id = ? ORDER BY id DESC LIMIT 20').all(q.id);
  const note = db.prepare('SELECT body FROM notes WHERE question_id = ?').get(q.id)?.body ?? '';
  res.json({ ...publicQuestion(q), history, note });
});

app.post('/api/questions/:id/attempts', async (req, res, next) => {
  try {
    const q = BY_ID.get(req.params.id);
    if (!q) return res.status(404).json({ error: 'Question not found' });
    const result = await grade(q, req.body?.answer ?? {});
    // Practice runs (re-trying after the reveal, fetching the rubric) don't touch your schedule.
    if (req.body?.practice) return res.json({ ...result, practice: true });

    const sessionId = req.body?.sessionId ?? null;
    const timeMs = Number.isFinite(req.body?.timeMs) ? Math.round(req.body.timeMs) : null;
    const answer = { ...(req.body?.answer ?? {}) };
    if (!CONFIDENCE.includes(answer.confidence)) delete answer.confidence;

    db.prepare('INSERT INTO attempts (session_id, question_id, answer, score, time_ms) VALUES (?, ?, ?, ?, ?)')
      .run(sessionId, q.id, JSON.stringify(answer), result.score, timeMs);
    const strength = recallStrength(result.score, answer.confidence);
    const sr = updateReview(q.id, strength);
    res.json({ ...result, strength, calibration: calibration(result.score, answer.confidence), nextReviewDays: sr.interval });
  } catch (err) {
    next(err);
  }
});

app.post('/api/questions/:id/review', async (req, res) => {
  const q = BY_ID.get(req.params.id);
  if (!q) return res.status(404).json({ error: 'Question not found' });
  const answer = String(req.body?.answer ?? '').slice(0, 20000);
  if (!answer.trim()) return res.status(400).json({ error: 'Write an answer first.' });
  try {
    const takeaway = String(req.body?.takeaway ?? '').slice(0, 2000).trim() || undefined;
    res.json(await review({ question: q, answer, gradeResult: req.body?.gradeResult, takeaway }));
  } catch (err) {
    console.error('[review]', err);
    res.status(502).json({ error: describeError(err) });
  }
});

app.put('/api/questions/:id/note', (req, res) => {
  if (!BY_ID.has(req.params.id)) return res.status(404).json({ error: 'Question not found' });
  const body = String(req.body?.body ?? '').slice(0, 5000);
  db.prepare(`INSERT INTO notes (question_id, body, updated_at) VALUES (?, ?, datetime('now'))
              ON CONFLICT(question_id) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at`)
    .run(req.params.id, body);
  res.json({ ok: true });
});

app.post('/api/reset', (_req, res) => {
  db.exec('DELETE FROM attempts; DELETE FROM review_state; DELETE FROM sessions;');
  res.json({ ok: true });
});

// SPA fallback
app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(here, '..', 'public', 'index.html')));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal error' });
});

const port = Number(process.env.PORT ?? 4747);
app.listen(port, '127.0.0.1', () => {
  console.log(`\n  ikigai · recall gym  →  http://localhost:${port}\n  ${QUESTIONS.length} questions across ${Object.keys(TOPICS).length} topics\n`);
});
