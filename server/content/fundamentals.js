// Databases, networking, operating systems.
// SQL questions run against this schema in a fresh in-memory SQLite DB.
export const SQL_SEED = `
CREATE TABLE users  (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL);
CREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
                     amount INTEGER NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL);
INSERT INTO users VALUES
  (1,'Asha','asha@x.dev'),(2,'Ben','ben@x.dev'),(3,'Chen','chen@x.dev'),
  (4,'Diya','diya@x.dev'),(5,'Eli','eli@x.dev');
INSERT INTO orders VALUES
  (1,1,120,'paid','2026-01-03'),(2,1, 80,'paid','2026-01-09'),(3,2,210,'paid','2026-01-04'),
  (4,3, 50,'refunded','2026-01-05'),(5,3, 75,'paid','2026-02-01'),(6,3,300,'paid','2026-02-11'),
  (7,1, 40,'pending','2026-02-12');
`;

export const SCHEMA_NOTE = 'Schema: `users(id, name, email)` and `orders(id, user_id, amount, status, created_at)`. status ∈ paid | pending | refunded.';

export default [
  // ───────────────────────── Databases ─────────────────────────
  {
    id: 'db-left-join-null',
    topic: 'databases', type: 'sql', difficulty: 1,
    title: 'Users who never ordered',
    prompt: `${SCHEMA_NOTE}\n\nReturn the \`name\` of every user who has **no orders at all**.`,
    starter: 'SELECT u.name\nFROM users u\n',
    reference: 'SELECT u.name FROM users u LEFT JOIN orders o ON o.user_id = u.id WHERE o.id IS NULL',
    ordered: false,
    explanation: 'A `LEFT JOIN` keeps every user; users without a matching order get `NULL` in all order columns, so `WHERE o.id IS NULL` keeps exactly those. Equivalent: `WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id)`.',
    better: '`NOT EXISTS` is often the clearest and the planner handles it well (anti-join). Avoid `NOT IN (SELECT user_id ...)`: if the subquery returns any `NULL`, `NOT IN` returns no rows at all, a nasty surprise.',
  },
  {
    id: 'db-group-by-revenue',
    topic: 'databases', type: 'sql', difficulty: 2,
    title: 'Revenue per user (kill the N+1)',
    prompt: `${SCHEMA_NOTE}\n\nThe current code loads all users, then runs one query per user to sum their orders. Replace it with **one query**: return \`name\` and \`total\` (sum of **paid** order amounts) for users with at least one paid order, highest total first.`,
    starter: 'SELECT u.name, SUM(o.amount) AS total\nFROM users u\n',
    reference: "SELECT u.name, SUM(o.amount) AS total FROM users u JOIN orders o ON o.user_id = u.id WHERE o.status = 'paid' GROUP BY u.id, u.name ORDER BY total DESC",
    ordered: true,
    explanation: 'JOIN brings users and orders together, `WHERE` filters rows **before** grouping, `GROUP BY` collapses to one row per user, and `ORDER BY total DESC` sorts the aggregated result. One round-trip instead of N+1.',
    better: 'Know `WHERE` vs `HAVING`: `WHERE` filters rows before aggregation, `HAVING` filters groups after (e.g. `HAVING SUM(o.amount) > 100`). Group by the **primary key** (`u.id`), not just name: two users can share a name.',
  },
  {
    id: 'db-top-per-group',
    topic: 'databases', type: 'sql', difficulty: 3,
    title: 'Biggest order per user',
    prompt: `${SCHEMA_NOTE}\n\nFor each user that has orders, return \`user_id\`, \`order_id\` and \`amount\` of their **single largest order** (any status). Order by \`user_id\`.`,
    starter: 'SELECT user_id, id AS order_id, amount\nFROM ...\n',
    reference: `SELECT user_id, order_id, amount FROM (
  SELECT user_id, id AS order_id, amount,
         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY amount DESC) AS rn
  FROM orders
) WHERE rn = 1 ORDER BY user_id`,
    ordered: true,
    explanation: 'The window function numbers each user\'s orders by amount without collapsing rows (unlike GROUP BY); keeping `rn = 1` gives the top row per group, with all its columns intact.',
    better: '"Top-N per group" is the #1 use of window functions: `ROW_NUMBER` (exactly one), `RANK` (ties share a rank), `DENSE_RANK`. Postgres also has `DISTINCT ON (user_id) ... ORDER BY user_id, amount DESC`. An index on `(user_id, amount DESC)` makes this fast.',
  },
  {
    id: 'db-n-plus-one-diff',
    topic: 'databases', type: 'diff', difficulty: 2,
    title: 'PR: "show author names on feed"',
    prompt: 'The feed shows 50 posts. In production this endpoint went from 40ms to 900ms after this PR. Why?',
    diff: `--- a/server/feed.ts
+++ b/server/feed.ts
@@ -3,6 +3,9 @@ export async function getFeed() {
   const posts = await db.post.findMany({ take: 50, orderBy: { createdAt: 'desc' } });
+  for (const post of posts) {
+    post.author = await db.user.findUnique({ where: { id: post.authorId } });
+  }
   return posts;
 }`,
    choices: [
      '`findUnique` doesn\'t use an index',
      'N+1: one query per post, run sequentially',
      '`orderBy` on createdAt is slow',
      'Mutating `post` is slow in V8',
    ],
    answer: 1,
    explanation: 'Each `await` inside the loop waits for a DB round-trip (say 15ms) before starting the next: 50 × 15ms ≈ 750ms. The query itself is cheap; the **latency multiplication** kills you.',
    better: 'Let the DB join: `findMany({ ..., include: { author: true } })` (Prisma) or a single `SELECT ... JOIN users`. Or batch: collect `authorId`s and fetch with `WHERE id IN (...)` (that\'s what **DataLoader** does in GraphQL). Scan-reading signal: **`await` inside a loop over DB rows.**',
  },
  {
    id: 'db-composite-index',
    topic: 'databases', type: 'mcq', difficulty: 2,
    title: 'Which index?',
    prompt: 'This query is slow on a 50M-row table:\n```\nSELECT * FROM orders\nWHERE status = $1 AND created_at > $2\nORDER BY created_at\nLIMIT 50;\n```\nWhich index helps most?',
    choices: [
      'Two separate indexes: one on `status`, one on `created_at`',
      'A composite index on `(status, created_at)`',
      'A composite index on `(created_at, status)`',
      'An index on `id`',
    ],
    answer: 1,
    explanation: 'With `(status, created_at)` the DB jumps to the `status = $1` section, and inside it the entries are **already sorted by created_at**, so it can range-scan from `$2` and stop after 50 rows, without a sort step. Rule: equality columns first, then the range/sort column.',
    better: 'Learn to read `EXPLAIN ANALYZE`: look for `Seq Scan` on big tables, `Sort` nodes, and estimated vs actual rows. If you only need some columns, a covering index (`INCLUDE (amount)` in Postgres) can avoid touching the table at all.',
  },
  {
    id: 'db-lost-update',
    topic: 'databases', type: 'mcq', difficulty: 3,
    title: 'Two withdrawals, one balance',
    prompt: 'Balance is 100. Two requests run concurrently: each does `SELECT balance` → checks `balance >= 80` → `UPDATE accounts SET balance = <read value - 80>`. Both succeed and the final balance is 20. What\'s the most robust fix?',
    choices: [
      'Add a `setTimeout` between the read and the write',
      'One atomic `UPDATE ... WHERE balance >= 80`',
      'Cache the balance in Redis',
      'Wrap it in a transaction at the default isolation level without changing the queries',
    ],
    answer: 1,
    explanation: 'This is a **lost update / race condition**: both read 100 before either writes. A single conditional `UPDATE` makes check-and-write atomic: the DB row lock serializes them, and the second update matches 0 rows. A plain transaction at READ COMMITTED doesn\'t prevent this read-modify-write race.',
    better: 'Options by situation: atomic conditional updates (simplest); `SELECT ... FOR UPDATE` (pessimistic lock); optimistic locking with a `version` column (`WHERE version = $v`); or SERIALIZABLE isolation with retry on serialization failure. Add a `CHECK (balance >= 0)` constraint as a safety net.',
  },
  {
    id: 'db-choose-store',
    topic: 'databases', type: 'explain', difficulty: 2,
    title: 'Postgres vs MongoDB vs Redis',
    prompt: 'For each, give a use case where it\'s the right choice and one where it\'s the wrong one: **PostgreSQL**, **MongoDB**, **Redis**.',
    keyPoints: [
      'Postgres: relational data with joins, transactions/ACID, constraints (users, orders, payments): the safe default',
      'Postgres also handles JSONB, full-text search, so it often covers "document" needs too',
      'MongoDB: flexible/varied document shapes read as a whole (catalogs, content, event payloads); weaker fit for many cross-document relations/joins',
      'Redis: in-memory key-value for caching, sessions, rate limiting, queues, pub/sub, leaderboards',
      'Redis is wrong as the primary source of truth for important data (memory-bound, persistence trade-offs)',
    ],
    modelAnswer: 'PostgreSQL is the default for application data with relationships and integrity needs: users, orders, payments, where you want transactions, foreign keys, and joins. With JSONB it also covers semi-structured data. It\'s a poor fit for ultra-high write telemetry at massive scale without extra tooling. MongoDB fits documents that are read and written as a unit with varying shapes: product catalogs with different attributes, CMS content. It\'s a weaker choice when your data is highly relational and you need multi-entity joins and constraints everywhere. Redis is an in-memory data-structure store: caching query results, sessions, rate limiters (INCR + EXPIRE), job queues, pub/sub, sorted-set leaderboards. It\'s wrong as the only home for data you can\'t lose or that doesn\'t fit in RAM.',
    better: 'Practical default for most products: **Postgres as source of truth + Redis for cache/ephemeral state**. Reach for something else when you can name the specific limitation you\'re hitting.',
  },

  // ───────────────────────── Networking ─────────────────────────
  {
    id: 'net-url-sequence',
    topic: 'networking', type: 'mcq', difficulty: 1,
    title: 'What happens when you open https://app.example.com',
    prompt: 'Pick the correct order of the first network steps for a fresh visit (no caches, HTTP/1.1 or HTTP/2).',
    choices: [
      'TCP handshake → DNS lookup → HTTP request → TLS handshake',
      'DNS → TCP handshake → TLS handshake → HTTP request',
      'TLS handshake → DNS lookup → TCP handshake → HTTP request',
      'DNS lookup → HTTP request → TCP handshake → TLS handshake',
    ],
    answer: 1,
    explanation: 'You need an IP before you can connect (DNS), a connection before you can encrypt (TCP SYN/SYN-ACK/ACK), and an encrypted channel before sending the HTTPS request (TLS: ClientHello, certificate, key exchange). Each step costs round-trips, which is why latency dominates page load.',
    better: 'Optimizations map to steps: `<link rel="dns-prefetch">`/`preconnect` (DNS/TCP/TLS early), TLS 1.3 (1-RTT, 0-RTT resumption), HTTP/2 connection reuse, CDNs (shorter round-trips), HTTP/3/QUIC (merges transport + TLS handshake).',
  },
  {
    id: 'net-cors',
    topic: 'networking', type: 'mcq', difficulty: 2,
    title: 'curl works, browser fails',
    prompt: 'Your frontend at `https://app.dev` calls `https://api.dev/data` with `Content-Type: application/json`. The browser console shows a CORS error, but the same request with `curl` works. Where does the fix go?',
    choices: [
      'In the frontend: add `mode: "no-cors"` to fetch',
      'On the API server, via `Access-Control-Allow-*` headers',
      'In DNS: put both on the same IP',
      'Disable HTTPS',
    ],
    answer: 1,
    explanation: 'CORS is enforced by the **browser** to protect users; curl doesn\'t care. A JSON content type makes it a "non-simple" request, so the browser first sends a **preflight** `OPTIONS` asking permission. The server grants it via `Access-Control-Allow-*` headers. `no-cors` just gives you an unreadable opaque response.',
    better: 'In Express: `app.use(cors({ origin: ["https://app.dev"], credentials: true }))`. Never reflect any origin with `credentials: true`. Alternative: put the API behind the same origin (Next.js rewrites / reverse proxy) and CORS disappears.',
  },
  {
    id: 'net-cidr',
    topic: 'networking', type: 'code', difficulty: 3, lang: 'ts',
    title: 'Is this IP in the subnet?',
    prompt: 'Implement `isInSubnet(ip: string, cidr: string): boolean` for IPv4. E.g. `isInSubnet("192.168.1.42", "192.168.1.0/24") === true`. Handle `/0` and `/32`. (Used in allow-lists, rate limiting, VPC rules.)',
    starter: `function isInSubnet(ip: string, cidr: string): boolean {
  // your code
}`,
    tests: [
      { label: '/24 inside', expr: `isInSubnet('192.168.1.42', '192.168.1.0/24')`, expected: true },
      { label: '/24 outside', expr: `isInSubnet('192.168.2.1', '192.168.1.0/24')`, expected: false },
      { label: '/8', expr: `isInSubnet('10.200.3.4', '10.0.0.0/8')`, expected: true },
      { label: '/0 matches everything', expr: `isInSubnet('8.8.8.8', '0.0.0.0/0')`, expected: true },
      { label: '/32 exact match', expr: `[isInSubnet('1.2.3.4', '1.2.3.4/32'), isInSubnet('1.2.3.5', '1.2.3.4/32')]`, expected: [true, false] },
      { label: 'high bit addresses', expr: `isInSubnet('255.255.255.1', '255.255.255.0/24')`, expected: true },
    ],
    solution: `function toInt(ip: string): number {
  return ip.split('.').reduce((acc, octet) => ((acc << 8) | Number(octet)) >>> 0, 0);
}

function isInSubnet(ip: string, cidr: string): boolean {
  const [base, bitsStr] = cidr.split('/');
  const bits = Number(bitsStr);
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return ((toInt(ip) & mask) >>> 0) === ((toInt(base) & mask) >>> 0);
}`,
    explanation: 'An IPv4 address is a 32-bit number. The prefix length makes a mask of `bits` leading 1s; two addresses are in the same subnet when their masked values are equal. JS bitwise ops work on **signed** 32-bit ints, so `>>> 0` converts back to unsigned; and `x << 32` is a no-op in JS (shift counts are mod 32), hence the `/0` special case.',
    better: 'In production use `net.BlockList` (Node built-in: `blockList.addSubnet("10.0.0.0", 8)`) or `ipaddr.js`; they handle IPv6 too. And remember behind a proxy `req.ip` is the proxy unless you configure `trust proxy`.',
  },
  {
    id: 'net-tcp-udp',
    topic: 'networking', type: 'mcq', difficulty: 1,
    title: 'Transport for a video call',
    prompt: 'Why do real-time video/voice calls (WebRTC) send media over **UDP** rather than TCP?',
    choices: [
      'UDP is encrypted and TCP isn\'t',
      'A late frame is useless; TCP would stall to retransmit it',
      'UDP packets can carry larger payloads than TCP',
      'Browsers don\'t support TCP',
    ],
    answer: 1,
    explanation: 'TCP guarantees reliable, ordered delivery, great for files and APIs, but loss causes **head-of-line blocking** and latency spikes. UDP just sends datagrams; the app decides what to do about loss (conceal it, lower bitrate).',
    better: 'Rule: correctness of every byte matters → TCP (HTTP, DB connections, WebSockets). Freshness matters more than completeness → UDP-based protocols (WebRTC, games, DNS queries, QUIC which rebuilds reliability per-stream on top of UDP).',
  },
  {
    id: 'net-http3',
    topic: 'networking', type: 'mcq', difficulty: 3,
    title: 'What HTTP/3 fixes',
    prompt: 'HTTP/2 already multiplexes many requests over one connection. What does HTTP/3 (QUIC) fix that HTTP/2 can\'t?',
    choices: [
      'Header compression',
      'TCP-level head-of-line blocking across streams',
      'It adds encryption for the first time',
      'It removes the need for DNS',
    ],
    answer: 1,
    explanation: 'HTTP/2 fixed HTTP-level head-of-line blocking (HTTP/1.1 processes one response at a time per connection), but all its streams share one TCP byte stream, so a lost packet blocks every stream until retransmitted. QUIC gives each stream independent delivery.',
    better: 'Practical takeaways: with HTTP/2+, stop domain sharding and bundling everything into one file for "fewer requests"; enable HTTP/3 on your CDN. Most of the benefit shows up on lossy mobile networks.',
  },
  {
    id: 'net-401-403',
    topic: 'networking', type: 'mcq', difficulty: 1,
    title: '401 or 403?',
    prompt: 'A logged-in regular user calls `DELETE /admin/users/42`. Which status code is correct?',
    choices: ['401 Unauthorized', '403 Forbidden', '404 Not Found', '400 Bad Request'],
    answer: 1,
    explanation: '**401** means "I don\'t know who you are": missing/invalid credentials, so log in. **403** means "I know who you are, and you\'re not allowed." This user is authenticated but lacks permission.',
    better: 'Sometimes returning **404** instead of 403 is deliberate, to avoid revealing that a resource exists (e.g. other users\' private documents). Other codes worth knowing cold: 409 conflict, 422 validation, 429 rate-limited (with `Retry-After`), 502/503/504 upstream problems.',
  },

  // ───────────────────────── Operating systems ─────────────────────────
  {
    id: 'os-process-thread',
    topic: 'os', type: 'mcq', difficulty: 1,
    title: 'Processes vs threads',
    prompt: 'Which statement is correct?',
    choices: [
      'Threads of the same process have separate memory; processes share memory',
      'Threads share an address space; processes are isolated',
      'A process can only have one thread',
      'Threads are always faster than processes for any workload',
    ],
    answer: 1,
    explanation: 'Shared memory makes threads cheap to create and to communicate, but introduces data races. Separate processes are isolated: a crash in one doesn\'t corrupt another, but communication costs more (pipes, sockets, shared memory segments).',
    better: 'Node mapping: `cluster` / `child_process` = **processes** (isolated, message passing); `worker_threads` = **threads**, each with its own V8 isolate, communicating by messages or explicitly via `SharedArrayBuffer` + `Atomics`. Chrome uses a process per site for isolation.',
  },
  {
    id: 'os-emfile',
    topic: 'os', type: 'mcq', difficulty: 2,
    title: 'EMFILE: too many open files',
    prompt: 'Your Node service starts throwing `EMFILE: too many open files` after a few hours under load. Most likely root cause?',
    choices: [
      'The disk is full, so no new files can be made',
      'Leaking file descriptors until `ulimit -n` is hit',
      'The process ran out of RAM for file buffers',
      'Too many threads are competing for the CPU',
    ],
    answer: 1,
    explanation: 'Every open file, socket, and pipe consumes a file descriptor, and each process has a limit. Slowly growing FD count under steady load means something isn\'t being closed: un-destroyed streams, HTTP clients without keep-alive pooling, connections not released back to a pool.',
    better: 'Diagnose: `ls /proc/<pid>/fd | wc -l` over time, `lsof -p <pid>` to see what they are. Fix the leak (`try/finally` to close, `pipeline()` for streams, a shared connection pool), and raise `ulimit -n` only if the steady-state need is genuinely high.',
  },
  {
    id: 'os-deadlock',
    topic: 'os', type: 'mcq', difficulty: 2,
    title: 'Two transfers freeze',
    prompt: 'Transfer A→B locks row A then row B. Simultaneously, transfer B→A locks row B then row A. Both hang (the DB eventually kills one with a deadlock error). Standard prevention?',
    choices: [
      'Increase the lock timeout so waits succeed',
      'Acquire locks in one consistent global order',
      'Use more threads so one is always free',
      'Disable transactions around the transfer',
    ],
    answer: 1,
    explanation: 'Deadlock needs a **cycle**: each holds one lock while waiting for the other. If every transaction locks in the same order, nobody can hold the "later" lock while waiting for an "earlier" one, so no cycle is possible.',
    better: 'The four Coffman conditions: mutual exclusion, hold-and-wait, no preemption, circular wait; break any one and deadlock is impossible. Lock ordering breaks circular wait. Also keep transactions short and **retry** on deadlock errors (Postgres `40P01`); occasional deadlocks are normal under contention.',
  },
  {
    id: 'os-concurrency-parallelism',
    topic: 'os', type: 'explain', difficulty: 2,
    title: 'Concurrency vs parallelism (and Node)',
    prompt: 'Explain the difference between concurrency and parallelism, and where Node.js gets each.',
    keyPoints: [
      'Concurrency: structuring work so multiple tasks make progress by interleaving (can happen on one core)',
      'Parallelism: tasks literally executing at the same time on multiple cores',
      'Node runs JS on a single thread with an event loop: highly concurrent for I/O, but JS itself is not parallel',
      'libuv offloads some work (fs, dns.lookup, crypto, zlib) to a thread pool and uses OS async I/O (epoll/kqueue) for sockets',
      'For parallel JS execution: worker_threads, child processes, or cluster / multiple instances',
    ],
    modelAnswer: 'Concurrency is about dealing with many things at once: tasks overlap in time by interleaving, even on a single core. Parallelism is doing many things at once: multiple cores executing simultaneously. Node gives you concurrency through the event loop: one thread runs your JavaScript, and while one request waits on the database, others are processed, because network I/O is handled by the OS (epoll/kqueue/IOCP) and some blocking operations (file system, dns.lookup, crypto, zlib) run on libuv\'s thread pool (default 4 threads). Your JavaScript itself never runs in parallel on the main thread, so CPU-heavy code blocks everyone. For parallelism you use worker_threads for CPU work, or cluster/multiple processes behind a load balancer to use all cores.',
    better: 'Quick check when reading backend code: "Is this handler waiting (I/O, fine) or computing (CPU, blocks the loop)?" `UV_THREADPOOL_SIZE` can matter if you do heavy `fs`/`crypto` work concurrently.',
  },
];
