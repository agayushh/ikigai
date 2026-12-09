import react from './react.js';
import jsTs from './js-ts.js';
import backend from './backend.js';
import fundamentals, { SQL_SEED } from './fundamentals.js';
import * as bank from './bank/index.js';

export { SQL_SEED };

export const TOPICS = {
  react:      { label: 'React hooks',     group: 'Frontend' },
  javascript: { label: 'JavaScript',      group: 'Language' },
  typescript: { label: 'TypeScript',      group: 'Language' },
  html:       { label: 'HTML & Web',      group: 'Frontend' },
  nextjs:     { label: 'Next.js',         group: 'Frontend' },
  node:       { label: 'Node.js',         group: 'Backend' },
  express:    { label: 'Express',         group: 'Backend' },
  realtime:   { label: 'WebSockets & SSE', group: 'Backend' },
  rpc:        { label: 'RPC · gRPC · tRPC', group: 'Backend' },
  claude:     { label: 'Claude API',      group: 'AI' },
  databases:  { label: 'Databases & SQL', group: 'Fundamentals' },
  networking: { label: 'Networking',      group: 'Fundamentals' },
  os:         { label: 'Operating systems', group: 'Fundamentals' },
};

export const TYPE_LABELS = {
  mcq: 'Choose',
  output: 'Predict the output',
  code: 'Write code',
  sql: 'Write SQL',
  explain: 'Explain why',
  diff: 'Review the diff',
};

export const QUESTIONS = [...react, ...jsTs, ...backend, ...fundamentals, ...Object.values(bank).flat()];
export const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));

if (BY_ID.size !== QUESTIONS.length) throw new Error('Duplicate question ids in content');
for (const q of QUESTIONS) {
  if (!TOPICS[q.topic]) throw new Error(`Unknown topic "${q.topic}" on ${q.id}`);
}

/** What the client may see before answering: no answers, solutions or explanations. */
export function publicQuestion(q) {
  const { answer, accept, explanation, better, solution, reference, keyPoints, modelAnswer, tests, ...rest } = q;
  return {
    ...rest,
    topicLabel: TOPICS[q.topic].label,
    typeLabel: TYPE_LABELS[q.type],
    testLabels: tests?.map((t) => t.label ?? t.expr),
    // Fresh option order on every render, so you learn the content, not the position.
    choiceOrder: q.choices ? shuffledIndices(q.choices.length) : undefined,
    keyPointCount: keyPoints?.length,
  };
}

function shuffledIndices(n) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
