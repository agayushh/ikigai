// More networking questions. Same shape as the core files; see server/content/README.md.
export default [
  // ───────────── DNS ─────────────
  {
    id: 'net-dns-apex-cname',
    topic: 'networking', type: 'mcq', difficulty: 1,
    title: 'CNAME on the bare domain',
    prompt: 'Your host tells you to point `example.com` (the apex, no `www`) at `myapp.hosting.io`. Your DNS panel rejects a `CNAME` there but accepts one for `www.example.com`. Why?',
    choices: [
      'The apex needs NS and SOA records, and a CNAME cannot share a name with other records',
      'Browsers refuse to follow an alias for a name that has no subdomain label in front',
      'CNAME records only work when the target is hosted at the same registrar as the zone',
      'A CNAME answers only IPv6 lookups, so the apex would be unreachable for IPv4 clients',
    ],
    answer: 0,
    explanation: 'A `CNAME` says "this name is an alias for that name", so no other record type may exist at the same name. The zone apex must hold `SOA` and `NS` records, which makes a CNAME there illegal. Browsers never see this; resolvers do.',
    better: 'Use what your DNS provider offers for the apex: **ALIAS/ANAME** or **CNAME flattening** (Cloudflare, Route 53 alias records). The provider resolves the target itself and answers with plain `A`/`AAAA` records. Or just redirect the apex to `www` and keep the CNAME on `www`. Check with `dig example.com A +short`.',
  },
  {
    id: 'net-dns-ttl-migration',
    topic: 'networking', type: 'mcq', difficulty: 1,
    title: 'Moving a server without downtime',
    prompt: 'You will change the `A` record of `api.example.com` to a new server at 14:00. Its TTL is currently `86400` (24h). What should you do to make the cutover fast?',
    choices: [
      'Lower the TTL at 14:00 together with the change, so resolvers refetch immediately',
      'Lower the TTL after the change, so the next move is faster than this one',
      'Lower the TTL to about 60s at least 24h before 14:00, then restore it afterwards',
      'Nothing: TTL only affects the authoritative server and not the resolvers',
    ],
    answer: 2,
    explanation: 'Resolvers cache an answer for the TTL they received. Lowering TTL only affects answers fetched *after* the lowering, and caches that already hold the old record keep it for up to the old TTL (24h). So the TTL must be lowered at least one old-TTL period before the change.',
    better: 'Runbook: (1) lower TTL to 60-300s a full old-TTL early, (2) change the record, (3) keep the old server answering until caches drain, (4) raise TTL again. "DNS propagation" is just caches expiring, not records spreading. Verify with `dig api.example.com @8.8.8.8` - the TTL column counts down in the answer.',
  },
  // ───────────── TCP ─────────────
  {
    id: 'net-tcp-slow-start',
    topic: 'networking', type: 'mcq', difficulty: 1,
    title: 'Why new connections start slow',
    prompt: 'A 2 MB file downloads noticeably slower on a brand new TCP connection than over a connection that has been busy for a while, even though the link is fast. What explains this?',
    choices: [
      'Slow start: the congestion window begins small and roughly doubles each round trip',
      'Nagle\'s algorithm waits to batch small packets before sending anything',
      'TIME_WAIT keeps the old connection open and delays the new transfer',
      'The kernel rate-limits fresh sockets until the TLS session ticket is verified',
    ],
    answer: 0,
    explanation: 'TCP does not know the path capacity, so it starts with a small congestion window (about 10 segments, ~14 KB) and doubles it every RTT until loss or the receive window limits it. Short transfers finish before the window ever gets large, so they are RTT-bound, not bandwidth-bound.',
    better: 'Reuse connections (keep-alive, HTTP/2 multiplexing) so you keep the grown window, and put content near users with a CDN so each RTT is short. Opening a new connection per request is the expensive anti-pattern; in code, look for a new `http.Agent` or client created inside a request handler.',
  },
  {
    id: 'net-nagle-nodelay',
    topic: 'networking', type: 'mcq', difficulty: 3,
    title: 'The mysterious 40ms',
    prompt: 'A Node client writes a small header then a small body with two `socket.write()` calls. Each request takes ~40ms longer than the server\'s processing time on Linux, though CPU and network are idle. Most likely cause and fix?',
    choices: [
      'Slow start; raise the initial congestion window on the server',
      'Nagle plus delayed ACK; call `socket.setNoDelay(true)` or write once',
      'TIME_WAIT sockets; enable `SO_REUSEADDR` on the client socket',
      'Head-of-line blocking; move the request over to HTTP/2',
    ],
    answer: 1,
    explanation: 'Nagle\'s algorithm holds a small segment while earlier data is unacknowledged. The receiver\'s delayed ACK waits up to ~40ms hoping to piggyback on a response. Each side waits for the other, so a fixed ~40ms stall appears for write-write-read patterns.',
    better: 'Prefer one `write()` with the whole message (also fewer syscalls and packets). For latency-sensitive protocols set `TCP_NODELAY`: `socket.setNoDelay(true)` in Node. Do not disable it for bulk streaming of tiny writes you could have batched. Tell-tale in `tcpdump`: a consistent ~40ms gap before the second small segment.',
  },
  {
    id: 'net-time-wait-ports',
    topic: 'networking', type: 'mcq', difficulty: 2,
    title: 'EADDRNOTAVAIL under load',
    prompt: 'A service makes thousands of short outbound HTTP calls per second to one backend. `ss -s` shows ~30,000 sockets in `TIME_WAIT` and new connects start failing with `EADDRNOTAVAIL`. Best fix?',
    choices: [
      'Raise the server\'s `listen()` backlog so more connections queue up',
      'Pool and reuse connections with keep-alive instead of one per call',
      'Switch the calls from GET to POST so the server closes them first',
      'Lower the DNS TTL of the backend so connections spread over more IPs',
    ],
    answer: 1,
    explanation: 'The side that closes first lingers in `TIME_WAIT` (about 60s on Linux) to absorb stray packets and re-ACK the peer\'s FIN. Each lingering socket holds one (src IP, src port, dst IP, dst port) tuple, and one client IP to one backend has only ~28k ephemeral ports. Short-lived connections burn through them.',
    better: 'Fix the cause, not the kernel: a shared keep-alive pool (`new http.Agent({ keepAlive: true, maxSockets: 50 })`, or undici/`fetch` which pools by default) turns thousands of connections into dozens. Tweaking `tcp_tw_reuse` or the port range only moves the ceiling. Check with `ss -tan state time-wait | wc -l`.',
  },
  {
    id: 'net-tuple-port-limit',
    topic: 'networking', type: 'mcq', difficulty: 3,
    title: 'Only 65,535 ports?',
    prompt: 'A server listens on a single port, 443. How can it hold hundreds of thousands of simultaneous client connections when there are only 65,535 port numbers?',
    choices: [
      'The kernel multiplexes clients onto a shared pool of 65,535 sockets',
      'Each client is moved to a dedicated high server port after the handshake',
      'TLS session IDs let many clients share one underlying TCP connection',
      'A connection is identified by its 4-tuple, so every client brings its own source ports',
    ],
    answer: 3,
    explanation: 'A TCP connection is identified by (client IP, client port, server IP, server port). `accept()` returns sockets that all share the local port 443; they differ by the remote IP/port. The ~65k limit applies to one client IP talking to one server IP:port, not to the total number of clients.',
    better: 'What actually limits a server is file descriptors (`ulimit -n`), memory per connection, and kernel tables, not port numbers. The port limit bites **proxies and load generators** (one source IP to one destination), which is why they need more source IPs or connection reuse. See the per-state counts with `ss -s`.',
  },
  // ───────────── TLS ─────────────
  {
    id: 'net-tls13-rtt',
    topic: 'networking', type: 'mcq', difficulty: 1,
    title: 'TLS 1.3 handshake cost',
    prompt: 'For a first visit (no resumption), how many round trips does a TLS 1.3 handshake need after the TCP connection is up, before the client can send its encrypted HTTP request?',
    choices: [
      'Zero, because 1.3 always sends data in the very first packet',
      'Two, the same as TLS 1.2 but with stronger ciphers',
      'Three, because it adds a separate certificate exchange step',
      'One, down from two in TLS 1.2',
    ],
    answer: 3,
    explanation: 'In 1.3 the client guesses the key-exchange group and sends its key share in the `ClientHello`; the server replies with its key share, certificate and `Finished`, so keys are ready after 1 RTT. TLS 1.2 needed 2. **0-RTT** exists only for *resumed* sessions and has replay risks.',
    better: 'Total cost of a fresh HTTPS request: 1 RTT TCP + 1 RTT TLS + 1 RTT request = **3 RTTs** to the first response byte (plus DNS). Cut it with connection reuse, a CDN edge close to users, or HTTP/3, which merges transport and TLS handshakes into 1 RTT. Check yours with `curl -w "%{time_appconnect}\\n" -so /dev/null https://host`.',
  },
  {
    id: 'net-sni',
    topic: 'networking', type: 'mcq', difficulty: 1,
    title: 'One IP, many certificates',
    prompt: 'A single server at one IP serves `a.com` and `b.com` on port 443, each with its own certificate. How does it know which certificate to present before any encrypted HTTP is exchanged?',
    choices: [
      'It reads the `Host` header from the decrypted HTTP request first',
      'The client sends the hostname in the TLS ClientHello (SNI extension)',
      'It reverse-resolves the client\'s IP address with a DNS PTR lookup',
      'It tries each certificate in turn until one decrypts the client\'s data',
    ],
    answer: 1,
    explanation: '**SNI** (Server Name Indication) is a field in the plaintext `ClientHello`. The server picks the matching certificate from it. The `Host` header is inside the encrypted channel, which does not exist yet.',
    better: 'This is how virtual hosting and CDNs share IPs. Debug with `curl --resolve a.com:443:203.0.113.5 https://a.com` or `openssl s_client -connect IP:443 -servername a.com` - forgetting `-servername` gets you the default cert and a confusing mismatch. Because SNI is plaintext, observers see the hostname unless Encrypted Client Hello is in use.',
  },
  {
    id: 'net-hsts',
    topic: 'networking', type: 'mcq', difficulty: 2,
    title: 'What HSTS adds over a redirect',
    prompt: 'Your site already 301-redirects `http://` to `https://`. What does adding `Strict-Transport-Security: max-age=31536000; includeSubDomains` give you beyond that?',
    choices: [
      'The browser rewrites to HTTPS locally and never sends the plaintext request',
      'The certificate is pinned so no other CA is able to issue one for the domain',
      'The CDN serves the redirect from cache, which makes it about five times faster',
      'Cookies automatically gain the Secure flag on every subdomain of the site',
    ],
    answer: 0,
    explanation: 'A redirect still sends the first request in plaintext, where an on-path attacker can strip or hijack it (SSL stripping). After one HTTPS visit, HSTS makes the browser upgrade every request to the host for `max-age` seconds without going out over HTTP at all.',
    better: 'Roll out gradually: start with a short `max-age`, confirm every subdomain really supports HTTPS (with `includeSubDomains` a broken one becomes unreachable), then raise it. The very first visit is still unprotected unless the domain is on the browser **preload list**. Check with `curl -sI https://example.com | grep -i strict`.',
  },
  // ───────────── HTTP semantics and caching ─────────────
  {
    id: 'net-no-cache-vs-no-store',
    topic: 'networking', type: 'mcq', difficulty: 1,
    title: 'no-cache is not "do not cache"',
    prompt: 'You want browsers and CDNs to **keep a copy** but check with the server (via `ETag`) before reusing it every time. Which `Cache-Control` value does that?',
    choices: ['`no-store`', '`private`', '`no-cache`', '`public`'],
    answer: 2,
    explanation: '`no-cache` means "you may store it, but revalidate before every reuse" - a cheap `304 Not Modified` if unchanged. `no-store` means do not write it to any cache at all. `private`/`public` only say *who* may cache it, not whether it must be revalidated.',
    better: 'Rule of thumb: sensitive data (account pages, tokens) -> `no-store`; HTML shells and mutable API data -> `no-cache` with an `ETag`; fingerprinted static assets -> `public, max-age=31536000, immutable`. Reading tip: in a diff, `no-cache` where `no-store` was intended is a classic leak of private data into shared caches.',
  },
  {
    id: 'net-swr',
    topic: 'networking', type: 'mcq', difficulty: 3,
    title: 'stale-while-revalidate in action',
    prompt: 'A CDN holds a response with `Cache-Control: max-age=60, stale-while-revalidate=300` that was fetched 120 seconds ago. A request arrives. What does the cache do?',
    choices: [
      'Waits for the origin to revalidate, then replies with the refreshed copy',
      'Serves the stale copy immediately and refreshes it in the background',
      'Replies 504 because the entry is past its max-age and cannot be used',
      'Drops the entry and stops caching this URL for the next 300 seconds',
    ],
    answer: 1,
    explanation: 'The copy is stale (120s > 60s) but within the 300s `stale-while-revalidate` window, so the cache may answer instantly from the stale copy while it fetches a fresh one asynchronously. After 60+300s it must block on the origin again.',
    better: 'This hides origin latency: users never wait for a revalidation, only one background request hits the origin. Good for dashboards, feeds, and product pages: `Cache-Control: public, max-age=60, stale-while-revalidate=300`. Pair with `stale-if-error` to keep serving during origin outages. Support varies by CDN, so test it.',
  },
  {
    id: 'net-vary',
    topic: 'networking', type: 'mcq', difficulty: 2,
    title: 'English page served to everyone',
    prompt: '`GET /api/greeting` returns text localised from the `Accept-Language` request header, with `Cache-Control: public, max-age=300` and no `Vary`. After deploying a CDN, French users get English text. Why?',
    choices: [
      'The CDN strips `Accept-Language` before it ever reaches the origin server',
      'Browsers ignore the language header whenever a cached response exists locally',
      'The cache key is just the URL, so the first language cached is served to all',
      'The `max-age` is too short, so the cache refetches the English version first',
    ],
    answer: 2,
    explanation: 'A shared cache keys responses by URL (plus whatever the response lists in `Vary`). Without `Vary: Accept-Language`, it assumes one representation per URL and replays whichever was cached first.',
    better: 'Either add `Vary: Accept-Language` (correct but fragments the cache by every distinct header value) or, better, put the variant in the URL (`/fr/greeting` or `?lang=fr`) so cache keys are explicit. Always include `Vary: Accept-Encoding` for compressed responses. Avoid `Vary: Cookie` on public content - it makes the cache nearly useless.',
  },
  {
    id: 'net-502-504',
    topic: 'networking', type: 'mcq', difficulty: 1,
    title: 'Which gateway error?',
    prompt: 'nginx proxies to your Node app. The Node process crashed and nothing listens on its port. What does nginx return to the client?',
    choices: ['502 Bad Gateway', '504 Gateway Timeout', '421 Misdirected Request', '408 Request Timeout'],
    answer: 0,
    explanation: '**502**: the proxy got no valid response from upstream (connection refused, reset, garbage). **504**: the upstream accepted the connection but did not answer in time. **503** is "unavailable", usually deliberate (overload, maintenance).',
    better: 'Triage: 502 -> is the app up, listening on the right address and port? (`ss -ltnp`, container logs). 504 -> app is up but slow: check slow queries and `proxy_read_timeout` (default 60s). Do not just raise the timeout; find out why requests take so long, or move long work to a background job.',
  },
  {
    id: 'net-cors-preflight-cache',
    topic: 'networking', type: 'mcq', difficulty: 2,
    title: 'Every call sends two requests',
    prompt: 'The network tab shows an `OPTIONS` preflight before every `PUT /items/:id` call from your SPA, doubling latency. The preflights succeed. How do you cut them down?',
    choices: [
      'Send `Access-Control-Max-Age` so browsers cache the preflight result',
      'Add `Cache-Control: no-store` to the `OPTIONS` responses on the API',
      'Reply to `OPTIONS` with a 301 redirect to the real endpoint instead',
      'Set `Access-Control-Allow-Origin: null` on every response from the API',
    ],
    answer: 0,
    explanation: 'The browser may cache a successful preflight per (origin, URL, method, headers) for `Access-Control-Max-Age` seconds, skipping the extra round trip. Browsers cap it (Chromium 2 hours, Firefox 24 hours), and without the header the default is only 5 seconds.',
    better: 'Even better, avoid cross-origin entirely: serve the API under the same origin through a reverse proxy (`/api` -> backend) so no preflight exists. If you cannot, set `Access-Control-Max-Age: 7200`. Remember `Authorization` and `Content-Type: application/json` both force preflights.',
  },
  {
    id: 'net-samesite-vs-origin',
    topic: 'networking', type: 'mcq', difficulty: 3,
    title: 'Same-site is not same-origin',
    prompt: 'A SPA at `https://app.example.com` calls `fetch("https://api.example.com/me", { credentials: "include" })`. The session cookie is `SameSite=Strict`. What is true?',
    choices: [
      'The cookie is not sent, because the two origins differ',
      'The cookie is only sent if it also carries `SameSite=None; Secure`',
      'The cookie is sent, as both hosts are same-site; CORS is still needed',
      'The cookie is sent, and CORS headers are no longer required at all',
    ],
    answer: 2,
    explanation: '"Site" = the registrable domain (`example.com`), so `app.` and `api.` are **same-site** even though they are different **origins**. `SameSite` cookie rules look at site, so the cookie is sent. CORS looks at origin, so the API still needs `Access-Control-Allow-Origin: https://app.example.com` and `Access-Control-Allow-Credentials: true`.',
    better: 'Keep the two concepts apart: SameSite (cookies) compares sites, CORS and `fetch` compare origins. `SameSite=None; Secure` is only needed for truly cross-site cases (`app.com` calling `api.other.com`) and is what third-party embeds need - and it is increasingly blocked by browsers. Same-site subdomains or a same-origin proxy avoid all of it.',
  },
  // ───────────── IP addressing ─────────────
  {
    id: 'net-private-ranges',
    topic: 'networking', type: 'mcq', difficulty: 1,
    title: 'Which one is public?',
    prompt: 'Which of these IPv4 addresses is NOT in a private (RFC 1918) range, and so is routable on the public internet?',
    choices: ['10.255.0.1', '172.31.5.9', '192.168.200.3', '172.32.0.8'],
    answer: 3,
    explanation: 'The private blocks are `10.0.0.0/8`, `172.16.0.0/12` (172.16.0.0 to 172.31.255.255) and `192.168.0.0/16`. `172.32.0.8` is just outside the /12, so it is public. NAT lets many private hosts share one public address.',
    better: 'Remember `172.16/12` ends at **.31**, not .255. When designing VPC or Docker networks, pick CIDRs that will not overlap with a corporate VPN or a peered VPC (Docker\'s default `172.17.0.0/16` often collides). Also know `127.0.0.0/8` loopback and `169.254.0.0/16` link-local (cloud metadata lives at 169.254.169.254).',
  },
  // ───────────── Performance ─────────────
  {
    id: 'net-latency-not-bandwidth',
    topic: 'networking', type: 'mcq', difficulty: 1,
    title: 'Faster internet, same slow page',
    prompt: 'A page makes 80 small API and asset requests. Upgrading the user\'s line from 100 Mbps to 1 Gbps barely changes the load time. Why?',
    choices: [
      'Small requests are bound by round trips and handshakes, not by throughput',
      'Gigabit links are throttled by browsers to 100 Mbps for safety',
      'Servers only accept data at 100 Mbps per client by protocol limits',
      'DNS caching makes the extra bandwidth unusable for the first request',
    ],
    answer: 0,
    explanation: 'Time ~ RTT x round trips + bytes / bandwidth. For small responses the bytes term is tiny, so the RTT term (handshakes, request-response waits, slow start) dominates. Speed of light does not improve with a bigger plan.',
    better: 'Cut round trips instead of buying bandwidth: fewer sequential requests (avoid request waterfalls), `preconnect`, HTTP/2+ multiplexing, CDN edges, caching, and batching API calls. Reading tip: a chain of `await fetch` calls where each depends on the previous is a waterfall - N x RTT.',
  },
  {
    id: 'net-bdp-window',
    topic: 'networking', type: 'mcq', difficulty: 3,
    title: 'Why a 1 Gbps link gives 5 Mbps',
    prompt: 'Two hosts have a 1 Gbps path with a 100 ms RTT. One TCP connection is limited to a 64 KiB window (no window scaling). What is the maximum throughput?',
    choices: [
      'About 5 Mbps, since throughput is window divided by RTT',
      'About 65 Mbps, since the window is 64 KiB per millisecond',
      'About 500 Mbps, as TCP uses half the link for ACK traffic',
      'About 1 Gbps, because the link rate is the only limit',
    ],
    answer: 0,
    explanation: 'TCP can have at most one window of unacknowledged data in flight per RTT. 65,536 B x 8 / 0.1 s = ~5.2 Mbps. To fill the pipe you need a window >= the **bandwidth-delay product**: 1 Gbps x 0.1 s = 12.5 MB in flight.',
    better: 'Modern stacks negotiate **window scaling** and autotune buffers, but undersized socket buffers or a middlebox that strips the option cause exactly this. Symptoms: throughput scales with 1/RTT, not with the plan. Mitigate with parallel connections, bigger buffers, a nearer edge, or QUIC/HTTP/3. Inspect with `ss -ti` (look at `cwnd`, `rtt`).',
  },

  // ───────────── diffs ─────────────
  {
    id: 'net-diff-nginx-websocket',
    topic: 'networking', type: 'diff', difficulty: 2,
    title: 'PR: "dedupe nginx headers"',
    prompt: 'After this PR merges, the chat feature stops working: the browser shows `WebSocket connection failed` while the normal pages are fine. What did the diff break?',
    diff: `--- a/deploy/nginx/app.conf
+++ b/deploy/nginx/app.conf
@@ -21,11 +21,8 @@ server {
     location /socket/ {
         proxy_pass http://app_backend;
-        proxy_http_version 1.1;
-        proxy_set_header Upgrade $http_upgrade;
-        proxy_set_header Connection "upgrade";
-        proxy_set_header Host $host;
+        proxy_set_header Host $host;
         proxy_read_timeout 3600s;
     }
 }`,
    choices: [
      'The Upgrade handshake is not forwarded, so the WebSocket is never established',
      'The `Host` header is dropped, so the backend rejects every request it gets',
      'The 3600s read timeout is capped, so idle sockets are cut after one minute',
      'The proxy now buffers the whole response, so messages arrive far too late',
    ],
    answer: 0,
    explanation: 'nginx talks HTTP/1.0 to upstreams by default and strips hop-by-hop headers like `Upgrade` and `Connection`. Without `proxy_http_version 1.1` plus the two `Upgrade`/`Connection` headers, the backend never sees the upgrade request, so no `101 Switching Protocols`.',
    better: 'A WebSocket location needs all three lines. The usual idiom: `map $http_upgrade $connection_upgrade { default upgrade; "" close; }` then `proxy_set_header Connection $connection_upgrade;`. Scan-reading signal: a PR touching a `location` that serves sockets or SSE and removing `proxy_http_version 1.1` or `Upgrade`. Test with `curl -i -H "Connection: Upgrade" -H "Upgrade: websocket" ...` and look for `101`.',
  },
  {
    id: 'net-diff-listen-localhost',
    topic: 'networking', type: 'diff', difficulty: 2,
    title: 'PR: "don\'t expose the app on all interfaces"',
    prompt: 'The app runs in Docker as `docker run -p 3000:3000 app`. After this PR the container starts, logs "listening", but `curl localhost:3000` from the host hangs up or resets. Why?',
    diff: `--- a/src/server.js
+++ b/src/server.js
@@ -12,5 +12,5 @@ const server = http.createServer(app);
-server.listen(PORT, '0.0.0.0', () => {
+server.listen(PORT, '127.0.0.1', () => {
   console.log('listening on ' + PORT);
 });
--- a/Dockerfile
+++ b/Dockerfile
@@ -6,3 +6,3 @@
 COPY . .
 EXPOSE 3000
 CMD ["node", "src/server.js"]`,
    choices: [
      'It listens on loopback inside the container, so published ports can\'t reach it',
      '`EXPOSE 3000` was removed, so Docker does not publish the port any more',
      'Port 3000 is a privileged port, so binding it to 127.0.0.1 now fails',
      'Docker only forwards ports for apps that listen on IPv6 addresses',
    ],
    answer: 0,
    explanation: 'Inside the container, `127.0.0.1` is the container\'s own loopback. Docker\'s port mapping delivers traffic to the container\'s network interface (e.g. `172.17.0.2`), where nothing is listening. `EXPOSE` is untouched in the diff and is only documentation anyway.',
    better: 'In containers bind `0.0.0.0` (or omit the host) and restrict exposure at publish time: `docker run -p 127.0.0.1:3000:3000 app` keeps it local to the host. Outside containers, `127.0.0.1` is the safe default for dev databases. Verify with `ss -ltnp` (inside: `docker exec`): `127.0.0.1:3000` vs `0.0.0.0:3000` vs `*:3000`.',
  },
  {
    id: 'net-diff-index-immutable',
    topic: 'networking', type: 'diff', difficulty: 2,
    title: 'PR: "serve the whole build dir with long cache"',
    prompt: 'Assets are fingerprinted (`app.3f9a1c.js`). A week after this merges, users keep running old releases even after deploys. What is the problem?',
    diff: `--- a/server/static.js
+++ b/server/static.js
@@ -4,7 +4,7 @@ const app = express();
-app.use('/assets', express.static('dist/assets', { maxAge: '1y', immutable: true }));
-app.get('*', (req, res) => res.sendFile(path.resolve('dist/index.html')));
+app.use(express.static('dist', { maxAge: '1y', immutable: true }));
+app.get('*', (req, res) => res.sendFile(path.resolve('dist/index.html')));`,
    choices: [
      '`immutable` is only valid under `/assets`, so browsers ignore it elsewhere',
      '`index.html` now gets a one-year max-age, so browsers never refetch it',
      '`maxAge: "1y"` is invalid and falls back to caching for zero seconds',
      'The wildcard route now shadows static files, so assets return HTML',
    ],
    answer: 1,
    explanation: '`express.static` applies its `maxAge` to every file it serves, including `dist/index.html` for `/`. That HTML references the hashed bundle names, so a year-long cached copy pins users to the old bundle URLs. Fingerprinted files can be immutable; the entry document cannot.',
    better: 'Split by file type: assets `public, max-age=31536000, immutable`; HTML `no-cache` (or `max-age=0, must-revalidate`) with an ETag. In Express: `express.static("dist", { maxAge: "1y", immutable: true, index: false })` plus an explicit `index.html` route sending `Cache-Control: no-cache`. Scan-reading signal: long `maxAge` on a directory instead of a hashed subfolder.',
  },
  {
    id: 'net-diff-retry-post',
    topic: 'networking', type: 'diff', difficulty: 2,
    title: 'PR: "make charge() resilient to flaky network"',
    prompt: 'Support reports some customers were charged twice after this change shipped. What is the core mistake in the diff?',
    diff: `--- a/src/billing.js
+++ b/src/billing.js
@@ -9,6 +9,12 @@
 export async function charge(order) {
-  const res = await fetch(API + "/charges", { method: "POST", body: JSON.stringify(order) });
-  return res;
+  for (let i = 0; i < 3; i++) {
+    try {
+      return await fetch(API + "/charges", { method: "POST", body: JSON.stringify(order) });
+    } catch (e) {
+      // try again
+    }
+  }
+  throw new Error("charge failed");
 }`,
    choices: [
      '`fetch` throws on HTTP 500, so a failed charge gets retried by accident',
      'A retry loop of three attempts is too small to cover long network outages',
      'It retries a non-idempotent POST without an idempotency key or backoff',
      'The loop should use `Promise.all` so that all three attempts run in parallel',
    ],
    answer: 2,
    explanation: 'A network error or timeout does not tell you whether the server processed the request. Retrying a `POST` that creates a charge can create it twice. There is also no delay or jitter between attempts, and the error is swallowed. (Note `fetch` only rejects on network failure, not on HTTP 5xx.)',
    better: 'Retry only idempotent operations (GET/PUT/DELETE) by default. For POST send an `Idempotency-Key: <uuid>` header that the server uses to deduplicate, retry with exponential backoff plus jitter, a per-attempt timeout (`AbortSignal.timeout(5000)`), and only on retryable failures (network errors, 502/503/504, 429 with `Retry-After`). Scan signal: `catch (e) {}` inside a retry loop.',
  },
  {
    id: 'net-diff-cors-wildcard-creds',
    topic: 'networking', type: 'diff', difficulty: 2,
    title: 'PR: "allow staging frontend on the API"',
    prompt: 'The SPA calls this API with `fetch(url, { credentials: "include" })`. After the change, every call fails with a CORS error in the browser, though curl returns 200. Why?',
    diff: `--- a/deploy/nginx/api.conf
+++ b/deploy/nginx/api.conf
@@ -14,7 +14,7 @@ server {
     location /api/ {
-        add_header Access-Control-Allow-Origin https://app.example.com always;
+        add_header Access-Control-Allow-Origin * always;
         add_header Access-Control-Allow-Credentials true always;
         proxy_pass http://api_upstream;
     }`,
    choices: [
      'Browsers reject a wildcard origin when the request includes credentials',
      '`always` is only valid together with a specific origin value, not with `*`',
      'Staging and production need separate `server` blocks to share one API',
      'The wildcard has to be quoted, or nginx sends the literal character',
    ],
    answer: 0,
    explanation: 'For credentialed requests the browser requires `Access-Control-Allow-Origin` to be one exact origin (and `Allow-Credentials: true`); `*` is rejected. The "fix" widened it for staging and broke everything.',
    better: 'Allow-list instead: `map $http_origin $cors_origin { default ""; "https://app.example.com" $http_origin; "https://staging.example.com" $http_origin; }` then `add_header Access-Control-Allow-Origin $cors_origin always;` and `Vary: Origin`. Never blindly echo any `Origin` together with credentials: that lets any site act as the user. Also handle the `OPTIONS` preflight.',
  },
  {
    id: 'net-diff-nginx-stale-dns',
    topic: 'networking', type: 'diff', difficulty: 3,
    title: 'PR: "use hostname instead of hardcoded IP"',
    prompt: 'This looks like a clear improvement. Weeks later the backend moves to new IPs (DNS updated, TTL 30s) and nginx returns 502/504 until someone runs `nginx -s reload`. Why?',
    diff: `--- a/deploy/nginx/upstream.conf
+++ b/deploy/nginx/upstream.conf
@@ -1,4 +1,4 @@
 upstream api {
-    server 10.0.3.12:8080;
+    server api.internal.example.com:8080;
     keepalive 32;
 }`,
    choices: [
      'nginx resolves upstream hostnames once at startup or reload and keeps those IPs',
      'nginx caches every DNS answer for a fixed 24 hours and ignores the TTL value',
      '`keepalive` makes nginx hold connections open to the old IP address forever',
      'Hostnames in an upstream block are only valid after a full restart of nginx',
    ],
    answer: 0,
    explanation: 'In open-source nginx, hostnames in `upstream`/`proxy_pass` with a static name are resolved when the config loads, not per request or per TTL. The IPs then stay until reload, so a DNS change is invisible to it.',
    better: 'Make nginx re-resolve: `resolver 10.0.0.2 valid=30s;` and use a variable so it resolves at request time: `set $up http://api.internal.example.com:8080; proxy_pass $up;` (or `server ... resolve;` on recent versions/nginx Plus). Or terminate on a stable virtual IP / load balancer. Reading tip: ask "when does this hostname get resolved?" for any proxy, JDBC pool, or long-lived client.',
  },

  // ───────────── output ─────────────
  {
    id: 'net-out-304',
    topic: 'networking', type: 'output', difficulty: 1,
    title: 'Conditional request status',
    prompt: 'The file has **not** changed on the server between the two commands. What number does the second command print?',
    lang: 'sh',
    code: `$ curl -sI https://cdn.example.com/logo.png | grep -i etag
etag: "v7"

$ curl -s -o /dev/null -w "%{http_code}" \\
    -H 'If-None-Match: "v7"' \\
    https://cdn.example.com/logo.png`,
    answer: '304',
    accept: ['304 Not Modified'],
    explanation: 'The `ETag` is a validator for the current version. Sending it back in `If-None-Match` asks "send the body only if it differs". The server compares, sees a match, and replies `304 Not Modified` with no body, saving bandwidth (but still costing one round trip).',
    better: 'Browsers do this automatically when they hold a cached copy with an `ETag` or `Last-Modified` (`If-Modified-Since`). Debug it yourself with `curl -v`. A mismatch would return `200` with the new body and new ETag. A `304` still needs matching `Cache-Control` freshness if you want to avoid the round trip altogether (`max-age`).',
  },
  {
    id: 'net-out-rtt-count',
    topic: 'networking', type: 'output', difficulty: 2,
    title: 'Round trips to the first byte',
    prompt: 'Fresh HTTPS visit over **TCP + TLS 1.3**, HTTP/1.1. DNS is already cached, no session resumption, no 0-RTT. Counting from the moment the client sends its SYN, how many network round trips (RTTs) pass until the **first byte of the HTTP response** arrives? Answer with a number.',
    lang: 'text',
    code: `client                      server
  | --- SYN ---------------> |
  | <-- SYN-ACK ------------ |
  | --- ACK + ClientHello -> |
  | <-- ServerHello ... Fin  |
  | --- Finished + GET ----> |
  | <-- 200 OK, body ------- |`,
    answer: '3',
    explanation: 'TCP handshake: 1 RTT (SYN, SYN-ACK; the third ACK can already carry the ClientHello). TLS 1.3: 1 RTT (ClientHello -> server flight). HTTP request -> response: 1 RTT. Total **3 RTTs**. TLS 1.2 would make it 4; HTTP/3 over QUIC makes it 2; resumption with 0-RTT data less.',
    better: 'With 100 ms RTT that is 300 ms before any content, regardless of bandwidth. Reuse connections, add a CDN to shrink the RTT, enable HTTP/3, `preconnect` to critical origins. Measure with `curl -w "connect %{time_connect} tls %{time_appconnect} ttfb %{time_starttransfer}\\n" -so /dev/null URL`.',
  },
  {
    id: 'net-out-network-address',
    topic: 'networking', type: 'output', difficulty: 2,
    title: 'Network address of a /20',
    prompt: 'What does this print?',
    lang: 'js',
    code: `const ip = [172, 16, 37, 200];
const bits = 20;
const mask = (0xFFFFFFFF << (32 - bits)) >>> 0;
const n = (((ip[0] << 24) | (ip[1] << 16) | (ip[2] << 8) | ip[3]) & mask) >>> 0;
console.log([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'));`,
    answer: '172.16.32.0',
    explanation: 'A /20 keeps the top 20 bits: the first two octets plus the top 4 bits of the third. 37 = `0010 0101`; keeping the high nibble gives `0010 0000` = 32. The host bits are zeroed, so the network address is `172.16.32.0` (the block spans 172.16.32.0 - 172.16.47.255).',
    better: 'Shortcut without binary: block size in the interesting octet = 256 - mask octet. /20 -> third octet mask 240 -> block size 16; 37 falls in the block starting at 32 (multiples of 16). Reading tip: `>>> 0` converts the signed 32-bit result of a bitwise op back to unsigned.',
  },

  // ───────────── code ─────────────
  {
    id: 'net-code-subnet-mask',
    topic: 'networking', type: 'code', difficulty: 1, lang: 'js',
    title: 'Prefix length to dotted mask',
    prompt: 'Implement `subnetMask(prefix)` that turns a CIDR prefix length (0-32) into a dotted-quad netmask string, e.g. `24 -> "255.255.255.0"`, `20 -> "255.255.240.0"`.',
    starter: `function subnetMask(prefix) {
  // your code
}`,
    tests: [
      { label: '/24', expr: `subnetMask(24)`, expected: '255.255.255.0' },
      { label: '/0 is all zero', expr: `subnetMask(0)`, expected: '0.0.0.0' },
      { label: '/20 splits an octet', expr: `subnetMask(20)`, expected: '255.255.240.0' },
      { label: '/13', expr: `subnetMask(13)`, expected: '255.248.0.0' },
      { label: '/31 and /32', expr: `[subnetMask(31), subnetMask(32)]`, expected: ['255.255.255.254', '255.255.255.255'] },
    ],
    solution: `function subnetMask(prefix) {
  const octets = [];
  for (let i = 0; i < 4; i++) {
    const bits = Math.max(0, Math.min(8, prefix - 8 * i));
    octets.push(256 - 2 ** (8 - bits));
  }
  return octets.join('.');
}`,
    explanation: 'Each octet gets up to 8 of the prefix bits. An octet with `b` leading ones has value `256 - 2^(8-b)` (b=0 -> 0, b=4 -> 240, b=8 -> 255). Doing it per octet avoids JS\'s 32-bit signed shift pitfalls.',
    better: 'The number of addresses in a block is `2 ** (32 - prefix)`; a /24 has 256 (254 usable hosts, minus network and broadcast), a /22 has 1024. In code reviews, `x << 32` is a no-op in JS (shift counts wrap mod 32), so mask code with a `/0` case needs special handling or the per-octet approach.',
  },
  {
    id: 'net-code-parse-cache-control',
    topic: 'networking', type: 'code', difficulty: 2, lang: 'js',
    title: 'Parse a Cache-Control header',
    prompt: 'Implement `parseCacheControl(header)` returning an object. Directive names are lower-cased. Valueless directives map to `true`; `name=number` maps to a Number; any other value maps to a string with surrounding double quotes removed. Empty or missing header -> `{}`.',
    starter: `function parseCacheControl(header) {
  // your code
}`,
    tests: [
      { label: 'mixed directives', expr: `parseCacheControl('public, max-age=3600, s-maxage=600')`, expected: { public: true, 'max-age': 3600, 's-maxage': 600 } },
      { label: 'case and spaces', expr: `parseCacheControl('  No-Cache ,  MAX-AGE=0 ')`, expected: { 'no-cache': true, 'max-age': 0 } },
      { label: 'quoted string value', expr: `parseCacheControl('private, no-cache="set-cookie"')`, expected: { private: true, 'no-cache': 'set-cookie' } },
      { label: 'empty or missing', expr: `[parseCacheControl(''), parseCacheControl(undefined)]`, expected: [{}, {}] },
      { label: 'stale-while-revalidate', expr: `parseCacheControl('max-age=60, stale-while-revalidate=300, immutable')`, expected: { 'max-age': 60, 'stale-while-revalidate': 300, immutable: true } },
    ],
    solution: `function parseCacheControl(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(',')) {
    const piece = part.trim();
    if (!piece) continue;
    const eq = piece.indexOf('=');
    if (eq === -1) { out[piece.toLowerCase()] = true; continue; }
    const name = piece.slice(0, eq).trim().toLowerCase();
    let value = piece.slice(eq + 1).trim();
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) value = value.slice(1, -1);
    out[name] = value !== '' && !Number.isNaN(Number(value)) ? Number(value) : value;
  }
  return out;
}`,
    explanation: 'Cache-Control is a comma-separated list of `token` or `token=value` directives, case-insensitive for names. Parsing it into an object lets you ask `cc["max-age"]` and `cc["no-store"]` instead of doing substring checks like `header.includes("max-age")`, which misfire on `s-maxage` or on `max-age=0`.',
    better: 'Never test caching rules with `includes`/regex scattered across code; parse once. (This simple split breaks on commas inside quoted values like `no-cache="a, b"`; for a full parser use a library such as `fresh`/`http-cache-semantics`, or a tokenizer.) Reading tip: `if (header.includes("no-cache"))` is a smell.',
  },
  {
    id: 'net-code-is-fresh',
    topic: 'networking', type: 'code', difficulty: 3, lang: 'js',
    title: 'Is this cached response still fresh?',
    prompt: 'Implement `isFresh(resp, now, shared = false)`. `resp = { headers, storedAt }` (header names lower-case; `storedAt` and `now` in ms). Age in seconds = `(now - storedAt)/1000 + Number(headers.age || 0)`. Fresh means age < lifetime. Lifetime: `s-maxage` when `shared` is true and present, otherwise `max-age`. `no-store` or `no-cache` -> never fresh (must revalidate). No lifetime -> not fresh.',
    starter: `function isFresh(resp, now, shared = false) {
  // your code
}`,
    tests: [
      { label: 'within max-age', expr: `isFresh({ headers: { 'cache-control': 'max-age=60' }, storedAt: 0 }, 30000)`, expected: true },
      { label: 'expired, and the boundary', expr: `[isFresh({ headers: { 'cache-control': 'max-age=60' }, storedAt: 0 }, 61000), isFresh({ headers: { 'cache-control': 'max-age=60' }, storedAt: 0 }, 60000)]`, expected: [false, false] },
      { label: 'Age header counts', expr: `isFresh({ headers: { 'cache-control': 'max-age=60', age: '50' }, storedAt: 0 }, 15000)`, expected: false },
      { label: 'no-cache or no-store', expr: `[isFresh({ headers: { 'cache-control': 'no-cache, max-age=60' }, storedAt: 0 }, 1000), isFresh({ headers: { 'cache-control': 'max-age=60, no-store' }, storedAt: 0 }, 1000)]`, expected: [false, false] },
      { label: 's-maxage only for shared caches', expr: `[isFresh({ headers: { 'cache-control': 's-maxage=10, max-age=60' }, storedAt: 0 }, 20000, true), isFresh({ headers: { 'cache-control': 's-maxage=10, max-age=60' }, storedAt: 0 }, 20000, false)]`, expected: [false, true] },
      { label: 'no lifetime', expr: `isFresh({ headers: {}, storedAt: 0 }, 1)`, expected: false },
    ],
    solution: `function isFresh(resp, now, shared = false) {
  const h = resp.headers;
  const dirs = (h['cache-control'] || '').split(',').map((s) => s.trim().toLowerCase());
  if (dirs.includes('no-store') || dirs.includes('no-cache')) return false;
  const get = (name) => {
    const d = dirs.find((x) => x.startsWith(name + '='));
    return d === undefined ? undefined : Number(d.slice(name.length + 1));
  };
  const life = shared && get('s-maxage') !== undefined ? get('s-maxage') : get('max-age');
  if (life === undefined || Number.isNaN(life)) return false;
  const age = (now - resp.storedAt) / 1000 + Number(h.age || 0);
  return age < life;
}`,
    explanation: 'Freshness = current age < freshness lifetime. Age is time since the origin generated the response: time in *this* cache plus the `Age` header from upstream caches. `s-maxage` overrides `max-age` only for shared caches (CDN/proxy), `no-cache` means "stale immediately; revalidate".',
    better: 'A stale entry is not useless: if it has an `ETag`/`Last-Modified`, send a conditional request and reuse it on `304`. Real caches also apply heuristics (`Last-Modified` x 10%) when no lifetime is given, which is a reason to **always send explicit `Cache-Control`**. Reading tip: when two caches stack (CDN + browser), `Age` keeps the clock honest.',
  },
  {
    id: 'net-code-bdp',
    topic: 'networking', type: 'code', difficulty: 1, lang: 'js',
    title: 'Bandwidth-delay product',
    prompt: 'Implement `bdpBytes(mbps, rttMs)`: the number of bytes that must be in flight to keep a link of `mbps` megabits per second busy with a round-trip time of `rttMs` milliseconds. Use 1 Mbps = 1,000,000 bits/s; round to the nearest integer.',
    starter: `function bdpBytes(mbps, rttMs) {
  // your code
}`,
    tests: [
      { label: '100 Mbps, 50 ms', expr: `bdpBytes(100, 50)`, expected: 625000 },
      { label: '1 Gbps, 10 ms', expr: `bdpBytes(1000, 10)`, expected: 1250000 },
      { label: '10 Mbps, 100 ms', expr: `bdpBytes(10, 100)`, expected: 125000 },
      { label: 'zero RTT', expr: `bdpBytes(100, 0)`, expected: 0 },
      { label: 'fractional result rounds', expr: `bdpBytes(1, 3)`, expected: 375 },
    ],
    solution: `function bdpBytes(mbps, rttMs) {
  const bytesPerSecond = (mbps * 1e6) / 8;
  return Math.round(bytesPerSecond * (rttMs / 1000));
}`,
    explanation: 'BDP = bandwidth x RTT: the "volume of the pipe". Convert bits to bytes (/8) and ms to seconds (/1000). A sender has to keep at least this much data unacknowledged in flight, so the TCP window (and socket buffers) must be at least this large to saturate the link.',
    better: 'Units are the bug source: Mbps is **bits**, buffers are **bytes**; "Mb" vs "MB". Use BDP to sanity-check: window size / RTT is the max throughput of one TCP connection. If the BDP is 12.5 MB but your buffers are 64 KB, upgrading the link changes nothing.',
  },
  {
    id: 'net-code-conditional-get',
    topic: 'networking', type: 'code', difficulty: 3, lang: 'js',
    title: 'Decide 200 or 304',
    prompt: 'Implement `conditionalGet(reqHeaders, etag)` returning `200` or `304` for a GET. `etag` is the current strong ETag including quotes, e.g. `"v1"`. `reqHeaders` has lower-case names. If `if-none-match` is absent -> 200. `*` matches anything. Otherwise it is a comma-separated list of ETags; compare **weakly**: a leading `W/` is ignored on both sides.',
    starter: `function conditionalGet(reqHeaders, etag) {
  // your code
}`,
    tests: [
      { label: 'no validator', expr: `conditionalGet({}, '"v1"')`, expected: 200 },
      { label: 'exact match', expr: `conditionalGet({ 'if-none-match': '"v1"' }, '"v1"')`, expected: 304 },
      { label: 'mismatch', expr: `conditionalGet({ 'if-none-match': '"v0"' }, '"v1"')`, expected: 200 },
      { label: 'match inside a list', expr: `conditionalGet({ 'if-none-match': '"a", "v1" , "b"' }, '"v1"')`, expected: 304 },
      { label: 'weak validator matches', expr: `conditionalGet({ 'if-none-match': 'W/"v1"' }, '"v1"')`, expected: 304 },
      { label: 'star', expr: `conditionalGet({ 'if-none-match': '*' }, '"v1"')`, expected: 304 },
    ],
    solution: `function conditionalGet(reqHeaders, etag) {
  const inm = reqHeaders['if-none-match'];
  if (inm === undefined) return 200;
  if (inm.trim() === '*') return 304;
  const strip = (t) => t.trim().replace(/^W[/]/, '');
  const current = strip(etag);
  return inm.split(',').some((t) => strip(t) === current) ? 304 : 200;
}`,
    explanation: 'For GET/HEAD, `If-None-Match` means "send the body only if the ETag differs". If any listed validator matches the current one (weak comparison for this header), the server answers `304 Not Modified` with no body; otherwise a full `200`. For unsafe methods the same header yields `412` instead.',
    better: 'In practice let the framework do it (Express sets ETags and handles 304 via `req.fresh`). Compute ETags cheaply (version number, content hash, row `updated_at`), not by rendering and hashing the response on every request, or you save bandwidth but not CPU. Remember to resend `Cache-Control`/`ETag` on the 304.',
  },
  {
    id: 'net-code-parse-url',
    topic: 'networking', type: 'code', difficulty: 2, lang: 'js',
    title: 'Parse a URL by hand',
    prompt: 'Without the `URL` class, implement `parseUrl(url)` for absolute `scheme://host[:port][/path][?query][#hash]` URLs. Return `{ scheme, host, port, path, query, hash }`: `port` is a Number or `null`; `path` defaults to `"/"`; `query` and `hash` are strings without their `?`/`#` (empty string when absent).',
    starter: `function parseUrl(url) {
  // your code
}`,
    tests: [
      { label: 'full URL', expr: `parseUrl('https://example.com/a/b?x=1&y=2#top')`, expected: { scheme: 'https', host: 'example.com', port: null, path: '/a/b', query: 'x=1&y=2', hash: 'top' } },
      { label: 'port, no path', expr: `parseUrl('http://localhost:8080')`, expected: { scheme: 'http', host: 'localhost', port: 8080, path: '/', query: '', hash: '' } },
      { label: 'query without path', expr: `parseUrl('https://a.com?x=1')`, expected: { scheme: 'https', host: 'a.com', port: null, path: '/', query: 'x=1', hash: '' } },
      { label: 'hash without path', expr: `parseUrl('https://a.com#frag')`, expected: { scheme: 'https', host: 'a.com', port: null, path: '/', query: '', hash: 'frag' } },
      { label: 'port plus path', expr: `parseUrl('https://api.dev:3000/v1/users')`, expected: { scheme: 'https', host: 'api.dev', port: 3000, path: '/v1/users', query: '', hash: '' } },
    ],
    solution: `function parseUrl(url) {
  const m = /^([a-z][a-z0-9+.-]*):[/][/]([^/?#:]+)(?::([0-9]+))?([^?#]*)(?:[?]([^#]*))?(?:#(.*))?$/i.exec(url);
  if (!m) throw new Error('Invalid URL');
  return {
    scheme: m[1].toLowerCase(),
    host: m[2],
    port: m[3] === undefined ? null : Number(m[3]),
    path: m[4] || '/',
    query: m[5] || '',
    hash: m[6] || '',
  };
}`,
    explanation: 'A URL is `scheme://authority/path?query#fragment`. The first `?` ends the path and the first `#` ends the query, so the order of the delimiters matters; the fragment is never sent to the server. The regex captures each piece with a character class that excludes the next delimiter.',
    better: 'In real code use the `URL` and `URLSearchParams` classes (Node and browsers): `new URL(input).searchParams.get("id")`. Hand-rolled parsing misses IPv6 hosts (`[::1]:8080`), userinfo, percent-encoding and relative references. Security tip: validate redirect targets by parsing the host, never with `startsWith("https://trusted.com")` (matches `trusted.com.evil.io`).',
  },
  {
    id: 'net-code-backoff',
    topic: 'networking', type: 'code', difficulty: 2, lang: 'js',
    title: 'Exponential backoff with full jitter',
    prompt: 'Implement `backoffDelay(attempt, baseMs, capMs, random)`: delay before retry number `attempt` (0-based) using **full jitter**: a random integer in `[0, min(capMs, baseMs * 2**attempt))`. `random()` returns a float in [0, 1). Use `Math.floor`.',
    starter: `function backoffDelay(attempt, baseMs, capMs, random) {
  // your code
}`,
    tests: [
      { label: 'attempt 0', expr: `backoffDelay(0, 100, 10000, () => 0.5)`, expected: 50 },
      { label: 'attempt 3 doubles each time', expr: `backoffDelay(3, 100, 10000, () => 0.5)`, expected: 400 },
      { label: 'cap applies', expr: `backoffDelay(10, 100, 10000, () => 0.5)`, expected: 5000 },
      { label: 'random 0 gives 0', expr: `backoffDelay(5, 100, 10000, () => 0)`, expected: 0 },
      { label: 'floor of the result', expr: `backoffDelay(1, 100, 10000, () => 0.999)`, expected: 199 },
    ],
    solution: `function backoffDelay(attempt, baseMs, capMs, random) {
  const ceiling = Math.min(capMs, baseMs * 2 ** attempt);
  return Math.floor(random() * ceiling);
}`,
    explanation: 'Backoff spreads retries over time so a struggling server can recover; the exponential growth reduces load quickly, the cap bounds the wait, and **jitter** randomises it so thousands of clients that failed together do not retry in lock-step (a thundering herd).',
    better: 'Retry only transient errors (network errors, 429, 502/503/504) and only idempotent requests, honour `Retry-After`, cap total attempts and total time, and put a timeout on each attempt. Injecting `random` as a parameter (as here) makes the function testable. Reading tip: a retry loop with a fixed `sleep(1000)` is a retry-storm waiting to happen.',
  },

  // ───────────── explain ─────────────
  {
    id: 'net-explain-slow-first-load',
    topic: 'networking', type: 'explain', difficulty: 2,
    title: 'Why is the first request slow?',
    prompt: 'A user in Sydney opens your site hosted in Frankfurt (RTT ~280ms). The page is small, yet it takes over a second to start rendering. Explain where the time goes and list concrete ways to reduce it.',
    keyPoints: [
      'Latency is multiplied by sequential round trips: DNS, TCP handshake, TLS handshake, request/response (~3-4 RTTs before the first byte)',
      'Bandwidth is irrelevant for small payloads; RTT and slow start dominate',
      'Move content closer: a CDN/edge terminates TCP+TLS near the user and caches responses',
      'Reuse connections (keep-alive, HTTP/2), use TLS 1.3, HTTP/3 to cut handshakes; preconnect/dns-prefetch for critical origins',
      'Avoid request waterfalls: dependent fetches, render-blocking chains; inline or preload critical resources',
    ],
    modelAnswer: 'Each step happens in sequence and each costs a full round trip: a DNS lookup, a TCP handshake (1 RTT), a TLS 1.3 handshake (1 RTT), then the HTTP request and response (1 RTT). With a 280 ms RTT that is already about 840 ms before the first byte, before the browser even discovers that it needs a CSS or script file and starts another round trip. Extra bandwidth does not help because the payload is small; slow start keeps the early transfer small, too. The fixes shorten or remove round trips: serve from a CDN edge near the user so each RTT is ~20 ms and TLS terminates there; keep connections alive and use HTTP/2 or HTTP/3 (QUIC merges transport and TLS handshakes); enable TLS 1.3 and session resumption; `preconnect` to third-party origins; and avoid waterfalls by inlining or preloading critical resources and not chaining dependent requests. Measure with `curl -w` timing variables or the browser\'s Network waterfall.',
    better: 'Quick diagnosis: `curl -w "dns %{time_namelookup} tcp %{time_connect} tls %{time_appconnect} ttfb %{time_starttransfer}\\n" -so /dev/null https://site` shows which phase dominates. If TTFB minus TLS is large, the server is slow; if the connect times are large, it is distance, so a CDN is the fix.',
  },
  {
    id: 'net-explain-spa-caching',
    topic: 'networking', type: 'explain', difficulty: 2,
    title: 'Cache headers for a SPA deployment',
    prompt: 'You deploy a single-page app (index.html + fingerprinted JS/CSS) with a JSON API behind a CDN. Design the `Cache-Control` strategy for each kind of resource and explain why. Mention what goes wrong if you get it wrong.',
    keyPoints: [
      'Hashed assets never change at a given URL: `public, max-age=31536000, immutable`',
      'index.html references the hashed names, so it must be revalidated: `no-cache` with ETag (not a long max-age)',
      'Per-user or sensitive API responses: `private` or `no-store`, never `public`; use `Vary` where content negotiation applies',
      'Public read-mostly API data: short `max-age`/`s-maxage` with `stale-while-revalidate`',
      'Failure modes: long-cached HTML pins users to old bundles; `public` on personalised data leaks it via the CDN',
    ],
    modelAnswer: 'Split by how often the content at a URL can change. Build output with content hashes in the filename (`app.3f9a1c.js`) can be cached essentially forever: `Cache-Control: public, max-age=31536000, immutable` - a new release has new URLs, so there is nothing to invalidate. `index.html` is the entry point that names those files, so it must always be checked: `Cache-Control: no-cache` plus an `ETag`, which costs a cheap `304` when nothing changed. If you gave it a long max-age, users would keep loading old bundles after a deploy and you would need a purge to fix it. For the API, personalised or sensitive responses get `private` or `no-store` so a shared CDN never stores them; public, read-mostly data can use `public, s-maxage=60, stale-while-revalidate=300` for the CDN, and `Vary` for anything whose content depends on a request header (and `Vary: Accept-Encoding` for compression). The two classic mistakes are caching HTML for a long time and marking user-specific JSON as public.',
    better: 'Verify what is actually served, not what the config says: `curl -sI https://site/ https://site/assets/app.3f9a1c.js | grep -i -E "cache-control|etag|age|x-cache"`. The `Age` and `X-Cache`/`CF-Cache-Status` headers show whether the CDN served a hit.',
  },
  {
    id: 'net-explain-l4-vs-l7',
    topic: 'networking', type: 'explain', difficulty: 2,
    title: 'L4 vs L7 load balancing',
    prompt: 'Explain the difference between a layer-4 and a layer-7 load balancer. Give an example when you need each, and mention one cost of the layer-7 approach.',
    keyPoints: [
      'L4 balances TCP/UDP connections using IP and port only; it does not read the application payload',
      'L7 terminates HTTP (and often TLS), so it can route by host, path, header or cookie, and retry, rewrite, cache, and rate-limit',
      'L4 is simpler and faster, suits non-HTTP protocols (databases, raw TCP, TLS passthrough, gRPC without inspection)',
      'L7 is needed for path-based routing (/api vs /static), canary releases, sticky sessions by cookie, WAF',
      'Cost of L7: more CPU/latency, must hold TLS keys and parse every request; one more thing that can break (timeouts, header limits)',
    ],
    modelAnswer: 'A layer-4 load balancer works on connections: it sees the IP addresses and ports (the 5-tuple), picks a backend, and forwards the TCP or UDP flow without understanding what is inside. It is fast, simple, protocol-agnostic and a good fit for databases, MQTT, raw TCP, or passing TLS through to the backends. A layer-7 load balancer terminates the HTTP request (usually TLS as well), so it can route by hostname or path (`/api` to one service, `/` to another), inspect headers and cookies for sticky sessions or canary rollouts, retry idempotent requests on another backend, add or strip headers like `X-Forwarded-For`, compress, cache, and apply WAF or rate-limit rules. The price is more CPU and latency per request, the need to hold certificates, and its own timeout and size limits that can cause surprises such as 502/504 or dropped WebSockets. Start with L7 (ALB, nginx, Envoy) for HTTP services; choose L4 for non-HTTP protocols or when you need raw throughput and end-to-end TLS.',
    better: 'Behind an L7 proxy the client IP is in `X-Forwarded-For`/`Forwarded` (set Express `trust proxy` appropriately), while behind an L4 one you may need the PROXY protocol to see it. Check which one you have by looking at whether the backend sees the original `Host` header and client IP.',
  },
  {
    id: 'net-explain-cert-chain',
    topic: 'networking', type: 'explain', difficulty: 3,
    title: 'How does a browser trust a certificate?',
    prompt: 'A browser connects to `https://shop.example.com`. Explain how it decides the server\'s certificate can be trusted, and name three distinct reasons a certificate check can fail.',
    keyPoints: [
      'The server sends its leaf certificate plus intermediates; the browser builds a chain to a root CA it already trusts (OS/browser trust store)',
      'Each certificate is signed by the issuer\'s private key, verified up the chain; the root is trusted by being pre-installed, not by signature',
      'The leaf must cover the hostname (SAN), be within its validity dates, and not be revoked',
      'The handshake proves the server holds the private key matching the certificate, so a copied certificate is useless',
      'Failures: expired, name mismatch, missing intermediate, untrusted/self-signed issuer, revoked',
    ],
    modelAnswer: 'During the TLS handshake the server sends its leaf certificate (and should send the intermediate CA certificates). The browser checks that the leaf is signed by an intermediate, that the intermediate is signed by a root, and that this root is in its trust store, which ships with the OS or browser. Each signature is checked with the issuer\'s public key; trust flows from the pre-installed root down. It also checks that the hostname appears in the certificate\'s Subject Alternative Names, that the current time is within the validity period, and (via CRL, OCSP or browser lists) that it has not been revoked. Finally, the handshake signature proves the server possesses the private key for the leaf, so a copied certificate cannot impersonate it. Typical failures: an expired certificate, a hostname mismatch (certificate for `example.com`, request to `shop.example.com`), a missing intermediate (works in some clients that cache it, fails in others), a self-signed or private-CA certificate, and revocation. In mTLS the server also demands and verifies a certificate from the client.',
    better: 'Debug with `openssl s_client -connect shop.example.com:443 -servername shop.example.com -showcerts` and `curl -v` (shows issuer, expiry and the verify result). "Works in the browser, fails in curl or Node" is usually a missing intermediate. Never "fix" it with `rejectUnauthorized: false` or `curl -k`; configure the correct chain or trust store (`NODE_EXTRA_CA_CERTS`).',
  },
  {
    id: 'net-explain-timeouts-retries',
    topic: 'networking', type: 'explain', difficulty: 3,
    title: 'Designing timeouts and retries',
    prompt: 'Service A calls service B over HTTP. B occasionally hangs and sometimes is overloaded. Explain how you would configure timeouts and retries in A, and how a naive setup can make an outage worse.',
    keyPoints: [
      'Always set timeouts: separate connect and overall/read timeouts; a missing timeout lets hung calls pin sockets, threads and memory',
      'Retry only transient failures (network errors, 502/503/504, 429) and only idempotent requests, or use idempotency keys',
      'Exponential backoff with jitter, bounded attempts, honour `Retry-After`',
      'Naive retries multiply load on an overloaded service (retry storm, amplification across layers)',
      'Overall deadline propagated to downstream calls, plus a circuit breaker or retry budget',
    ],
    modelAnswer: 'First, every outbound call needs a timeout: a short connect timeout (about 1-3 s) and an overall deadline sized from B\'s latency (for example a little above its p99), because a call without one can hang forever and pile up sockets and memory until A itself falls over. Second, retry selectively: only on failures that could be transient (connection errors, timeouts, 502/503/504, 429) and only when the operation is idempotent or carries an `Idempotency-Key`, since a timeout does not tell you whether B did the work. Use exponential backoff with full jitter, a small attempt cap, and respect `Retry-After`. Naive retries make outages worse: if B is overloaded and every client immediately retries three times, B sees 3x the traffic exactly when it is struggling; if each layer in a chain also retries, the amplification is multiplicative. Mitigate with a retry budget (for example at most 10% extra requests), a circuit breaker that stops calling B for a while when failures spike, propagating a deadline so downstream calls do not outlive the caller, and load shedding in B.',
    better: 'In code review look for: `fetch(url)` with no `AbortSignal.timeout(ms)`, `catch {}` in a loop, `sleep(1000)` between retries, and retries at several layers (client library, gateway and app) at once. Make the retry policy a single shared wrapper instead of copy-pasted loops.',
  },
];
