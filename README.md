# ikigai · recall gym

A local practice platform to rebuild and keep fundamentals you lose when AI writes most of your code.
Phase 1 covers TypeScript, JavaScript, React hooks, Next.js, Node, Express, WebSockets/SSE, RPC (gRPC, tRPC, JSON-RPC),
HTML, the Claude API, databases/SQL, networking and operating systems: **584 questions**, about 45 per topic.

```bash
npm install
npm start            # → http://localhost:4747
npm run check        # verifies every reference solution passes its tests
```

## Round types

| Type | What you do | How it's graded |
|---|---|---|
| Choose | Pick what to use and why | Exact; options shuffle every time |
| Predict the output | Read code, say what it prints | Normalized text match |
| Write code (JS/TS) | Implement debounce, Promise.all, LRU, middleware compose, JSON-RPC… | Runs against hidden tests in a sandboxed worker |
| Write SQL | Queries against a live seeded SQLite DB | Result rows compared to a reference query |
| Review the diff | Scan-read PRs (incl. multi-file) for the real bug | Exact |
| Explain why | Write the explanation from memory | Self-grade against a rubric, or ask Claude |

Every round reveals **Why** and **Better way / what pros do**. Questions are scheduled with **SM-2 spaced repetition**:
misses come back tomorrow, solid answers come back after 3, 7, 18… days.

## Modes
- **Daily drill** (12): due reviews → new material → weak spots, interleaved across topics
- **Phase 1 gauntlet** (60): a baseline exam across the whole stack
- **Weak spots**, **Topic focus**, and the **Library** to practice any single question

## Claude review (optional)
"Ask Claude to review my answer" sends your code or explanation, the reference, and the test results to
`claude-opus-5-5` (structured output) for specific gaps, a better approach, and one rule of thumb to remember.
Setup: `ant auth login` (or set `ANTHROPIC_API_KEY`), then restart. Override the model with `CLAUDE_MODEL`.
Everything else works offline.

## Layout
```
server/index.js          Express API + static hosting
server/db.js             SQLite (node:sqlite) schema + SM-2 scheduler
server/grader.js         grading per question type
server/sandbox*.js       worker-thread code/SQL runner with timeouts
server/claude.js         Claude reviewer
server/content/*.js      core questions
server/content/bank/     ~40 more questions per topic, one file each
public/                  vanilla JS single-page app
data/ikigai.db           your progress (git-ignored)
```

The sandbox uses `node:vm` in a worker thread. That's fine for your own code on localhost, but it is **not** a security
boundary, so don't expose this server publicly (it binds to 127.0.0.1).

## Adding questions
Add objects to `server/content/bank/<topic>.js`. [server/content/README.md](server/content/README.md) describes the
fields for each `type` and the rules that keep questions honest. Then run `npm run check` (or
`npm run check -- --topic react` while iterating). It fails on missing fields, duplicate titles, a correct option
that gives itself away by length, code whose reference fails or whose starter already passes, and SQL that returns
no rows.
