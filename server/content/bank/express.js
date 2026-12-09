// More express questions. Same shape as the core files; see server/content/README.md.
export default [
  // ───────────── MCQ ─────────────
  {
    id: 'express-status-created',
    topic: 'express', type: 'mcq', difficulty: 1,
    title: 'Status for a successful POST that creates',
    prompt: `\`POST /users\` inserted a row and you return the new user. Which response is the most accurate?`,
    choices: [
      `\`res.status(200).json(user)\` because 200 means success`,
      `\`res.status(201).location(url).json(user)\``,
      `\`res.status(204).json(user)\` since nothing was fetched`,
      `\`res.status(202).json(user)\` because the DB write is done`,
    ],
    answer: 1,
    explanation: `201 Created says "a new resource now exists", and the \`Location\` header tells the client where. 200 works but throws away information clients and tooling can use. 204 must have no body, and 202 means "accepted, not finished yet", which is the opposite of what happened.`,
    better: `Memorise the small set you actually use: 200 read/update ok, 201 created, 204 ok with no body (DELETE), 400 malformed, 401 not authenticated, 403 not allowed, 404 missing, 409 conflict, 422 semantically invalid, 429 slow down.

\`\`\`js
res.status(201).location(\`/users/\${user.id}\`).json(user);
\`\`\`
Reading tip: when a diff changes only a status code, ask what a client or cache will now do differently.`,
  },
  {
    id: 'express-401-vs-403',
    topic: 'express', type: 'mcq', difficulty: 1,
    title: '401 or 403 for a non-admin?',
    prompt: `A logged-in, valid-session user calls \`DELETE /admin/users/7\` but is not an admin. What should the API return?`,
    choices: [
      `403, because we know who they are and they lack permission`,
      `401, because the endpoint needs different credentials`,
      `404, always, so nothing about the route is revealed`,
      `400, because the request itself is wrong for this user`,
    ],
    answer: 0,
    explanation: `401 means "I don't know who you are" (missing/invalid credentials, and it should carry \`WWW-Authenticate\`). 403 means "I know who you are and the answer is no". Clients react differently: on 401 they re-login, on 403 re-logging in is pointless.`,
    better: `Two small middlewares keep the distinction honest:

\`\`\`js
const authenticate = (req, res, next) => req.user ? next() : res.status(401).json({ error: 'login required' });
const requireRole = (role) => (req, res, next) => req.user.role === role ? next() : res.status(403).json({ error: 'forbidden' });
app.delete('/admin/users/:id', authenticate, requireRole('admin'), handler);
\`\`\`
Returning 404 instead of 403 is a legitimate choice to hide that a resource exists, but make it a deliberate policy, not a default.`,
  },
  {
    id: 'express-res-end-object',
    topic: 'express', type: 'mcq', difficulty: 1,
    title: 'res.send vs res.json vs res.end',
    prompt: `A handler does \`res.end({ ok: true })\`. What happens?`,
    choices: [
      `It sends JSON with the right Content-Type`,
      `It sends the text \`[object Object]\` to the client`,
      `It throws a TypeError; \`end\` needs a string or Buffer`,
      `It sends an empty body with status 204 automatically`,
    ],
    answer: 2,
    explanation: `\`res.end\` is Node's raw method: it takes a string/Buffer/Uint8Array and does no serialisation or headers for you. Passing an object throws \`ERR_INVALID_ARG_TYPE\`. \`res.json\` stringifies and sets \`Content-Type: application/json\`; \`res.send\` picks the type from the argument (object → JSON, string → HTML, Buffer → octet-stream).`,
    better: `Be explicit: use \`res.json(obj)\` for APIs, \`res.send(str)\` for text/HTML, \`res.sendStatus(204)\` or \`res.status(204).end()\` for empty bodies, and reserve \`res.end()\` for "finish with nothing". Explicit \`res.json\` also documents intent for the next reader.`,
  },
  {
    id: 'express-404-placement',
    topic: 'express', type: 'mcq', difficulty: 1,
    title: 'Where does the JSON 404 handler go?',
    prompt: `You want unknown URLs to return \`{ "error": "not found" }\` instead of Express's HTML page. Where do you register \`app.use((req, res) => res.status(404).json(...))\`?`,
    choices: [
      `Before every route, so it runs first`,
      `After all routes, before the error handler`,
      `Inside each router, once per router`,
      `After the error handler, as the very last line`,
    ],
    answer: 1,
    explanation: `A request that no route answers falls off the bottom of the stack. A normal 3-argument middleware placed after every route catches exactly those requests. Placed first it would answer everything with 404; after the error handler it is never reached, because errors stop at the handler.`,
    better: `Canonical tail of an app:

\`\`\`js
app.use('/api', apiRouter);
app.use((req, res) => res.status(404).json({ error: 'not found' }));
app.use((err, req, res, next) => { /* log + map error to status */ });
\`\`\`
Reading tip: Express has no hidden magic. The order of \`app.use\` calls is the pipeline, so read the bottom of the file to see what happens when nothing matches.`,
  },
  {
    id: 'express-409-vs-422',
    topic: 'express', type: 'mcq', difficulty: 2,
    title: 'Duplicate email on signup',
    prompt: `\`POST /signup\` with a well-formed body, but the email is already registered. Which status best communicates this?`,
    choices: [
      `400, because the client sent bad data`,
      `409, because it clashes with current state`,
      `500, because the unique index threw an error`,
      `404, because that email was not found as new`,
    ],
    answer: 1,
    explanation: `409 Conflict means the request is valid but conflicts with the current state of the resource (duplicate, version mismatch). 400 is for malformed requests (bad JSON, missing fields), 422 for well-formed but semantically invalid values (e.g. age = -3). A unique-constraint violation that leaks as 500 is a bug: you should catch it and translate it.`,
    better: `Do not check-then-insert (race condition). Insert and map the DB error:

\`\`\`js
try { await db.insert(user); }
catch (e) { if (e.code === '23505') return res.status(409).json({ error: 'email taken' }); throw e; }
\`\`\`
The unique index is the source of truth; a prior SELECT is only a courtesy.`,
  },
  {
    id: 'express-cors-credentials',
    topic: 'express', type: 'mcq', difficulty: 2,
    title: 'CORS with cookies',
    prompt: `Your SPA on \`app.example.com\` calls the API with \`fetch(url, { credentials: 'include' })\`. The server sends \`Access-Control-Allow-Origin: *\` and the browser blocks the response. Fix?`,
    choices: [
      `Allow the exact origin and set credentials true`,
      `Add \`Access-Control-Allow-Headers: *\` as well`,
      `Switch the request to \`mode: 'no-cors'\` instead`,
      `Set the cookie \`SameSite=None\` and keep the wildcard`,
    ],
    answer: 0,
    explanation: `A wildcard origin is forbidden for credentialed requests. The server must echo one specific allowed origin and send \`Access-Control-Allow-Credentials: true\` (plus \`Vary: Origin\`). \`no-cors\` gives you an opaque response you cannot read.`,
    better: `Use an allowlist, not reflection:

\`\`\`js
import cors from 'cors';
const ALLOWED = new Set(['https://app.example.com']);
app.use(cors({ origin: (o, cb) => cb(null, !o || ALLOWED.has(o)), credentials: true }));
\`\`\`
CORS is enforced by the browser only; it is not authentication. curl ignores it.`,
  },
  {
    id: 'express-cookie-httponly',
    topic: 'express', type: 'mcq', difficulty: 1,
    title: 'Which cookie flag stops XSS from reading it?',
    prompt: `You store a session id in a cookie. An XSS bug lets an attacker run \`document.cookie\`. Which flag prevents the script from reading it?`,
    choices: [
      `Secure`,
      `SameSite=Strict`,
      `HttpOnly`,
      `Path=/`,
    ],
    answer: 2,
    explanation: `HttpOnly hides the cookie from JavaScript (it is still sent with requests). Secure only restricts it to HTTPS; SameSite controls cross-site sending (CSRF defence); Path only scopes the URL prefix.`,
    better: `Set all three for session cookies:

\`\`\`js
res.cookie('sid', id, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 7 * 864e5 });
\`\`\`
Behind a proxy, \`secure: true\` only works if you also set \`app.set('trust proxy', 1)\` (for express-session, which checks \`req.secure\`).`,
  },
  {
    id: 'express-trust-proxy-hops',
    topic: 'express', type: 'mcq', difficulty: 2,
    title: 'Every request has the same req.ip',
    prompt: `Behind one nginx, your rate limiter keyed on \`req.ip\` blocks everybody after 100 requests total. Logs show \`req.ip\` is always \`10.0.0.5\` (nginx). What is the right fix?`,
    choices: [
      `\`app.set('trust proxy', true)\` to trust any header`,
      `Read \`req.headers['x-forwarded-for']\` in the limiter`,
      `\`app.set('trust proxy', 1)\` for exactly one hop`,
      `Key the limiter on \`req.hostname\` instead of IP`,
    ],
    answer: 2,
    explanation: `Without \`trust proxy\`, Express reports the socket address, which is the proxy. Setting it to the number of proxies you control makes \`req.ip\` the entry added by your nearest proxy. \`true\` trusts the leftmost \`X-Forwarded-For\` entry, which the client can forge, so attackers could dodge limits by sending fake headers.`,
    better: `Count your hops (nginx = 1, CDN + nginx = 2) or list subnets: \`app.set('trust proxy', 'loopback, 10.0.0.0/8')\`. Reading \`X-Forwarded-For\` by hand repeats the spoofing bug. Reading tip: any code that touches client IP (rate limit, geo, audit log) should be checked against the proxy setting.`,
  },
  {
    id: 'express-sessions-vs-jwt',
    topic: 'express', type: 'mcq', difficulty: 3,
    title: 'Sessions or JWT for a first-party web app?',
    prompt: `A single web app with one backend needs "log out everywhere" and instant account suspension. Which design fits best?`,
    choices: [
      `Long-lived JWT in localStorage, no server state`,
      `Server-side session id in an HttpOnly cookie`,
      `JWT with a 30-day expiry and a refresh route`,
      `Basic auth header sent on every request`,
    ],
    answer: 1,
    explanation: `A session id is just a lookup key; the truth lives on the server (Redis/DB), so you can delete it and the user is out immediately. A stateless JWT stays valid until it expires unless you add a denylist, which brings back server state anyway. localStorage tokens are also readable by any XSS.`,
    better: `JWTs earn their keep when many independent services must verify identity without a shared store, or for short-lived (5-15 min) access tokens. For one app: \`express-session\` + Redis store + \`httpOnly\`/\`secure\`/\`sameSite\` cookie and \`req.session.regenerate()\` on login to prevent fixation. Choose by the revocation requirement first, not by what is trendy.`,
  },
  {
    id: 'express-json-limit',
    topic: 'express', type: 'mcq', difficulty: 2,
    title: 'express.json() and big payloads',
    prompt: `Clients receive \`413 Payload Too Large\` for a 300 KB JSON body. What is the sound change?`,
    choices: [
      `\`express.json({ limit: '50mb' })\` globally to be safe`,
      `Remove \`express.json()\` and parse bodies manually`,
      `Raise \`limit\` only on the one route that needs it`,
      `Catch the 413 and retry the request on the server`,
    ],
    answer: 2,
    explanation: `The default limit is 100kb, which protects you from memory exhaustion and slow-parse attacks. Raise it where a big body is expected and keep the small default everywhere else, since the parser buffers the whole body in memory before your handler runs.`,
    better: `

\`\`\`js
app.use(express.json());                                  // default 100kb
app.post('/import', express.json({ limit: '5mb' }), importHandler);
\`\`\`
Route-level middleware beats global config. For truly large data, stream (uploads to object storage via presigned URLs) instead of JSON bodies. A body parser also does not apply twice: if the first \`express.json()\` already parsed the request, the second is skipped.`,
  },
  {
    id: 'express-cursor-vs-offset',
    topic: 'express', type: 'mcq', difficulty: 3,
    title: 'Pagination for a busy feed',
    prompt: `A feed gets new rows every second and users scroll deep. \`?page=50&limit=20\` (OFFSET) shows duplicates and gets slow. Better approach?`,
    choices: [
      `Keyset cursor: \`WHERE (created_at, id) < ($1, $2)\``,
      `Bigger page size so fewer pages are needed`,
      `Cache every page for 60 seconds per user`,
      `Sort ascending so new rows land at the end`,
    ],
    answer: 0,
    explanation: `OFFSET n makes the database scan and discard n rows (slower the deeper you go), and inserts shift rows between page loads so items repeat or vanish. A keyset cursor says "give me rows after this one", uses an index seek, and stays stable. The cost: no jumping to "page 37", so it suits feeds and infinite scroll.`,
    better: `Return an opaque cursor and use a unique tiebreaker:

\`\`\`js
const rows = await db.query('SELECT * FROM posts WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT $3', [c.t, c.id, limit + 1]);
res.json({ items: rows.slice(0, limit), next: rows.length > limit ? encode(rows[limit - 1]) : null });
\`\`\`
Fetching \`limit + 1\` tells you whether another page exists without a COUNT.`,
  },
  {
    id: 'express-429-retry-after',
    topic: 'express', type: 'mcq', difficulty: 1,
    title: 'Rate limit exceeded',
    prompt: `A client exceeds its allowance of requests per minute. What should the API send?`,
    choices: [
      `\`503\` with a body saying try later`,
      `\`429\` plus a \`Retry-After\` header`,
      `\`403\` and permanently ban the key`,
      `\`200\` with an empty result list`,
    ],
    answer: 1,
    explanation: `429 Too Many Requests is the status designed for this, and \`Retry-After\` (seconds) tells well-behaved clients when to come back. 503 signals the server is unhealthy, 403 says "never", and a fake 200 hides the problem from monitoring and breaks client retry logic.`,
    better: `Use a maintained library rather than hand-rolling it, and put it early:

\`\`\`js
import rateLimit from 'express-rate-limit';
app.use('/api', rateLimit({ windowMs: 60_000, limit: 100, standardHeaders: true }));
\`\`\`
Use a shared store (Redis) once you run more than one instance, otherwise each process counts separately. Stricter limits on \`/login\` than on reads.`,
  },
  {
    id: 'express-helmet-purpose',
    topic: 'express', type: 'mcq', difficulty: 2,
    title: 'What helmet() actually does',
    prompt: `A teammate adds \`app.use(helmet())\` and says "input is sanitised now". What is the accurate description?`,
    choices: [
      `It escapes HTML and SQL in request bodies`,
      `It sets protective response headers like CSP and HSTS`,
      `It blocks requests from IPs on a threat list`,
      `It encrypts cookies and signs the session id`,
    ],
    answer: 1,
    explanation: `helmet is a bundle of header-setting middlewares: Content-Security-Policy, Strict-Transport-Security, X-Content-Type-Options: nosniff, frame protections, and it removes \`X-Powered-By\`. It never touches request data, so it does not stop SQL injection or stored XSS.`,
    better: `Treat headers as defence in depth and keep the real fixes at the right layer: parameterised queries for SQL, output escaping in templates, validation at the edge. A strict CSP can break inline scripts, so roll it out with \`reportOnly\` first. Put \`helmet()\` near the top so even error and 404 responses carry the headers.`,
  },
  {
    id: 'express-static-caching',
    topic: 'express', type: 'mcq', difficulty: 3,
    title: 'Caching built assets',
    prompt: `Your build outputs \`app.3f9c1.js\` (content-hashed) and an \`index.html\` that references it. Which caching policy is best?`,
    choices: [
      `Everything \`max-age=1y\` so repeat visits are instant`,
      `Everything \`no-store\` so users never see stale files`,
      `Hashed files \`1y, immutable\`; index.html \`no-cache\``,
      `Only index.html is cached; hashed files revalidate`,
    ],
    answer: 2,
    explanation: `A content-hashed filename never changes meaning, so it can be cached for a year without revalidation. The HTML is the pointer to the current hash and must be revalidated (\`no-cache\` means "check with the server", not "don't store"), or users stay on an old build.`,
    better: `

\`\`\`js
app.use('/assets', express.static('dist/assets', { maxAge: '1y', immutable: true }));
app.use(express.static('dist', { maxAge: 0, setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache') }));
\`\`\`
In production, a CDN or nginx should serve static files; Node is the wrong place to spend CPU on them.`,
  },
  {
    id: 'express-supertest-app-export',
    topic: 'express', type: 'mcq', difficulty: 2,
    title: 'Making an Express app testable',
    prompt: `Tests with \`supertest\` hang or fail with "address in use" because importing \`app.js\` calls \`app.listen(3000)\`. Best restructure?`,
    choices: [
      `Export the \`app\`; call \`listen\` only in \`server.js\``,
      `Run tests with a different \`PORT\` for each file`,
      `Mock \`express\` so \`listen\` becomes a no-op`,
      `Use \`setTimeout\` in tests to wait for the port`,
    ],
    answer: 0,
    explanation: `supertest\` takes the app (a request-handling function) and binds its own ephemeral port, so no fixed port is needed. Splitting "build the app" from "start listening" is the seam that makes the whole HTTP layer testable in-process.`,
    better: `

\`\`\`js
// app.js
export const app = express(); /* ...routes... */
// server.js
import { app } from './app.js'; app.listen(process.env.PORT ?? 3000);
// users.test.js
const res = await request(app).post('/users').send({ name: '' });
expect(res.status).toBe(400);
\`\`\`
Same idea as dependency injection: pass the DB/clock into \`createApp({ db })\` so tests use fakes.`,
  },
  {
    id: 'express-versioning',
    topic: 'express', type: 'mcq', difficulty: 1,
    title: 'Versioning a public API',
    prompt: `You must change a response shape that mobile clients already depend on. What is the safest REST approach?`,
    choices: [
      `Change it in place and tell clients to upgrade`,
      `Add a new version under \`/v2\`; keep \`/v1\` working`,
      `Rename the fields and keep the same URL`,
      `Return both shapes in one response forever`,
    ],
    answer: 1,
    explanation: `Old mobile builds stay installed for months, so breaking the shape in place breaks real users. Mounting a second router under \`/v2\` lets both live side by side until usage of v1 drops. Additive changes (new optional fields) do not need a new version.`,
    better: `

\`\`\`js
app.use('/v1', v1Router);
app.use('/v2', v2Router);   // share services; only the HTTP shape differs
\`\`\`
Keep the shared business logic in services and make the versioned routers thin mappers. Add a \`Deprecation\`/\`Sunset\` header to v1 so clients get notice.`,
  },

  // ───────────── DIFF ─────────────
  {
    id: 'express-diff-missing-return',
    topic: 'express', type: 'diff', difficulty: 1,
    title: 'Not-found check without return',
    prompt: `A PR adds a 404 for unknown posts. In production, logs show \`Cannot set headers after they are sent to the client\` for missing ids. Why?`,
    diff: `--- a/routes/posts.js
+++ b/routes/posts.js
@@ -4,6 +4,9 @@ router.get('/posts/:id', async (req, res) => {
   const post = await db.posts.findById(req.params.id);
+  if (!post) {
+    res.status(404).json({ error: 'not found' });
+  }
   res.json(post);
 });`,
    choices: [
      `\`res.json\` can only be called once per router`,
      `The 404 is sent, then the code runs on and responds again`,
      `\`findById\` returns a promise that is not awaited`,
      `Status codes must be set after calling \`res.json\``,
    ],
    answer: 1,
    explanation: `\`res.status(404).json(...)\` sends the response but does not stop the function. Execution falls through to \`res.json(post)\`, which tries to send headers a second time and throws \`ERR_HTTP_HEADERS_SENT\`. The client got the 404, but you now have an error (and, with other code paths, possible double side effects).`,
    better: `Early-return every guard clause:

\`\`\`js
if (!post) return res.status(404).json({ error: 'not found' });
return res.json(post);
\`\`\`
Reading tip: in any diff that adds a \`res.*\` call inside an \`if\`, look for the \`return\`. "Headers already sent" always means two code paths both responded.`,
  },
  {
    id: 'express-diff-wildcard-v5',
    topic: 'express', type: 'diff', difficulty: 2,
    title: 'Upgrading to Express 5: the SPA fallback',
    prompt: `After bumping Express 4 to 5, what happens when this app boots?`,
    diff: `--- a/package.json
+++ b/package.json
@@ -5,3 +5,3 @@
-    "express": "^4.21.0"
+    "express": "^5.0.0"
--- a/server.js
+++ b/server.js
@@ -20,3 +20,3 @@
 app.use(express.static('dist'));
app.get('*', (req, res) => res.sendFile(path.resolve('dist/index.html')));`,
    choices: [
      `It works; the bare wildcard is still supported`,
      `It throws at startup: the wildcard needs a name`,
      `It boots, but only matches the root path \`/\``,
      `It matches everything including \`/api\` routes`,
    ],
    answer: 1,
    explanation: `Express 5 uses a stricter path-to-regexp. A bare \`*\` is no longer valid and throws "Missing parameter name" while registering the route. Wildcards must be named: \`/*splat\` (matches one or more segments and fills \`req.params.splat\` as an array). Regex characters like \`?\`, \`(\` and \`+\` in paths were also removed.`,
    better: `Express 5 syntax:

\`\`\`js
app.get('/*splat', handler);        // one or more segments, not '/'
app.get('/{*splat}', handler);      // zero or more: also matches '/'
app.get('/user{/:id}', handler);    // optional segment
\`\`\`
For an SPA fallback, \`app.get('/{*splat}', ...)\` or a final \`app.use(...)\` with no path is simplest. Reading tip: during major upgrades grep the diff for route strings containing \`*\`, \`?\`, \`(\` first. They fail loudly at startup, which is a feature.`,
  },
  {
    id: 'express-diff-error-handler-first',
    topic: 'express', type: 'diff', difficulty: 3,
    title: 'Error handler moved to the top',
    prompt: `A PR "groups middleware at the top for readability". What does it break?`,
    diff: `--- a/app.js
+++ b/app.js
@@ -6,12 +6,12 @@ const app = express();
 app.use(helmet());
 app.use(express.json());
+app.use((err, req, res, next) => {
+  logger.error({ err, id: req.id });
+  res.status(err.status ?? 500).json({ error: 'internal' });
+});
 app.use('/api', apiRouter);
 app.use((req, res) => res.status(404).json({ error: 'not found' }));
-app.use((err, req, res, next) => {
-  logger.error({ err, id: req.id });
-  res.status(err.status ?? 500).json({ error: 'internal' });
-});`,
    choices: [
      `Nothing; Express sorts error handlers automatically`,
      `Only errors from \`helmet\` and \`express.json\` reach it`,
      `All routes now return 500 before reaching \`apiRouter\``,
      `The 404 handler now runs for every successful request`,
    ],
    answer: 1,
    explanation: `An error handler only sees errors raised by middleware registered before it. Errors thrown in \`apiRouter\` happen later in the stack, so they skip it and fall through to Express's default handler (HTML page, stack trace outside production). Only JSON parse errors and the like are caught.`,
    better: `Error handlers go last, after the 404 handler. A cheap safety net is a test that forces an error in a route and asserts the JSON shape:

\`\`\`js
const res = await request(app).get('/api/boom');
expect(res.status).toBe(500);
expect(res.body).toEqual({ error: 'internal' });
\`\`\`
Reading tip: when a diff reorders \`app.use\` lines, treat it as a behaviour change, not a cosmetic one.`,
  },
  {
    id: 'express-diff-query-string-math',
    topic: 'express', type: 'diff', difficulty: 1,
    title: 'Page numbers from req.query',
    prompt: `A PR adds a "next page" link. For \`GET /posts?page=2\` the link points to \`?page=21\`. Why?`,
    diff: `--- a/routes/posts.js
+++ b/routes/posts.js
@@ -3,6 +3,8 @@ router.get('/posts', async (req, res) => {
   const page = req.query.page ?? 1;
   const items = await listPosts({ page });
-  res.json({ items });
+  res.json({ items, next: '/posts?page=' + (page + 1) });
 });`,
    choices: [
      `\`req.query\` values are strings, so \`+\` concatenates`,
      `\`??\` converts the left side to a string first`,
      `Express URL-encodes the number as it is sent`,
      `\`res.json\` stringifies numbers inside objects`,
    ],
    answer: 0,
    explanation: `Query-string and route params are always strings (or arrays/undefined). \`"2" + 1\` is \`"21"\`. Also \`?page=abc\` would produce \`NaN\` and \`?page=1&page=2\` gives an array. Nothing here validates the input.`,
    better: `Parse and bound at the edge, once:

\`\`\`js
const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
const limit = Math.min(100, Number.parseInt(req.query.limit, 10) || 20);
\`\`\`
or use a schema (\`z.coerce.number().int().min(1).default(1)\`). Reading tip: every \`req.query.x\` / \`req.params.x\` / \`req.body.x\` should be followed by a conversion or validation before arithmetic, comparison or a DB call.`,
  },
  {
    id: 'express-diff-cors-reflect',
    topic: 'express', type: 'diff', difficulty: 3,
    title: 'CORS "fix" for local development',
    prompt: `A frontend dev could not call the API from \`localhost:5173\` and the PR below "fixes" it. What is the risk in production?`,
    diff: `--- a/app.js
+++ b/app.js
@@ -4,3 +4,3 @@ import cors from 'cors';
-app.use(cors({ origin: 'https://app.example.com', credentials: true }));
+app.use(cors({ origin: true, credentials: true }));
 app.use(express.json());
 app.use(sessionMiddleware);`,
    choices: [
      `Preflight requests will stop being answered`,
      `Any website can make credentialed calls and read responses`,
      `Cookies will no longer be sent by browsers`,
      `Responses lose their \`Content-Type\` header`,
    ],
    answer: 1,
    explanation: `\`origin: true\` reflects whatever \`Origin\` the request has into \`Access-Control-Allow-Origin\`, and \`credentials: true\` lets the browser attach the user's session cookie. A malicious page can now call your API as the logged-in user and read the answer.`,
    better: `Choose the origin by environment:

\`\`\`js
const origins = process.env.NODE_ENV === 'production' ? ['https://app.example.com'] : ['http://localhost:5173'];
app.use(cors({ origin: origins, credentials: true }));
\`\`\`
Better still in dev: a Vite proxy (\`/api\` → backend) removes CORS entirely because the browser sees one origin. Scan tip: \`credentials: true\` next to a permissive origin is a red flag in any diff.`,
  },
  {
    id: 'express-diff-limiter-after-routes',
    topic: 'express', type: 'diff', difficulty: 3,
    title: 'Rate limiter added in the wrong place',
    prompt: `The PR adds login throttling. A pentest still brute-forces \`/api/login\` at thousands of requests per second. Why?`,
    diff: `--- a/app.js
+++ b/app.js
@@ -9,5 +9,7 @@ app.use(express.json());
 app.use('/api', apiRouter);
+app.use('/api/login', rateLimit({ windowMs: 60_000, limit: 5 }));
 app.use((req, res) => res.status(404).json({ error: 'not found' }));`,
    choices: [
      `\`limit\` counts per second, not per minute`,
      `Requests to \`/api/login\` are answered by \`apiRouter\` first`,
      `\`rateLimit\` only works with \`app.get\`, not \`app.use\``,
      `The 404 handler resets the counter each time`,
    ],
    answer: 1,
    explanation: `Order is behaviour. The login request matches \`apiRouter\`, which responds, so the limiter registered below it is never reached. The limiter must come before the thing it protects.`,
    better: `Mount it on the route it guards, ahead of the handler, and use a strict limit for auth plus a looser one for the rest:

\`\`\`js
app.use('/api', rateLimit({ windowMs: 60_000, limit: 300 }));
app.post('/api/login', rateLimit({ windowMs: 15 * 60_000, limit: 5 }), loginHandler);
\`\`\`
Reading tip: for any "protect X" middleware, find X in the file and confirm the protector appears above it.`,
  },
  {
    id: 'express-diff-httponly-off',
    topic: 'express', type: 'diff', difficulty: 2,
    title: 'Frontend needs to read the token',
    prompt: `To let the React app show the user's token expiry, a PR changes the cookie options. What does it introduce?`,
    diff: `--- a/routes/auth.js
+++ b/routes/auth.js
@@ -18,5 +18,5 @@ router.post('/login', async (req, res) => {
   const token = signJwt({ sub: user.id });
-  res.cookie('token', token, { httpOnly: true, secure: true, sameSite: 'lax' });
+  res.cookie('token', token, { httpOnly: false, secure: true, sameSite: 'lax' });
   res.json({ ok: true });`,
    choices: [
      `The cookie stops being sent over HTTPS`,
      `Any XSS bug can now steal the session token`,
      `Cross-site requests will always carry the cookie`,
      `The cookie becomes a session cookie that expires`,
    ],
    answer: 1,
    explanation: `\`httpOnly: false\` lets \`document.cookie\` read the token. One XSS bug anywhere on the site (a dependency, an unescaped comment) now exfiltrates a working credential. The UI need was only the expiry time, not the secret.`,
    better: `Keep the cookie HttpOnly and expose just what the UI needs:

\`\`\`js
res.json({ ok: true, expiresAt: exp * 1000 });          // or GET /me
\`\`\`
Rule of thumb for scan-reading: security flags should only ever be tightened in a PR; loosening one needs a written reason.`,
  },
  {
    id: 'express-diff-multer-memory',
    topic: 'express', type: 'diff', difficulty: 2,
    title: 'Avatar upload with multer',
    prompt: `This PR adds avatar uploads. What is the main production risk?`,
    diff: `--- a/routes/avatar.js
+++ b/routes/avatar.js
@@ -0,0 +1,10 @@
+import multer from 'multer';
+const upload = multer({ storage: multer.memoryStorage() });
+
+router.post('/avatar', upload.single('avatar'), async (req, res) => {
+  const ext = req.file.originalname.split('.').pop();
+  await bucket.put('avatars/' + req.user.id + '.' + ext, req.file.buffer);
+  res.status(201).json({ ok: true });
+});`,
    choices: [
      `\`single()\` cannot read a field named \`avatar\``,
      `\`req.file\` is only available after \`res.json\``,
      `No limits: huge uploads fill memory; the type is unchecked`,
      `\`memoryStorage\` writes the files to disk without cleanup`,
    ],
    answer: 2,
    explanation: `Without \`limits\`, a client can upload files of any size and \`memoryStorage\` keeps each fully in RAM, so a few big requests can crash the process. The extension comes from the user-supplied filename, so \`.html\` or \`.svg\` with script can be stored under a trusted path. A missing file (\`req.file === undefined\`) would also throw.`,
    better: `Set limits and an allowlist, and name the object yourself:

\`\`\`js
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => cb(null, ['image/png', 'image/jpeg'].includes(file.mimetype)) });
if (!req.file) return res.status(400).json({ error: 'file required' });
await bucket.put(\`avatars/\` + req.user.id + '.png', req.file.buffer);
\`\`\`
Mimetype is client-claimed, so sniff the magic bytes for anything serious. For big files, stream to disk/object storage rather than buffering.`,
  },
  {
    id: 'express-diff-zod-parse',
    topic: 'express', type: 'diff', difficulty: 2,
    title: 'Validation with schema.parse',
    prompt: `A PR validates the body with zod. A client sending a bad email now gets a generic 500. Why?`,
    diff: `--- a/routes/users.js
+++ b/routes/users.js
@@ -1,9 +1,13 @@
+const Body = z.object({ email: z.string().email(), name: z.string().min(1) });
+
 router.post('/users', async (req, res) => {
-  const { email, name } = req.body;
+  const { email, name } = Body.parse(req.body);
   const user = await db.users.create({ email, name });
   res.status(201).json(user);
 });
--- a/app.js
+++ b/app.js
@@ -30,3 +30,3 @@
 app.use((err, req, res, next) => {
   res.status(500).json({ error: 'internal' });
 });`,
    choices: [
      `\`parse\` returns \`undefined\` for invalid input`,
      `\`parse\` throws; the handler turns every error into 500`,
      `\`req.body\` is empty so \`parse\` always fails`,
      `Async handlers cannot throw in Express 5`,
    ],
    answer: 1,
    explanation: `\`schema.parse\` throws a \`ZodError\` on bad input. Express 5 forwards that to the error handler, which answers 500 for every error. Client mistakes should be 400/422 with details, and server faults should be 500.`,
    better: `Use \`safeParse\` at the edge or teach the error handler about validation errors:

\`\`\`js
const r = Body.safeParse(req.body);
if (!r.success) return res.status(400).json({ error: 'invalid', issues: r.error.issues });
// or in the handler: if (err instanceof z.ZodError) return res.status(400).json({ issues: err.issues });
\`\`\`
Wrap it once as \`validate(schema)\` middleware so no route repeats it. Remember: the schema also strips/limits what reaches your DB (mass assignment).`,
  },

  // ───────────── OUTPUT ─────────────
  {
    id: 'express-out-middleware-order',
    topic: 'express', type: 'output', difficulty: 1,
    title: 'Order of middleware logs',
    prompt: `Express 5. A client sends \`GET /x\`. What is logged, in order? (space-separated)`,
    lang: 'js',
    code: `app.use((req, res, next) => { console.log('A'); next(); console.log('A-after'); });
app.use('/x', (req, res, next) => { console.log('B'); next(); });
app.get('/x', (req, res, next) => { console.log('C'); next('route'); },
              (req, res) => { console.log('C2'); res.send('no'); });
app.get('/x', (req, res) => { console.log('D'); res.send('ok'); });
app.use((req, res) => console.log('E'));`,
    answer: 'A B C D A-after',
    explanation: `Handlers run top to bottom. \`next()\` is a plain synchronous call, so code after it runs once everything downstream has returned (hence \`A-after\` last). \`next('route')\` skips the remaining handlers of the same route (\`C2\`) and moves on to the next matching route (\`D\`). \`D\` sends the response, so \`E\` never runs.`,
    better: `Think of \`next()\` as a function call into the rest of the pipeline. This is the same onion model as Koa: code before \`next()\` runs on the way in, code after on the way out (good for timing: \`const t = Date.now(); next(); res.on('finish', ...)\`). Rarely use \`next('route')\`; it is most useful for conditional routes, so seeing it in code deserves a second look.`,
  },
  {
    id: 'express-out-error-skipping',
    topic: 'express', type: 'output', difficulty: 2,
    title: 'Which handlers run after an error?',
    prompt: `Express 5. A request hits this stack. What is logged, in order? (space-separated)`,
    lang: 'js',
    code: `app.use((req, res, next) => { console.log('1'); next(new Error('x')); });
app.use((req, res, next) => { console.log('2'); next(); });
app.use((err, req, res, next) => { console.log('3'); next(); });
app.use((req, res, next) => { console.log('4'); next(); });
app.use((err, req, res, next) => { console.log('5'); res.end(); });
app.use((req, res) => { console.log('6'); res.end('six'); });`,
    answer: '1 3 4 6',
    explanation: `After \`next(err)\` Express skips every normal (3-arg) middleware and runs only error handlers (4 args). Handler \`3\` calls \`next()\` with no argument, which clears the error, so it resumes normal flow: \`4\` runs, and now the error handler \`5\` is skipped because there is no error, then \`6\` responds. Note \`2\` is skipped.`,
    better: `Rule: with an error in flight, only 4-arg functions run; without one, only 3-arg functions run. In an error handler, either respond or call \`next(err)\` to pass it on; calling bare \`next()\` silently swallows the error, a nasty bug in real code. Reading tip: count the parameters of each function in the stack.`,
  },
  {
    id: 'express-out-path-matching',
    topic: 'express', type: 'output', difficulty: 2,
    title: 'Express 5 path matching',
    prompt: `Express 5. Which status codes do these requests get, in order: \`GET /files\`, \`/files/a/b\`, \`/user\`, \`/user/5\`, \`/user/5/6\`? (space-separated; no other routes, default 404 for no match)`,
    lang: 'js',
    code: `app.get('/files/*splat', (req, res) => res.send('files'));
app.get('/user{/:id}', (req, res) => res.send('user'));`,
    answer: '404 200 200 200 404',
    explanation: `\`/*splat\` needs at least one segment after \`/files/\`, so \`/files\` does not match but \`/files/a/b\` does. \`{/:id}\` makes the whole \`/:id\` segment optional, so \`/user\` and \`/user/5\` match, while \`/user/5/6\` has an extra segment and matches nothing. (Express 4's \`?\` and regex tricks are gone.)`,
    better: `Express 5 path syntax cheat sheet: named wildcard \`/*splat\` (1+ segments, array value), \`/{*splat}\` (0+), optional \`{/:id}\`, no \`?\` \`+\` \`(...)\` regex in strings. For constraints like "digits only" validate in the handler (or use a RegExp object as the path). Tip: a route that "should obviously match" but 404s is usually a trailing-slash or optional-segment issue; test the path in isolation.`,
  },
  {
    id: 'express-out-async-throw',
    topic: 'express', type: 'output', difficulty: 2,
    title: 'Async handler throws in Express 5',
    prompt: `Express 5. A client sends \`GET /a\`. What is logged, in order, and what status does the client see? (format: log words then status, e.g. \`a b 200\`)`,
    lang: 'js',
    code: `app.get('/a', async (req, res) => {
  console.log('start');
  await Promise.resolve();
  throw new Error('boom');
});
app.use((err, req, res, next) => {
  console.log('handler');
  res.status(500).end();
});`,
    answer: 'start handler 500',
    explanation: `Express 5 awaits the promise a handler returns; a rejection is passed to \`next(err)\`, so the 4-arg handler runs and answers 500. In Express 4 the rejection was unhandled: no \`handler\` log, a hanging request, and (on modern Node) a crashed process.`,
    better: `On Express 5 you can write \`async\` handlers without try/catch for control flow, and only catch where you can add meaning:

\`\`\`js
app.get('/a', async (req, res) => {
  const user = await db.find(req.params.id);   // rejection -> error handler
  if (!user) return res.sendStatus(404);
  res.json(user);
});
\`\`\`
Caveat: work not awaited by the handler (\`setTimeout\`, fire-and-forget promise, event emitter callback) is still not covered. Those errors need their own \`.catch\`.`,
  },

  // ───────────── CODE ─────────────
  {
    id: 'express-code-run-stack',
    topic: 'express', type: 'code', difficulty: 3, lang: 'js',
    title: 'Express-style stack runner with error handlers',
    prompt: `Implement \`run(stack, req, res)\`, a tiny synchronous version of Express's dispatch. Each entry is a function. **3 params** \`(req, res, next)\` = normal middleware; **4 params** \`(err, req, res, next)\` = error handler (use \`fn.length\`). Calling \`next()\` goes on; \`next(err)\` skips to the next error handler; a **throw** inside a middleware behaves like \`next(err)\`. Calling \`next()\` inside an error handler clears the error. If the stack is exhausted: set \`res.status = 500\` when an error is pending, otherwise \`404\`. Return \`res\`.`,
    starter: `function run(stack, req, res) {
  // your code
  return res;
}`,
    tests: [
      { label: 'runs in order', expr: `run([(q, s, n) => { s.log.push('a'); n(); }, (q, s, n) => { s.log.push('b'); s.status = 200; }], {}, { log: [], status: 0 })`, expected: { log: ['a', 'b'], status: 200 } },
      { label: 'throw jumps to the error handler, skipping normal ones', expr: `run([(q, s, n) => { throw new Error('x'); }, (q, s, n) => { s.log.push('skipped'); n(); }, (e, q, s, n) => { s.log.push('err:' + e.message); s.status = 500; }], {}, { log: [], status: 0 })`, expected: { log: ['err:x'], status: 500 } },
      { label: 'error handlers are skipped when there is no error', expr: `run([(q, s, n) => n(), (e, q, s, n) => { s.log.push('nope'); n(); }, (q, s, n) => { s.log.push('ok'); s.status = 200; }], {}, { log: [], status: 0 })`, expected: { log: ['ok'], status: 200 } },
      { label: 'bare next() in an error handler clears the error', expr: `run([(q, s, n) => n(new Error('e')), (e, q, s, n) => { s.log.push('h'); n(); }, (q, s, n) => { s.log.push('after'); s.status = 200; }], {}, { log: [], status: 0 })`, expected: { log: ['h', 'after'], status: 200 } },
      { label: 'unhandled error -> 500, nothing matched -> 404', expr: `[run([(q, s, n) => n(new Error('e'))], {}, { status: 0 }).status, run([(q, s, n) => n()], {}, { status: 0 }).status]`, expected: [500, 404] },
    ],
    solution: `function run(stack, req, res) {
  let i = 0;
  function next(err) {
    const fn = stack[i++];
    if (!fn) { res.status = err ? 500 : 404; return; }
    const isErrorHandler = fn.length === 4;
    if (err && !isErrorHandler) return next(err);
    if (!err && isErrorHandler) return next();
    try {
      if (err) fn(err, req, res, next); else fn(req, res, next);
    } catch (e) {
      next(e);
    }
  }
  next();
  return res;
}`,
    explanation: `A shared index plus a recursive \`next(err)\` is all the router does. The arity check is why Express insists on exactly 4 parameters, and why an error handler declared with 3 is silently treated as normal middleware. \`try/catch\` around each call is how sync throws become \`next(err)\`; Express 5 adds the same for returned promises.`,
    better: `Notice the first thing \`next\` does is decide "does this function fit the current state (error / no error)?", which is why bare \`next()\` in an error handler swallows the error. Reading tip: when debugging "why didn't my middleware run", mentally run this loop: is there an error in flight, and does the arity match?`,
  },
  {
    id: 'express-code-match-path',
    topic: 'express', type: 'code', difficulty: 1, lang: 'js',
    title: 'Match a route path with :params',
    prompt: `Write \`matchPath(pattern, path)\`. Segments starting with \`:\` capture a value. Return an object of params if the path matches, otherwise \`null\`. Segment counts must be equal, static segments must match exactly, and captured values are URL-decoded (\`decodeURIComponent\`). Ignore a trailing slash on the path.`,
    starter: `function matchPath(pattern, path) {
  // your code
}`,
    tests: [
      { label: 'single param', expr: `matchPath('/users/:id', '/users/42')`, expected: { id: '42' } },
      { label: 'two params, static between', expr: `matchPath('/a/:x/b/:y', '/a/1/b/2')`, expected: { x: '1', y: '2' } },
      { label: 'static mismatch is null', expr: `matchPath('/users/:id', '/posts/42')`, expected: null },
      { label: 'different length is null', expr: `[matchPath('/users/:id', '/users'), matchPath('/users/:id', '/users/1/edit')]`, expected: [null, null] },
      { label: 'decodes values and ignores trailing slash', expr: `matchPath('/tags/:name', '/tags/hello%20world/')`, expected: { name: 'hello world' } },
    ],
    solution: `function matchPath(pattern, path) {
  const split = (s) => s.split('/').filter(Boolean);
  const p = split(pattern);
  const u = split(path);
  if (p.length !== u.length) return null;
  const params = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(u[i]);
    else if (p[i] !== u[i]) return null;
  }
  return params;
}`,
    explanation: `A router is a loop over segments: capture the \`:name\` ones, compare the rest. Express 5 compiles patterns with path-to-regexp for speed and extra syntax, but the contract (params are strings, decoded) is the same.`,
    better: `Because params are always decoded **strings**, "/users/:id" gives \`"42"\`, not \`42\`. Convert and validate in the handler. Reading tip: route order matters because the first match wins, so \`/users/:id\` placed above \`/users/me\` swallows \`/users/me\` with \`id = "me"\`.`,
  },
  {
    id: 'express-code-rate-limiter',
    topic: 'express', type: 'code', difficulty: 2, lang: 'js',
    title: 'Fixed-window rate limiter',
    prompt: `Implement \`createLimiter({ limit, windowMs })\` returning \`check(key, now)\`. Time is passed in so it is testable. Windows are aligned: window start = \`Math.floor(now / windowMs) * windowMs\`. Each key may make \`limit\` requests per window. Return \`{ allowed, remaining, retryAfterMs }\`: \`remaining\` after counting this call (never below 0); \`retryAfterMs\` is the time until the window ends when blocked, otherwise \`0\`. Blocked calls do not increase the count.`,
    starter: `function createLimiter({ limit, windowMs }) {
  return function check(key, now) {
    // your code
  };
}`,
    tests: [
      { label: 'counts down remaining', expr: `(() => { const c = createLimiter({ limit: 3, windowMs: 1000 }); return [c('a', 0), c('a', 10)]; })()`, expected: [{ allowed: true, remaining: 2, retryAfterMs: 0 }, { allowed: true, remaining: 1, retryAfterMs: 0 }] },
      { label: 'blocks over the limit with retryAfterMs', expr: `(() => { const c = createLimiter({ limit: 2, windowMs: 1000 }); c('a', 0); c('a', 10); return c('a', 20); })()`, expected: { allowed: false, remaining: 0, retryAfterMs: 980 } },
      { label: 'new window resets', expr: `(() => { const c = createLimiter({ limit: 1, windowMs: 1000 }); c('a', 0); c('a', 500); return c('a', 1000); })()`, expected: { allowed: true, remaining: 0, retryAfterMs: 0 } },
      { label: 'keys are independent', expr: `(() => { const c = createLimiter({ limit: 1, windowMs: 1000 }); c('a', 0); return [c('a', 1).allowed, c('b', 1).allowed]; })()`, expected: [false, true] },
    ],
    solution: `function createLimiter({ limit, windowMs }) {
  const hits = new Map();
  return function check(key, now) {
    const start = Math.floor(now / windowMs) * windowMs;
    let entry = hits.get(key);
    if (!entry || entry.start !== start) {
      entry = { start, count: 0 };
      hits.set(key, entry);
    }
    if (entry.count >= limit) {
      return { allowed: false, remaining: 0, retryAfterMs: start + windowMs - now };
    }
    entry.count++;
    return { allowed: true, remaining: limit - entry.count, retryAfterMs: 0 };
  };
}`,
    explanation: `One counter per key per window, reset when the window id changes. It is O(1) memory per active key. The weakness is the boundary: a client can send \`limit\` requests at the end of one window and \`limit\` more at the start of the next (2x burst).`,
    better: `For smoother limits use a sliding-window log/counter or a token bucket (\`refill rate + burst size\`). In production use \`express-rate-limit\` with a Redis store so counts are shared between instances, and remember the key choice (IP behind a proxy needs \`trust proxy\`; per-user is better after login). Also evict old keys, since this Map grows forever.`,
  },
  {
    id: 'express-code-cursor',
    topic: 'express', type: 'code', difficulty: 1, lang: 'js',
    title: 'Opaque pagination cursor',
    prompt: `Cursor pagination hands clients an opaque token. Implement \`encodeCursor(obj)\` → a string made only of hex characters (the JSON text, each character as 2-digit hex of its char code; assume ASCII), and \`decodeCursor(str)\` which reverses it. \`decodeCursor\` returns \`null\` (never throws) for anything that is not a valid cursor, including garbage, non-hex or invalid JSON.`,
    starter: `function encodeCursor(obj) {
  // your code
}
function decodeCursor(str) {
  // your code
}`,
    tests: [
      { label: 'round trip', expr: `decodeCursor(encodeCursor({ id: 42, t: '2024-01-01' }))`, expected: { id: 42, t: '2024-01-01' } },
      { label: 'only hex characters', expr: `/^[0-9a-f]+$/.test(encodeCursor({ id: 1 }))`, expected: true },
      { label: 'known encoding', expr: `encodeCursor({})`, expected: '7b7d' },
      { label: 'garbage returns null', expr: `[decodeCursor('zzzz'), decodeCursor('abc'), decodeCursor('')]`, expected: [null, null, null] },
      { label: 'valid hex but not JSON returns null', expr: `decodeCursor('6869')`, expected: null },
    ],
    solution: `function encodeCursor(obj) {
  return JSON.stringify(obj).split('').map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
}
function decodeCursor(str) {
  if (typeof str !== 'string' || !str || str.length % 2 !== 0 || !/^[0-9a-f]+$/.test(str)) return null;
  try {
    const json = str.match(/../g).map((h) => String.fromCharCode(parseInt(h, 16))).join('');
    return JSON.parse(json);
  } catch {
    return null;
  }
}`,
    explanation: `The cursor is just the sort key of the last row, wrapped so clients treat it as opaque. Decoding is the part that faces the internet, so it must never throw: a bad cursor is a client error (400), not a 500.`,
    better: `Real code uses base64url (\`Buffer.from(JSON.stringify(o)).toString('base64url')\`). Opaque does not mean trusted: validate the decoded shape (types of \`id\`, \`t\`) before it reaches SQL, and use parameters. If the cursor must not be tampered with, sign it with an HMAC. Opacity lets you change the sort key later without breaking clients.`,
  },
  {
    id: 'express-code-parse-range',
    topic: 'express', type: 'code', difficulty: 2, lang: 'js',
    title: 'Parse a Range header',
    prompt: `Video and download endpoints answer \`Range: bytes=...\` with 206. Implement \`parseRange(header, size)\` for a single byte range: \`"bytes=0-99"\` → \`{ start: 0, end: 99 }\`; \`"bytes=500-"\` → from 500 to the last byte; \`"bytes=-100"\` → the last 100 bytes; an \`end\` beyond the file is clamped to \`size - 1\`. Return \`null\` for malformed or unsatisfiable ranges (start ≥ size, start > end), which should become a 416.`,
    starter: `function parseRange(header, size) {
  // your code
}`,
    tests: [
      { label: 'closed range', expr: `parseRange('bytes=0-99', 1000)`, expected: { start: 0, end: 99 } },
      { label: 'open-ended range', expr: `parseRange('bytes=500-', 1000)`, expected: { start: 500, end: 999 } },
      { label: 'suffix range', expr: `parseRange('bytes=-100', 1000)`, expected: { start: 900, end: 999 } },
      { label: 'end is clamped', expr: `parseRange('bytes=900-5000', 1000)`, expected: { start: 900, end: 999 } },
      { label: 'invalid or unsatisfiable is null', expr: `[parseRange('bytes=1000-1100', 1000), parseRange('bytes=50-10', 1000), parseRange('items=0-1', 1000), parseRange('bytes=abc', 1000)]`, expected: [null, null, null, null] },
    ],
    solution: `function parseRange(header, size) {
  const m = /^bytes=(\\d*)-(\\d*)$/.exec(header ?? '');
  if (!m || (m[1] === '' && m[2] === '')) return null;
  let start;
  let end;
  if (m[1] === '') {
    const n = Number(m[2]);
    if (n === 0) return null;
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) return null;
  return { start, end };
}`,
    explanation: `Three syntaxes (\`a-b\`, \`a-\`, \`-n\`), clamping, and a validity check. Browsers and video players depend on this for seeking and resuming downloads.`,
    better: `In Express, \`res.sendFile\` and \`express.static\` already handle ranges and ETags, so write this only for custom streams. Pair it with \`Accept-Ranges: bytes\`, answer \`206\` with \`Content-Range: bytes start-end/size\`, and use \`fs.createReadStream(path, { start, end })\` rather than reading the file into memory. Respond 416 with \`Content-Range: bytes */size\` for null.`,
  },
  {
    id: 'express-code-validate-body',
    topic: 'express', type: 'code', difficulty: 3, lang: 'js',
    title: 'Validate a body against a tiny schema',
    prompt: `Implement \`validate(schema, body)\`. \`schema\` maps field → type string \`'string' | 'number' | 'boolean'\`; a trailing \`?\` (e.g. \`'number?'\`) marks it optional. Return \`{ ok: true, value }\` where \`value\` contains **only the schema's fields** (unknown fields are stripped), or \`{ ok: false, errors }\` where \`errors\` is an array of \`"field: message"\` strings for **all** problems (don't stop at the first): \`"required"\` if missing/undefined, \`"expected number"\` for a wrong type. \`NaN\` is not a valid number. A non-object body is \`{ ok: false, errors: ['body: expected object'] }\`.`,
    starter: `function validate(schema, body) {
  // your code
}`,
    tests: [
      { label: 'valid body, unknown fields stripped', expr: `validate({ name: 'string', age: 'number?' }, { name: 'Ayu', age: 30, isAdmin: true })`, expected: { ok: true, value: { name: 'Ayu', age: 30 } } },
      { label: 'optional field may be absent', expr: `validate({ name: 'string', age: 'number?' }, { name: 'Ayu' })`, expected: { ok: true, value: { name: 'Ayu' } } },
      { label: 'collects every error', expr: `validate({ name: 'string', age: 'number', ok: 'boolean' }, { age: '30', ok: true })`, expected: { ok: false, errors: ['name: required', 'age: expected number'] } },
      { label: 'NaN is not a number', expr: `validate({ n: 'number' }, { n: NaN })`, expected: { ok: false, errors: ['n: expected number'] } },
      { label: 'non-object body', expr: `[validate({ a: 'string' }, null).errors, validate({ a: 'string' }, [1]).errors]`, expected: [['body: expected object'], ['body: expected object']] },
    ],
    solution: `function validate(schema, body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, errors: ['body: expected object'] };
  }
  const value = {};
  const errors = [];
  for (const [field, spec] of Object.entries(schema)) {
    const optional = spec.endsWith('?');
    const type = optional ? spec.slice(0, -1) : spec;
    const v = body[field];
    if (v === undefined) {
      if (!optional) errors.push(field + ': required');
      continue;
    }
    const good = typeof v === type && !(type === 'number' && Number.isNaN(v));
    if (!good) errors.push(field + ': expected ' + type);
    else value[field] = v;
  }
  return errors.length ? { ok: false, errors } : { ok: true, value };
}`,
    explanation: `Validation at the edge does three jobs: rejects bad input with a clear 400/422, **narrows** the data to what you expect (types), and **strips** everything else so a client cannot set \`isAdmin\` (mass assignment).`,
    better: `Use zod/valibot rather than writing this, but know what they do:

\`\`\`js
const Body = z.object({ name: z.string(), age: z.number().optional() });
const r = Body.safeParse(req.body);           // strips unknown keys by default
if (!r.success) return res.status(400).json({ issues: r.error.issues });
\`\`\`
Always use the **parsed** value (\`r.data\`), never the original \`req.body\` afterwards. Reading tip: if a handler spreads \`req.body\` straight into a DB call, ask what fields a malicious client could add.`,
  },

  // ───────────── EXPLAIN ─────────────
  {
    id: 'express-explain-graceful-shutdown',
    topic: 'express', type: 'explain', difficulty: 3,
    title: 'Graceful shutdown on deploy',
    prompt: `Your container gets \`SIGTERM\` on every deploy and users see dropped requests and 502s. Explain how to shut an Express server down gracefully and why each step matters.`,
    keyPoints: [
      `Handle \`SIGTERM\` (and \`SIGINT\`): stop accepting new connections with \`server.close()\` instead of \`process.exit()\` immediately`,
      `Let in-flight requests finish; \`server.close\` waits for open connections, and keep-alive idle sockets need \`server.closeIdleConnections()\``,
      `Fail the readiness check first (or briefly delay) so the load balancer stops routing new traffic here`,
      `Close dependencies after the HTTP server is drained: DB pool, Redis, queues, flush logs`,
      `Add a hard timeout (e.g. 10-30 s, below the orchestrator's kill grace period) that forces exit with a non-zero code, so one stuck request cannot hang the deploy`,
    ],
    modelAnswer: `On SIGTERM, flip a "shutting down" flag so the readiness endpoint returns 503 and the load balancer drains this instance. Call \`server.close(cb)\` to stop accepting new connections; Node waits for active requests to complete, and \`server.closeIdleConnections()\` drops idle keep-alive sockets that would otherwise block \`close\` until they time out. When the callback fires, close the DB pool and other clients, then \`process.exit(0)\`. Start a \`setTimeout(() => process.exit(1), 15000).unref()\` as a safety net shorter than the orchestrator's grace period (Kubernetes default 30 s), so a stuck request cannot block the rollout. Just exiting on SIGTERM drops in-flight requests, which is exactly the 502s you see.`,
    explanation: `Graceful shutdown is "stop taking new work, finish current work, release resources, then exit".`,
    better: `Skeleton:

\`\`\`js
const server = app.listen(port);
let closing = false;
app.get('/ready', (req, res) => res.sendStatus(closing ? 503 : 200));
process.on('SIGTERM', () => {
  closing = true;
  setTimeout(() => process.exit(1), 15_000).unref();
  server.close(async () => { await db.end(); process.exit(0); });
  server.closeIdleConnections();
});
\`\`\`
Reading tip: when reviewing a service, search for \`SIGTERM\`. If it is absent, every deploy is dropping requests.`,
  },
  {
    id: 'express-explain-request-id-logging',
    topic: 'express', type: 'explain', difficulty: 2,
    title: 'Request ids and structured logs',
    prompt: `A user reports an error at 14:02 and your logs are lines of free text from many concurrent requests. Explain how request ids and structured logging fix this and how you would add them in Express.`,
    keyPoints: [
      `Generate (or accept from a trusted proxy header) a unique id per request in the first middleware and set it on \`req.id\` and an \`X-Request-Id\` response header`,
      `Log as JSON (one object per line) with fields like \`reqId\`, \`method\`, \`path\`, \`status\`, \`durationMs\`, not interpolated strings`,
      `Structured logs are searchable and aggregatable (filter by reqId, compute p95 per route) while text lines are not`,
      `Log the request line at completion using \`res.on('finish')\` so status and duration are known; log errors in the error handler with the same id`,
      `Never log secrets or whole bodies (passwords, tokens, PII); redact headers like \`Authorization\``,
    ],
    modelAnswer: `Put a middleware at the top that does \`req.id = req.get('x-request-id') ?? crypto.randomUUID()\` and sets the response header, so the client can quote it in a bug report. Use a logger such as pino (or pino-http) that writes JSON lines; a child logger bound to the request id carries \`reqId\` on every line, including those from the error handler. On \`res.on('finish')\` log method, route, status and duration. Then "the error at 14:02" becomes one query by id that shows the full path of that request across middleware, DB calls and downstream services (pass the id on in outgoing headers). Redact secrets and avoid logging full bodies.`,
    explanation: `Concurrent requests interleave in logs; an id is the thread that lets you pull one request back out.`,
    better: `Use AsyncLocalStorage so deep code can log with the id without passing \`req\` around:

\`\`\`js
const als = new AsyncLocalStorage();
app.use((req, res, next) => als.run({ reqId: req.id }, next));
const log = () => logger.child({ reqId: als.getStore()?.reqId });
\`\`\`
Reading tip: when reading production code, ask "if this fails at 3am, which line tells me which request it was?"`,
  },
  {
    id: 'express-explain-validate-at-edge',
    topic: 'express', type: 'explain', difficulty: 1,
    title: 'Why validate at the edge with zod',
    prompt: `A teammate says "TypeScript already types \`req.body\`, so validation is redundant". Explain why that is wrong and where to validate.`,
    keyPoints: [
      `TypeScript types are erased at runtime; \`req.body\` is untrusted JSON from the network, and a cast (\`as User\`) only silences the compiler`,
      `Validate once, at the boundary (middleware or first line of a handler), so everything inside can trust the data`,
      `A schema (zod) gives the runtime check and the static type from one definition, via \`z.infer\``,
      `Parsing strips unknown fields, preventing mass assignment (client setting \`role: 'admin'\`), and coerces strings from query/params to numbers`,
      `Return 400/422 with field errors instead of letting bad data cause a 500 or reach the database`,
    ],
    modelAnswer: `Types describe what you hope arrives; the network can send anything. \`req.body as CreateUser\` is a promise to the compiler, not a check. Define a zod schema, parse in a small \`validate(schema)\` middleware, put the result on \`req.valid\`, and let handlers use it. \`z.infer<typeof Schema>\` then gives you the TypeScript type for free, so there is a single source of truth. Parsing also drops unexpected keys and converts types, and failures become a clear 400 with issues instead of a crash or a bad DB row.`,
    explanation: `Static types cover your code; schemas cover the data that enters it.`,
    better: `A reusable edge validator:

\`\`\`js
const validate = (schema, where = 'body') => (req, res, next) => {
  const r = schema.safeParse(req[where]);
  if (!r.success) return res.status(400).json({ issues: r.error.issues });
  req[where] = r.data; next();
};
router.post('/users', validate(CreateUser), createUser);
\`\`\`
Note: in Express 5 \`req.query\` is a getter, so store parsed query on another property such as \`req.valid.query\`. Reading tip: every \`as\` cast on external data is a missing validation.`,
  },
  {
    id: 'express-explain-streaming-timeouts',
    topic: 'express', type: 'explain', difficulty: 2,
    title: 'Streaming a big export safely',
    prompt: `An endpoint builds a 500 MB CSV in memory with \`res.send(csv)\` and sometimes runs for minutes. Explain a better design with streaming, and what you must handle (errors, disconnects, timeouts).`,
    keyPoints: [
      `Stream from the source (DB cursor, file) to the response so memory stays flat: \`pipeline(source, transform, res)\` rather than building a string`,
      `\`stream.pipeline\` handles backpressure (slow clients) and destroys all streams on error, unlike manual \`.pipe()\``,
      `Set headers first (\`Content-Type\`, \`Content-Disposition\`); once bytes are sent you can no longer change status, so mid-stream errors must destroy the connection`,
      `Detect client disconnects (\`res.on('close')\` or \`AbortSignal\`) and cancel the DB query/stream to stop wasting work`,
      `Mind timeouts: server/proxy timeouts (and \`server.requestTimeout\`), and consider a background job + download link for very long exports`,
    ],
    modelAnswer: `Don't materialise the file. Open a DB cursor or read stream, pipe it through a row-to-CSV transform, and \`await pipeline(rows, toCsv, res)\` from an async handler. Backpressure keeps memory low even with slow clients, and \`pipeline\` tears everything down on error. Send \`Content-Type: text/csv\` and \`Content-Disposition\` before the first byte. Once streaming has started a 500 is impossible, so on failure the stream is destroyed and the client sees a truncated download; log it and ideally include a row count or checksum. Cancel the query when the client goes away, and check proxy idle timeouts. For exports taking minutes, queue a job, write to object storage and notify the user with a link.`,
    explanation: `Streaming turns O(file size) memory into O(chunk size) and starts delivering immediately.`,
    better: `

\`\`\`js
import { pipeline } from 'node:stream/promises';
app.get('/export.csv', async (req, res) => {
  res.type('text/csv').attachment('export.csv');
  await pipeline(db.stream('SELECT * FROM events'), toCsv(), res);   // errors -> Express 5 error handler
});
\`\`\`
If headers were already sent the default handler closes the socket for you; handle that case in your error handler with \`if (res.headersSent) return next(err)\`. Reading tip: \`res.send(bigValue)\` plus a large query is the classic OOM; look for \`await\` of a full result set before sending.`,
  },
  {
    id: 'express-explain-idempotency-keys',
    topic: 'express', type: 'explain', difficulty: 3,
    title: 'Idempotency keys for POST /payments',
    prompt: `A mobile client times out on \`POST /payments\` and retries, sometimes charging twice. Explain how an \`Idempotency-Key\` header solves this and how the server should implement it.`,
    keyPoints: [
      `POST is not idempotent by nature; a timeout leaves the client not knowing whether the server processed it, so retries risk duplicates`,
      `Client generates a unique key (UUID) per logical operation and sends the same key on every retry`,
      `Server stores key → result (status and body), and replays the stored response for a repeated key instead of re-executing`,
      `The key must be claimed atomically (unique constraint / SET NX) so two concurrent retries cannot both run; the second waits or gets 409`,
      `Bind the key to the user and a hash of the request body; same key with a different body is an error (422/409); expire keys after a window (e.g. 24h)`,
    ],
    modelAnswer: `The client creates a UUID per payment attempt and sends it as \`Idempotency-Key\` on the first request and every retry. On arrival the server inserts a row (user, key, body hash, status 'in_progress') with a unique constraint; if the insert succeeds it runs the payment and saves the response against the key. If the key exists and is complete with the same body hash, it returns the stored response verbatim; if in progress it returns 409 (or waits); if the body hash differs it rejects, since the key was reused. Keys expire after a day or so. This turns "at-least-once delivery" from the network into "effectively once" processing.`,
    explanation: `Idempotency is what makes retries safe, and safe retries are required whenever networks can fail after the server did the work.`,
    better: `Sketch:

\`\`\`js
const claimed = await db.insertIfAbsent('idem', { key, userId, hash, status: 'pending' });
if (!claimed) {
  const row = await db.get('idem', key);
  if (row.hash !== hash) return res.status(422).json({ error: 'key reused' });
  return row.status === 'done' ? res.status(row.code).json(row.body) : res.sendStatus(409);
}
\`\`\`
Better still: make the unit of work itself idempotent (a unique constraint on an order id) so retries cannot double-write even if your key store fails. Reading tip: any endpoint that moves money or sends messages and is not idempotent is a latent bug.`,
  },
];
