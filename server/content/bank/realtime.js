// More realtime questions. Same shape as the core files; see server/content/README.md.
export default [
  // ───────────── MCQ ─────────────
  {
    id: 'rt-pick-transport-rare',
    topic: 'realtime', type: 'mcq', difficulty: 1,
    title: 'Does this even need a socket?',
    prompt: 'An admin page shows "report ready" status. A report finishes every few minutes, and a 10-second delay is acceptable. Which is the best fit?',
    choices: [
      'Poll `GET /reports/status` every 5-10 seconds',
      'A WebSocket server with rooms per report',
      'WebTransport over HTTP/3 with datagrams',
      'Long-lived SSE with Redis pub/sub behind it',
    ],
    answer: 0,
    explanation: 'Polling is stateless, cacheable, works with every proxy and scales like any other GET. When updates are rare and latency tolerance is seconds, a persistent connection costs more (memory per client, reconnect logic, sticky routing, idle timeouts) than it saves.',
    better: 'Escalation ladder: **polling** (simple, rare updates) -> **long polling** (lower latency, still plain HTTP) -> **SSE** (server push, one-way) -> **WebSocket** (two-way, chatty) -> **WebTransport** (streams/datagrams, niche). Pick the lowest rung that meets the latency need. Code-reading tip: when AI proposes a socket layer, ask "what is the required latency and who sends?"',
  },
  {
    id: 'rt-ws-101',
    topic: 'realtime', type: 'mcq', difficulty: 1,
    title: 'How a WebSocket starts',
    prompt: 'A browser opens `new WebSocket("wss://x.com/ws")`. What actually happens on the wire first?',
    choices: [
      'An HTTP GET with `Upgrade: websocket`; server replies `101`',
      'A raw TCP connection that skips HTTP and sends frames',
      'A POST with a JSON body, answered by `200 OK`',
      'A UDP handshake that negotiates a frame size',
    ],
    answer: 0,
    explanation: 'The handshake is an ordinary HTTP/1.1 GET carrying `Upgrade: websocket`, `Connection: Upgrade`, `Sec-WebSocket-Key` and `Sec-WebSocket-Version: 13`. The server answers `101 Switching Protocols` with `Sec-WebSocket-Accept`; after that the same TCP connection carries WebSocket frames, not HTTP.',
    better: 'In DevTools -> Network -> WS you can see the 101 and the frames. If you see 200, 400 or 426 instead of 101, a proxy or server did not forward the `Upgrade` headers. That is the first thing to check when "WebSockets work locally but not in prod".',
  },
  {
    id: 'rt-ws-accept-purpose',
    topic: 'realtime', type: 'mcq', difficulty: 2,
    title: 'What is Sec-WebSocket-Accept for?',
    prompt: 'The server answers the handshake with `Sec-WebSocket-Accept`, computed as base64(SHA-1(key + a fixed GUID)). What does that header achieve?',
    choices: [
      'It authenticates the user to the server',
      'It encrypts all following frames with the key',
      'It proves the server really understood the WS upgrade',
      'It stops other websites from opening the socket',
    ],
    answer: 2,
    explanation: 'It is a proof-of-understanding: the server shows it read this specific request, so a plain HTTP server or caching proxy cannot accidentally "accept" an upgrade it does not speak. It is **not** authentication, encryption (that is TLS / `wss://`) or origin protection (that is the `Origin` header check).',
    better: 'Do not confuse three layers: handshake sanity (`Sec-WebSocket-Accept`), transport security (`wss://`), and access control (cookies/tickets + `Origin` check). Code-reading tip: if a diff "secures" a socket by touching the key/accept header, it is a red flag; libraries compute it for you.',
  },
  {
    id: 'rt-close-1006',
    topic: 'realtime', type: 'mcq', difficulty: 1,
    title: 'Close code 1006',
    prompt: 'Your client logs `onclose` with `code: 1006` right after a deploy. What does 1006 mean?',
    choices: [
      'Server rejected the message as too big',
      'The server asked clients to go away deliberately',
      'The server hit an unexpected internal error',
      'The connection dropped with no close frame at all',
    ],
    answer: 3,
    explanation: '1006 is **abnormal closure**: it is never sent on the wire. The browser reports it locally when the TCP connection vanished without a close frame (crash, network loss, proxy killing it, TLS failure). Other codes: 1000 normal, 1001 going away (server shutting down / page navigating), 1008 policy violation, 1009 message too big, 1011 internal server error.',
    better: 'Treat 1006 and 1001 as "reconnect with backoff + jitter"; treat 1008 or app codes in 4000-4999 (e.g. auth failed) as "do not blindly retry". Branch on `event.code` instead of one blanket `onclose = reconnect`.',
  },
  {
    id: 'rt-close-1008',
    topic: 'realtime', type: 'mcq', difficulty: 2,
    title: 'Rejecting a bad token on a live socket',
    prompt: 'A client sends an expired token in its first message. Which server reaction is most correct?',
    choices: [
      'Close with 1008 (or a 4xxx code) and a short reason',
      'Close with 1011 so the client retries immediately',
      'Keep it open and silently ignore every later message',
      'Close with 1000 so it looks like a clean shutdown',
    ],
    answer: 0,
    explanation: '1008 means policy violation; app-specific 4000-4999 codes let you say "token expired" explicitly. The client can then refresh the token or log out instead of retrying in a loop. 1011 and 1001 invite blind reconnects; 1000 hides the failure; ignoring messages leaves a zombie connection.',
    better: 'Define a tiny table of close codes shared by client and server (e.g. `4001 = auth expired`, `4003 = forbidden`). The client reconnect logic then reads: retry on 1001/1006/1011, refresh-then-retry on 4001, stop on 1008/4003.',
  },
  {
    id: 'rt-ordering',
    topic: 'realtime', type: 'mcq', difficulty: 1,
    title: 'Ordering guarantees',
    prompt: 'Which statement about WebSocket message ordering is correct?',
    choices: [
      'Messages are ordered across reconnects automatically',
      'Messages on one connection arrive in send order',
      'Binary frames may overtake text frames in flight',
      'Order is only guaranteed if you use `wss://`',
    ],
    answer: 1,
    explanation: 'A WebSocket rides on one TCP connection, so messages on it are delivered in order and without gaps while it lives. Across a reconnect there is a new connection with no memory: messages sent while you were gone are lost, and the order relative to the old connection is unknown. Multiple servers/rooms also have no global order.',
    better: 'Add a per-stream **sequence number** (or monotonically increasing id) to messages. The client tracks the last one, detects gaps, and on reconnect asks "resend after seq N". Ordering inside a connection is free; ordering across connections you must build.',
  },
  {
    id: 'rt-buffered-amount',
    topic: 'realtime', type: 'mcq', difficulty: 2,
    title: 'ws.send() returns immediately',
    prompt: 'A browser app calls `ws.send(chunk)` in a tight loop for a 2 GB upload on a slow link. Memory balloons. What is the right fix?',
    choices: [
      'Use `await ws.send(chunk)` so each send finishes',
      'Compress each chunk with gzip before sending it',
      'Switch to text frames, which are not buffered',
      'Pause while `ws.bufferedAmount` exceeds a threshold',
    ],
    answer: 3,
    explanation: '`send()` only queues data and returns `undefined`; there is nothing to await. `bufferedAmount` reports bytes queued but not yet handed to the network. Sending faster than the link drains makes it grow without bound. Polling it (or sending in small batches on a timer) is the browser-side backpressure mechanism.',
    better: '```js\nasync function pump(ws, chunks) {\n  for (const c of chunks) {\n    while (ws.bufferedAmount > 1_000_000) await new Promise(r => setTimeout(r, 20));\n    ws.send(c);\n  }\n}\n```\nOn the Node `ws` server the same idea is `ws.bufferedAmount` or the send callback. For large files, prefer plain HTTP upload (resumable, native backpressure) over a WebSocket.',
  },
  {
    id: 'rt-auth-headers',
    topic: 'realtime', type: 'mcq', difficulty: 1,
    title: 'Authorization header on a browser WebSocket',
    prompt: 'You try `new WebSocket(url, { headers: { Authorization } })` in the browser. Why does it not work, and what is the cleanest alternative?',
    choices: [
      'Needs `wss://`; send the JWT as a custom subprotocol',
      'Headers are blocked by CORS; add `Access-Control-Allow-Headers`',
      'The browser API has no header option; use cookies or a ticket',
      'Browsers allow headers on HTTP/2 only; downgrade to HTTP/1.1',
    ],
    answer: 2,
    explanation: 'The browser `WebSocket` constructor takes only a URL and subprotocols; you cannot set arbitrary headers (Node clients can). Options: **cookies** (sent automatically, so check `Origin`), a **short-lived single-use ticket** in the query string obtained via an authenticated HTTP call, or send a token as the **first message**.',
    better: 'Ticket flow: `POST /ws-ticket` (normal auth) -> `{ticket}` valid ~30s, single use -> `new WebSocket(url + "?ticket=" + t)`. Query strings get logged, so never put a long-lived JWT there. Smuggling tokens in `Sec-WebSocket-Protocol` works but is a hack.',
  },
  {
    id: 'rt-last-event-id',
    topic: 'realtime', type: 'mcq', difficulty: 2,
    title: 'EventSource reconnect behaviour',
    prompt: 'An `EventSource` connection drops after the server sent events with `id: 41` and `id: 42`. What does the browser do on its own?',
    choices: [
      'Fires `error` and stays closed until you call `new EventSource`',
      'Reconnects after `retry` ms with header `Last-Event-ID: 42`',
      'Reconnects at once and re-fetches events 1 through 42',
      'Reconnects with `Last-Event-ID: 41`, the second-last event',
    ],
    answer: 1,
    explanation: 'EventSource reconnects automatically (default delay a few seconds, overridable by the `retry:` field) and sends the last received `id` in a `Last-Event-ID` request header. The server is responsible for replaying everything after 42; the browser does not store events for you.',
    better: 'Server side: read `req.headers["last-event-id"]`, query events with `id > that`, write them first, then continue live. Make ids monotonic (a DB sequence or timestamp+counter) so "greater than" is meaningful. Code-reading tip: an SSE endpoint that never writes `id:` lines has no resume story.',
  },
  {
    id: 'rt-sse-six-connections',
    topic: 'realtime', type: 'mcq', difficulty: 2,
    title: 'SSE works in one tab, hangs in many',
    prompt: 'Users with ~7 tabs open report that pages stop loading data. Each tab holds one `EventSource` to the same origin over HTTP/1.1. Likely cause and best fix?',
    choices: [
      'Browser limit of ~6 connections per origin; serve over HTTP/2',
      'EventSource allows one stream per browser; use WebSockets',
      'Node caps response streams at 6; raise the `highWaterMark`',
      'The server runs out of file descriptors; add more RAM',
    ],
    answer: 0,
    explanation: 'Under HTTP/1.1 browsers allow about 6 concurrent connections per origin, and every open SSE stream occupies one for as long as it lives, even across tabs. HTTP/2 multiplexes streams over one connection (typically ~100 concurrent streams by default), which removes the problem.',
    better: 'Fix: enable HTTP/2 (or HTTP/3) at your proxy/CDN. Workarounds: one SSE per tab fanned out via `BroadcastChannel`/SharedWorker, or a single multiplexed stream carrying a `channel` field. Always test realtime features with several tabs and DevTools throttling.',
  },
  {
    id: 'rt-sse-204',
    topic: 'realtime', type: 'mcq', difficulty: 3,
    title: 'How to tell EventSource to stop',
    prompt: 'A user logs out. The server wants the browser\'s `EventSource` to stop reconnecting forever. What does the spec say works from the server side?',
    choices: [
      'Send an event named `close`; EventSource obeys it',
      'Respond `204 No Content`; the client closes for good',
      'Send `retry: 0`, which disables further reconnects',
      'Drop the TCP connection so the client sees EOF',
    ],
    answer: 1,
    explanation: 'EventSource treats HTTP 204 (and any non-200 status or wrong `Content-Type`) as a failure that closes the connection with no auto-reconnect. A mere network drop or EOF triggers reconnect, `retry: 0` just means "reconnect immediately", and there is no built-in `close` event.',
    better: 'Client-side you can always call `es.close()`; do it in logout and in React effect cleanup. Server-side, return 204 (or 401/403) to stop a stale client, and use an app-level event (`event: logout`) when you want the client code to react.',
  },
  {
    id: 'rt-redis-fanout',
    topic: 'realtime', type: 'mcq', difficulty: 2,
    title: 'Chat works on one node, not on three',
    prompt: 'After scaling the WebSocket server to 3 instances, users in the same room sometimes do not see each other\'s messages. Each instance broadcasts to its own local sockets. Fix?',
    choices: [
      'Enable sticky sessions so one room lives on one node',
      'Publish to Redis; every node subscribes and fans out locally',
      'Have clients open sockets to all three nodes at once',
      'Raise the load balancer idle timeout to five minutes',
    ],
    answer: 1,
    explanation: 'Sockets are spread across nodes, and a node only knows its own. A shared pub/sub backplane (Redis, NATS, Kafka) lets any node publish a room message; every node receives it and writes to its local members. Sticky sessions only pin one client to one node; they do not bring room members together.',
    better: 'Pattern: `socket.on("msg") -> redis.publish("room:42", json)`; each node: `sub.subscribe("room:*")` -> `rooms.get(room)?.forEach(ws => ws.send(json))`. Socket.IO ships this as the Redis adapter. Remember pub/sub is fire-and-forget, so nodes that were disconnected miss messages.',
  },
  {
    id: 'rt-sticky-sessions',
    topic: 'realtime', type: 'mcq', difficulty: 3,
    title: 'When sticky sessions are required',
    prompt: 'Behind a load balancer, Socket.IO clients intermittently fail with "session ID unknown" errors, mostly on first connect. Why?',
    choices: [
      'Redis rejects connections from unknown node IDs',
      'The LB rotates TLS certificates between requests',
      'Long-polling requests land on different nodes mid-session',
      'WebSocket frames are being delivered out of order',
    ],
    answer: 2,
    explanation: 'Socket.IO often begins with HTTP long polling and later upgrades to WebSocket. Each polling request is a separate HTTP request, and the session state lives on one node, so a round-robin LB sends later requests to a node that never heard of the session. Sticky sessions (by cookie or IP hash) fix it, or force `transports: ["websocket"]`.',
    better: 'If all your clients support WebSocket, setting `transports: ["websocket"]` removes the need for stickiness (the single connection is already pinned). Stickiness is only about the transport; you still need a Redis adapter to broadcast across nodes.',
  },
  {
    id: 'rt-socketio-vs-ws',
    topic: 'realtime', type: 'mcq', difficulty: 1,
    title: 'Socket.IO or raw ws?',
    prompt: 'A teammate points a plain `new WebSocket(url)` at a Socket.IO server and it fails. What is the correct explanation?',
    choices: [
      'Socket.IO is a WebSocket implementation with extra headers',
      'Socket.IO only accepts connections from its own browser bundle',
      'Socket.IO servers disable WebSocket unless you enable it',
      'Socket.IO is its own protocol on top, not plain WebSocket',
    ],
    answer: 3,
    explanation: 'Socket.IO adds its own framing (packet types, namespaces, acks, event names), a handshake with a session id, and HTTP long-polling fallback. It is not a drop-in WebSocket endpoint, so a raw client and a Socket.IO server cannot talk to each other (and vice versa for the `ws` package).',
    better: 'Choose **Socket.IO** when you want rooms, acks, auto-reconnect and a Redis adapter out of the box. Choose **raw `ws`/uWebSockets** when you need minimal overhead, other language clients, or a standard protocol. Decide before building: swapping later changes both client and server.',
  },
  {
    id: 'rt-webtransport',
    topic: 'realtime', type: 'mcq', difficulty: 3,
    title: 'Why WebTransport exists',
    prompt: 'For a multiplayer game sending position updates 60 times per second, what does WebTransport offer over WebSocket?',
    choices: [
      'Unreliable datagrams and independent streams over QUIC',
      'Built-in auth, so you can skip tokens and cookies',
      'Guaranteed delivery across reconnects with no code',
      'Works on every browser and over any HTTP/1.1 proxy',
    ],
    answer: 0,
    explanation: 'WebTransport runs over HTTP/3 (QUIC). It gives multiple independent streams (no TCP head-of-line blocking between them) and unreliable datagrams, ideal when a stale position is worthless and retransmitting it only adds lag. WebSocket is a single ordered reliable TCP stream, so one lost packet stalls everything behind it.',
    better: 'WebTransport needs HTTP/3 server support and has uneven browser/infrastructure support, so keep a WebSocket fallback. For most chat/notification apps TCP ordering is a feature; reach for WebTransport only when latency under loss matters.',
  },
  {
    id: 'rt-idle-lb-timeout',
    topic: 'realtime', type: 'mcq', difficulty: 1,
    title: 'Sockets die after exactly 60 seconds',
    prompt: 'A quiet WebSocket (or SSE stream) is closed at precisely 60s of inactivity, behind an AWS ALB / nginx. Best fix?',
    choices: [
      'Send a ping or comment every ~25-30 s',
      'Reconnect the client every 59 seconds',
      'Switch from text frames to binary frames',
      'Disable TLS between the proxy and the app',
    ],
    answer: 0,
    explanation: 'Load balancers and proxies drop connections that carry no bytes for their idle timeout (ALB default 60s; nginx `proxy_read_timeout` default 60s). Periodic traffic resets that timer. WebSocket: ping/pong frames or an app message; SSE: a comment line like `: keepalive\\n\\n`.',
    better: 'Heartbeat interval should be about half the smallest timeout on the path. Also raise the proxy timeout for those routes (`proxy_read_timeout 1h;`) so you are not relying on heartbeats alone. Both knobs, not one.',
  },
  {
    id: 'rt-llm-stream-post',
    topic: 'realtime', type: 'mcq', difficulty: 1,
    title: 'Streaming LLM tokens to the browser',
    prompt: 'Your chat UI must POST a prompt plus an `Authorization` header and stream tokens back as SSE. `EventSource` cannot do this. What is the standard approach?',
    choices: [
      'Open a WebSocket and send the prompt as a frame',
      '`fetch()` the POST and read `res.body` with a stream reader',
      'Move the prompt into a GET query string for EventSource',
      'Poll `/tokens` every 200 ms with the request id',
    ],
    answer: 1,
    explanation: '`EventSource` is GET-only with no custom headers. `fetch()` returns a `ReadableStream` in `res.body`, so you can POST with any headers and parse the `text/event-stream` yourself (libraries like `@microsoft/fetch-event-source` wrap this). That is how most LLM chat UIs stream tokens.',
    better: '```js\nconst res = await fetch("/chat", { method: "POST", headers, body, signal: ctrl.signal });\nconst reader = res.body.pipeThrough(new TextDecoderStream()).getReader();\nfor (;;) { const { value, done } = await reader.read(); if (done) break; parse(value); }\n```\nChunks can split mid-line, so buffer until a blank line. Wire `AbortController` to a Stop button and to React cleanup.',
  },

  // ───────────── DIFF ─────────────
  {
    id: 'rt-diff-clients-leak',
    topic: 'realtime', type: 'diff', difficulty: 1,
    title: 'PR: "broadcast chat messages"',
    prompt: 'What problem does this server code have?',
    diff: `--- a/server/chat.js
+++ b/server/chat.js
@@ -1,6 +1,14 @@
 import { WebSocketServer } from 'ws';

 const wss = new WebSocketServer({ port: 8080 });
+const clients = new Set();

 wss.on('connection', (ws) => {
+  clients.add(ws);
+  ws.on('message', (data) => {
+    for (const c of clients) c.send(data.toString());
+  });
 });`,
    choices: [
      'Sockets are never removed on close, so it leaks and sends to dead ones',
      '`ws` cannot send strings, only Buffers, so every send throws',
      'A `Set` of sockets is not iterable, so the loop never runs',
      'It must call `wss.close()` after each message to flush data',
    ],
    answer: 0,
    explanation: 'Nothing deletes a socket from `clients` on `close`/`error`. Every connection ever made stays referenced (memory leak), and broadcasts go to sockets that are closing or closed, which fails or silently queues. Also the sender gets its own message back, which may or may not be intended.',
    better: '```js\nws.on("close", () => clients.delete(ws));\nws.on("error", () => clients.delete(ws));\n// and when sending:\nif (c.readyState === WebSocket.OPEN) c.send(msg);\n```\nSimpler: `wss.clients` is already maintained by `ws`. Review tip: every `add`/`on(...)` needs its matching `delete`/`off`; look for the pair.',
  },
  {
    id: 'rt-diff-react-cleanup',
    topic: 'realtime', type: 'diff', difficulty: 1,
    title: 'PR: "live notifications hook"',
    prompt: 'What breaks in this React hook (running under StrictMode in dev)?',
    diff: `--- a/src/useNotifications.js
+++ b/src/useNotifications.js
@@ -2,12 +2,10 @@ export function useNotifications(userId) {
   const [items, setItems] = useState([]);

   useEffect(() => {
     const ws = new WebSocket('wss://api.example.com/notify?u=' + userId);
     ws.onmessage = (e) => setItems((prev) => [...prev, JSON.parse(e.data)]);
-    return () => ws.close();
   }, [userId]);

   return items;
 }`,
    choices: [
      'Sockets are never closed: duplicates, double messages, leaks',
      'State updates inside `onmessage` are ignored by React 18',
      '`JSON.parse` cannot run inside an event handler callback',
      'The effect runs once only and never reacts to `userId`',
    ],
    answer: 0,
    explanation: 'Without cleanup, every effect run leaves its socket open. StrictMode mounts, unmounts and re-mounts in dev (two live sockets); a `userId` change or route change opens another while the old keeps delivering. Result: duplicated notifications, state updates on unmounted components, and server connections that pile up.',
    better: 'Always return a cleanup from an effect that opens something: `return () => ws.close();`. For a shared connection across components, create it once in a module or context (ref-counted), not in every hook. Review tip: grep the diff for `new WebSocket`/`new EventSource`/`addEventListener` and check each has its teardown.',
  },
  {
    id: 'rt-diff-ticket-to-jwt',
    topic: 'realtime', type: 'diff', difficulty: 2,
    title: 'PR: "simplify WS auth"',
    prompt: 'A reviewer should push back on this change. Why?',
    diff: `--- a/src/socket.js
+++ b/src/socket.js
@@ -1,6 +1,4 @@
 export async function connect() {
-  const { ticket } = await api.post('/ws-ticket');
-  return new WebSocket('wss://api.example.com/ws?ticket=' + ticket);
+  const jwt = localStorage.getItem('access_token');
+  return new WebSocket('wss://api.example.com/ws?token=' + jwt);
 }`,
    choices: [
      'Browsers refuse query strings on `wss://` URLs',
      'A long-lived JWT in the URL lands in logs and history',
      '`localStorage` is unavailable inside async functions',
      'The server cannot read query parameters on upgrades',
    ],
    answer: 1,
    explanation: 'URLs are logged by proxies, load balancers, APM tools and servers, and may leak via referrers or screenshots. A single-use ticket that expires in seconds is useless once logged; a full access token is a credential an attacker can replay for its whole lifetime.',
    better: 'Keep the ticket flow, or send the token as the first message after `open` and have the server close with 1008 if it does not arrive within a few seconds. If you use cookies instead, verify `Origin`. Review tip: ask "what happens if this value appears in an access log?"',
  },
  {
    id: 'rt-diff-origin-check',
    topic: 'realtime', type: 'diff', difficulty: 2,
    title: 'PR: "fix WS connect from preview URLs"',
    prompt: 'The WebSocket auth relies on the session cookie. What does this change expose?',
    diff: `--- a/server/upgrade.js
+++ b/server/upgrade.js
@@ -4,10 +4,6 @@ server.on('upgrade', (req, socket, head) => {
   const session = parseCookie(req.headers.cookie);
   if (!session) return reject(socket, 401);

-  const origin = req.headers.origin;
-  if (!ALLOWED_ORIGINS.has(origin)) return reject(socket, 403);
-
   wss.handleUpgrade(req, socket, head, (ws) => {
     wss.emit('connection', ws, req);
   });
 });`,
    choices: [
      'Nothing: cookies already stop other sites from connecting',
      'Any website can open it using the visitor\'s cookies (CSWSH)',
      'Clients behind a proxy can no longer receive any messages',
      'The `upgrade` event will fire twice for each connection',
    ],
    answer: 1,
    explanation: 'WebSocket handshakes are not covered by CORS or the same-origin policy, and browsers attach cookies to them. A malicious page can run `new WebSocket("wss://yourapp/ws")`, the victim\'s cookie goes along, and the attacker\'s JS now speaks as the user: Cross-Site WebSocket Hijacking. The `Origin` header (set by the browser, not forgeable by page JS) must be checked.',
    better: 'Keep the allow-list and add preview hosts to it (exact match, or a vetted pattern), do not delete the check. Defence in depth: `SameSite=Lax/Strict` cookies and a short-lived ticket so the cookie alone is not enough.',
  },
  {
    id: 'rt-diff-no-backoff',
    topic: 'realtime', type: 'diff', difficulty: 2,
    title: 'PR: "faster reconnect"',
    prompt: 'The backend goes down for 2 minutes with 20,000 clients connected. What does this change cause?',
    diff: `--- a/src/client.js
+++ b/src/client.js
@@ -9,9 +9,7 @@ function connect() {
   ws = new WebSocket(URL);
   ws.onopen = () => { attempt = 0; };
   ws.onclose = () => {
-    const delay = Math.random() * Math.min(30000, 500 * 2 ** attempt++);
-    setTimeout(connect, delay);
+    connect();
   };
 }`,
    choices: [
      'The client reconnects slowly, delaying recovery after outages',
      'Each client opens one socket, so nothing changes at all',
      'A reconnect storm hammers the server and keeps it down',
      '`onclose` stops firing after a failed connection attempt',
    ],
    answer: 2,
    explanation: 'A failed connect triggers `onclose` which immediately calls `connect()` again: a tight retry loop per client, times 20,000 clients, and when the server returns all of them hit it in the same instant. That thundering herd can knock it down again. Backoff spreads load over time; jitter desynchronises clients.',
    better: 'Restore capped exponential backoff with jitter, reset `attempt` only after the connection has been healthy for a while, and stop on auth close codes. Reviewing tip: any `onclose`/`catch` that calls the same operation directly is an unbounded retry loop.',
  },
  {
    id: 'rt-diff-nginx-upgrade',
    topic: 'realtime', type: 'diff', difficulty: 2,
    title: 'PR: "tidy nginx config"',
    prompt: 'After deploying this nginx change, `wss://app.example.com/ws` stops connecting (no 101). Why?',
    diff: `--- a/nginx/app.conf
+++ b/nginx/app.conf
@@ -12,9 +12,6 @@ server {
   location /ws {
     proxy_pass http://app_backend;
-    proxy_http_version 1.1;
-    proxy_set_header Upgrade $http_upgrade;
-    proxy_set_header Connection "upgrade";
     proxy_read_timeout 3600s;
   }
 }`,
    choices: [
      'The read timeout is too long, so nginx refuses to proxy',
      'nginx cannot proxy to an upstream group by name',
      'The backend sees a plain HTTP/1.0 request, no Upgrade',
      'The `location` needs a trailing slash to match sockets',
    ],
    answer: 2,
    explanation: 'Upgrade and Connection are hop-by-hop headers, so nginx does not forward them unless told to, and it talks HTTP/1.0 to upstreams by default. The backend never sees an upgrade request and answers with a normal HTTP response (or an error), so the handshake never reaches 101.',
    better: 'The standard block is those three lines. For mixed traffic use `map $http_upgrade $connection_upgrade { default upgrade; "" close; }`. Debug trick: `curl -i -N -H "Connection: Upgrade" -H "Upgrade: websocket" -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: x3JJHMbDL1EzLkh9GBhXDw==" https://host/ws` and look for 101.',
  },
  {
    id: 'rt-diff-compression-sse',
    topic: 'realtime', type: 'diff', difficulty: 3,
    title: 'PR: "enable gzip globally"',
    prompt: 'After this merge, the SSE endpoint `/events` delivers nothing for a long time, then a burst. What is the cause?',
    diff: `--- a/server/app.js
+++ b/server/app.js
@@ -1,6 +1,8 @@
 import express from 'express';
+import compression from 'compression';

 const app = express();
+app.use(compression());

 app.get('/events', (req, res) => {
   res.set('Content-Type', 'text/event-stream');
   setInterval(() => res.write('data: tick\\n\\n'), 1000);
 });`,
    choices: [
      'gzip is invalid for `text/event-stream`, so the browser drops it',
      'Writes sit in the compression buffer until it fills or ends',
      '`setInterval` callbacks are paused by the compression stream',
      'Express closes the response when compression middleware runs',
    ],
    answer: 1,
    explanation: 'The compressor accumulates output to compress it efficiently, so tiny writes are held back instead of flushed to the socket. The client sees silence, then a chunk. Streaming responses need a flush after every event (`res.flush()` from `compression`) or compression disabled for that route.',
    better: 'Skip compression for event streams: `compression({ filter: (req, res) => res.getHeader("Content-Type") !== "text/event-stream" && compression.filter(req, res) })`. Same family of bugs: nginx `proxy_buffering on` or a CDN buffering. Send `X-Accel-Buffering: no` and call `res.flushHeaders()` so the first byte goes out right away. Also: this handler never clears the interval on `req.on("close")`.',
  },
  {
    id: 'rt-diff-ack-early',
    topic: 'realtime', type: 'diff', difficulty: 3,
    title: 'PR: "reduce duplicate order events"',
    prompt: 'The delivery is at-least-once (the server resends until it gets an ack). What does moving the ack do?',
    diff: `--- a/worker/orders.js
+++ b/worker/orders.js
@@ -5,8 +5,8 @@ ws.on('message', async (raw) => {
   const msg = JSON.parse(raw);
-  await createOrder(msg.payload);
-  ws.send(JSON.stringify({ type: 'ack', id: msg.id }));
+  ws.send(JSON.stringify({ type: 'ack', id: msg.id }));
+  await createOrder(msg.payload);
 });`,
    choices: [
      'It guarantees exactly-once processing of every order',
      'It makes handlers run twice, doubling the duplicates',
      'It crashes because `await` cannot follow `ws.send`',
      'If it crashes after the ack, the order is silently lost',
    ],
    answer: 3,
    explanation: 'Acking before the work turns at-least-once into **at-most-once**: if `createOrder` throws or the process dies after the ack, the sender believes it was handled and never retries. Duplicates were the symptom to fix elsewhere, not by weakening delivery.',
    better: 'Keep "do work, then ack" and make the handler **idempotent**: store processed `msg.id` (unique constraint / `INSERT ... ON CONFLICT DO NOTHING`) and skip repeats. Exactly-once effect = at-least-once delivery + idempotent consumer.',
  },

  // ───────────── OUTPUT ─────────────
  {
    id: 'rt-out-backoff-schedule',
    topic: 'realtime', type: 'output', difficulty: 1,
    title: 'Reading a backoff schedule',
    prompt: 'What does this print? (space-separated)',
    lang: 'js',
    code: `const delays = [];
for (let attempt = 0; attempt < 6; attempt++) {
  delays.push(Math.min(1000, 100 * 2 ** attempt));
}
console.log(delays.join(' '));`,
    answer: '100 200 400 800 1000 1000',
    explanation: 'The window doubles each attempt (100, 200, 400, 800, 1600, 3200) but is clamped by `Math.min(1000, ...)`, so attempts 4 and 5 both give 1000. The cap stops clients waiting minutes while still easing load.',
    better: 'Real clients add jitter on top (`Math.random() * window`) and reset `attempt` after a stable connection. Reading tip: `2 ** n` binds tighter than `*`, so `100 * 2 ** n` is `100 * (2 ** n)`.',
  },
  {
    id: 'rt-out-strictmode',
    topic: 'realtime', type: 'output', difficulty: 1,
    title: 'StrictMode and your socket',
    prompt: 'This simulates what React 18 StrictMode does to an effect in development: mount, unmount (cleanup), mount again. What does it print? (space-separated)',
    lang: 'js',
    code: `const log = [];
let n = 0;
function effect() {
  const id = n++;
  log.push('open' + id);
  return () => log.push('close' + id);
}
const cleanup = effect();
cleanup();
effect();
console.log(log.join(' '));`,
    answer: 'open0 close0 open1',
    explanation: 'StrictMode runs the effect, immediately runs its cleanup, then runs the effect again to expose missing cleanup. With correct cleanup only one socket ends up open (`open1`). Without a cleanup you would see two live sockets and duplicated messages.',
    better: 'Do not "fix" the double connect by removing StrictMode or adding a `didRun` ref; fix the cleanup so connect/disconnect is idempotent. Production runs the effect once; dev is deliberately noisier to catch exactly this.',
  },
  {
    id: 'rt-out-sse-colon',
    topic: 'realtime', type: 'output', difficulty: 2,
    title: 'Splitting an SSE line',
    prompt: 'What does this print? (exactly what console.log outputs, with a single space between the two values)',
    lang: 'js',
    code: `const line = 'data: {"t":"12:30"}';
const [field, value] = line.split(':');
console.log(field, value.trim());`,
    answer: 'data {"t"',
    explanation: '`split(":")` splits at **every** colon and the destructuring keeps only the first two parts: `"data"` and `\' {"t"\'` (the JSON itself contains a colon). The SSE spec splits only at the **first** colon and strips one leading space from the value.',
    better: 'Use `const i = line.indexOf(":"); const field = line.slice(0, i); let value = line.slice(i + 1); if (value[0] === " ") value = value.slice(1);`. Code-reading tip: `split(sep)` with destructuring silently drops everything after the second piece; prefer `indexOf` + `slice` when the value may contain the separator.',
  },

  // ───────────── CODE ─────────────
  {
    id: 'rt-code-parse-sse',
    topic: 'realtime', type: 'code', difficulty: 3, lang: 'js',
    title: 'Parse an SSE stream from arbitrary chunks',
    prompt: 'Network chunks can split an event anywhere, even mid-line. Implement `parseSSE(chunks)` taking an array of strings and returning the dispatched events as `{ event, data, id }`.\n\nRules: lines end with `\\n` (strip an optional trailing `\\r`); a **blank line** dispatches the event; `data:` lines are joined with `\\n`; `event` defaults to `"message"`; `id` defaults to `null`; lines starting with `:` are comments; strip **one** leading space after the first colon; an event with no `data` lines is not dispatched; an incomplete trailing event (no blank line yet) is not returned.',
    starter: `function parseSSE(chunks) {
  // your code
  return [];
}`,
    tests: [
      { label: 'single event', expr: `parseSSE(['data: hi\\n\\n'])`, expected: [{ event: 'message', data: 'hi', id: null }] },
      { label: 'split mid-line across chunks', expr: `parseSSE(['da', 'ta: hel', 'lo\\nid: 7\\n', '\\n'])`, expected: [{ event: 'message', data: 'hello', id: '7' }] },
      { label: 'multi-line data, event name, comment', expr: `parseSSE([': keepalive\\n\\nevent: tick\\ndata: a\\ndata: b\\n\\n'])`, expected: [{ event: 'tick', data: 'a\nb', id: null }] },
      { label: 'colon inside value and CRLF', expr: `parseSSE(['data: {"t":"12:30"}\\r\\n\\r\\n'])`, expected: [{ event: 'message', data: '{"t":"12:30"}', id: null }] },
      { label: 'incomplete trailing event ignored', expr: `parseSSE(['data: one\\n\\ndata: tw'])`, expected: [{ event: 'message', data: 'one', id: null }] },
    ],
    solution: `function parseSSE(chunks) {
  const out = [];
  let buf = '';
  let cur = { event: 'message', data: [], id: null };
  for (const chunk of chunks) {
    buf += chunk;
    const lines = buf.split('\\n');
    buf = lines.pop();
    for (let line of lines) {
      if (line.endsWith('\\r')) line = line.slice(0, -1);
      if (line === '') {
        if (cur.data.length) out.push({ event: cur.event, data: cur.data.join('\\n'), id: cur.id });
        cur = { event: 'message', data: [], id: null };
        continue;
      }
      if (line[0] === ':') continue;
      const i = line.indexOf(':');
      const field = i < 0 ? line : line.slice(0, i);
      let value = i < 0 ? '' : line.slice(i + 1);
      if (value[0] === ' ') value = value.slice(1);
      if (field === 'data') cur.data.push(value);
      else if (field === 'event') cur.event = value;
      else if (field === 'id') cur.id = value;
    }
  }
  return out;
}`,
    explanation: 'Keep a text buffer: append each chunk, split on newlines, and hold back the last (possibly partial) piece for the next chunk. Process only complete lines; a blank line dispatches the accumulated event. Splitting must happen at the first colon only.',
    better: 'In a real browser client pipe `res.body` through `TextDecoderStream` (so multi-byte characters split across chunks decode correctly) and feed strings into this parser. The "carry the unfinished tail" pattern is the same for NDJSON and any line-delimited stream.',
  },
  {
    id: 'rt-code-backoff-schedule',
    topic: 'realtime', type: 'code', difficulty: 2, lang: 'js',
    title: 'Backoff schedule with equal jitter',
    prompt: 'Implement `backoffSchedule(n, baseMs, capMs, random)` returning an array of `n` delays. For attempt `i` (from 0): `win = min(capMs, baseMs * 2 ** i)`, then **equal jitter**: `floor(win / 2 + random() * (win / 2))`. `random` is an injected function returning [0, 1) and must be called exactly once per attempt, in order.',
    starter: `function backoffSchedule(n, baseMs, capMs, random) {
  // your code
  return [];
}`,
    tests: [
      { label: 'random=0 gives half the window', expr: `backoffSchedule(5, 100, 1000, () => 0)`, expected: [50, 100, 200, 400, 500] },
      { label: 'random=0.5', expr: `backoffSchedule(5, 100, 1000, () => 0.5)`, expected: [75, 150, 300, 600, 750] },
      { label: 'uses injected random once per attempt, in order', expr: `(() => { const seq = [0, 0.99, 0]; let k = 0; return backoffSchedule(3, 100, 10000, () => seq[k++]); })()`, expected: [50, 199, 200] },
      { label: 'n = 0', expr: `backoffSchedule(0, 100, 1000, () => 0.5)`, expected: [] },
    ],
    solution: `function backoffSchedule(n, baseMs, capMs, random) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const win = Math.min(capMs, baseMs * 2 ** i);
    out.push(Math.floor(win / 2 + random() * (win / 2)));
  }
  return out;
}`,
    explanation: 'Equal jitter keeps at least half the exponential window (a guaranteed minimum pause) and randomises the rest. Injecting `random` makes a time- and chance-dependent function deterministic and testable.',
    better: 'Full jitter (`random() * win`) spreads load best; equal jitter guarantees a floor. Either beats no jitter. Design tip: inject anything non-deterministic (random, clock, timers) as a parameter and the tests become one-liners.',
  },
  {
    id: 'rt-code-room-registry',
    topic: 'realtime', type: 'code', difficulty: 2, lang: 'js',
    title: 'A pub/sub room registry',
    prompt: 'Implement `createRooms()` returning `{ join(room, id), leave(room, id), leaveAll(id), publish(room, exceptId) , rooms() }`.\n\n- `join`/`leave` add/remove a client id.\n- `leaveAll(id)` removes the id from every room (used on disconnect).\n- `publish(room, exceptId)` returns the array of ids that should receive the message, in join order, excluding `exceptId` (unknown room gives `[]`).\n- `rooms()` returns the sorted names of rooms that still have members: empty rooms must be deleted so the map does not leak.',
    starter: `function createRooms() {
  return {
    join() {},
    leave() {},
    leaveAll() {},
    publish() { return []; },
    rooms() { return []; },
  };
}`,
    tests: [
      { label: 'publish excludes sender, keeps join order', expr: `(() => { const r = createRooms(); r.join('a', 'u1'); r.join('a', 'u2'); r.join('a', 'u3'); return r.publish('a', 'u2'); })()`, expected: ['u1', 'u3'] },
      { label: 'unknown room', expr: `createRooms().publish('nope', 'u1')`, expected: [] },
      { label: 'leaveAll removes from every room', expr: `(() => { const r = createRooms(); r.join('a', 'u1'); r.join('b', 'u1'); r.join('b', 'u2'); r.leaveAll('u1'); return [r.publish('a'), r.publish('b')]; })()`, expected: [[], ['u2']] },
      { label: 'empty rooms are deleted', expr: `(() => { const r = createRooms(); r.join('z', 'u1'); r.join('a', 'u1'); r.join('a', 'u2'); r.leave('z', 'u1'); return r.rooms(); })()`, expected: ['a'] },
      { label: 'joining twice does not duplicate', expr: `(() => { const r = createRooms(); r.join('a', 'u1'); r.join('a', 'u1'); return r.publish('a'); })()`, expected: ['u1'] },
    ],
    solution: `function createRooms() {
  const map = new Map();
  return {
    join(room, id) {
      if (!map.has(room)) map.set(room, new Set());
      map.get(room).add(id);
    },
    leave(room, id) {
      const s = map.get(room);
      if (!s) return;
      s.delete(id);
      if (s.size === 0) map.delete(room);
    },
    leaveAll(id) {
      for (const room of [...map.keys()]) this.leave(room, id);
    },
    publish(room, exceptId) {
      return [...(map.get(room) ?? [])].filter((id) => id !== exceptId);
    },
    rooms() {
      return [...map.keys()].sort();
    },
  };
}`,
    explanation: 'A `Map<room, Set<clientId>>` gives O(1) join/leave and no duplicates; `Set` iterates in insertion order. Deleting empty rooms and calling `leaveAll` on disconnect are what keep a long-lived server from leaking memory.',
    better: 'Keep a reverse index `Map<clientId, Set<room>>` so `leaveAll` is O(rooms the client is in) instead of scanning every room. Across multiple server nodes, each node keeps its own registry and a Redis pub/sub channel per room carries the messages between nodes.',
  },
  {
    id: 'rt-code-dedupe-bounded',
    topic: 'realtime', type: 'code', difficulty: 2, lang: 'js',
    title: 'Bounded dedupe for redelivered messages',
    prompt: 'At-least-once delivery means duplicates. Implement `createDeduper(max)` returning a function `isDuplicate(id)`: it returns `true` if `id` was seen before, otherwise records it and returns `false`. Memory must stay bounded: keep at most `max` ids and evict the **oldest recorded** one first (FIFO; seeing a duplicate does not refresh it).',
    starter: `function createDeduper(max) {
  return function isDuplicate(id) {
    return false;
  };
}`,
    tests: [
      { label: 'detects repeats', expr: `(() => { const d = createDeduper(10); return [d('a'), d('b'), d('a'), d('b'), d('c')]; })()`, expected: [false, false, true, true, false] },
      { label: 'evicts the oldest', expr: `(() => { const d = createDeduper(2); d('a'); d('b'); d('c'); return [d('a'), d('c')]; })()`, expected: [false, true] },
      { label: 'duplicate does not refresh age', expr: `(() => { const d = createDeduper(2); d('a'); d('b'); d('a'); d('c'); return d('a'); })()`, expected: false },
      { label: 'max 1', expr: `(() => { const d = createDeduper(1); return [d(1), d(1), d(2), d(1)]; })()`, expected: [false, true, false, false] },
    ],
    solution: `function createDeduper(max) {
  const seen = new Set();
  return function isDuplicate(id) {
    if (seen.has(id)) return true;
    seen.add(id);
    if (seen.size > max) seen.delete(seen.values().next().value);
    return false;
  };
}`,
    explanation: 'A `Set` remembers insertion order, so its first value is the oldest. Evicting it when `size > max` bounds memory. The trade-off: a duplicate that arrives after its id was evicted slips through, so size the window for how late retries can arrive.',
    better: 'A bounded in-memory set is fine for a connection-level window. For work with side effects (payments, orders) dedupe durably: a unique key on the message id in the database (`INSERT ... ON CONFLICT DO NOTHING`), so it survives restarts and works across instances.',
  },
  {
    id: 'rt-code-gap-detector',
    topic: 'realtime', type: 'code', difficulty: 2, lang: 'js',
    title: 'Sequence-gap detector',
    prompt: 'Messages carry increasing sequence numbers. Implement `createGapDetector(lastSeq)` returning `push(seq)`:\n\n- `seq <= last` returns `{ type: "dup" }` (state unchanged)\n- `seq === last + 1` returns `{ type: "ok" }` and advances\n- otherwise returns `{ type: "gap", from: last + 1, to: seq - 1 }` and advances `last` to `seq` (the client will request the missing range).',
    starter: `function createGapDetector(lastSeq) {
  return function push(seq) {
    return { type: 'ok' };
  };
}`,
    tests: [
      { label: 'in-order', expr: `(() => { const p = createGapDetector(0); return [p(1), p(2), p(3)]; })()`, expected: [{ type: 'ok' }, { type: 'ok' }, { type: 'ok' }] },
      { label: 'gap reports the missing range', expr: `(() => { const p = createGapDetector(5); return p(9); })()`, expected: { type: 'gap', from: 6, to: 8 } },
      { label: 'duplicate and old messages', expr: `(() => { const p = createGapDetector(0); p(1); p(2); return [p(2), p(1)]; })()`, expected: [{ type: 'dup' }, { type: 'dup' }] },
      { label: 'continues after a gap', expr: `(() => { const p = createGapDetector(0); p(3); return [p(4), p(4)]; })()`, expected: [{ type: 'ok' }, { type: 'dup' }] },
    ],
    solution: `function createGapDetector(lastSeq) {
  let last = lastSeq;
  return function push(seq) {
    if (seq <= last) return { type: 'dup' };
    if (seq === last + 1) { last = seq; return { type: 'ok' }; }
    const gap = { type: 'gap', from: last + 1, to: seq - 1 };
    last = seq;
    return gap;
  };
}`,
    explanation: 'Per-stream sequence numbers turn silent loss into a detectable event: a jump means missing messages, a repeat means a redelivery. Three outcomes (ok / dup / gap) cover everything.',
    better: 'On a gap, either fetch the missing range (`GET /events?after=6&limit=3`) or, if the server no longer has it, drop local state and do a full resync. In production, buffer out-of-order messages briefly before declaring a gap if your transport can reorder (e.g. multi-node fan-out).',
  },
  {
    id: 'rt-code-watchdog',
    topic: 'realtime', type: 'code', difficulty: 3, lang: 'js',
    title: 'Heartbeat watchdog',
    prompt: 'A half-open connection never fires `close`. Implement `createWatchdog(timeoutMs, onDead)` returning `{ beat(), stop() }` using timers:\n\n- It starts counting immediately.\n- Every `beat()` (a pong or any message) restarts the countdown.\n- If `timeoutMs` passes with no beat, call `onDead()` **once**.\n- `stop()` cancels everything, and no later `onDead` may fire.',
    starter: `function createWatchdog(timeoutMs, onDead) {
  return {
    beat() {},
    stop() {},
  };
}`,
    tests: [
      { label: 'fires once after silence', expr: `(async () => { let n = 0; createWatchdog(40, () => n++); await sleep(120); return n; })()`, expected: 1 },
      { label: 'beats keep it alive', expr: `(async () => { let n = 0; const w = createWatchdog(60, () => n++); for (let i = 0; i < 4; i++) { await sleep(25); w.beat(); } const alive = n; w.stop(); return alive; })()`, expected: 0 },
      { label: 'fires after beats stop', expr: `(async () => { let n = 0; const w = createWatchdog(50, () => n++); await sleep(30); w.beat(); await sleep(120); return n; })()`, expected: 1 },
      { label: 'stop prevents firing', expr: `(async () => { let n = 0; const w = createWatchdog(30, () => n++); w.stop(); await sleep(100); return n; })()`, expected: 0 },
    ],
    solution: `function createWatchdog(timeoutMs, onDead) {
  let timer;
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(onDead, timeoutMs);
  };
  arm();
  return {
    beat: arm,
    stop() { clearTimeout(timer); },
  };
}`,
    explanation: 'A single timer that is cleared and re-armed on every beat is the simplest watchdog: it only ever fires if a full `timeoutMs` passes without activity. Because it is one-shot, `onDead` runs at most once.',
    better: 'Pick `timeoutMs` as about 2 heartbeat intervals so one lost ping does not kill the connection. On `onDead` call `ws.terminate()`/`close()` and start the backoff reconnect. Re-creating timers on every message is cheap in JS; for very hot paths just store `lastSeen = Date.now()` and check it on a periodic interval.',
  },
  {
    id: 'rt-code-idempotent-handler',
    topic: 'realtime', type: 'code', difficulty: 3, lang: 'js',
    title: 'Make a handler idempotent',
    prompt: 'Messages are delivered at-least-once, sometimes twice at the same moment. Implement `idempotent(handler)` returning an async function `(msg) => ...` that runs `handler(msg)` **at most once per `msg.id`** and gives duplicates (including concurrent ones) the same result. If the handler **throws**, forget that id so a later retry can run again, and propagate the error.',
    starter: `function idempotent(handler) {
  return async function (msg) {
    return handler(msg);
  };
}`,
    tests: [
      { label: 'sequential duplicates run once', expr: `(async () => { let calls = 0; const h = idempotent(async (m) => { calls++; return m.id * 10; }); const a = await h({ id: 1 }); const b = await h({ id: 1 }); return [a, b, calls]; })()`, expected: [10, 10, 1] },
      { label: 'concurrent duplicates run once', expr: `(async () => { let calls = 0; const h = idempotent(async (m) => { calls++; await sleep(20); return 'ok'; }); const r = await Promise.all([h({ id: 'x' }), h({ id: 'x' }), h({ id: 'y' })]); return [r, calls]; })()`, expected: [['ok', 'ok', 'ok'], 2] },
      { label: 'failure is retried', expr: `(async () => { let calls = 0; const h = idempotent(async () => { calls++; if (calls === 1) throw new Error('boom'); return 'done'; }); let first; try { await h({ id: 1 }); } catch (e) { first = e.message; } const second = await h({ id: 1 }); return [first, second, calls]; })()`, expected: ['boom', 'done', 2] },
    ],
    solution: `function idempotent(handler) {
  const inflight = new Map();
  return function (msg) {
    if (inflight.has(msg.id)) return inflight.get(msg.id);
    const p = (async () => handler(msg))();
    inflight.set(msg.id, p);
    p.catch(() => inflight.delete(msg.id));
    return p;
  };
}`,
    explanation: 'Cache the **promise** by id, not the result: that also deduplicates duplicates that arrive while the first call is still running. On failure the entry is removed so redelivery can retry, which is what at-least-once expects.',
    better: 'This protects within one process. Across instances and restarts use a durable key (unique constraint on the message id, or Redis `SET key NX EX`). Also bound the map (TTL or max size) so it does not grow forever.',
  },

  {
    id: 'rt-code-replay-buffer',
    topic: 'realtime', type: 'code', difficulty: 2, lang: 'js',
    title: 'Replay missed messages on resume',
    prompt: 'The server keeps a ring buffer of the most recent messages `{ seq, ... }` sorted by `seq` with no holes. Implement `replayFrom(buffer, lastSeq)` for a reconnecting client:\n\n- if `lastSeq` is at or beyond the newest message (or the buffer is empty) return `[]`\n- if the first message the client needs (`lastSeq + 1`) is older than the buffer\'s oldest, return `null` (meaning: do a full resync)\n- otherwise return the messages with `seq > lastSeq`.',
    starter: `function replayFrom(buffer, lastSeq) {
  return [];
}`,
    tests: [
      { label: 'replays only newer messages', expr: `replayFrom([{ seq: 5 }, { seq: 6 }, { seq: 7 }], 5)`, expected: [{ seq: 6 }, { seq: 7 }] },
      { label: 'client is up to date', expr: `replayFrom([{ seq: 5 }, { seq: 6 }], 6)`, expected: [] },
      { label: 'too old: needs full resync', expr: `replayFrom([{ seq: 5 }, { seq: 6 }], 2)`, expected: null },
      { label: 'exactly at the buffer edge', expr: `replayFrom([{ seq: 5 }, { seq: 6 }], 4)`, expected: [{ seq: 5 }, { seq: 6 }] },
      { label: 'empty buffer', expr: `replayFrom([], 10)`, expected: [] },
    ],
    solution: `function replayFrom(buffer, lastSeq) {
  if (buffer.length === 0) return [];
  const newest = buffer[buffer.length - 1].seq;
  if (lastSeq >= newest) return [];
  if (lastSeq + 1 < buffer[0].seq) return null;
  return buffer.filter((m) => m.seq > lastSeq);
}`,
    explanation: 'A bounded replay buffer can only serve clients that were gone for a short time. The three outcomes are: nothing missed, replayable range, or "too far behind", where the only correct answer is to refetch full state.',
    better: 'Do the replay and the switch to live delivery atomically (or queue live messages while replaying), otherwise messages published in between are lost or duplicated. For longer retention use a durable log (Redis Streams, Kafka, a DB table with an index on seq).',
  },

  // ───────────── EXPLAIN ─────────────
  {
    id: 'rt-explain-polling-ladder',
    topic: 'realtime', type: 'explain', difficulty: 1,
    title: 'Polling, long polling, SSE, WebSocket',
    prompt: 'Compare polling, long polling, SSE and WebSocket. For each, say what it costs and when you would pick it.',
    keyPoints: [
      'Polling: client asks every N seconds; simplest, cacheable, but wasteful and latency up to N',
      'Long polling: request held open until data or timeout, then repeated; low latency on plain HTTP, but a new request per event',
      'SSE: one long-lived HTTP response, server to client only, text, auto-reconnect and Last-Event-ID built in',
      'WebSocket: full-duplex over one upgraded TCP connection, binary or text, you own reconnect, auth and scaling',
      'Pick the simplest that meets the latency and direction needs; persistent connections cost memory and need heartbeats and sticky/backplane planning',
    ],
    modelAnswer: 'Polling repeatedly asks "anything new?": trivial to build and cache, but most requests are empty and latency is as long as the interval; good for rare, tolerant updates. Long polling holds the request until there is something to say, giving near-real-time over plain HTTP, but pays a new request/handshake per message; a fallback transport. SSE keeps one HTTP response open and streams `data:` events one way; the browser reconnects automatically and resumes using Last-Event-ID, and it works through ordinary proxies, so it suits dashboards, notifications and LLM token streaming. WebSocket upgrades to a bidirectional connection with low per-message overhead and binary support; it fits chat, games and collaborative editing, but you must handle reconnect, auth, heartbeats and horizontal scaling yourself. I choose the lowest rung that meets the latency and direction requirements.',
    better: 'Rule of thumb: server-to-client only -> SSE; client sends often too -> WebSocket; rare updates -> polling. Always ask who talks, how often, and how stale is acceptable before reaching for sockets.',
  },
  {
    id: 'rt-explain-cswsh',
    topic: 'realtime', type: 'explain', difficulty: 2,
    title: 'Cross-site WebSocket hijacking',
    prompt: 'Your WebSocket server authenticates via the session cookie. Explain how an attacker\'s website can abuse it, and how you defend.',
    keyPoints: [
      'WebSocket handshakes are not subject to CORS / same-origin policy',
      'Browsers attach the user\'s cookies to the handshake to your domain, even when started from another site',
      'The attacker page then sends and reads messages as the victim',
      'Defence: validate the Origin header against an allow-list during the upgrade',
      'Defence in depth: SameSite cookies, or a short-lived single-use ticket / token in the first message instead of ambient cookies',
    ],
    modelAnswer: 'CORS protects fetch/XHR responses, but a WebSocket handshake is not blocked by it. If a victim visits evil.com, its script can call `new WebSocket("wss://yourapp.com/ws")`; the browser sends the victim\'s cookies for yourapp.com, so the server sees a logged-in user and the attacker\'s script can read and send messages on that socket. This is cross-site WebSocket hijacking. Defences: on every upgrade check the `Origin` header (set by the browser and not controllable by page JS) against an exact allow-list and reject with 403; set cookies `SameSite=Lax` or `Strict`; and prefer explicit credentials that a foreign page cannot obtain, such as a single-use ticket fetched via an authenticated, CSRF-safe HTTP call.',
    better: 'Non-browser clients can forge `Origin`, so the check only stops browser-based attacks; real authorization still comes from the ticket/token. Treat WS upgrade like a state-changing POST: it needs CSRF-style protection.',
  },
  {
    id: 'rt-explain-react-socket',
    topic: 'realtime', type: 'explain', difficulty: 2,
    title: 'Sockets in React components',
    prompt: 'How should a React app manage a WebSocket (or EventSource)? Cover lifecycle, StrictMode, and sharing between components.',
    keyPoints: [
      'Open in useEffect and return a cleanup that closes it (and removes listeners)',
      'StrictMode in dev mounts, unmounts and re-mounts: correct cleanup makes the double connect harmless',
      'Put dependencies (url, userId) in the dependency array so changing them reconnects',
      'Do not create one socket per component: share one connection via a module singleton or context/provider, ref-counted or per-subscription',
      'Handle stale closures and unmounted updates: use functional setState, refs for latest values, ignore messages after cleanup',
    ],
    modelAnswer: 'A socket is an external resource, so it belongs in an effect: `useEffect(() => { const ws = new WebSocket(url); ws.onmessage = ...; return () => ws.close(); }, [url])`. The cleanup matters: React 18 StrictMode deliberately mounts, unmounts and re-mounts in development, and without cleanup you get two live sockets and duplicated messages; with it the extra cycle is harmless. Dependencies like the user id belong in the array so the connection is replaced when they change. Components that all need the same stream should not each open one; create a single connection in a provider or a module and let components subscribe/unsubscribe to topics, so you have one reconnect policy and one heartbeat. Inside handlers use functional state updates or refs to avoid stale closures.',
    better: 'Libraries (TanStack Query with a subscription, `react-use-websocket`, Socket.IO client in a context) already solve the sharing and reconnect parts. Do not silence the StrictMode double effect; it is telling you the cleanup is wrong.',
  },
  {
    id: 'rt-explain-resume',
    topic: 'realtime', type: 'explain', difficulty: 3,
    title: 'Resuming after a reconnect',
    prompt: 'A mobile client loses connection for 20 seconds and reconnects. Design how it gets the messages it missed without duplicates.',
    keyPoints: [
      'Each message has a monotonically increasing id or per-stream sequence number',
      'Client remembers the last processed id; on reconnect sends it (SSE Last-Event-ID, or in the WS handshake/first message)',
      'Server keeps a bounded replay buffer (or queries the store) and sends everything after that id before going live',
      'If the id is older than the buffer, tell the client to do a full resync',
      'Client handlers are idempotent / dedupe by id because replay and live overlap can redeliver',
    ],
    modelAnswer: 'Give every message a monotonically increasing id (per room or global). The client stores the id of the last message it processed. On reconnect, after backoff with jitter, it sends that id: for SSE the browser does it automatically with `Last-Event-ID`, for WebSocket you include it in the connect URL or first message. The server looks up everything newer from a replay buffer (a Redis stream, ring buffer or the database), sends it in order, then switches to live delivery; attach to live first and queue, or replay inside a lock, so nothing falls between replay and live. If the requested id is older than the retention window, it sends a "resync" signal and the client refetches full state over HTTP. Because replay and live may overlap, handlers are idempotent or dedupe by id, and a sequence-gap check on the client detects any remaining loss.',
    better: 'Sequence numbers + bounded replay + idempotent client is the whole recipe; do not rely on "the socket is ordered". Test it by killing the connection in DevTools (offline mode) mid-stream and asserting the final list has no holes and no duplicates.',
  },
  {
    id: 'rt-explain-presence',
    topic: 'realtime', type: 'explain', difficulty: 3,
    title: 'Who is online? Presence design',
    prompt: 'You must show "online" dots for users, with the app running on several server nodes. Why is setting online on connect and offline on close not enough, and what do you do instead?',
    keyPoints: [
      'Close events are unreliable: crashes, 1006 drops and half-open connections may never produce a clean disconnect',
      'A user may have several tabs/devices: count connections or track per-connection entries, not a boolean',
      'Use heartbeats that refresh a key with a TTL (e.g. Redis SET key EX 30); expiry means offline',
      'Share state across nodes via Redis (or similar), and publish presence changes through pub/sub',
      'Debounce flapping so a quick reconnect does not flash offline then online',
    ],
    modelAnswer: 'A boolean flipped on connect and close lies in practice: a node crash, network loss or half-open socket never delivers a close event, and one user can have several tabs. Instead each connection periodically proves it is alive, for example refreshing a Redis key `presence:{user}:{conn}` with a 30s TTL on every heartbeat (or a sorted set scored by last-seen time). A user is online if any of their keys exist; a dead node simply stops refreshing and its entries expire. Presence changes are published on a pub/sub channel so other nodes can push them to interested clients, and you wait a few seconds of grace before announcing "offline" so a quick reconnect does not flicker. Keep the heartbeat interval well below the TTL (about a third).',
    better: 'Presence is eventually consistent by nature; design the UI for it ("active 2m ago"). Only fan out to users who need it (friends, same room), since a presence update per user per heartbeat to everybody explodes at scale.',
  },
  {
    id: 'rt-explain-backpressure',
    topic: 'realtime', type: 'explain', difficulty: 3,
    title: 'Slow consumers and backpressure',
    prompt: 'A server broadcasts 100 messages/second to thousands of sockets; a few clients are on terrible connections and server memory climbs. Explain why, and how you handle it.',
    keyPoints: [
      'send() queues in user-space/kernel buffers; it does not wait for the client to receive',
      'Slow clients make their per-socket buffer (bufferedAmount) grow without limit',
      'Check bufferedAmount (or the send callback / drain) and stop or skip sending to over-limit sockets',
      'Policy: drop or coalesce stale updates (send only the latest state), or disconnect the slow client with a close code',
      'Prefer compact binary or delta payloads and set per-connection limits (maxPayload, queue length)',
    ],
    modelAnswer: 'Calling `ws.send` just appends to a buffer and returns; if a client drains slower than you produce, that buffer grows and, multiplied by thousands of sockets, eats memory and increases latency for everyone, since old data is delivered before new data. The server must treat each socket as a bounded queue: check `ws.bufferedAmount` before sending and, above a limit, apply a policy. For state-like data (prices, cursor positions) skip or coalesce so only the latest value is sent; for must-deliver events keep a capped queue and, if it overflows, disconnect with a close code so the client reconnects and resyncs from a sequence number. Reduce load with deltas, batching several messages per frame, and binary encodings where the payload is large; set `maxPayload` and rate limits so one client cannot flood the server either.',
    better: 'Pick the policy per message type: "latest wins" for telemetry, "queue then disconnect" for events. Metrics worth alerting on: p99 `bufferedAmount`, number of sockets over the limit, and connections closed for slowness.',
  },
];
