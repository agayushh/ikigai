// Verifies the question bank:
// - every question has the fields its type needs
// - choice questions don't leak the answer by length
// - every reference solution passes its own tests, and every starter does NOT
//   (otherwise the challenge is trivial)
// - every SQL reference returns rows
//
// Usage: node server/selfcheck.js [--topic react] [--quiet]
import { QUESTIONS, SQL_SEED, TOPICS } from './content/index.js';
import { runInSandbox } from './sandbox.js';

const args = process.argv.slice(2);
const topicArg = args.includes('--topic') ? args[args.indexOf('--topic') + 1] : null;
const quiet = args.includes('--quiet');
const selected = topicArg ? QUESTIONS.filter((q) => q.topic === topicArg) : QUESTIONS;
if (topicArg && !TOPICS[topicArg]) { console.error(`Unknown topic ${topicArg}`); process.exit(2); }

let failures = 0;
const fail = (q, ...msg) => { failures++; console.log(`✗ ${q.id}`, ...msg); };
const pass = (q, ...msg) => { if (!quiet) console.log(`✓ ${q.id}`, ...msg); };

const REQUIRED = {
  mcq: ['choices', 'answer'],
  diff: ['diff', 'choices', 'answer'],
  output: ['code', 'answer'],
  code: ['starter', 'tests', 'solution'],
  sql: ['starter', 'reference'],
  explain: ['keyPoints', 'modelAnswer'],
};

// The correct option may not stand out by length: a learner should not be able
// to pick it without reading. Allow some slack for short options.
const LENGTH_SLACK = 1.35;
const LENGTH_FLOOR = 40;

const titles = new Map();
for (const q of selected) {
  const missing = ['id', 'topic', 'type', 'title', 'prompt', ...(q.type === 'explain' ? [] : ['explanation']), ...(REQUIRED[q.type] ?? [])]
    .filter((k) => q[k] === undefined || q[k] === '');
  if (!REQUIRED[q.type]) { fail(q, `unknown type ${q.type}`); continue; }
  if (missing.length) { fail(q, 'missing', missing.join(', ')); continue; }
  if (![1, 2, 3].includes(q.difficulty)) fail(q, 'difficulty must be 1, 2 or 3');

  const titleKey = `${q.topic}:${q.title.toLowerCase()}`;
  if (titles.has(titleKey)) fail(q, `same title as ${titles.get(titleKey)}`);
  titles.set(titleKey, q.id);

  if (q.type === 'mcq' || q.type === 'diff') {
    if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.choices.length)) { fail(q, 'bad answer index'); continue; }
    if (q.choices.length < 3 || q.choices.length > 5) fail(q, 'want 3–5 choices');
    if (new Set(q.choices).size !== q.choices.length) fail(q, 'duplicate choices');
    const right = q.choices[q.answer].length;
    const longestWrong = Math.max(...q.choices.filter((_, i) => i !== q.answer).map((c) => c.length));
    if (right > LENGTH_FLOOR && right > longestWrong * LENGTH_SLACK) {
      fail(q, `correct option is ${right} chars vs longest distractor ${longestWrong}: it gives itself away`);
    } else pass(q);
  } else if (q.type === 'explain') {
    if (q.keyPoints.length < 3) fail(q, 'want at least 3 keyPoints'); else pass(q);
  } else if (q.type === 'output') {
    pass(q);
  } else if (q.type === 'code') {
    const good = await runInSandbox({ kind: 'js', code: q.solution, language: q.lang, tests: q.tests });
    const bad = await runInSandbox({ kind: 'js', code: q.starter, language: q.lang, tests: q.tests });
    const ok = !good.compileError && good.results.every((r) => r.pass);
    const starterFails = bad.compileError || bad.results.some((r) => !r.pass);
    if (!ok || !starterFails) fail(q, good.compileError ?? good.results.filter((r) => !r.pass), starterFails ? '' : '(starter passes!)');
    else pass(q);
  } else if (q.type === 'sql') {
    const good = await runInSandbox({ kind: 'sql', query: q.reference, seed: SQL_SEED, reference: q.reference, ordered: q.ordered });
    const ok = !good.compileError && good.results.every((r) => r.pass) && good.table.rows.length > 0;
    if (!ok) fail(q, good); else pass(q, ` rows=${JSON.stringify(good.table.rows)}`);
  }
}

const byType = {}, byTopic = {};
for (const q of selected) { byType[q.type] = (byType[q.type] ?? 0) + 1; byTopic[q.topic] = (byTopic[q.topic] ?? 0) + 1; }
console.log('\nTotal', selected.length, byType, byTopic);
console.log(failures ? `\n${failures} problem(s)` : '\nAll content checks passed');
process.exit(failures ? 1 : 0);
