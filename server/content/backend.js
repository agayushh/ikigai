// Node.js, Express, Next.js, realtime, RPC, HTML, Claude API.
export default [
  // ───────────────────────── Node.js ─────────────────────────
  {
    id: 'node-cpu-blocking',
    topic: 'node', type: 'mcq', difficulty: 2,
    title: 'One request freezes everyone',
    prompt: 'An Express endpoint computes a bcrypt-like hash in a synchronous JS loop that takes ~800ms. While it runs, **all other requests** (even `/health`) stall. Best fix?',
    choices: [
      'Make the handler `async`',
      'Wrap the loop in `setTimeout(..., 0)`',
      'Move the CPU work to a worker thread',
      'Increase `server.maxConnections`',
    ],
    answer: 2,
    explanation: 'Node runs your JavaScript on **one thread**. A CPU-bound loop blocks the event loop, so no other callback (incoming requests, timers, I/O completions) can run. Marking it `async` doesn\'t change where it executes; `setTimeout` only delays the blocking.',
    better: 'Rules: I/O-bound → async/await is enough. CPU-bound → worker threads, a separate service, or native async APIs (e.g. `crypto.scrypt` with a callback runs in libuv\'s thread pool). Use `cluster`/multiple processes to use all cores for throughput. Monitor with `perf_hooks.monitorEventLoopDelay()`.',
  },
  {
    id: 'node-nexttick-order',
    topic: 'node', type: 'output', difficulty: 3,
    title: 'nextTick, promises, setImmediate',
    prompt: 'This runs as a **CommonJS** file (`node script.cjs`). What is printed? (space-separated)',
    lang: 'js',
    code: `setImmediate(() => console.log('immediate'));
process.nextTick(() => console.log('nextTick'));
Promise.resolve().then(() => console.log('promise'));
console.log('sync');`,
    answer: 'sync nextTick promise immediate',
    explanation: 'After synchronous code, Node drains the **nextTick queue** first, then the **promise microtask queue**, and only then moves to the event loop phases; `setImmediate` runs in the "check" phase.',
    better: 'Gotcha: in an **ES module** the top-level code already runs inside a microtask, so you get `sync promise nextTick immediate`. Don\'t write code that depends on this ordering. Prefer `queueMicrotask` (standard) over `process.nextTick`, and `setImmediate` to yield to I/O.',
  },
  {
    id: 'node-streams-big-file',
    topic: 'node', type: 'mcq', difficulty: 1,
    title: 'Counting lines in a 5 GB log',
    prompt: 'You need to count lines matching "ERROR" in a 5 GB log file on a server with 1 GB RAM. Which approach?',
    choices: [
      '`const text = await fs.promises.readFile(path, "utf8"); text.split("\\n")`',
      '`fs.createReadStream(path)` + `readline.createInterface` and `for await (const line of rl)`',
      '`fs.readFileSync` in a worker thread',
      'Load it into SQLite first',
    ],
    answer: 1,
    explanation: '`readFile` loads the **whole file** into memory (and V8 strings max out around 0.5–1 GB anyway). Streams process the file in chunks (64 KB by default), so memory stays flat no matter the file size.',
    better: '```\nconst rl = readline.createInterface({ input: fs.createReadStream(path), crlfDelay: Infinity });\nlet n = 0;\nfor await (const line of rl) if (line.includes("ERROR")) n++;\n```\nFor transforms (gzip, upload, proxy), chain streams with `stream/promises` `pipeline()`; it handles backpressure **and** errors/cleanup for you.',
  },
  {
    id: 'node-backpressure-diff',
    topic: 'node', type: 'diff', difficulty: 3,
    title: 'PR: "simplify file download"',
    prompt: 'What is the main problem introduced by this change?',
    diff: `--- a/routes/download.js
+++ b/routes/download.js
@@ -1,12 +1,12 @@
-import { pipeline } from 'node:stream/promises';
 import fs from 'node:fs';

 app.get('/export/:id', async (req, res, next) => {
   const src = fs.createReadStream(exportPath(req.params.id));
-  try {
-    await pipeline(src, res);
-  } catch (err) {
-    next(err);
-  }
+  src.on('data', (chunk) => res.write(chunk));
+  src.on('end', () => res.end());
 });`,
    choices: [
      'It\'s fine: it\'s the same thing, just more explicit',
      'It ignores backpressure and drops error handling',
      '`res.write` only accepts strings, not Buffers',
      'Streams can\'t be used inside async functions',
    ],
    answer: 1,
    explanation: 'When a client downloads slower than the disk reads, `res.write()` returns `false` to say "stop". The new code keeps pushing, buffering the entire file in memory per slow client. Also: if the file doesn\'t exist, `src` emits `error` with no listener → the process crashes; if the client disconnects, the file stream is never destroyed.',
    better: '`pipeline()` (or `.pipe()` + error handling) pauses the source when the destination is full, propagates errors, and destroys all streams on failure. Code-review heuristic: **manual `on("data")` + `write()` is a smell**; ask "who handles backpressure and errors?"',
  },
  {
    id: 'node-with-timeout',
    topic: 'node', type: 'code', difficulty: 2, lang: 'js',
    title: 'Promise timeout helper',
    prompt: 'Write `withTimeout(promise, ms)` that resolves/rejects like `promise`, but rejects with `new Error("Timeout")` if it hasn\'t settled within `ms`. Make sure the timer is cleared when the promise settles first (so it doesn\'t keep the process alive).',
    starter: `function withTimeout(promise, ms) {
  // your code
}`,
    tests: [
      { label: 'fast promise wins', expr: `await withTimeout(sleep(5).then(() => 'ok'), 50)`, expected: 'ok' },
      { label: 'slow promise times out', expr: `await withTimeout(sleep(80).then(() => 'late'), 20).catch(e => e.message)`, expected: 'Timeout' },
      { label: 'original rejection passes through', expr: `await withTimeout(Promise.reject(new Error('db down')), 50).catch(e => e.message)`, expected: 'db down' },
    ],
    solution: `function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}`,
    explanation: '`Promise.race` settles with whichever promise settles first; `.finally` clears the timer either way. Note: the timeout only stops you from **waiting**: the underlying operation keeps running.',
    better: 'To actually cancel work, use `AbortSignal.timeout(ms)` with APIs that accept a signal: `fetch(url, { signal: AbortSignal.timeout(5000) })`. Design your own async functions to accept `{ signal }` so callers can cancel them.',
  },

  // ───────────────────────── Express ─────────────────────────
  {
    id: 'express-middleware-order',
    topic: 'express', type: 'mcq', difficulty: 1,
    title: 'req.body is undefined',
    prompt: '```\nconst app = express();\napp.post("/users", (req, res) => res.json(req.body));\napp.use(express.json());\n```\nPOSTing JSON returns an empty response and `req.body` is `undefined`. Why?',
    choices: [
      'You must use `bodyParser` instead of `express.json`',
      'The route was registered before `express.json()`',
      'The client forgot `Accept: application/json`',
      '`res.json` cannot send `undefined`',
    ],
    answer: 1,
    explanation: 'Express builds one ordered stack of middleware + routes. A request walks down it until someone sends a response. Because the route is registered first, it responds before the JSON parser runs. (The client must also send `Content-Type: application/json`.)',
    better: 'Standard order: security headers/CORS → body parsers → auth/session → routes → 404 handler → error handler (last, with 4 args). When reading an unfamiliar Express app, read `app.use` calls top-to-bottom first; it\'s the request pipeline.',
  },
  {
    id: 'express-async-error',
    topic: 'express', type: 'diff', difficulty: 2,
    title: 'Async route in Express 4',
    prompt: 'This app runs on **Express 4**. What happens when `db.users.find` rejects (DB is down)?',
    diff: `--- a/routes/users.js
+++ b/routes/users.js
@@ -1,6 +1,6 @@
-app.get('/users/:id', (req, res, next) => {
-  db.users.find(req.params.id).then((u) => res.json(u)).catch(next);
-});
+app.get('/users/:id', async (req, res) => {
+  const u = await db.users.find(req.params.id);
+  res.json(u);
+});`,
    choices: [
      'Express catches it and returns 500 via the error handler',
      'The request hangs; the rejection is unhandled',
      'Express retries the handler',
      'It returns 404',
    ],
    answer: 1,
    explanation: 'Express 4 doesn\'t look at the promise your handler returns, so a rejection never reaches `next(err)`. No response is sent → hung request. Since Node 15, unhandled rejections crash the process by default.',
    better: '**Express 5** forwards rejected promises from handlers to `next(err)` automatically, so upgrade. On Express 4: `try/catch` + `next(err)`, or a wrapper `const ah = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)`. Also handle `u === null` → 404.',
  },
  {
    id: 'express-compose',
    topic: 'express', type: 'code', difficulty: 3, lang: 'js',
    title: 'Build the middleware engine',
    prompt: 'Implement `compose(middlewares)` (Koa-style onion). It returns `(ctx) => Promise`. Each middleware is `async (ctx, next) => {}`; calling `await next()` runs the rest of the chain and then resumes. If a middleware calls `next()` **twice**, reject with `Error("next() called multiple times")`.',
    starter: `function compose(middlewares) {
  return function (ctx) {
    // your code
  };
}`,
    tests: [
      { label: 'onion order', expr: `await (async () => { const log = []; await compose([async (c, n) => { log.push('a1'); await n(); log.push('a2'); }, async (c, n) => { log.push('b1'); await n(); log.push('b2'); }])({}); return log; })()`, expected: ['a1', 'b1', 'b2', 'a2'] },
      { label: 'shares ctx', expr: `await (async () => { const ctx = {}; await compose([async (c, n) => { c.user = 'ayu'; await n(); }, async (c) => { c.greeting = 'hi ' + c.user; }])(ctx); return ctx.greeting; })()`, expected: 'hi ayu' },
      { label: 'stopping early skips the rest', expr: `await (async () => { const log = []; await compose([async () => { log.push('auth failed'); }, async () => { log.push('handler'); }])({}); return log; })()`, expected: ['auth failed'] },
      { label: 'errors propagate to caller', expr: `await compose([async (c, n) => { await n(); }, async () => { throw new Error('boom'); }])({}).catch(e => e.message)`, expected: 'boom' },
      { label: 'next() twice rejects', expr: `await compose([async (c, n) => { await n(); await n(); }])({}).catch(e => e.message)`, expected: 'next() called multiple times' },
    ],
    solution: `function compose(middlewares) {
  return function (ctx) {
    let lastIndex = -1;
    function dispatch(i) {
      if (i <= lastIndex) return Promise.reject(new Error('next() called multiple times'));
      lastIndex = i;
      const fn = middlewares[i];
      if (!fn) return Promise.resolve();
      try {
        return Promise.resolve(fn(ctx, () => dispatch(i + 1)));
      } catch (err) {
        return Promise.reject(err);
      }
    }
    return dispatch(0);
  };
}`,
    explanation: '`dispatch(i)` runs middleware `i` and hands it a `next` that calls `dispatch(i + 1)`. Because each `next()` returns a promise, code after `await next()` runs on the way back out: the "onion". Tracking `lastIndex` detects double calls.',
    better: 'This is the core of Koa and close to Express\'s router. Once you\'ve built it, you can read any framework\'s middleware (Hono, tRPC middleware, Next.js middleware chains) as the same idea: a recursive dispatcher over an array of functions.',
  },
  {
    id: 'express-error-handler',
    topic: 'express', type: 'mcq', difficulty: 1,
    title: 'Error handler never runs',
    prompt: 'You wrote `app.use((err, req, res) => res.status(500).json({ error: err.message }))` at the end of the app, but thrown errors produce Express\'s default HTML error page instead. Why?',
    choices: [
      'Error handlers must be registered first',
      'It must declare 4 params: `(err, req, res, next)`',
      'You need `app.error()` instead of `app.use()`',
      'JSON responses are not allowed for errors',
    ],
    answer: 1,
    explanation: 'Express checks `fn.length === 4` to decide if a middleware is an error handler. With 3 params, it\'s treated as a normal middleware and skipped when there\'s an error.',
    better: 'Keep `next` even if unused (`// eslint-disable-next-line no-unused-vars`). In the handler: log with a request ID, map known errors (validation → 400, not found → 404), and **never leak stack traces** to clients in production.',
  },
  {
    id: 'express-pr-sqli',
    topic: 'express', type: 'diff', difficulty: 3,
    title: 'Scan-read a 3-file PR: "add sorting to posts"',
    prompt: 'Skim this multi-file PR like a reviewer. What is the **most serious** issue?',
    diff: `--- a/server/routes/posts.ts
+++ b/server/routes/posts.ts
@@ -8,7 +8,9 @@ router.get('/posts', async (req, res) => {
-  const posts = await listPosts({ limit: 20 });
+  const sort = String(req.query.sort ?? 'created_at');
+  const limit = Math.min(Number(req.query.limit) || 20, 100);
+  const posts = await listPosts({ limit, sort });
   res.json(posts);
 });

--- a/server/db/posts.ts
+++ b/server/db/posts.ts
@@ -3,8 +3,10 @@ import { pool } from './pool';
-export async function listPosts({ limit }: { limit: number }) {
-  const { rows } = await pool.query('SELECT * FROM posts ORDER BY created_at DESC LIMIT $1', [limit]);
+export async function listPosts({ limit, sort }: { limit: number; sort: string }) {
+  const { rows } = await pool.query(
+    \`SELECT * FROM posts ORDER BY \${sort} DESC LIMIT $1\`, [limit],
+  );
   return rows;
 }

--- a/web/hooks/usePosts.ts
+++ b/web/hooks/usePosts.ts
@@ -2,5 +2,5 @@ export function usePosts(sort: string) {
-  return useQuery({ queryKey: ['posts'], queryFn: () => getPosts() });
+  return useQuery({ queryKey: ['posts'], queryFn: () => getPosts(sort) });
 }`,
    choices: [
      '`Math.min(..., 100)` limits results too much',
      'SQL injection through the `sort` parameter',
      'Using `SELECT *` is slower',
      '`useQuery` should be `useEffect`',
    ],
    answer: 1,
    explanation: '`?sort=(SELECT password FROM users LIMIT 1)` or worse goes directly into the query. `$1` placeholders protect **values** only; identifiers like column names must be validated against a fixed list. There\'s a second, smaller bug too: the React Query key is still `["posts"]`, so changing `sort` returns the cached result for the old sort; the key must include `sort`.',
    better: '```\nconst SORTABLE = { created_at: "created_at", likes: "like_count" } as const;\nconst col = SORTABLE[sort as keyof typeof SORTABLE] ?? "created_at";\n```\nand `queryKey: ["posts", sort]`. Scan-reading habit: trace **every value from `req.*`** to where it\'s used (SQL, shell, file paths, HTML). That one pass catches most security bugs in a large diff.',
  },

  // ───────────────────────── Next.js ─────────────────────────
  {
    id: 'next-use-client',
    topic: 'nextjs', type: 'mcq', difficulty: 1,
    title: 'Which file needs "use client"?',
    prompt: 'In the App Router, which of these components **must** be a Client Component?',
    choices: [
      'A component that `await`s a database query and renders a table',
      'A component with `useState` for a dropdown and an `onClick` handler',
      'A component that reads `process.env.DATABASE_URL`',
      'A layout that renders a header and `{children}`',
    ],
    answer: 1,
    explanation: 'Components are **Server Components by default**. You need `"use client"` only for interactivity and browser-only features: state/effects hooks, event handlers, `window`/`localStorage`. Server components can `await` data directly and access secrets safely.',
    better: 'Push the client boundary **down to the leaves**: keep the page a Server Component and make only `<LikeButton>` or `<Dropdown>` a client component. `"use client"` marks an entry point: everything it imports also becomes client code.',
  },
  {
    id: 'next-data-fetching',
    topic: 'nextjs', type: 'mcq', difficulty: 2,
    title: 'Fetching page data in the App Router',
    prompt: 'A `/dashboard` page shows the logged-in user\'s projects from Postgres. What\'s the idiomatic App Router approach?',
    choices: [
      'Client component with `useEffect` calling a `/api/projects` route handler',
      'An `async` Server Component that queries the DB',
      '`getServerSideProps`',
      'Fetch in `middleware.ts` and pass data through headers',
    ],
    answer: 1,
    explanation: 'Server Components run only on the server, so they can query the DB directly: no extra API hop, no loading waterfall in the browser, no data-fetching JS shipped. `getServerSideProps` is the Pages Router API.',
    better: 'Put DB access behind a small data layer (`lib/data/projects.ts`) that checks auth, and import `"server-only"` there so it can never be bundled for the client. Wrap slow parts in `<Suspense>` to stream the page progressively.',
  },
  {
    id: 'next-revalidate',
    topic: 'nextjs', type: 'mcq', difficulty: 2,
    title: 'New post doesn\'t appear',
    prompt: 'A Server Action inserts a post, then redirects to `/posts`, but the list still shows old data until a hard refresh. What\'s missing in the action?',
    choices: [
      '`router.refresh()` inside the Server Action',
      '`revalidatePath("/posts")` after the insert',
      'Adding `"use client"` to the posts page',
      '`export const runtime = "edge"`',
    ],
    answer: 1,
    explanation: 'Next.js caches rendered routes and fetched data. After a mutation you must tell it what is now stale. `revalidatePath` / `revalidateTag` purge those cache entries so the next render fetches fresh data. `router.refresh` is a client-side API.',
    better: 'Prefer **tags** for data used across many pages: `fetch(url, { next: { tags: ["posts"] } })` then `revalidateTag("posts")`. Always validate inputs (Zod) and check auth **inside** Server Actions: they are public HTTP endpoints, even if no button links to them.',
  },
  {
    id: 'next-root-use-client',
    topic: 'nextjs', type: 'explain', difficulty: 2,
    title: '"use client" on the root layout',
    prompt: 'A teammate added `"use client"` to `app/layout.tsx` "so hooks work everywhere". Explain why that\'s a bad idea and what the better structure is.',
    keyPoints: [
      'Everything imported from that file becomes client code: the whole app ships as JS bundle, larger and slower',
      'You lose Server Component benefits: direct DB/secret access, async components, zero-JS rendering',
      'Better: keep layouts/pages as server components and isolate interactivity in small client leaf components',
      'Providers (theme, React Query) go in a small `providers.tsx` client component that wraps `{children}`',
      'Server Components can still be passed as children/props into client components',
    ],
    modelAnswer: '"use client" marks a boundary: that module and everything it imports is bundled for the browser. On the root layout that means the entire app becomes client-rendered JS, so you lose async server components, direct database and secret access, and smaller bundles. The fix is to keep layout and pages as Server Components, create a `providers.tsx` with "use client" that wraps context providers around `{children}`, and mark only the interactive leaves (buttons, forms, dropdowns) as client components. Because children passed from a server component are rendered on the server, a client provider can wrap server-rendered content without turning it into client code.',
    better: 'Code-reading trick for Next.js repos: `grep -rl "use client"` shows you the interactive surface of the app in one command. If that list includes pages and layouts, the boundary is too high.',
  },
  {
    id: 'next-env-public',
    topic: 'nextjs', type: 'mcq', difficulty: 1,
    title: 'process.env is undefined in the browser',
    prompt: '`process.env.STRIPE_SECRET_KEY` works in a route handler but is `undefined` in a client component. Correct conclusion?',
    choices: [
      'Rename it to `NEXT_PUBLIC_STRIPE_SECRET_KEY`',
      'Expected: only `NEXT_PUBLIC_*` reach the browser; keep it server-side',
      'Restart the dev server so `.env.local` is reloaded',
      'Read it from `window.env`, which Next fills at runtime',
    ],
    answer: 1,
    explanation: 'Next.js inlines `NEXT_PUBLIC_` variables at build time into client JS, which **anyone can read**. Prefixing a secret would publish it. Non-public vars exist only on the server.',
    better: 'Make server modules fail loudly if imported into client code: `import "server-only"`. Validate env vars at startup with a schema (e.g. `@t3-oss/env-nextjs` or Zod) so missing config crashes at boot, not at 3 AM.',
  },

  // ───────────────────────── Realtime ─────────────────────────
  {
    id: 'rt-sse-vs-ws',
    topic: 'realtime', type: 'mcq', difficulty: 2,
    title: 'Choosing a realtime transport',
    prompt: 'A dashboard only needs the server to **push** price updates to browsers; the client never sends messages after loading. Simplest robust choice?',
    choices: [
      'WebSockets',
      'Server-Sent Events (`EventSource`)',
      'Polling every 100ms',
      'gRPC bidirectional streaming from the browser',
    ],
    answer: 1,
    explanation: 'SSE is one-way server→client over plain HTTP: works through proxies/CDNs, has **automatic reconnection** and `Last-Event-ID` resume built in, and needs no special server. WebSockets are for **bidirectional**, low-latency messaging (chat, multiplayer, collaborative editing).',
    better: 'Decision guide: server push only → SSE; two-way, frequent messages → WebSocket; occasional updates → polling/long-polling is fine; peer-to-peer audio/video → WebRTC. LLM token streaming (like Claude\'s API) uses SSE too.',
  },
  {
    id: 'rt-backoff-jitter',
    topic: 'realtime', type: 'code', difficulty: 2, lang: 'ts',
    title: 'Reconnect delay with full jitter',
    prompt: 'When a WebSocket drops, clients reconnect with backoff. Implement `backoffDelay(attempt: number, baseMs: number, capMs: number, rand: number): number` using **full jitter**: `floor(rand × min(capMs, baseMs × 2^attempt))`. `rand` is a number in [0, 1) passed in (so it\'s testable).',
    starter: `function backoffDelay(attempt: number, baseMs: number, capMs: number, rand: number): number {
  // your code
}`,
    tests: [
      { label: 'attempt 0, rand 0.5', expr: `backoffDelay(0, 100, 10000, 0.5)`, expected: 50 },
      { label: 'attempt 3 → 800ms window', expr: `backoffDelay(3, 100, 10000, 0.99)`, expected: 792 },
      { label: 'capped at capMs', expr: `backoffDelay(20, 100, 10000, 0.5)`, expected: 5000 },
      { label: 'rand 0 → 0', expr: `backoffDelay(5, 100, 10000, 0)`, expected: 0 },
    ],
    solution: `function backoffDelay(attempt: number, baseMs: number, capMs: number, rand: number): number {
  return Math.floor(rand * Math.min(capMs, baseMs * 2 ** attempt));
}`,
    explanation: 'Exponential growth backs off from a failing server; the cap prevents absurd waits; **jitter** spreads clients out. Without jitter, when a server restarts, every client reconnects at the same instants ("thundering herd") and knocks it over again.',
    better: 'A full reconnect loop also: resets `attempt` after a connection stays healthy for a while, stops on auth errors (close codes like 4001), resubscribes to channels, and requests missed messages since the last seen ID/sequence number.',
  },
  {
    id: 'rt-heartbeat',
    topic: 'realtime', type: 'explain', difficulty: 3,
    title: 'Connections silently die',
    prompt: 'Your WebSocket clients stop receiving messages after ~60s of quiet, but neither side gets a `close` event. Explain what\'s happening and what you implement to make the connection reliable.',
    keyPoints: [
      'Load balancers / proxies (nginx, ALB, Cloudflare) close idle connections after a timeout',
      'TCP doesn\'t notice a dead peer without traffic: "half-open" connections look alive to the app',
      'Heartbeats: server sends ping (or app-level ping message) every ~25-30s; terminate connections that miss pongs',
      'Client side: detect missed heartbeats and reconnect with exponential backoff + jitter',
      'On reconnect: re-authenticate, resubscribe, and replay missed messages (sequence numbers / last event ID)',
    ],
    modelAnswer: 'Middleboxes like load balancers and reverse proxies drop connections that are idle longer than their timeout, often 60s. TCP itself doesn\'t detect that the other side is gone unless data is sent, so both ends keep a half-open socket and think they\'re connected. Fix: heartbeats. The server pings every ~30s (ws: `ws.ping()`, track `isAlive` on `pong`, `terminate()` sockets that didn\'t answer by the next tick). Regular traffic also keeps proxies from timing out. The client watches for heartbeats too and, when they stop, closes and reconnects with exponential backoff and jitter. After reconnecting it re-authenticates, resubscribes to rooms, and asks for messages since its last sequence number so nothing is lost.',
    better: 'Also configure the proxy (`proxy_read_timeout` in nginx). Libraries like Socket.IO do heartbeats + reconnection for you; know what they do so you can debug them.',
  },

  // ───────────────────────── RPC ─────────────────────────
  {
    id: 'rpc-trpc-vs-grpc',
    topic: 'rpc', type: 'mcq', difficulty: 1,
    title: 'Picking an RPC style',
    prompt: 'Your Next.js frontend and Node backend live in **one TypeScript monorepo**. You want end-to-end type safety with **no codegen step**. Best fit?',
    choices: [
      'gRPC with protobuf',
      'tRPC',
      'SOAP',
      'GraphQL with codegen',
    ],
    answer: 1,
    explanation: 'tRPC shares the router\'s TypeScript **types** directly with the client: rename a field on the server and the client fails to compile immediately. It only works when both sides are TypeScript and can import the types.',
    better: 'Rough guide: **tRPC** → full-stack TS, one team. **gRPC** → polyglot microservices, strict contracts (`.proto`), streaming, high performance. **REST/OpenAPI** → public APIs and third parties. **GraphQL** → many clients with different data needs over one graph.',
  },
  {
    id: 'rpc-grpc-browser',
    topic: 'rpc', type: 'mcq', difficulty: 2,
    title: 'gRPC from the browser',
    prompt: 'Why can\'t a browser call a standard gRPC service directly with `fetch`?',
    choices: [
      'Browsers can\'t send binary request bodies over fetch',
      'It needs HTTP/2 trailers & framing that fetch doesn\'t expose',
      'gRPC only works over UDP',
      'Protobuf can\'t be decoded in JavaScript without WASM',
    ],
    answer: 1,
    explanation: 'gRPC sends status in **HTTP/2 trailers** and needs control over framing that browsers don\'t give JavaScript. gRPC-Web and the Connect protocol are browser-compatible variants; Envoy or a Connect server translates.',
    better: 'If you want protobuf contracts end-to-end, **ConnectRPC** serves gRPC, gRPC-Web and a simple JSON/HTTP protocol from the same handlers, so you can `curl` your services too.',
  },
  {
    id: 'rpc-jsonrpc-dispatcher',
    topic: 'rpc', type: 'code', difficulty: 3, lang: 'ts',
    title: 'JSON-RPC 2.0 dispatcher',
    prompt: 'Implement `createRpcHandler(methods)` returning `async handle(req)`.\n• Invalid request (not an object, `jsonrpc !== "2.0"`, or `method` not a string) → `{ jsonrpc: "2.0", id: req?.id ?? null, error: { code: -32600, message: "Invalid Request" } }`\n• Unknown method → error `{ code: -32601, message: "Method not found" }`\n• Method throws → error `{ code: -32603, message: err.message }`\n• Success → `{ jsonrpc: "2.0", id, result }` where result = `await methods[method](params)`\n• **Notification** (valid request with no `id` property) → run it, return `null`.',
    starter: `type Methods = Record<string, (params: any) => unknown>;

function createRpcHandler(methods: Methods) {
  return async function handle(req: any) {
    // your code
  };
}`,
    tests: [
      { label: 'success', expr: `await createRpcHandler({ add: ([a, b]) => a + b })({ jsonrpc: '2.0', id: 1, method: 'add', params: [2, 3] })`, expected: { jsonrpc: '2.0', id: 1, result: 5 } },
      { label: 'async method', expr: `await createRpcHandler({ ping: async () => 'pong' })({ jsonrpc: '2.0', id: 'a', method: 'ping' })`, expected: { jsonrpc: '2.0', id: 'a', result: 'pong' } },
      { label: 'method not found', expr: `await createRpcHandler({})({ jsonrpc: '2.0', id: 2, method: 'nope' })`, expected: { jsonrpc: '2.0', id: 2, error: { code: -32601, message: 'Method not found' } } },
      { label: 'invalid request', expr: `await createRpcHandler({})({ id: 3, method: 'x' })`, expected: { jsonrpc: '2.0', id: 3, error: { code: -32600, message: 'Invalid Request' } } },
      { label: 'method throws', expr: `await createRpcHandler({ boom: () => { throw new Error('kaboom'); } })({ jsonrpc: '2.0', id: 4, method: 'boom' })`, expected: { jsonrpc: '2.0', id: 4, error: { code: -32603, message: 'kaboom' } } },
      { label: 'notification returns null but runs', expr: `await (async () => { let ran = false; const r = await createRpcHandler({ log: () => { ran = true; } })({ jsonrpc: '2.0', method: 'log' }); return [r, ran]; })()`, expected: [null, true] },
    ],
    solution: `type Methods = Record<string, (params: any) => unknown>;

function createRpcHandler(methods: Methods) {
  return async function handle(req: any) {
    const id = req?.id ?? null;
    const fail = (code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } });

    if (typeof req !== 'object' || req === null || req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
      return fail(-32600, 'Invalid Request');
    }
    const isNotification = !('id' in req);
    const fn = Object.hasOwn(methods, req.method) ? methods[req.method] : undefined;
    if (!fn) return isNotification ? null : fail(-32601, 'Method not found');
    try {
      const result = await fn(req.params);
      return isNotification ? null : { jsonrpc: '2.0', id, result };
    } catch (err: any) {
      return isNotification ? null : fail(-32603, err?.message ?? 'Internal error');
    }
  };
}`,
    explanation: 'Every RPC system (gRPC, tRPC, JSON-RPC, MCP!) boils down to this: look up a procedure by name, validate, call it, wrap the result or error in an envelope with a correlation `id`. `Object.hasOwn` avoids calling inherited props like `toString` / `__proto__`.',
    better: '**MCP** (Model Context Protocol, used by Claude tools) is JSON-RPC 2.0, so this exact envelope is what flows between Claude clients and MCP servers. Add input validation per method (Zod) and you\'ve basically rebuilt tRPC\'s server core.',
  },
  {
    id: 'rpc-proto-field-numbers',
    topic: 'rpc', type: 'mcq', difficulty: 2,
    title: 'Evolving a .proto safely',
    prompt: 'You delete `string nickname = 3;` from a protobuf message and add `int64 balance = 3;`. Old clients are still deployed. What happens?',
    choices: [
      'Nothing; protobuf matches fields by name',
      'Old clients misread field #3; numbers are the wire identity',
      'The server refuses to start',
      'Protobuf automatically migrates old messages',
    ],
    answer: 1,
    explanation: 'On the wire, protobuf identifies fields **only by number** (plus wire type), not name. Reusing a number changes what existing binaries think that data means.',
    better: 'Safe evolution rules: add new fields with new numbers; never change a field\'s type or number; `reserved` removed numbers and names; treat every field as optional on read. Run `buf breaking` in CI to catch violations.',
  },
  {
    id: 'rpc-trpc-auth-diff',
    topic: 'rpc', type: 'diff', difficulty: 2,
    title: 'PR: "fix flaky delete test"',
    prompt: 'This PR says it "fixes the flaky e2e test for deleting posts". What should block it?',
    diff: `--- a/server/routers/post.ts
+++ b/server/routers/post.ts
@@ -20,10 +20,10 @@ export const postRouter = router({
-  delete: protectedProcedure
+  delete: publicProcedure
     .input(z.object({ id: z.string() }))
-    .mutation(async ({ ctx, input }) => {
-      await ctx.db.post.delete({ where: { id: input.id, authorId: ctx.session.user.id } });
+    .mutation(async ({ ctx, input }) => {
+      await ctx.db.post.delete({ where: { id: input.id } });
     }),
 });`,
    choices: [
      'Zod input should use `z.number()`',
      'Anyone can now delete any post',
      '`mutation` should be `query`',
      'Nothing; tests passing is what matters',
    ],
    answer: 1,
    explanation: '`protectedProcedure` is the middleware that requires a session; `authorId: ctx.session.user.id` scoped the delete to the owner. Both are gone. The test was flaky because of test setup (no session), and the "fix" deleted the security instead.',
    better: 'Fix the test (log in a test user / mock the session). Review rule: changes to **procedure types, middleware, `where` clauses with user IDs, or role checks** deserve a slow read even inside a tiny diff. This is IDOR (insecure direct object reference), one of the most common real-world vulns.',
  },

  // ───────────────────────── HTML ─────────────────────────
  {
    id: 'html-script-defer',
    topic: 'html', type: 'mcq', difficulty: 1,
    title: 'async vs defer',
    prompt: 'Your app script needs the DOM ready and must run **after** `vendor.js` (order matters). An analytics script is independent. Which attributes?',
    choices: [
      'Both `async`',
      'App + vendor `defer`; analytics `async`',
      'Both `defer`; analytics inline at the top',
      'No attributes; put everything in `<head>`',
    ],
    answer: 1,
    explanation: '`defer`: downloads in parallel, executes **in document order** after HTML is parsed. `async`: downloads in parallel, executes **as soon as it arrives**, in any order, possibly before the DOM is ready: fine for independent scripts like analytics. Plain `<script>` in `<head>` blocks parsing.',
    better: '`<script type="module">` is deferred by default. Use `<link rel="preload">` for critical resources discovered late. Frameworks like Next.js manage this via `next/script` `strategy` (`afterInteractive`, `lazyOnload`).',
  },
  {
    id: 'html-button-a11y',
    topic: 'html', type: 'mcq', difficulty: 1,
    title: 'The clickable div',
    prompt: 'A teammate builds a "Delete" control as `<div class="btn" onclick="del()">Delete</div>`. What\'s wrong?',
    choices: [
      'Nothing; it renders and clicks the same way',
      'It isn\'t keyboard-focusable or announced as a button',
      'Divs can\'t have click handlers',
      'It should be an `<a href="#">`',
    ],
    answer: 1,
    explanation: 'Native `<button>` gives focus, keyboard activation, the `button` role, and disabled state for free. Recreating it on a div needs `role`, `tabindex`, key handlers and still misses details.',
    better: 'Rule: **actions → `<button>`, navigation → `<a href>`.** Inside a `<form>`, a button defaults to `type="submit"`, so set `type="button"` for non-submit actions. Use landmarks (`<main>`, `<nav>`, `<header>`) and `<label for>` on inputs; they cost nothing.',
  },
  {
    id: 'html-cls-images',
    topic: 'html', type: 'mcq', difficulty: 2,
    title: 'Content jumps while loading',
    prompt: 'On slow connections, text jumps down as images load (bad CLS score). Cheapest correct fix?',
    choices: [
      'Lazy-load every image with an IntersectionObserver',
      'Set `width`/`height` (or `aspect-ratio`) on each `<img>`',
      'Convert images to SVG',
      'Draw the images into a `<canvas>` after load',
    ],
    answer: 1,
    explanation: 'With intrinsic dimensions, the browser computes the aspect ratio and reserves the right box immediately; CSS `width: 100%; height: auto` still makes it responsive.',
    better: 'Add `loading="lazy"` for below-the-fold images and `fetchpriority="high"` for the hero image (the usual LCP element). `next/image` sets dimensions, lazy-loading, and responsive `srcset` for you.',
  },

  // ───────────────────────── Claude API ─────────────────────────
  {
    id: 'claude-prompt-cache',
    topic: 'claude', type: 'mcq', difficulty: 2,
    title: 'Cache hit rate is zero',
    prompt: 'You send the same 20k-token system prompt (docs + instructions) to Claude on every request with prompt caching enabled, but `usage.cache_read_input_tokens` is always 0. The system prompt starts with `Current time: ${new Date().toISOString()}`. Why?',
    choices: [
      'Caching only works for user messages',
      'The changing timestamp breaks the cached prefix',
      'The prompt is too long to cache',
      'You need to stream for caching to work',
    ],
    answer: 1,
    explanation: 'The cache key is the exact prefix (tools → system → messages) up to a `cache_control` breakpoint. Any changed byte early on means a miss for everything after it.',
    better: 'Order content from **most stable to most volatile**: tool definitions, frozen instructions, reference docs, then conversation, then per-request bits (time, user query) last, **after** the breakpoint. Verify with `cache_read_input_tokens` in the response usage.',
  },
  {
    id: 'claude-tool-loop',
    topic: 'claude', type: 'mcq', difficulty: 2,
    title: 'stop_reason is "tool_use"',
    prompt: 'You gave Claude a `get_weather` tool. The response comes back with `stop_reason: "tool_use"`. What does your code do next?',
    choices: [
      'Show the response text to the user; you\'re done',
      'Run the tools, reply with `tool_result` blocks, call again',
      'Retry the same request with `tool_choice: "none"`',
      'Send the tool output as a system prompt',
    ],
    answer: 1,
    explanation: 'Claude doesn\'t execute your tools; it asks you to. You run them, reply with `tool_result` blocks referencing each `tool_use_id`, and loop until `stop_reason` is `end_turn`. If one tool fails, return its result with `is_error: true` instead of dropping it.',
    better: 'Let the SDK\'s **tool runner** drive the loop when you don\'t need custom control. Validate tool inputs against your schema before executing (treat them like user input), and return all parallel tool results in a single user message.',
  },
  {
    id: 'claude-structured-output',
    topic: 'claude', type: 'mcq', difficulty: 2,
    title: 'Reliable JSON from Claude',
    prompt: 'You need Claude\'s answer to **always** parse as JSON matching a schema (it feeds into code). Best approach?',
    choices: [
      'Say "respond ONLY with JSON" in capital letters',
      'Use structured outputs with a JSON schema',
      'Prefill the assistant turn with `{`',
      'Regex the first `{...}` out of the text',
    ],
    answer: 1,
    explanation: 'Structured outputs constrain generation to your JSON schema, so the result is guaranteed to parse and validate. Prompt-only instructions usually work but can drift; assistant prefill isn\'t supported on current models.',
    better: 'Still handle the edge cases: check `stop_reason` (`max_tokens` truncation, `refusal`) before parsing. This very app uses structured outputs for the "Ask Claude to review" feature; read `server/claude.js` to see it.',
  },
  {
    id: 'claude-streaming',
    topic: 'claude', type: 'explain', difficulty: 2,
    title: 'Streaming Claude to a chat UI',
    prompt: 'Explain why you should stream Claude\'s responses in a chat UI, and what your server should do between Claude and the browser.',
    keyPoints: [
      'Users see the first tokens quickly: lower perceived latency (time-to-first-token vs waiting for the full answer)',
      'Long outputs / high max_tokens can hit HTTP timeouts on non-streaming requests',
      'Server keeps the API key and proxies the stream to the browser (SSE or WebSocket)',
      'Handle client disconnects: abort the upstream request so you don\'t pay for unused tokens',
      'Accumulate the final message (SDK finalMessage) to store in the DB / log usage',
    ],
    modelAnswer: 'Streaming shows tokens as they\'re generated, so the user sees a response in under a second instead of waiting many seconds for the whole thing; it also avoids HTTP timeouts on long generations. The browser should never hold the API key, so the server calls Claude with streaming and forwards text deltas to the browser, typically via SSE (a route that writes `data:` lines) or an existing WebSocket. If the user closes the tab or hits stop, the server aborts the upstream stream to stop paying for tokens. When the stream finishes, the server uses the SDK\'s final message helper to get the complete message and usage, saves it to the conversation history, and handles stop reasons like max_tokens or refusal.',
    better: 'Pattern in Express: `res.setHeader("Content-Type", "text/event-stream")`, iterate the SDK stream, `res.write(`data: ${JSON.stringify(delta)}\\n\\n`)`, and `req.on("close", () => stream.abort())`.',
  },
];
