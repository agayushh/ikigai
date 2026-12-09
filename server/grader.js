import { runInSandbox } from './sandbox.js';
import { SQL_SEED } from './content/index.js';

// "subscribe 1, unsubscribe 1" == "Subscribe 1 → unsubscribe 1"
const normalize = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Grade an answer. Returns { score (0..1), correct, details, reveal }.
 * `reveal` is what the client may show after answering.
 */
export async function grade(q, answer) {
  const reveal = {
    explanation: q.explanation,
    better: q.better,
    solution: q.solution ?? q.reference,
    modelAnswer: q.modelAnswer,
    keyPoints: q.keyPoints,
  };

  switch (q.type) {
    case 'mcq':
    case 'diff': {
      const correct = Number(answer?.choice) === q.answer;
      return { score: correct ? 1 : 0, correct, details: { correctChoice: q.answer }, reveal };
    }

    case 'output': {
      const accepted = [q.answer, ...(q.accept ?? [])].map(normalize);
      const correct = accepted.includes(normalize(answer?.text ?? ''));
      return { score: correct ? 1 : 0, correct, details: { expected: q.answer }, reveal };
    }

    case 'code': {
      const run = await runInSandbox({ kind: 'js', code: String(answer?.code ?? ''), language: q.lang, tests: q.tests });
      return fromRun(run, reveal);
    }

    case 'sql': {
      const run = await runInSandbox({ kind: 'sql', query: String(answer?.code ?? ''), seed: SQL_SEED, reference: q.reference, ordered: q.ordered });
      return fromRun(run, reveal);
    }

    case 'explain': {
      // Self-assessment against the rubric: the user ticks the key points they actually covered.
      // (Claude can grade the free text separately via /review.)
      const covered = Array.isArray(answer?.covered) ? answer.covered.filter((i) => Number.isInteger(i) && i >= 0 && i < q.keyPoints.length) : [];
      const score = q.keyPoints.length ? new Set(covered).size / q.keyPoints.length : 0;
      return { score, correct: score >= 0.6, details: { covered }, reveal };
    }

    default:
      throw new Error(`Unknown question type ${q.type}`);
  }
}

function fromRun(run, reveal) {
  if (run.compileError) {
    return { score: 0, correct: false, details: { error: run.compileError, logs: run.logs ?? [] }, reveal };
  }
  const passed = run.results.filter((r) => r.pass).length;
  const score = passed / run.results.length;
  return {
    score,
    correct: score === 1,
    details: { results: run.results, logs: run.logs ?? [], table: run.table, expectedTable: run.expectedTable },
    reveal,
  };
}
