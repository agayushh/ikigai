# Changelog

## [Unreleased]

- Question bank grows from 72 to 584: about 45 per topic across all 13 topics, in
  `server/content/bank/<topic>.js`. 92 code challenges, 15 SQL, 101 diff reviews, 58 predict-the-output.
- `npm run check` lints question shape, duplicate titles and answers that give themselves away by length;
  `--topic` and `--quiet` flags.
- Eight existing questions had a correct option far longer than the rest; their distractors were rewritten.
- Redesigned UI: mastery map dashboard, light and dark themes. The map fits about 45 squares per topic.
- Shell, C and HTML snippets are no longer coloured as JavaScript.

## [1.0.0] - 2026-12-09

Phase 1 of the recall gym.

- 72 questions across 13 topics: React hooks, JavaScript, TypeScript, Next.js, Node.js, Express,
  WebSockets/SSE, RPC (gRPC, tRPC, JSON-RPC), HTML, Claude API, databases, networking, operating systems
- Six round types: choose, predict the output, write code (JS/TS, sandboxed tests), write SQL (live SQLite),
  review the diff, explain why (rubric self-grade)
- SM-2 spaced repetition, daily drill, 60-round Phase 1 gauntlet, weak-spot and topic modes
- "Why" and "Better way" reveal on every round, notes to future self
- Optional Claude review with structured feedback
