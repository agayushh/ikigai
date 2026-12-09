# Question bank

`index.js` loads the core files (`react.js`, `js-ts.js`, `backend.js`, `fundamentals.js`) and then one file per topic in `bank/`. New questions go in `bank/<topic>.js`.

Run `npm run check` (or `npm run check -- --topic react`) after every change. It fails on missing fields, duplicate titles, answer-length leaks, a code reference that doesn't pass its tests, a starter that already passes, or a SQL reference that returns no rows.

## Shape

Every question has `id` (unique, topic prefix such as `react-`, `js-`, `db-`), `topic`, `type`, `difficulty` (1 warm-up, 2 working, 3 deep), `title`, `prompt` (Markdown), `explanation` (why the answer is right), and usually `better` (the stronger or more efficient approach, plus a code-reading tip).

| type | extra fields | graded by |
|---|---|---|
| `mcq` | `choices` (3–5), `answer` (index) | exact choice |
| `diff` | `diff` (unified diff), `choices`, `answer` | exact choice |
| `output` | `lang`, `code`, `answer`, optional `accept[]` | normalised text match |
| `code` | `lang` (`js`/`ts`), `starter`, `solution`, `tests[{label, expr, expected}]` | sandbox run |
| `sql` | `starter`, `reference`, `ordered` | rows compared with the reference |
| `explain` | `keyPoints[]` (3–6), `modelAnswer` | self-check against the rubric |

## Rules that keep it honest

- Teach the *why*: when to pick a tool, what it costs, what breaks.
- Options are shuffled on every render, so position never matters, but length does: keep the correct option about as long as the distractors, and make distractors plausible.
- Code tests run in a `node:vm` sandbox with `console`, timers, `structuredClone` and an async `sleep(ms)`. Each test expression may `await` and is cut off after 800 ms. Compare plain data (deep strict equality).
- SQL runs against `SQL_SEED` in `fundamentals.js`; only `SELECT`/`WITH` are allowed.
