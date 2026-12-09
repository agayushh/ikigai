// Verifies the question bank: every reference solution must pass its own tests,
// and every starter must NOT pass (otherwise the challenge is trivial).
import { QUESTIONS, SQL_SEED } from './content/index.js';
import { runInSandbox } from './sandbox.js';

let failures = 0;
for (const q of QUESTIONS) {
  if (q.type === 'code') {
    const good = await runInSandbox({ kind: 'js', code: q.solution, language: q.lang, tests: q.tests });
    const bad = await runInSandbox({ kind: 'js', code: q.starter, language: q.lang, tests: q.tests });
    const ok = !good.compileError && good.results.every((r) => r.pass);
    const starterFails = bad.compileError || bad.results.some((r) => !r.pass);
    if (!ok || !starterFails) {
      failures++;
      console.log(`✗ ${q.id}`, good.compileError ?? good.results.filter((r) => !r.pass), starterFails ? '' : '(starter passes!)');
    } else console.log(`✓ ${q.id}`);
  } else if (q.type === 'sql') {
    const good = await runInSandbox({ kind: 'sql', query: q.reference, seed: SQL_SEED, reference: q.reference, ordered: q.ordered });
    const ok = !good.compileError && good.results.every((r) => r.pass) && good.table.rows.length > 0;
    if (!ok) { failures++; console.log(`✗ ${q.id}`, good); } else console.log(`✓ ${q.id}  rows=${JSON.stringify(good.table.rows)}`);
  } else if (['mcq', 'diff'].includes(q.type)) {
    if (!(q.answer >= 0 && q.answer < q.choices.length)) { failures++; console.log(`✗ ${q.id} bad answer index`); }
  } else if (q.type === 'explain' && !q.keyPoints?.length) { failures++; console.log(`✗ ${q.id} no keyPoints`); }
}

const byType = {}, byTopic = {};
for (const q of QUESTIONS) { byType[q.type] = (byType[q.type] ?? 0) + 1; byTopic[q.topic] = (byTopic[q.topic] ?? 0) + 1; }
console.log('\nTotal', QUESTIONS.length, byType, byTopic);
console.log(failures ? `\n${failures} problem(s)` : '\nAll content checks passed');
process.exit(failures ? 1 : 0);
