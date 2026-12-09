// More databases questions. Same shape as the core files; see server/content/README.md.
import { SCHEMA_NOTE } from '../fundamentals.js';

export default [
  // ───────────────────────── SQL (run against the seed) ─────────────────────────
  {
    id: 'db-having-paid-count',
    topic: 'databases', type: 'sql', difficulty: 1,
    title: 'Repeat paying customers',
    prompt: `${SCHEMA_NOTE}\n\nReturn \`name\` and \`paid_orders\` (the number of **paid** orders) for users who have **at least 2 paid orders**.`,
    starter: 'SELECT u.name, COUNT(*) AS paid_orders\nFROM users u\n',
    reference: `SELECT u.name, COUNT(*) AS paid_orders FROM users u JOIN orders o ON o.user_id = u.id WHERE o.status = 'paid' GROUP BY u.id, u.name HAVING COUNT(*) >= 2`,
    ordered: false,
    explanation: '`WHERE status = \'paid\'` runs before grouping and decides which rows get counted. `HAVING COUNT(*) >= 2` runs after grouping and decides which groups survive. You cannot put an aggregate in `WHERE` because the groups do not exist yet at that stage.',
    better: 'Mental model: `FROM/JOIN` then `WHERE` (rows) then `GROUP BY` then `HAVING` (groups) then `SELECT` then `ORDER BY`. Putting a row filter in `HAVING` still works but forces the database to group rows it could have thrown away first. Reading tip: a `HAVING` with no aggregate in it is almost always a misplaced `WHERE`.',
  },
  {
    id: 'db-count-star-vs-column',
    topic: 'databases', type: 'sql', difficulty: 1,
    title: 'Order counts that include zero',
    prompt: `${SCHEMA_NOTE}\n\nReturn \`name\` and \`order_count\` for **every** user, including users with no orders (they should show 0, not 1).`,
    starter: 'SELECT u.name, COUNT(*) AS order_count\nFROM users u\nLEFT JOIN orders o ON o.user_id = u.id\n',
    reference: 'SELECT u.name, COUNT(o.id) AS order_count FROM users u LEFT JOIN orders o ON o.user_id = u.id GROUP BY u.id, u.name',
    ordered: false,
    explanation: 'After a `LEFT JOIN`, a user with no orders still produces one row, with `NULL` in every order column. `COUNT(*)` counts rows, so it reports 1. `COUNT(o.id)` counts only non-NULL values, so it reports 0.',
    better: 'Rule: `COUNT(*)` counts rows, `COUNT(col)` counts non-NULL values, `COUNT(DISTINCT col)` counts unique non-NULL values. When you aggregate over the optional side of a `LEFT JOIN`, count a column from that side (its primary key is the safest choice). The starter shows the classic bug: it looks right and is off by one for exactly the rows you care about.',
  },
  {
    id: 'db-semi-join-exists',
    topic: 'databases', type: 'sql', difficulty: 1,
    title: 'Users with a paid order (no duplicates)',
    prompt: `${SCHEMA_NOTE}\n\nReturn the \`name\` of each user who has **at least one paid order**. Each user must appear **once**, even if they have several paid orders.`,
    starter: 'SELECT u.name\nFROM users u\n',
    reference: `SELECT u.name FROM users u WHERE EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id AND o.status = 'paid')`,
    ordered: false,
    explanation: 'This is a **semi-join**: you only care that a match exists, not about the matching rows. `EXISTS` stops at the first match and never multiplies the user rows, so there are no duplicates to clean up.',
    better: 'A plain `JOIN` here returns Asha twice (two paid orders), and the usual patch is `SELECT DISTINCT`, which hides the real problem and adds a sort or hash step. Pick by intent: `EXISTS` = "has any" (semi-join), `NOT EXISTS` = "has none" (anti-join), `JOIN` = "I need columns from the other side".',
  },
  {
    id: 'db-left-join-on-vs-where',
    topic: 'databases', type: 'sql', difficulty: 2,
    title: 'Paid-order count per user, zeros included',
    prompt: `${SCHEMA_NOTE}\n\nReturn \`name\` and \`paid_count\` (number of **paid** orders) for **every** user, including users with none (0). Careful where you put the status filter.`,
    starter: 'SELECT u.name, COUNT(o.id) AS paid_count\nFROM users u\nLEFT JOIN orders o ON o.user_id = u.id\n',
    reference: `SELECT u.name, COUNT(o.id) AS paid_count FROM users u LEFT JOIN orders o ON o.user_id = u.id AND o.status = 'paid' GROUP BY u.id, u.name`,
    ordered: false,
    explanation: 'A filter on the optional side belongs in the `ON` clause. `ON` decides which orders match a user; unmatched users are still kept with NULLs. A `WHERE o.status = \'paid\'` runs afterwards and removes the NULL-padded rows, so Diya and Eli vanish and the `LEFT JOIN` silently becomes an `INNER JOIN`.',
    better: 'Code-reading tip: in a `LEFT JOIN`, any `WHERE` condition on the right table (other than `IS NULL`) is a red flag in review. Ask "did the author mean to drop the unmatched left rows?". If yes, write `JOIN` honestly; if no, move the condition into `ON`.',
  },
  {
    id: 'db-running-total-window',
    topic: 'databases', type: 'sql', difficulty: 2,
    title: 'Running total per user',
    prompt: `${SCHEMA_NOTE}\n\nFor **paid** orders only, return \`id\`, \`user_id\`, \`amount\` and \`running_total\`: the cumulative sum of that user's paid amounts in order of \`created_at\` (ties broken by \`id\`). Order the output by \`user_id\`, then \`created_at\`, then \`id\`.`,
    starter: 'SELECT id, user_id, amount,\n       SUM(amount) OVER (...) AS running_total\nFROM orders\n',
    reference: `SELECT id, user_id, amount, SUM(amount) OVER (PARTITION BY user_id ORDER BY created_at, id) AS running_total FROM orders WHERE status = 'paid' ORDER BY user_id, created_at, id`,
    ordered: true,
    explanation: '`SUM(...) OVER (PARTITION BY user_id ORDER BY created_at, id)` computes a sum over a sliding window of rows: all rows of the same user up to and including the current one. Unlike `GROUP BY`, every input row survives. The `WHERE` filter runs before the window function, so only paid orders are summed.',
    better: 'With `ORDER BY` inside `OVER`, the default frame is `RANGE ... CURRENT ROW`, which treats rows with equal sort keys as peers and gives them the same total. Add a unique tiebreaker (`id`) or spell out `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`. Running totals in app code (a loop with an accumulator over fetched rows) move far more data than needed.',
  },
  {
    id: 'db-lag-delta',
    topic: 'databases', type: 'sql', difficulty: 3,
    title: 'Change versus the previous order',
    prompt: `${SCHEMA_NOTE}\n\nFor every order that has an earlier order by the **same user** (any status, earlier by \`created_at\`, ties by \`id\`), return \`id\`, \`user_id\` and \`delta\`: this order's \`amount\` minus the previous order's \`amount\`. Order by \`id\`.`,
    starter: 'SELECT id, user_id,\n       amount - LAG(amount) OVER (...) AS delta\nFROM orders\n',
    reference: `SELECT id, user_id, delta FROM (SELECT id, user_id, amount - LAG(amount) OVER (PARTITION BY user_id ORDER BY created_at, id) AS delta FROM orders) WHERE delta IS NOT NULL ORDER BY id`,
    ordered: true,
    explanation: '`LAG(amount)` reads the previous row inside each `PARTITION BY user_id` window; the first order of each user has no predecessor so `LAG` returns `NULL`. You cannot filter on a window function in the same query level\'s `WHERE`, so wrap it in a subquery (or CTE) and filter `delta IS NOT NULL` outside.',
    better: 'Without window functions this needs a self-join on "the max created_at less than mine", which is slower and much harder to read. `LAG`/`LEAD` are the tool for "compare to previous/next row" (period-over-period, gaps between events). Remember the evaluation order: window functions are computed after `WHERE`/`GROUP BY`/`HAVING`, which is why they cannot appear in `WHERE`.',
  },
  {
    id: 'db-rank-ties',
    topic: 'databases', type: 'sql', difficulty: 2,
    title: 'Rank users by order count (RANK)',
    prompt: `${SCHEMA_NOTE}\n\nReturn \`name\`, \`order_count\` (all orders, 0 for none) and \`rnk\`, where \`rnk\` is the user's position by \`order_count\` descending using **\`RANK()\`** (tied users share a rank and the next rank skips). Order by \`rnk\`, then \`name\`.`,
    starter: 'SELECT name, order_count,\n       RANK() OVER (...) AS rnk\nFROM (\n  -- one row per user with order_count\n)\n',
    reference: `SELECT name, order_count, RANK() OVER (ORDER BY order_count DESC) AS rnk FROM (SELECT u.name, COUNT(o.id) AS order_count FROM users u LEFT JOIN orders o ON o.user_id = u.id GROUP BY u.id, u.name) ORDER BY rnk, name`,
    ordered: true,
    explanation: 'Aggregate first (inner query: one row per user), then rank the aggregated rows. Asha and Chen tie with 3 orders and both get rank 1; `RANK()` then skips to 3 for Ben, and Diya and Eli tie at 4. `DENSE_RANK()` would give 1, 1, 2, 3, 3 and `ROW_NUMBER()` would break ties arbitrarily.',
    better: 'Pick by what a tie should mean: `ROW_NUMBER` = exactly one row per rank (dedupe, "latest per group"), `RANK` = Olympic medals (gaps after ties), `DENSE_RANK` = "top 3 distinct scores". "Top 3 including ties" is `WHERE rnk <= 3` with `RANK`, while `LIMIT 3` would cut a tie in half.',
  },
  {
    id: 'db-recursive-month-series',
    topic: 'databases', type: 'sql', difficulty: 3,
    title: 'Orders per month, gaps filled',
    prompt: `${SCHEMA_NOTE}\n\nA dashboard needs one row for **each month from 2026-01 through 2026-03** even when nothing happened. Use a **recursive CTE** to generate the months and return \`month\` (like \`'2026-01'\`) and \`orders\` (count of all orders created that month, 0 for March). Order by \`month\`. (SQLite: \`strftime('%Y-%m', date(month || '-01', '+1 month'))\` gives the next month.)`,
    starter: 'WITH RECURSIVE months(month) AS (\n  SELECT \'2026-01\'\n  UNION ALL\n  -- next month while month < \'2026-03\'\n)\nSELECT ...\n',
    reference: `WITH RECURSIVE months(month) AS (SELECT '2026-01' UNION ALL SELECT strftime('%Y-%m', date(month || '-01', '+1 month')) FROM months WHERE month < '2026-03') SELECT m.month, COUNT(o.id) AS orders FROM months m LEFT JOIN orders o ON substr(o.created_at, 1, 7) = m.month GROUP BY m.month ORDER BY m.month`,
    ordered: true,
    explanation: 'A recursive CTE has an anchor (`SELECT \'2026-01\'`) and a recursive step that reads the rows produced in the previous iteration, stopping when the `WHERE` condition fails. Joining that calendar to the data with a `LEFT JOIN` and counting `o.id` is what produces the zero row for March; a plain `GROUP BY` on orders alone can only return months that have orders.',
    better: 'Always give a recursive CTE a termination condition (here `month < \'2026-03\'`), otherwise it loops forever. In Postgres the same idea is a one-liner: `generate_series(date \'2026-01-01\', date \'2026-03-01\', interval \'1 month\')`. Recursive CTEs are also the tool for trees: org charts, category paths, comment threads.',
  },
  {
    id: 'db-above-overall-average',
    topic: 'databases', type: 'sql', difficulty: 3,
    title: 'Users whose paid average beats the global average',
    prompt: `${SCHEMA_NOTE}\n\nReturn \`name\` and \`avg_paid\` (the user's average **paid** order amount) for users whose average paid amount is **higher than the average of all paid orders combined**.`,
    starter: 'SELECT u.name, AVG(o.amount) AS avg_paid\nFROM users u\nJOIN orders o ON o.user_id = u.id\n',
    reference: `SELECT u.name, AVG(o.amount) AS avg_paid FROM users u JOIN orders o ON o.user_id = u.id WHERE o.status = 'paid' GROUP BY u.id, u.name HAVING AVG(o.amount) > (SELECT AVG(amount) FROM orders WHERE status = 'paid')`,
    ordered: false,
    explanation: 'The global average is 157 (five paid orders summing to 785). Per-user averages are Asha 100, Ben 210, Chen 187.5, so Ben and Chen qualify. The comparison needs an aggregate, so it lives in `HAVING`, and the global figure comes from an uncorrelated scalar subquery that runs once.',
    better: 'A common mistake is averaging the per-user averages, which weights every user equally regardless of order count. Always decide which grain a number is at ("per order" or "per user") before aggregating. Scalar subqueries that do not reference the outer query are computed once; correlated ones may run per row, so check `EXPLAIN` on big tables.',
  },
  {
    id: 'db-paid-never-refunded',
    topic: 'databases', type: 'sql', difficulty: 2,
    title: 'Paid at least once, refunded never',
    prompt: `${SCHEMA_NOTE}\n\nReturn the \`name\` of users who have **at least one paid order** and **no refunded order**.`,
    starter: 'SELECT u.name\nFROM users u\nWHERE ...\n',
    reference: `SELECT u.name FROM users u WHERE EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id AND o.status = 'paid') AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id AND o.status = 'refunded')`,
    ordered: false,
    explanation: 'Combine a semi-join (`EXISTS`) with an anti-join (`NOT EXISTS`) on the same child table, each with its own condition. Chen has paid orders but also a refund, so is excluded; Diya and Eli have no paid orders. Result: Asha and Ben.',
    better: 'The tempting version `JOIN orders ... WHERE status = \'paid\' AND status <> \'refunded\'` tests two conditions on the **same row**, so it never sees that another row of the same user is refunded. Whenever the rule is about **other rows** of the same entity ("never", "at least one"), reach for `EXISTS`/`NOT EXISTS` or a `GROUP BY ... HAVING SUM(status = \'refunded\') = 0`.',
  },
  {
    id: 'db-orders-above-own-average',
    topic: 'databases', type: 'sql', difficulty: 2,
    title: 'Orders above that user\'s own average',
    prompt: `${SCHEMA_NOTE}\n\nReturn \`id\`, \`user_id\` and \`amount\` of every order (any status) whose \`amount\` is **strictly greater than the average amount of that same user's orders**.`,
    starter: 'SELECT id, user_id, amount\nFROM orders o\nWHERE ...\n',
    reference: 'SELECT id, user_id, amount FROM orders o WHERE amount > (SELECT AVG(amount) FROM orders WHERE user_id = o.user_id)',
    ordered: false,
    explanation: 'The subquery is **correlated**: it references `o.user_id` from the outer row, so it is evaluated per user. User 1 averages 80, so only order 1 (120) beats it; user 3 averages about 141.7, so only order 6 (300). User 2 has a single order equal to its average, so nothing qualifies.',
    better: 'The same thing with a window function avoids the correlated subquery: compute `AVG(amount) OVER (PARTITION BY user_id) AS avg_amt` in a subquery and filter `amount > avg_amt`. That scans once and is easier to extend (also show the average). Correlated subqueries are fine on small sets; on big tables check the plan or rewrite.',
  },
  {
    id: 'db-monthly-status-pivot',
    topic: 'databases', type: 'sql', difficulty: 1,
    title: 'Monthly status breakdown',
    prompt: `${SCHEMA_NOTE}\n\nReturn one row per month (\`month\` = first 7 characters of \`created_at\`, like \`'2026-01'\`) with three count columns: \`paid\`, \`refunded\`, \`pending\`. Order by \`month\`.`,
    starter: 'SELECT substr(created_at, 1, 7) AS month,\n       SUM(CASE WHEN status = \'paid\' THEN 1 ELSE 0 END) AS paid\nFROM orders\n',
    reference: `SELECT substr(created_at, 1, 7) AS month, SUM(status = 'paid') AS paid, SUM(status = 'refunded') AS refunded, SUM(status = 'pending') AS pending FROM orders GROUP BY month ORDER BY month`,
    ordered: true,
    explanation: 'Conditional aggregation: one pass over the table, one `SUM(CASE WHEN ... THEN 1 ELSE 0 END)` per output column. This turns rows into columns (a pivot) without three separate queries or self-joins.',
    better: 'In Postgres use `COUNT(*) FILTER (WHERE status = \'paid\') AS paid`; it reads more clearly. In SQLite a comparison yields 0/1, so `SUM(status = \'paid\')` is a shortcut, but `CASE` is portable. Beware: `SUM` over zero matching rows is `NULL`, not 0, so wrap in `COALESCE` for display when needed.',
  },

  // ───────────────────────── Output ─────────────────────────
  {
    id: 'db-output-null-semantics',
    topic: 'databases', type: 'output', difficulty: 1,
    title: 'COUNT and NULL',
    prompt: 'What does the final `SELECT` return? Write the five values space-separated, using `null` for SQL NULL.',
    lang: 'sql',
    code: `CREATE TABLE b(y);
INSERT INTO b VALUES (2), (NULL), (2);

SELECT COUNT(*), COUNT(y), COUNT(DISTINCT y), NULL = NULL, NULL IS NULL
FROM b;`,
    answer: '3 2 1 null 1',
    accept: ['3 2 1 NULL 1'],
    explanation: '`COUNT(*)` counts rows (3). `COUNT(y)` skips NULLs (2). `COUNT(DISTINCT y)` skips NULLs and dedupes (1). `NULL = NULL` is not true or false but **unknown**, shown as NULL. `NULL IS NULL` is the correct test and yields true (1 in SQLite, `t` in Postgres).',
    better: 'Three-valued logic: any comparison with NULL is unknown, and `WHERE` keeps only rows that are **true**. That is why `WHERE col <> \'x\'` silently drops rows where `col` is NULL, and why `NOT IN (subquery)` returns nothing if the subquery yields a single NULL. Use `IS NULL`, `IS DISTINCT FROM`, or `COALESCE`.',
  },
  {
    id: 'db-output-left-join-counts',
    topic: 'databases', type: 'output', difficulty: 2,
    title: 'Row count after a LEFT JOIN',
    prompt: `${SCHEMA_NOTE}\n\nOn the seed data, what does this return? Write the two numbers space-separated.`,
    lang: 'sql',
    code: `SELECT COUNT(*), COUNT(o.id)
FROM users u
LEFT JOIN orders o
  ON o.user_id = u.id AND o.status = 'paid';`,
    answer: '7 5',
    explanation: 'There are 5 paid orders (Asha 2, Ben 1, Chen 2), which each produce one joined row. Diya and Eli have no paid order but the `LEFT JOIN` keeps them with NULLs, giving 2 more rows: 7 rows in total. `COUNT(o.id)` ignores the 2 NULL-padded rows, so 5.',
    better: 'When predicting join results, count per left row: how many right rows match it (0 matches still gives 1 output row). Also note that the filter on `status` sits in `ON`, so it does not remove users. Move it into `WHERE` and the answer becomes `5 5`.',
  },

  // ───────────────────────── MCQ ─────────────────────────
  {
    id: 'db-mcq-leading-wildcard',
    topic: 'databases', type: 'mcq', difficulty: 1,
    title: 'Why is this search a table scan?',
    prompt: '`users.email` has a normal B-tree index, but this query is still slow on 10M rows:\n```\nSELECT * FROM users WHERE email LIKE \'%@gmail.com\';\n```\nWhy?',
    choices: [
      'A leading `%` means the index cannot be used to seek',
      'B-tree indexes cannot be used with the `LIKE` operator',
      '`SELECT *` forces the planner to ignore the index',
      'Indexes only work for exact equality comparisons',
    ],
    answer: 0,
    explanation: 'A B-tree stores values sorted, so it can seek to a known prefix (`LIKE \'ab%\'`) and walk the range. With a leading wildcard the matching values are scattered everywhere, so the database must check every row.',
    better: 'Fixes depend on the need: for suffix search (domains) store a reversed or extracted column (`email_domain`) and index it; for substring search use a trigram index (`pg_trgm` + GIN) or full-text search. Scan-reading signal: `LIKE \'%...` and `ILIKE` in hot paths. Note that in Postgres, prefix `LIKE` on a non-C collation also needs `text_pattern_ops`.',
  },
  {
    id: 'db-mcq-explain-seq-scan',
    topic: 'databases', type: 'mcq', difficulty: 1,
    title: 'Reading an EXPLAIN ANALYZE line',
    prompt: 'Postgres reports this for a query that should return one user:\n```\nSeq Scan on users  (cost=0.00..189000.00 rows=1 width=84)\n  (actual time=412.3..412.3 rows=1 loops=1)\n  Filter: (email = \'a@x.dev\'::text)\n  Rows Removed by Filter: 9999999\n```\nWhat is the most useful conclusion?',
    choices: [
      'The planner read 10M rows to return 1: add an index on `email`',
      'The query is fine because it returned in under a second',
      'The `rows=1` estimate proves an index is already used',
      'Cost 189000 means the server is out of memory',
    ],
    answer: 0,
    explanation: '`Seq Scan` plus a huge `Rows Removed by Filter` means almost all the work was reading and discarding rows. Unique lookups on a big table should be an `Index Scan`/`Index Only Scan`. The query returned one row, but 412 ms for a point lookup (and growing linearly with table size) is the problem.',
    better: 'Quick EXPLAIN reading checklist: (1) scan type per table (Seq vs Index), (2) estimated vs actual rows (big mismatch = stale stats, run `ANALYZE`), (3) `Rows Removed by Filter` (wasted work), (4) `Sort`/`Hash` nodes spilling to disk. Use `EXPLAIN (ANALYZE, BUFFERS)`, but remember ANALYZE really executes the query, so wrap writes in a rolled-back transaction.',
  },
  {
    id: 'db-mcq-param-queries',
    topic: 'databases', type: 'mcq', difficulty: 1,
    title: 'Why parameterised queries stop injection',
    prompt: 'Why does `db.query("SELECT * FROM users WHERE email = $1", [email])` defeat SQL injection while string concatenation does not?',
    choices: [
      'Input is sent as data, never parsed as SQL text',
      'The driver strips quotes and semicolons from the input',
      'Placeholders force the database to encrypt every value',
      'It only works because Postgres rejects multiple statements',
    ],
    answer: 0,
    explanation: 'The SQL text and the values travel separately. The database parses and plans the statement structure first; values are bound afterwards as plain data, so `\' OR 1=1 --` is just a (weird) email string and can never change the query\'s structure.',
    better: 'Limits to remember: placeholders work for **values**, not identifiers (table/column names, `ORDER BY` direction). For dynamic `ORDER BY`, map user input through an allow-list (`{ price: \'price\', date: \'created_at\' }[sort] ?? \'created_at\'`). Reading tip: any template literal or `+` that builds SQL with user input is a finding, even if "sanitised" first. ORMs are safe by default but their `raw` escape hatches are not.',
  },
  {
    id: 'db-mcq-leftmost-prefix',
    topic: 'databases', type: 'mcq', difficulty: 2,
    title: 'Leftmost prefix of a composite index',
    prompt: 'A table has one index: `CREATE INDEX ON events (tenant_id, type, created_at);`. Which query **cannot** seek efficiently using it?',
    choices: [
      '`WHERE type = \'login\' AND created_at > $1`',
      '`WHERE tenant_id = $1 AND type = \'login\'`',
      '`WHERE tenant_id = $1 ORDER BY type`',
      '`WHERE tenant_id = $1 AND type = $2 AND created_at > $3`',
    ],
    answer: 0,
    explanation: 'A composite B-tree is sorted by `tenant_id`, then by `type` within each tenant, then by `created_at`. Without a condition on the **leftmost** column, matching rows are spread across every tenant\'s section of the index, so the database cannot seek to one place. (Postgres 18 added skip scan for some cases, but do not design around it.)',
    better: 'Column-order rule of thumb: equality columns first (most selective or always-present first), then the range or sort column last. Index `(a, b)` also serves queries on `a` alone, so you rarely need a separate index on `a`. Reading tip: when you see a new index in a migration, compare its column order to the `WHERE`/`ORDER BY` of the query it is meant to speed up.',
  },
  {
    id: 'db-mcq-read-committed-anomaly',
    topic: 'databases', type: 'mcq', difficulty: 2,
    title: 'What READ COMMITTED still allows',
    prompt: 'In one Postgres transaction at the default isolation level you run `SELECT balance FROM accounts WHERE id = 1` twice. Another transaction commits an update to that row between the two reads. What happens?',
    choices: [
      'The second read sees the new committed balance',
      'The second read fails with a serialization error',
      'Both reads return the same balance as the first',
      'The first read blocks until the other transaction ends',
    ],
    answer: 0,
    explanation: '`READ COMMITTED` takes a fresh snapshot **per statement**, so you never see uncommitted data (no dirty reads) but two reads in one transaction can differ: a **non-repeatable read**. `REPEATABLE READ` (snapshot per transaction) would return the same balance both times; plain reads never block under MVCC.',
    better: 'Pick the weakest level that keeps your invariant safe: `READ COMMITTED` for most CRUD, `REPEATABLE READ` for consistent multi-query reports, `SERIALIZABLE` (with retry on error `40001`) when correctness depends on reading and then writing based on what you read. Do not "read, decide, write" at `READ COMMITTED` without a lock or an atomic `UPDATE`.',
  },
  {
    id: 'db-mcq-deadlock-fix',
    topic: 'databases', type: 'mcq', difficulty: 2,
    title: 'The classic transfer deadlock',
    prompt: 'Two concurrent transfers deadlock. T1 locks account A then B; T2 locks account B then A. What is the most reliable way to prevent it?',
    choices: [
      'Always lock rows in a consistent order, such as by id',
      'Raise the lock timeout so each waits much longer',
      'Retry the failed transaction immediately in a loop',
      'Switch both transactions to a lower isolation level',
    ],
    answer: 0,
    explanation: 'A deadlock needs a cycle in "waits-for". If every transaction acquires locks in the same global order (say ascending account id), a cycle cannot form: the second transaction simply waits for the first to finish.',
    better: 'In code: sort the ids first, then `SELECT ... FROM accounts WHERE id = ANY($1) ORDER BY id FOR UPDATE`, then update. Still catch deadlock errors (Postgres `40P01`) and retry the whole transaction a bounded number of times, since the database resolves a deadlock by killing one victim. Keep transactions short: no network calls while holding locks.',
  },
  {
    id: 'db-mcq-optimistic-lock',
    topic: 'databases', type: 'mcq', difficulty: 2,
    title: 'Optimistic locking with a version column',
    prompt: 'You add `version INT NOT NULL` to `documents`. Which update correctly detects a concurrent edit?',
    choices: [
      '`UPDATE documents SET body=$1, version=version+1 WHERE id=$2 AND version=$3` and check the affected row count',
      '`SELECT version FROM documents WHERE id=$2`, compare in app code, then `UPDATE ... WHERE id=$2`',
      '`UPDATE documents SET body=$1, version=$3+1 WHERE id=$2` without any condition on version',
      '`UPDATE documents SET body=$1 WHERE id=$2` inside a `READ COMMITTED` transaction',
    ],
    answer: 0,
    explanation: 'The version check and the write must be **one atomic statement**. If someone else bumped the version after you read the row, `WHERE version = $3` matches 0 rows, you see `rowCount = 0`, and you report a conflict (HTTP 409) or retry. The check-then-update variants have a race window between the two statements.',
    better: 'Optimistic = assume conflicts are rare, detect them at write time (cheap, no locks held while the user thinks). Pessimistic = `SELECT ... FOR UPDATE`, best when conflicts are frequent and the critical section is short. Many ORMs support it directly (`@Version` in JPA, `version` field in Rails `lock_version`). Always check the row count; ignoring it silently loses the update.',
  },
  {
    id: 'db-mcq-mvcc',
    topic: 'databases', type: 'mcq', difficulty: 2,
    title: 'MVCC: readers and writers',
    prompt: 'In Postgres, a long analytics `SELECT` runs while many `UPDATE`s hit the same table. Why do the readers and writers not block each other?',
    choices: [
      'Updates create new row versions; readers see their snapshot',
      'Reads take shared table locks that writers can bypass',
      'The database queues all writes until the reads finish',
      'Updates are applied only to an in-memory copy first',
    ],
    answer: 0,
    explanation: 'MVCC (multi-version concurrency control) keeps multiple versions of a row. A writer creates a new version; each reader sees the version that was visible in its snapshot. So reads do not block writes and writes do not block reads. Writers still block other writers on the same row.',
    better: 'The cost of MVCC: old versions pile up as dead tuples until `VACUUM` reclaims them, and a very long-running transaction (even idle in transaction) prevents cleanup and bloats tables. Monitor `pg_stat_activity` for old `xact_start`. MySQL/InnoDB uses undo logs for the same idea; SQLite in WAL mode allows readers during one write.',
  },
  {
    id: 'db-mcq-backfill-batches',
    topic: 'databases', type: 'mcq', difficulty: 2,
    title: 'Backfilling 200M rows',
    prompt: 'You must populate a new column on a 200M-row production table. Why is `UPDATE orders SET region = ...` as one statement a bad idea?',
    choices: [
      'One huge transaction holds locks, bloats WAL, and lags replicas',
      'Postgres cannot update more than one million rows at once',
      'Updates always rewrite the whole table file on disk',
      'The new column would be created as the wrong data type',
    ],
    answer: 0,
    explanation: 'A single transaction touching 200M rows holds row locks for the entire run, generates a mountain of WAL (replicas lag), keeps old row versions pinned so vacuum cannot clean up, and if it fails at 99% everything rolls back.',
    better: 'Backfill in small batches in separate transactions: `UPDATE ... WHERE id IN (SELECT id FROM orders WHERE region IS NULL LIMIT 5000)` in a loop with a short sleep, or by primary key ranges. Make it idempotent and resumable. Do it as a script or job, not inside the schema migration that deploys with the app.',
  },
  {
    id: 'db-mcq-covering-index',
    topic: 'databases', type: 'mcq', difficulty: 3,
    title: 'What makes an index "covering"?',
    prompt: 'A hot query is `SELECT user_id, created_at FROM orders WHERE status = \'pending\'`. You want an index-only scan that never touches the table. Which index achieves that in Postgres?',
    choices: [
      '`CREATE INDEX ON orders (status) INCLUDE (user_id, created_at)`',
      '`CREATE INDEX ON orders (status) WHERE user_id IS NOT NULL`',
      '`CREATE INDEX ON orders (user_id, created_at) WHERE true`',
      '`CREATE UNIQUE INDEX ON orders (status)` plus an `ANALYZE`',
    ],
    answer: 0,
    explanation: 'An index is covering for a query when it contains every column the query reads. `INCLUDE` stores extra payload columns in the leaf entries without making them part of the sort key, so the planner can answer from the index alone (visible as `Index Only Scan`).',
    better: 'Trade-offs: covering indexes are bigger and slow writes more, and index-only scans still need the visibility map to be current (run autovacuum, check `Heap Fetches` in EXPLAIN). Equivalent without `INCLUDE`: `(status, user_id, created_at)`, but that also sorts by the extra columns. A partial index (`WHERE status = \'pending\'`) is often even better when you only ever query one small status.',
  },
  {
    id: 'db-mcq-soft-delete-unique',
    topic: 'databases', type: 'mcq', difficulty: 3,
    title: 'Soft delete meets UNIQUE',
    prompt: 'Users are soft-deleted (`deleted_at` set) and `email` has a `UNIQUE` constraint. A deleted user tries to sign up again with the same email and gets a duplicate-key error. Best fix in Postgres?',
    choices: [
      'A partial unique index on `email` where `deleted_at IS NULL`',
      'Drop the unique constraint and check duplicates in app code',
      'Append a timestamp to every email when the user signs up',
      'Hard-delete users after 24 hours using a cron job instead',
    ],
    answer: 0,
    explanation: 'A plain `UNIQUE` constraint still sees soft-deleted rows. `CREATE UNIQUE INDEX users_email_active ON users (email) WHERE deleted_at IS NULL` enforces uniqueness only among live rows, in the database where it cannot race.',
    better: 'App-level uniqueness checks are racy: two concurrent signups both pass the check. Let the database enforce it. Soft deletes have wider costs: every query needs `WHERE deleted_at IS NULL` (easy to forget; use a view or an ORM default scope), and foreign keys and privacy rules (GDPR erasure) get complicated. Consider an archive table or event history instead of a flag.',
  },
  {
    id: 'db-mcq-write-skew',
    topic: 'databases', type: 'mcq', difficulty: 3,
    title: 'On-call write skew',
    prompt: 'Rule: at least one doctor must stay on call. Two doctors each run, concurrently at `REPEATABLE READ`: count on-call doctors (sees 2), then set themselves off call. Both commit and nobody is on call. What is this, and what prevents it?',
    choices: [
      'Write skew; use `SERIALIZABLE` or lock the rows read',
      'A dirty read; use `READ COMMITTED` to hide changes',
      'A phantom delete; add a foreign key on the doctor id',
      'A lost update; add a version column to the doctors table',
    ],
    answer: 0,
    explanation: 'Each transaction read the same snapshot, then wrote **different** rows based on a premise (2 on call) that the other transaction invalidated. Snapshot isolation does not detect this, because there is no write-write conflict on a single row. `SERIALIZABLE` (Postgres SSI) aborts one of them; alternatively `SELECT ... FOR UPDATE` on all on-call rows makes them conflict.',
    better: 'Spot the shape: "read a set, decide, write something else". A version column fixes lost updates on one row, not write skew across rows. If you use `SERIALIZABLE`, you must retry on serialization failures (`40001`). Another approach: a constraint-backed design (e.g. a counter row you update, which forces a write-write conflict).',
  },

  // ───────────────────────── Diff ─────────────────────────
  {
    id: 'db-diff-sql-injection',
    topic: 'databases', type: 'diff', difficulty: 1,
    title: 'PR: "support searching users by email"',
    prompt: 'This PR adds a search endpoint. A security reviewer blocks it. What is the problem?',
    diff: `--- a/src/routes/users.ts
+++ b/src/routes/users.ts
@@ -10,3 +10,9 @@ router.get('/users/:id', async (req, res) => {
   res.json(user.rows[0]);
 });
+
+router.get('/users', async (req, res) => {
+  const { email } = req.query;
+  const rows = await pool.query(
+    \`SELECT id, name FROM users WHERE email = '\${email}'\`
+  );
+  res.json(rows.rows);
+});`,
    choices: [
      'The query string builds SQL from raw input: injection',
      'It should call `pool.connect()` before every query',
      '`SELECT` without `LIMIT` crashes the connection pool',
      'The route must be registered before `/users/:id`',
    ],
    answer: 0,
    explanation: '`?email=\' OR \'1\'=\'1` turns the WHERE clause into a tautology and returns every user; `\'; DROP TABLE users; --` can do worse where multiple statements are allowed. User input is concatenated into the SQL text.',
    better: 'Use a placeholder: `pool.query("SELECT id, name FROM users WHERE email = $1", [email])`. Also validate that `email` is a string (Express `req.query` can be an array or object). Scan-reading signal: a template literal or `+` inside the first argument of `query`/`execute`/`raw`. Tagged-template libraries (`sql\\`...\\``) and ORMs parameterise for you.',
  },
  {
    id: 'db-diff-add-column-not-null',
    topic: 'databases', type: 'diff', difficulty: 1,
    title: 'PR: "add plan column to users"',
    prompt: 'CI is green (empty test database) but the deploy fails in production. Why?',
    diff: `--- /dev/null
+++ b/migrations/20261209_add_plan.sql
@@ -0,0 +1,2 @@
+-- add subscription plan
+ALTER TABLE users ADD COLUMN plan text NOT NULL;`,
    choices: [
       'Existing rows would get NULL in a NOT NULL column',
       '`text` columns cannot be declared `NOT NULL`',
       'You cannot alter a table that has foreign keys',
       'The migration needs `CONCURRENTLY` on the `ALTER`',
    ],
    answer: 0,
    explanation: 'On an empty table the statement succeeds, but in production the existing rows have no value for the new column, so Postgres rejects it ("column contains null values"). Tests with empty tables never exercise this.',
    better: 'Add a default: `ADD COLUMN plan text NOT NULL DEFAULT \'free\'`. In Postgres 11+ a constant default is a metadata-only change (instant, no rewrite); a volatile default like `now()`/`random()` still rewrites the table. For non-constant values: add the column nullable, backfill in batches, then `SET NOT NULL` (or add a `CHECK ... NOT VALID` then `VALIDATE` to avoid a long lock). Test migrations against a copy of production-shaped data.',
  },
  {
    id: 'db-diff-index-concurrently',
    topic: 'databases', type: 'diff', difficulty: 2,
    title: 'PR: "speed up order lookups"',
    prompt: 'The `orders` table has 300M rows and takes writes all day. After this migration runs in production, what happens?',
    diff: `--- /dev/null
+++ b/migrations/20261209_orders_user_idx.sql
@@ -0,0 +1,1 @@
+CREATE INDEX idx_orders_user_id ON orders (user_id);`,
    choices: [
      'Inserts and updates on `orders` block until the build ends',
      'Reads on `orders` block but writes continue normally',
      'The index builds in the background without any locks',
      'Postgres refuses to build indexes on tables this large',
    ],
    answer: 0,
    explanation: 'A plain `CREATE INDEX` takes a `SHARE` lock on the table: reads are fine but every `INSERT`/`UPDATE`/`DELETE` waits for the whole build, which can take many minutes on 300M rows. That looks like a full write outage.',
    better: 'Use `CREATE INDEX CONCURRENTLY idx_orders_user_id ON orders (user_id);` which allows writes during the build (slower, two table scans). Caveats: it cannot run inside a transaction block (so your migration tool needs a "no transaction" option), and if it fails it leaves an `INVALID` index you must drop and retry. Scan-reading signal: `CREATE INDEX` without `CONCURRENTLY` on a big table in a migration PR.',
  },
  {
    id: 'db-diff-function-on-column',
    topic: 'databases', type: 'diff', difficulty: 2,
    title: 'PR: "fix daily report timezone bug"',
    prompt: '`orders` has an index on `created_at`. After this change the report goes from 20 ms to 40 s on a large table, with identical results. Why?',
    diff: `--- a/src/reports/daily.sql
+++ b/src/reports/daily.sql
@@ -1,4 +1,4 @@
 SELECT count(*), sum(amount)
 FROM orders
-WHERE created_at >= $1 AND created_at < $1 + interval '1 day';
+WHERE date(created_at) = $1;`,
    choices: [
      'The function on the column prevents using the index',
      '`date()` is slower than comparing timestamps directly',
      '`=` on a date always returns more rows than a range',
      'The `$1` parameter is cast once per matching row',
    ],
    answer: 0,
    explanation: 'The index stores raw `created_at` values. `date(created_at)` must be computed for every row, so the planner cannot seek into the index and falls back to a sequential scan. A function on the indexed column makes the condition **non-sargable**.',
    better: 'Rewrite the predicate so the column stands alone: a half-open range `created_at >= $1 AND created_at < $1 + interval \'1 day\'` (this is also the correct way to handle timestamps). If you truly need the expression, create an expression index (`CREATE INDEX ON orders (date(created_at))`). Same trap: `lower(email) = ...` (index `lower(email)` or use `citext`), `col + 1 = 5`, and implicit casts like comparing a text column to a number in MySQL.',
  },
  {
    id: 'db-diff-cascade-fk',
    topic: 'databases', type: 'diff', difficulty: 2,
    title: 'PR: "clean up orphaned invoices"',
    prompt: 'The PR description says "avoids foreign key errors when deleting a customer". What does it risk?',
    diff: `--- a/migrations/20261209_invoice_fk.sql
+++ b/migrations/20261209_invoice_fk.sql
@@ -1,5 +1,5 @@
 ALTER TABLE invoices
   DROP CONSTRAINT invoices_customer_id_fkey,
   ADD CONSTRAINT invoices_customer_id_fkey
     FOREIGN KEY (customer_id) REFERENCES customers (id)
-    ON DELETE RESTRICT;
+    ON DELETE CASCADE;`,
    choices: [
      'Deleting a customer silently deletes their invoices too',
      'Invoices of a deleted customer get a NULL customer id',
      'The foreign key stops being enforced on inserts',
      'Deleting a customer now takes an exclusive table lock',
    ],
    answer: 0,
    explanation: '`ON DELETE CASCADE` deletes all child rows when the parent is deleted. With invoices (financial records you must retain) a single mistaken `DELETE FROM customers` or an account-deletion job wipes accounting history. `RESTRICT` was a deliberate guard.',
    better: 'Choose the action per relationship: `CASCADE` for true ownership with no independent value (session tokens, cart items), `RESTRICT`/`NO ACTION` for records you must keep, `SET NULL` when the child can outlive the parent. A foreign key error on delete is the database telling you a business decision is missing: soft-delete or anonymise the customer instead. Remember that the referencing column should be indexed for fast cascades.',
  },
  {
    id: 'db-diff-tx-with-http-call',
    topic: 'databases', type: 'diff', difficulty: 3,
    title: 'PR: "charge the card when order is created"',
    prompt: 'Staging looks fine. In production at peak, requests start timing out with "timeout acquiring connection" and the payment provider has a slow afternoon. What does this PR cause?',
    diff: `--- a/src/orders/create.ts
+++ b/src/orders/create.ts
@@ -4,7 +4,10 @@ export async function createOrder(input: OrderInput) {
   return db.transaction(async (tx) => {
     const order = await tx.insert(orders).values(input).returning();
     await tx.update(stock).set({ qty: sql\`qty - 1\` }).where(eq(stock.sku, input.sku));
+    const charge = await payments.charge(input.cardToken, order.total);
+    await tx.update(orders).set({ chargeId: charge.id }).where(eq(orders.id, order.id));
     return order;
   });
 }`,
    choices: [
      'A network call inside the transaction holds a connection and row locks',
      'The second `update` runs outside the transaction',
      '`returning()` fetches a stale copy of the inserted order',
      'The transaction is committed before the charge finishes',
    ],
    answer: 0,
    explanation: 'The transaction (one pooled connection, plus the row lock on the `stock` row) stays open for as long as the payment API takes. When it slows to seconds, connections are held waiting, the pool is exhausted, other requests queue behind them, and orders for the same sku serialise on the stock row lock.',
    better: 'Keep transactions to database work only. Pattern: commit the order as `pending`, call the payment provider **outside** the transaction (with an idempotency key), then update the order in a second short transaction (or use a webhook plus an outbox table). Scan-reading signal: `await` on anything other than the `tx` object inside a transaction callback.',
  },
  {
    id: 'db-diff-pool-leak',
    topic: 'databases', type: 'diff', difficulty: 3,
    title: 'PR: "add retry-safe balance check"',
    prompt: 'Weeks after deploy the service freezes: all requests hang, and `pg_stat_activity` shows connections "idle in transaction". Which line of the diff is to blame?',
    diff: `--- a/src/wallet.ts
+++ b/src/wallet.ts
@@ -1,12 +1,16 @@
 export async function debit(userId: string, amount: number) {
   const client = await pool.connect();
   await client.query('BEGIN');
   const { rows } = await client.query(
     'SELECT balance FROM wallets WHERE user_id = $1 FOR UPDATE', [userId]);
+  if (rows[0].balance < amount) {
+    throw new Error('insufficient funds');
+  }
   await client.query(
     'UPDATE wallets SET balance = balance - $1 WHERE user_id = $2', [amount, userId]);
   await client.query('COMMIT');
   client.release();
 }`,
    choices: [
      'The new `throw` skips `ROLLBACK` and `release()`',
      'The `FOR UPDATE` should be removed from the select',
      'The comparison should happen inside the `UPDATE`',
      '`BEGIN` must be sent on a separate connection',
    ],
    answer: 0,
    explanation: 'On insufficient funds the function throws while the transaction is still open and the client is never returned. That connection stays checked out, idle in transaction, **still holding the row lock**. After pool-size such errors every request hangs waiting for a connection.',
    better: 'Always release in `finally`: `try { ... COMMIT } catch (e) { await client.query(\'ROLLBACK\'); throw e } finally { client.release() }`, or use a helper (`withTransaction(fn)`) so nobody writes this by hand. Even better here, a single atomic statement: `UPDATE wallets SET balance = balance - $1 WHERE user_id = $2 AND balance >= $1` and check the row count. Also set `idle_in_transaction_session_timeout` as a safety net.',
  },

  // ───────────────────────── Explain ─────────────────────────
  {
    id: 'db-explain-isolation-anomalies',
    topic: 'databases', type: 'explain', difficulty: 3,
    title: 'Isolation levels and the anomalies they allow',
    prompt: 'Name the main read anomalies (dirty read, non-repeatable read, phantom) and the write anomalies (lost update, write skew). Which isolation level do you pick for a typical web app, and when do you go stronger?',
    keyPoints: [
      'Dirty read: seeing another transaction\'s uncommitted data (prevented from `READ COMMITTED` up; Postgres never allows it)',
      'Non-repeatable read: the same row read twice returns different values; phantom: the same query returns a different set of rows',
      'Lost update: two read-modify-write cycles overwrite each other; write skew: two transactions write different rows based on a stale premise',
      'Default `READ COMMITTED` suits most CRUD; `REPEATABLE READ` gives a stable snapshot; `SERIALIZABLE` guards invariants across rows',
      'Cheaper fixes first: atomic `UPDATE ... SET x = x + 1`, `SELECT ... FOR UPDATE`, version column, or a constraint',
      'Stronger levels can abort transactions, so callers must retry on serialization failure (`40001`)',
    ],
    modelAnswer: 'Dirty read means seeing uncommitted data; Postgres never allows it. A non-repeatable read is reading the same row twice and getting different committed values; a phantom is a repeated query returning new or missing rows. On the write side, a lost update is two read-modify-write cycles where the later write overwrites the first, and write skew is two transactions reading the same snapshot and writing different rows so that an invariant (at least one doctor on call) breaks. Most apps run on READ COMMITTED, which prevents dirty reads only. I fix specific races with narrow tools: an atomic UPDATE, SELECT FOR UPDATE on the rows I decide from, an optimistic version column, or a unique/check constraint. I move to REPEATABLE READ for consistent multi-query reads and SERIALIZABLE when correctness depends on reasoning over a set of rows, accepting that I must retry aborted transactions.',
    better: 'Do not memorise the SQL-standard table; learn what your database does (Postgres: `READ UNCOMMITTED` behaves as `READ COMMITTED`, `REPEATABLE READ` is snapshot isolation and also prevents phantoms; MySQL InnoDB defaults to `REPEATABLE READ` with gap locks). Reading tip: whenever code does "SELECT, if, then UPDATE" in a transaction, ask which anomaly it is exposed to.',
  },
  {
    id: 'db-explain-offset-vs-keyset',
    topic: 'databases', type: 'explain', difficulty: 2,
    title: 'OFFSET pagination vs keyset pagination',
    prompt: 'A feed endpoint uses `ORDER BY created_at DESC LIMIT 20 OFFSET $n`. It gets slow on deep pages and shows duplicate items when new posts arrive. Explain why and what you would use instead.',
    keyPoints: [
      '`OFFSET n` still reads and discards the first n rows, so cost grows linearly with page depth',
      'New or deleted rows shift the offsets, so items repeat or get skipped between page requests',
      'Keyset (cursor) pagination: `WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20`',
      'It needs a deterministic order: a unique tiebreaker column such as `id` is required',
      'An index on `(created_at, id)` makes every page a cheap index range scan',
      'Trade-off: no random jump to page 37; fine for infinite scroll, next/prev, and APIs',
    ],
    modelAnswer: 'With OFFSET the database must produce and throw away all the skipped rows, so page 5000 costs as much as scanning 100,000 rows and gets worse as data grows. Because the offset is a position, inserts at the top between requests push items down so the next page repeats one. Keyset pagination remembers where the last page ended: the client sends the last (created_at, id) it saw, and the query uses WHERE (created_at, id) < (that pair) with the same ORDER BY and LIMIT. With an index on (created_at, id) each page is an index seek plus 20 rows, constant cost at any depth, and stable under inserts. id acts as the tiebreaker so rows with equal timestamps are not skipped. The trade-off is you cannot jump to an arbitrary page number, which is fine for feeds; the cursor is usually an opaque base64 token.',
    better: 'Return the cursor from the last row (`nextCursor`) and fetch `LIMIT 21` to know if there is another page without a separate count. `COUNT(*)` for "total pages" is itself a full scan on big tables; show "next" instead or an approximate count. Reading tip: `OFFSET` in an API endpoint on a growing table is a smell.',
  },
  {
    id: 'db-explain-expand-contract',
    topic: 'databases', type: 'explain', difficulty: 3,
    title: 'Renaming a column without downtime',
    prompt: 'You must rename `users.fullname` to `users.display_name` on a live system with several app instances deployed in a rolling fashion. Why is a single `ALTER TABLE ... RENAME COLUMN` risky, and how do you do it safely?',
    keyPoints: [
      'During a rolling deploy, old and new app versions run at the same time against one schema',
      'A direct rename instantly breaks whichever version still uses the old name (errors, failed requests)',
      'Expand: add the new column (nullable), deploy code that writes both and reads the new one with a fallback',
      'Migrate: backfill old rows in small batches, verify counts match',
      'Contract: deploy code that only uses the new column, then drop the old one in a later release',
      'Every step is backwards compatible and independently reversible; the same pattern works for splitting tables or changing types',
    ],
    modelAnswer: 'The schema is shared by every running version of the app. During a rolling deploy (and during rollbacks) old code still queries fullname, so renaming it in one step makes those instances fail the moment the migration runs. The safe approach is expand/contract. Expand: add display_name as nullable and release code that writes to both columns and reads display_name falling back to fullname. Migrate: backfill existing rows in batches and check no row is missing. Switch: release code that uses only display_name. Contract: once nothing reads fullname (and a rollback to the old version is no longer needed), drop it in a later migration. Each step works with both the previous and the next version of the code, so you can stop or roll back at any point, at the cost of several deploys instead of one.',
    better: 'Dropping and renaming are the dangerous operations; adding is almost always safe. Review habit for migration PRs: "if the previous app version runs against this schema, does it still work?" Tools like `pgroll` or `gh-ost` automate parts of this. Some ORMs cache column lists, so an old process can fail even after a "compatible" change until it restarts.',
  },
  {
    id: 'db-explain-read-after-write',
    topic: 'databases', type: 'explain', difficulty: 2,
    title: 'Replicas and read-after-write',
    prompt: 'After adding a read replica, users complain: "I saved my profile, reloaded, and my old name is back for a few seconds." Explain what is happening and give two ways to fix it.',
    keyPoints: [
      'Replication is asynchronous: the primary commits first, replicas apply the change a bit later (replication lag)',
      'The read after the write was routed to a replica that had not caught up yet',
      'Fix: route a user\'s reads to the primary for a short window after they write (or for pages that must be fresh)',
      'Fix: sticky sessions or LSN/timestamp tracking, so a replica is used only once it has caught up to the user\'s last write',
      'Replicas scale reads and give failover, not write capacity; use them for reports and tolerant reads',
      'Synchronous replication removes the lag at the cost of write latency and availability',
    ],
    modelAnswer: 'Most replicas are asynchronous: the primary acknowledges the write and ships the log to replicas afterwards, so for milliseconds to seconds a replica serves old data. The profile save went to the primary, but the reload was load-balanced to a replica that had not applied it yet, which looks like the write was lost. Fixes: read-your-writes routing, where for a few seconds after a user writes (cookie or session flag) their reads go to the primary; or track the write position (Postgres LSN) and only read from a replica that has reached it. Also keep critical reads such as checkout or permission checks on the primary and send dashboards and search to replicas. Synchronous replication would remove the lag but slows every write and makes a replica outage affect writes. Replicas add read capacity, not write capacity.',
    better: 'Make routing explicit in code (`db.primary` vs `db.replica`) rather than hiding it in a proxy, so reviewers can see which reads tolerate staleness. Alert on replication lag. Before adding a replica, check whether an index or cache would solve the read load more cheaply.',
  },
  {
    id: 'db-explain-uuid-vs-bigint',
    topic: 'databases', type: 'explain', difficulty: 2,
    title: 'UUID vs auto-increment bigint keys',
    prompt: 'A teammate wants to switch every primary key from `bigint generated always as identity` to random UUIDs "for security and scalability". Explain the trade-offs and when you would pick each.',
    keyPoints: [
      'bigint: 8 bytes, sequential, compact indexes, good insert locality, human-friendly, but guessable and needs one writer (sequence) to allocate ids',
      'UUID: 16 bytes, can be generated anywhere (client, many services) without coordination, hard to guess, safe to merge data from different systems',
      'Random UUIDv4 inserts land all over the B-tree: page splits, poorer cache hit rate, bigger indexes (also every foreign key copy is 16 bytes)',
      'Time-ordered UUIDv7 (or ULID) keeps most of the uniqueness benefits with near-sequential insert locality',
      'Unguessable ids are not authorisation: you still must check ownership; guessable ids are only a problem if you skip that check',
      'A common choice is bigint internally and a separate public UUID/slug column for URLs',
    ],
    modelAnswer: 'A bigint identity is small and sequential: indexes stay compact and new rows append to the right edge of the B-tree, which is cache friendly. Its downsides are that ids are guessable (leaking counts and enabling enumeration if authorisation is weak) and it assumes a single allocator, which is awkward with sharding or offline clients. A UUID is 16 bytes, can be generated anywhere without coordination, and is not enumerable. Random v4 UUIDs, however, insert at random positions in the index, causing page splits, bloat and cache misses on large tables; every foreign key and secondary index repeats the larger key. UUIDv7 puts a timestamp first, restoring locality. Security should not rest on id secrecy; always check ownership. My default: bigint for internal tables and joins, plus a public UUID or slug where ids appear in URLs, and UUIDv7 if ids must be generated by clients or multiple services.',
    better: 'Do not decide from folklore: benchmark inserts at your expected size. In Postgres 18, `uuidv7()` is built in; before that use an extension or generate in app code. Reading tip: a UUID primary key with `gen_random_uuid()` default on a very write-heavy table is worth a second look in review.',
  },
];
