// Runs inside a worker thread. The parent terminates it on timeout, so
// infinite loops and runaway queries can't hang the server.
// NOTE: node:vm is NOT a security boundary. This is fine for a single-user
// local practice tool running your own code; don't expose it publicly.
import { parentPort, workerData } from 'node:worker_threads';
import vm from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual, inspect } from 'node:util';

const fmt = (v) => inspect(v, { depth: 4, breakLength: Infinity });
const TEST_TIMEOUT_MS = 800;

// Buggy async code often leaks rejections; report them instead of crashing the run.
const leaked = [];
process.on('unhandledRejection', (reason) => leaked.push(`Unhandled rejection: ${reason?.message ?? reason}`));

async function runJs({ code, language, tests }) {
  const logs = [];
  const log = (...a) => logs.push(a.map((x) => (typeof x === 'string' ? x : fmt(x))).join(' '));
  let source = code;
  if (language === 'ts') {
    try {
      source = stripTypeScriptTypes(code, { mode: 'strip' });
    } catch (e) {
      return { compileError: `TypeScript: ${e.message}` };
    }
  }

  const ctx = vm.createContext({
    console: { log, info: log, warn: log, error: log },
    setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, structuredClone,
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  });

  try {
    vm.runInContext(source, ctx, { timeout: 1000, filename: `solution.${language}` });
  } catch (e) {
    return { compileError: `${e.name}: ${e.message}`, logs };
  }

  const results = [];
  for (const t of tests) {
    const started = performance.now();
    try {
      let timer;
      const actual = await Promise.race([
        vm.runInContext(`(async () => (${t.expr}))()`, ctx, { timeout: 1000 }),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Object.assign(new Error(`never settled within ${TEST_TIMEOUT_MS}ms`), { name: 'Timeout' })), TEST_TIMEOUT_MS);
        }),
      ]).finally(() => clearTimeout(timer));
      if (t.throws) {
        results.push({ label: t.label ?? t.expr, pass: false, expected: 'an error to be thrown', actual: fmt(actual) });
      } else {
        const pass = isDeepStrictEqual(normalize(actual), normalize(t.expected));
        results.push({ label: t.label ?? t.expr, pass, expected: fmt(t.expected), actual: fmt(actual), ms: Math.round(performance.now() - started) });
      }
    } catch (e) {
      const pass = Boolean(t.throws);
      results.push({ label: t.label ?? t.expr, pass, expected: t.throws ? 'an error' : fmt(t.expected), actual: `threw ${e?.name ?? 'Error'}: ${e?.message ?? e}` });
    }
  }
  return { results, logs: [...logs, ...leaked] };
}

// Values coming back from a vm context have a different realm's prototypes;
// round-trip through structuredClone so deep-equality compares shape only.
function normalize(v) {
  try { return structuredClone(v); } catch { return v; }
}

function runSql({ query, seed, reference, ordered }) {
  const db = new DatabaseSync(':memory:');
  db.exec(seed);
  const trimmed = query.trim().replace(/;\s*$/, '');
  if (!/^(select|with)\b/i.test(trimmed)) {
    return { compileError: 'Only SELECT / WITH queries are allowed here.' };
  }
  let actual;
  try {
    actual = db.prepare(trimmed).all();
  } catch (e) {
    return { compileError: `SQL error: ${e.message}` };
  }
  const expected = db.prepare(reference).all();
  const norm = (rows) => rows.map((r) => JSON.stringify(Object.values(r)));
  let a = norm(actual), b = norm(expected);
  if (!ordered) { a = [...a].sort(); b = [...b].sort(); }
  const pass = a.length === b.length && a.every((x, i) => x === b[i]);
  return {
    results: [{ label: ordered ? 'Rows match (order matters)' : 'Rows match (any order)', pass, expected: `${expected.length} rows`, actual: `${actual.length} rows` }],
    table: { columns: actual[0] ? Object.keys(actual[0]) : [], rows: actual.slice(0, 50).map((r) => Object.values(r)) },
    expectedTable: pass ? undefined : { columns: expected[0] ? Object.keys(expected[0]) : [], rows: expected.slice(0, 50).map((r) => Object.values(r)) },
  };
}

const job = workerData;
const out = job.kind === 'sql' ? runSql(job) : await runJs(job);
parentPort.postMessage(out);
