# Changelog

## [1.1.0] - 2026-12-18

Rounds are now built so you can only score by knowing it, not by recognising, guessing or pasting.

- Choice and diff rounds ask for your own answer before showing the options; "No idea" counts as a guess.
- Choice, diff and predict-the-output rounds ask how sure you are. A right guess is held at 40% and returns tomorrow;
  mastery, weak spots and session scores use the held strength.
- Dashboard lists answers you were sure about and got wrong, and how often "sure" is right.
- Pasting or dropping text from outside the page into an answer is refused.
- Failed code opens a "fix it yourself first" editor; the reference solution stays collapsed.
- Explain rounds need at least 15 words before the rubric appears.
- After a miss or lucky guess, writing your takeaway is required before moving on or asking Claude; the previous one is
  shown alongside.
- Claude reviews read your takeaway and point at the gap rather than rewriting your answer.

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
