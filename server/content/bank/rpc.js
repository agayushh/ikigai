// More rpc questions. Same shape as the core files; see server/content/README.md.
export default [
  // ───────────── MCQ ─────────────
  {
    id: 'rpc-rest-public-api',
    topic: 'rpc', type: 'mcq', difficulty: 1,
    title: 'API style for third parties',
    prompt: 'You are launching a **public API** for unknown third-party developers. They use many languages, want to try it with `curl`, and you want CDN caching of reads. Best default?',
    choices: [
      'gRPC with protobuf over HTTP/2',
      'tRPC with a shared router type',
      'REST/HTTP+JSON with an OpenAPI spec',
      'JSON-RPC 2.0 on a single POST /rpc',
    ],
    answer: 2,
    explanation: 'REST over plain HTTP uses verbs, URLs and status codes the whole web already understands: curl works, GET responses are cacheable by browsers and CDNs, and every language has an HTTP client. gRPC needs protobuf tooling and HTTP/2 trailers, tRPC needs TypeScript on both ends, and a single POST endpoint gives CDNs nothing to key on.',
    better: 'Pick by audience: **unknown consumers → REST + OpenAPI** (generate SDKs and docs from the spec). **Your own polyglot services → gRPC.** **Your own TS full-stack → tRPC.** Reading an API choice, ask first: who calls it, and can I force them to install my toolchain?',
  },
  {
    id: 'rpc-graphql-when',
    topic: 'rpc', type: 'mcq', difficulty: 1,
    title: 'When GraphQL earns its cost',
    prompt: 'A web app, an iOS app and a smartwatch app all call your backend. Each screen needs a **different slice** of user, orders and recommendations, and REST endpoints keep over-fetching or needing extra round trips. What fits best?',
    choices: [
      'GraphQL, so each client asks for exactly its fields',
      'gRPC, because binary always beats JSON',
      'One REST endpoint per screen, forever',
      'JSON-RPC notifications to stream the data',
    ],
    answer: 0,
    explanation: 'GraphQL lets each client declare the shape it needs in one request, which removes both over-fetching and the chain of round trips. The cost is real: resolver N+1 problems (use DataLoader), harder HTTP caching, query-cost limiting and a heavier server.',
    better: 'GraphQL pays off when **many different clients** need **different shapes**. With one client and a fixed set of screens, plain REST or tRPC is simpler. If you adopt it, add a DataLoader per request and a query depth/cost limit from day one.',
  },
  {
    id: 'rpc-jsonrpc-notification',
    topic: 'rpc', type: 'mcq', difficulty: 1,
    title: 'JSON-RPC: a request without an id',
    prompt: 'A client sends `{"jsonrpc":"2.0","method":"log","params":["hi"]}` (no `id`). What must a compliant JSON-RPC 2.0 server send back?',
    choices: [
      'Nothing; it is a notification and gets no reply',
      'A response with `"id": null` and the result',
      'An error -32600 because `id` is mandatory',
      'A response with `"id": 0` as a default',
    ],
    answer: 0,
    explanation: 'A request object without an `id` member is a **notification**: the client does not want a response, so the server must not reply, not even with an error. That also means the client can never learn whether it failed. `id: null` is allowed only on error responses when the id could not be determined.',
    better: 'Use notifications for fire-and-forget things like logging or progress. If the caller needs to know it worked, send a real request with an `id`. In a dispatcher, compute `isNotification = !("id" in req)` once and suppress every response path, including errors.',
  },
  {
    id: 'rpc-jsonrpc-invalid-params',
    topic: 'rpc', type: 'mcq', difficulty: 1,
    title: 'Which JSON-RPC error code?',
    prompt: 'The method `subtract` exists, but the client sent `params: "oops"` where an array or object is required. Which error code does the spec define?',
    choices: [
      '-32700 Parse error',
      '-32601 Method not found',
      '-32603 Internal error',
      '-32602 Invalid params',
    ],
    answer: 3,
    explanation: 'The reserved codes: **-32700** body is not valid JSON, **-32600** not a valid request object, **-32601** unknown method, **-32602** bad params, **-32603** internal server error. Wrong params for a known method is -32602.',
    better: 'Memorise the shape: 700 = parse, 600 = request, 601 = method, 602 = params, 603 = internal. Codes from -32000 to -32099 are reserved for server-defined errors, so put your own app errors outside the -32768..-32000 range.',
  },
  {
    id: 'rpc-proto3-presence',
    topic: 'rpc', type: 'mcq', difficulty: 2,
    title: 'Zero or not set?',
    prompt: 'In proto3, `message Patch { int32 discount_percent = 1; }`. The server needs to tell "client set 0%" from "client did not send the field". What is the fix?',
    choices: [
      'Read the field with `has_discount_percent()` as is',
      'Declare it `optional int32 discount_percent = 1;`',
      'Use `int64` so zero is distinguishable',
      'Switch the message to proto2 only',
    ],
    answer: 1,
    explanation: 'Plain proto3 scalars have no presence: a default value (0, "", false) is simply not put on the wire, so "0" and "unset" look identical. Marking the field `optional` (supported again since protobuf 3.15) adds explicit presence and generates a `has_` check. Wrapper types such as `google.protobuf.Int32Value` or a oneof also give presence.',
    better: 'For PATCH-style updates prefer a **FieldMask** (`google.protobuf.FieldMask update_mask`) alongside the message so the caller states exactly which fields to change. Reading a proto, any "0 means unset" comment on a scalar is a smell.',
  },
  {
    id: 'rpc-proto-add-field',
    topic: 'rpc', type: 'mcq', difficulty: 1,
    title: 'Adding a field to a message',
    prompt: 'A `User` message is used by many deployed clients. You add `string avatar_url = 7;` (7 never used). What happens to old clients?',
    choices: [
      'They crash with a decoding error',
      'They must be rebuilt before the next request',
      'They ignore the unknown field and keep working',
      'The server must send two message versions',
    ],
    answer: 2,
    explanation: 'Adding a field with a **fresh number** is the canonical backward-compatible change. Old parsers skip field numbers they do not know (and modern runtimes even keep them as unknown fields when re-serialising). New clients reading old data just see the default value.',
    better: 'Evolve by **adding**, never by changing. Treat every field as optional when reading, and rely on defaults for missing data. Add `buf breaking` to CI so the only schema diffs that merge are additive ones.',
  },
  {
    id: 'rpc-proto-rename-field',
    topic: 'rpc', type: 'mcq', difficulty: 2,
    title: 'Renaming a proto field',
    prompt: 'You rename `string user_name = 2;` to `string username = 2;`, number unchanged. Which statement is accurate?',
    choices: [
      'Binary clients keep working; JSON-mapped callers break',
      'Binary clients break because names are on the wire',
      'Nothing breaks anywhere; names are never used',
      'Only the generated code in Go breaks',
    ],
    answer: 0,
    explanation: 'The binary wire format only carries the field **number** and wire type, so binary peers are unaffected. But the canonical **JSON mapping** (grpc-gateway, Connect JSON, logs, `protojson`) uses the field name, so JSON callers sending `user_name` stop working. Generated code also changes accessor names, breaking source compatibility.',
    better: 'If anything serialises to JSON, treat names as part of the public API. `buf breaking` has rule sets (`WIRE` vs `WIRE_JSON` vs `FILE`) so you can choose how strict to be. Pick the level that matches how your consumers actually call you.',
  },
  {
    id: 'rpc-grpc-stream-choice',
    topic: 'rpc', type: 'mcq', difficulty: 1,
    title: 'Which gRPC call type?',
    prompt: 'A dashboard subscribes once to a symbol and the server keeps pushing price updates until the client cancels. Which gRPC method shape?',
    choices: [
      'Unary RPC called every second',
      'Client streaming RPC',
      'Server streaming RPC',
      'A unary RPC with a huge response message',
    ],
    answer: 2,
    explanation: 'One request, many responses over time is **server streaming**: `rpc Subscribe(Symbol) returns (stream Price)`. It reuses one HTTP/2 stream with flow control and avoids polling. Client streaming is the opposite (many requests, one response, e.g. uploads) and bidi streaming is for chat-like exchanges.',
    better: 'Polling with unary calls works but wastes round trips and adds latency. For streams, always set a deadline or a keepalive plan, handle cancellation on the server (`context.Done()` in Go, `call.on("cancelled")` in Node), and have the client resubscribe with backoff on UNAVAILABLE.',
  },
  {
    id: 'rpc-grpc-deadline-propagation',
    topic: 'rpc', type: 'mcq', difficulty: 2,
    title: 'Why propagate the deadline',
    prompt: 'Service A calls B with a 2s deadline, and B calls C. What should B do with the incoming deadline when calling C?',
    choices: [
      'Give C a fresh 2s, so C is never rushed',
      'Pass on the remaining time, so C stops when A gives up',
      'Drop it; deadlines apply only at the edge',
      'Double it to cover B\'s extra network hop',
    ],
    answer: 1,
    explanation: 'The caller\'s deadline is a budget for the whole call tree. If B restarts the clock for C, work continues after A has already given up and nobody will read the answer. Propagating the **remaining** time lets every hop cancel work as soon as the original caller is gone. gRPC does this automatically if you pass the incoming context along.',
    better: 'In Go, pass the same `ctx` into outgoing calls. In Node, compute `deadline = incoming.getDeadline()` and reuse it. A deadline in code review is a design question too: ask "what is the total budget, and who spends it?". Prefer deadlines over per-hop timeouts that can add up to more than the caller waits.',
  },
  {
    id: 'rpc-grpc-retryable-code',
    topic: 'rpc', type: 'mcq', difficulty: 2,
    title: 'Which status is worth retrying?',
    prompt: 'A client gets one of these gRPC statuses. Which is the one a plain automatic retry (with backoff) is meant for?',
    choices: [
      'INVALID_ARGUMENT, the request is malformed',
      'PERMISSION_DENIED, the caller lacks rights',
      'NOT_FOUND, the resource id does not exist',
      'UNAVAILABLE, the server was not reachable',
    ],
    answer: 3,
    explanation: 'UNAVAILABLE signals a transient condition (connection dropped, server restarting, overloaded LB), so the same request may succeed a moment later. INVALID_ARGUMENT, PERMISSION_DENIED and NOT_FOUND will fail identically every time. Retrying DEADLINE_EXCEEDED is usually wrong too: the budget is spent, and the server may still be working on it.',
    better: 'Make the retry set an explicit allow-list (`retryableStatusCodes: ["UNAVAILABLE"]`), cap attempts, use exponential backoff with jitter, and retry **only idempotent** methods or ones carrying an idempotency key. Anything not on the list should surface immediately.',
  },
  {
    id: 'rpc-grpc-lb-l4',
    topic: 'rpc', type: 'mcq', difficulty: 2,
    title: 'One busy pod behind a load balancer',
    prompt: 'You scaled a gRPC service to 10 pods behind a Kubernetes ClusterIP / L4 load balancer, but one pod takes nearly all traffic. Why, and what is the usual fix?',
    choices: [
      'gRPC is single-threaded; run more processes',
      'Protobuf messages are too big for round robin',
      'L4 balances per connection; use L7 or client-side LB',
      'HTTP/2 disables TLS; re-enable HTTP/1.1',
    ],
    answer: 2,
    explanation: 'gRPC keeps one long-lived HTTP/2 connection and multiplexes all calls over it. An L4 balancer picks a backend once per **connection**, so every call from that client sticks to one pod. Fix by balancing per **request**: an L7 proxy (Envoy, Linkerd) or client-side load balancing with a headless Service / `round_robin` policy.',
    better: 'Quick check: compare per-pod request counts versus connection counts. Also set `MAX_CONNECTION_AGE` on servers so connections get recycled and clients re-resolve DNS when pods scale up. New pods otherwise sit idle until clients reconnect.',
  },
  {
    id: 'rpc-grpc-failed-precondition',
    topic: 'rpc', type: 'mcq', difficulty: 3,
    title: 'FAILED_PRECONDITION vs INVALID_ARGUMENT',
    prompt: 'A client calls `CancelOrder` with a well-formed order id, but that order has already shipped. Which status fits best?',
    choices: [
      'INVALID_ARGUMENT, the id is wrong',
      'FAILED_PRECONDITION, the system state forbids it',
      'ABORTED, the transaction was rolled back',
      'OUT_OF_RANGE, the order is past its date',
    ],
    answer: 1,
    explanation: 'INVALID_ARGUMENT means the argument is bad **regardless of system state**. FAILED_PRECONDITION means the argument is fine but the system is not in the state the operation requires (order already shipped, directory not empty). ABORTED is for concurrency conflicts that a retry at a higher level may fix.',
    better: 'The gRPC docs give a decision guide: use UNAVAILABLE if the client can retry just the call, ABORTED if it should restart a read-modify-write, FAILED_PRECONDITION if it must fix state first. Good status codes let clients react without parsing message strings.',
  },
  {
    id: 'rpc-trpc-query-vs-mutation',
    topic: 'rpc', type: 'mcq', difficulty: 1,
    title: 'tRPC query or mutation?',
    prompt: 'In tRPC, you write `markAsRead` that sets `read = true` on a notification. Which procedure type, and why?',
    choices: [
      '`.query`, because it returns a small boolean',
      '`.query`, so React Query caches the result',
      '`.subscription`, so clients see the change',
      '`.mutation`, since it changes server state',
    ],
    answer: 3,
    explanation: 'Queries are for reads: they can be cached, deduplicated, refetched on focus and retried automatically by React Query. Anything that changes state belongs in a **mutation**, which runs on demand, is never auto-refetched, and lets you invalidate related queries on success.',
    better: 'A write hidden in a query can fire on every re-render, tab focus or prefetch. After a mutation, call `utils.notification.list.invalidate()` (or use optimistic updates) instead of manually syncing state. Reading a router, scan the verb: `.query` that writes is a bug.',
  },
  {
    id: 'rpc-trpc-type-import',
    topic: 'rpc', type: 'mcq', difficulty: 2,
    title: 'How the tRPC client learns the types',
    prompt: 'In a tRPC monorepo, how does the browser code get type-safe calls without shipping server code?',
    choices: [
      'It runs a codegen step that emits a client SDK',
      '`import type { AppRouter }` is erased at build time',
      'It bundles the router and calls it directly',
      'It downloads a schema from the server at runtime',
    ],
    answer: 1,
    explanation: 'The client uses `createTRPCClient<AppRouter>()` with a **type-only import**. TypeScript infers input and output types from the router definition, and `import type` is erased by the compiler, so no server code or secrets reach the bundle. No codegen or schema file is involved.',
    better: 'Use `import type` (or `verbatimModuleSyntax`) so an accidental value import fails the build. This design is also tRPC\'s limit: the types must be reachable at compile time, so non-TS clients or separate repos need OpenAPI (e.g. trpc-openapi) or a different tool.',
  },
  {
    id: 'rpc-trpc-error-code',
    topic: 'rpc', type: 'mcq', difficulty: 2,
    title: 'Throwing the right TRPCError',
    prompt: 'A logged-in user without the `admin` role calls an admin-only tRPC procedure. Which error should it throw?',
    choices: [
      '`new TRPCError({ code: "UNAUTHORIZED" })`',
      '`new TRPCError({ code: "BAD_REQUEST" })`',
      '`new TRPCError({ code: "NOT_FOUND" })`',
      '`new TRPCError({ code: "FORBIDDEN" })`',
    ],
    answer: 3,
    explanation: 'tRPC maps codes to HTTP statuses: UNAUTHORIZED is 401 (not authenticated: no or invalid session), FORBIDDEN is 403 (authenticated but not allowed), BAD_REQUEST 400, NOT_FOUND 404. A known user lacking a role is FORBIDDEN. Clients can then redirect to login on 401 and show "no access" on 403.',
    better: 'Do the check once in middleware (`enforceAdmin`) rather than per procedure, so it cannot be forgotten. Returning NOT_FOUND instead of FORBIDDEN is a valid choice when you do not want to reveal that the resource exists. Make it deliberate and consistent.',
  },
  {
    id: 'rpc-idempotency-key',
    topic: 'rpc', type: 'mcq', difficulty: 2,
    title: 'Safe retries for payments',
    prompt: 'Mobile clients retry `POST /charges` after timeouts, and some customers are charged twice. What is the right fix?',
    choices: [
      'Lower the client timeout so retries happen sooner',
      'Add a unique index on the customer id',
      'Stop retrying and show an error to the user',
      'A client idempotency key stored by the server',
    ],
    answer: 3,
    explanation: 'The client cannot know whether a timed-out request was processed. An **idempotency key** (a UUID generated once per logical operation and re-sent on every retry) lets the server detect the repeat and return the stored result instead of charging again. Stripe\'s API works this way.',
    better: 'Server side: store `(key -> request hash, response)` atomically with the charge, return 409/422 if the same key arrives with a different body, and expire keys after ~24h. PUT and DELETE are idempotent by definition; POST is not unless you add a key.',
  },
  {
    id: 'rpc-backoff-jitter',
    topic: 'rpc', type: 'mcq', difficulty: 2,
    title: 'Why add jitter to backoff',
    prompt: '5,000 clients lose connection at the same moment and all retry after exactly 1s, 2s, 4s. The server keeps falling over. What is missing?',
    choices: [
      'Random jitter, to spread the retries out',
      'A longer fixed delay between every attempt',
      'More attempts per client before giving up',
      'A bigger connection pool on each client',
    ],
    answer: 0,
    explanation: 'Identical exponential schedules keep the clients **synchronised**, so each retry wave hits the server as a spike (thundering herd). Randomising each delay (for example "full jitter": `random(0, min(cap, base * 2^attempt))`) spreads the load so the server can recover.',
    better: '```js\nconst delay = Math.random() * Math.min(capMs, baseMs * 2 ** attempt);\n```\nAlso cap total attempts and honour server hints like `Retry-After`. AWS\'s "Exponential Backoff and Jitter" write-up shows full jitter finishing work fastest.',
  },

  // ───────────── DIFF ─────────────
  {
    id: 'rpc-diff-proto-swap-numbers',
    topic: 'rpc', type: 'diff', difficulty: 2,
    title: 'PR: "reorder proto fields for readability"',
    prompt: 'The PR description says it only tidies `payment.proto` ordering. Services are deployed gradually, with old and new versions running together. What does it break?',
    diff: `--- a/proto/payment/v1/payment.proto
+++ b/proto/payment/v1/payment.proto
@@ -5,8 +5,8 @@ syntax = "proto3";
 message Payment {
   string id = 1;
-  int64 amount_cents = 2;
-  string currency = 3;
+  string currency = 2;
+  int64 amount_cents = 3;
   string customer_id = 4;
 }`,
    choices: [
      'Nothing; field order in the file is cosmetic',
      'Only generated Go struct field order changes',
      'JSON callers fail because names are now reordered',
      'Mixed versions misread amount and currency',
    ],
    answer: 3,
    explanation: 'Field **numbers** are the wire identity, not the order in the file. Old binaries still send the amount as field 2 and the new code reads field 2 as `currency`. Wire types differ (varint vs length-delimited), so values are dropped or mis-parsed, silently corrupting data during the rolling deploy.',
    better: 'Reorder lines freely but **never touch the `= N`**. `buf breaking --against .git#branch=main` flags this immediately as FIELD_SAME_TYPE / FIELD_SAME_NAME violations. Scan-read tip: in any `.proto` diff, look only at the numbers and types and ignore the layout.',
  },
  {
    id: 'rpc-diff-remove-deadline',
    topic: 'rpc', type: 'diff', difficulty: 1,
    title: 'PR: "simplify the inventory client call"',
    prompt: 'A reviewer reads this refactor in a Node service that calls an internal gRPC `InventoryService`. What is the real problem?',
    diff: `--- a/src/inventory.js
+++ b/src/inventory.js
@@ -12,10 +12,7 @@ function getStock(client, sku) {
   return new Promise((resolve, reject) => {
-    client.getStock(
-      { sku },
-      { deadline: Date.now() + 2000 },
-      (err, res) => (err ? reject(err) : resolve(res)),
-    );
+    client.getStock({ sku }, (err, res) => (err ? reject(err) : resolve(res)));
   });
 }`,
    choices: [
      'The callback style is deprecated in grpc-js',
      'A hung backend now blocks every caller forever',
      'Requests are now sent without protobuf encoding',
      'The sku is no longer validated before sending',
    ],
    answer: 1,
    explanation: 'gRPC has **no default deadline**: without one, a call to a stalled backend waits indefinitely. Callers pile up, holding sockets, memory and upstream request slots until the service falls over. The removed option was the only protection.',
    better: 'Always set a deadline on every outgoing call, ideally derived from the incoming request\'s remaining budget. Wrap the client once (`withDeadline(client, 2000)`) or use a default via service config `timeout`, so nobody can forget it. A diff that deletes a timeout is a red flag even when it "simplifies" code.',
  },
  {
    id: 'rpc-diff-retry-mutation',
    topic: 'rpc', type: 'diff', difficulty: 2,
    title: 'PR: "make payments resilient"',
    prompt: 'This PR adds a generic retry helper to a tRPC client wrapper. What is the main risk?',
    diff: `--- a/web/lib/billing.ts
+++ b/web/lib/billing.ts
@@ -1,6 +1,15 @@
+async function withRetry<T>(fn: () => Promise<T>, tries = 3): Promise<T> {
+  for (let i = 1; ; i++) {
+    try { return await fn(); }
+    catch (err) { if (i >= tries) throw err; }
+  }
+}
+
 export function chargeCustomer(customerId: string, cents: number) {
-  return trpc.billing.charge.mutate({ customerId, cents });
+  return withRetry(() => trpc.billing.charge.mutate({ customerId, cents }));
 }`,
    choices: [
      'Retries are blocked by React Query anyway',
      'The helper swallows the final error silently',
      'A timed-out charge can run up to three times',
      'The type parameter breaks tRPC inference',
    ],
    answer: 2,
    explanation: 'A timeout or network error does not mean the charge failed; the server may have committed it. The helper retries **any** error immediately, so customers can be billed several times. It also retries non-transient errors (validation, auth) and has no delay.',
    better: 'Retry only idempotent calls, or send an **idempotency key** generated once outside the loop and reused on each attempt. Restrict retries to transient failures (network, 503, `UNAVAILABLE`), add exponential backoff with jitter. Note that React Query defaults to `retry: 0` for mutations for exactly this reason.',
  },
  {
    id: 'rpc-diff-proto-no-reserved',
    topic: 'rpc', type: 'diff', difficulty: 2,
    title: 'PR: "remove unused nickname field"',
    prompt: 'The field really is unused by current code. What would a careful reviewer still ask for?',
    diff: `--- a/proto/user/v1/user.proto
+++ b/proto/user/v1/user.proto
@@ -3,8 +3,6 @@ message User {
   string id = 1;
   string email = 2;
-  string nickname = 3;
   string display_name = 4;
 }`,
    choices: [
      '`reserved 3; reserved "nickname";` in its place',
      'Renumber `display_name` to 3 to avoid a gap',
      'Change `nickname` to `deprecated = true` only',
      'Nothing; protobuf compacts numbers on its own',
    ],
    answer: 0,
    explanation: 'Removing the field frees number 3 for the next developer, who may reuse it with a different meaning. Old clients and stored messages would then reinterpret the data. `reserved 3;` makes the compiler reject any future use of the number, and `reserved "nickname";` guards the name for JSON and text formats.',
    better: 'Rule: **never reuse or renumber**; on removal always add `reserved`. Gaps are free. `buf lint`/`buf breaking` (FIELD_NO_DELETE_UNLESS_NUMBER_RESERVED) enforce this. If a rollout is in progress, mark the field `[deprecated = true]` first, then remove it after all readers are updated.',
  },
  {
    id: 'rpc-diff-proto-type-change',
    topic: 'rpc', type: 'diff', difficulty: 3,
    title: 'PR: "amount as a string for precision"',
    prompt: 'Someone changes a field type in place to avoid float rounding. Old and new services talk to each other during the rollout. What happens?',
    diff: `--- a/proto/billing/v1/invoice.proto
+++ b/proto/billing/v1/invoice.proto
@@ -2,5 +2,5 @@ message Invoice {
   string id = 1;
-  int64 amount_cents = 2;
+  string amount = 2;
   string currency = 3;
 }`,
    choices: [
      'Values convert automatically as numeric strings',
      'It is safe because the field number is unchanged',
      'The generated code compiles but only warns once',
      'Peers mis-decode field 2 because the wire type differs',
    ],
    answer: 3,
    explanation: 'The wire type for `int64` is varint, for `string` it is length-delimited. A new reader seeing a varint at field 2 expecting a string treats it as a type mismatch and drops it as an unknown field (or errors); the reverse is similar. Same number does not mean same encoding. (Some integer types like int32/int64/bool are interchangeable, strings are not.)',
    better: 'Add a **new field** (`string amount = 5;`), write both during a migration, switch readers, then `reserved 2`. Note `amount_cents` as integer cents was already precise; floats were not involved. `buf breaking` reports FIELD_SAME_TYPE for this change.',
  },
  {
    id: 'rpc-diff-trpc-userid-input',
    topic: 'rpc', type: 'diff', difficulty: 2,
    title: 'PR: "let the client pass userId"',
    prompt: 'A tRPC procedure is changed so the web client can fetch orders "for any screen". What is wrong with this diff?',
    diff: `--- a/server/routers/order.ts
+++ b/server/routers/order.ts
@@ -8,9 +8,12 @@ export const orderRouter = router({
   list: protectedProcedure
-    .query(({ ctx }) =>
-      ctx.db.order.findMany({ where: { userId: ctx.session.user.id } }),
-    ),
+    .input(z.object({ userId: z.string() }))
+    .query(({ ctx, input }) =>
+      ctx.db.order.findMany({ where: { userId: input.userId } }),
+    ),
 });`,
    choices: [
      'Zod cannot validate string ids in queries',
      'It should be a mutation since it takes input',
      'Any logged-in user can read anyone\'s orders',
      'The query is now cached under a different key',
    ],
    answer: 2,
    explanation: 'The identity comes from client-supplied input instead of the server-verified `ctx.session`. Any authenticated user can pass another `userId` and read their orders (IDOR / broken access control). Validation with zod checks the **shape**, not whether the caller may see that user.',
    better: 'Derive identity from `ctx` only. If admins need cross-user reads, make a separate `adminProcedure` with a role check middleware. Scan-read rule: in router diffs, grep for `input.userId` / `input.ownerId` next to `where:` clauses.',
  },
  {
    id: 'rpc-diff-n-plus-one',
    topic: 'rpc', type: 'diff', difficulty: 2,
    title: 'PR: "show author names in the feed"',
    prompt: 'The feed shows 50 posts and now also author names. A `user.byIds` batch procedure already exists. What is the issue with this change?',
    diff: `--- a/web/app/feed/Feed.tsx
+++ b/web/app/feed/Feed.tsx
@@ -14,7 +14,11 @@ export async function loadFeed() {
   const posts = await trpc.post.list.query({ limit: 50 });
-  return posts;
+  const withAuthors = [];
+  for (const p of posts) {
+    const author = await trpc.user.byId.query({ id: p.authorId });
+    withAuthors.push({ ...p, author });
+  }
+  return withAuthors;
 }`,
    choices: [
      '51 sequential network round trips per page load',
      'The loop mutates the posts array in place',
      'tRPC forbids calling queries inside loops',
      'The author type is missing from AppRouter',
    ],
    answer: 0,
    explanation: 'This is an **N+1 over the network**: one call for posts plus 50 sequential calls. Each costs a full round trip, so at 50 ms latency that is ~2.5 s of waiting, and it hammers the server. Network calls are orders of magnitude more expensive than in-process loops.',
    better: '```ts\nconst ids = [...new Set(posts.map((p) => p.authorId))];\nconst users = await trpc.user.byIds.query({ ids });\n```\nOr join authors in the `post.list` procedure itself. If you must fan out, use `Promise.all` and enable tRPC\'s `httpBatchLink` so they coalesce into one HTTP request.',
  },
  {
    id: 'rpc-diff-retry-config',
    topic: 'rpc', type: 'diff', difficulty: 3,
    title: 'PR: "retry more to reduce errors"',
    prompt: 'A gRPC client service config for `payments.v1.Payments/Charge` is changed. What should block it?',
    diff: `--- a/client/service-config.json
+++ b/client/service-config.json
@@ -4,9 +4,9 @@
     "retryPolicy": {
-      "maxAttempts": 3,
-      "initialBackoff": "0.1s",
-      "retryableStatusCodes": ["UNAVAILABLE"]
+      "maxAttempts": 5,
+      "initialBackoff": "0.01s",
+      "retryableStatusCodes": ["UNAVAILABLE", "DEADLINE_EXCEEDED", "INTERNAL"]
     }`,
    choices: [
      'JSON service configs cannot hold retry policies',
      'Retrying a charge on deadline errors can double-bill',
      'UNAVAILABLE is not a valid retryable status code',
      'Backoff below one second is rejected by gRPC',
    ],
    answer: 1,
    explanation: 'DEADLINE_EXCEEDED and INTERNAL do not say whether the server already did the work, so retrying a non-idempotent `Charge` can charge twice. More attempts with a 10 ms backoff also multiplies load on an already struggling server (retry storm), and retrying DEADLINE_EXCEEDED retries after the budget is already spent.',
    better: 'Keep the allow-list to codes that mean "request never processed" (`UNAVAILABLE`), keep backoff generous (`initialBackoff` 100ms+, `backoffMultiplier` 2, `maxBackoff`), and add **retry throttling** (`retryThrottling`) so retries stop during widespread failure. Make `Charge` idempotent with a request key before widening anything.',
  },

  // ───────────── OUTPUT ─────────────
  {
    id: 'rpc-output-zigzag',
    topic: 'rpc', type: 'output', difficulty: 2,
    title: 'Zigzag encoding',
    prompt: 'This is how protobuf `sint32` maps signed numbers to unsigned ones before varint-encoding. What does it print? Write the numbers separated by commas.',
    lang: 'js',
    code: `const zigzag = (n) => ((n << 1) ^ (n >> 31)) >>> 0;
console.log([0, -1, 1, -2, 2].map(zigzag).join(','));`,
    answer: '0,1,2,3,4',
    explanation: 'Zigzag interleaves values: 0→0, -1→1, 1→2, -2→3, 2→4. Small magnitudes, positive or negative, become small unsigned numbers. A plain `int32` stores -1 as a 10-byte varint (sign-extended to 64 bits), while `sint32` stores it in 1 byte.',
    better: 'Pick the field type by data: `sint32/sint64` when values are often negative, `int32/int64` when they are almost always non-negative, `fixed32/fixed64` for uniformly large values (hashes, timestamps in nanoseconds). Reading a proto, the type letter tells you the expected byte cost.',
  },
  {
    id: 'rpc-output-varint',
    topic: 'rpc', type: 'output', difficulty: 3,
    title: 'Encode 300 as a varint',
    prompt: 'Protobuf varints store 7 bits per byte, least-significant group first, with the high bit set on every byte except the last. What does this print? Write the hex bytes separated by spaces.',
    lang: 'js',
    code: `function varint(n) {
  const out = [];
  while (n >= 128) {
    out.push((n & 127) | 128);
    n >>= 7;
  }
  out.push(n);
  return out;
}
console.log(varint(300).map((b) => b.toString(16).padStart(2, '0')).join(' '));`,
    answer: 'ac 02',
    explanation: '300 is `100101100` in binary. The low 7 bits `0101100` (0x2C) plus the continuation bit give `0xAC`. The remaining bits are `10` = 0x02, with no continuation bit. So 300 takes two bytes: `ac 02`.',
    better: 'Rule of thumb: values below 128 take 1 byte, below 16,384 take 2 bytes, and so on. That is why small field numbers (1-15 fit in a one-byte tag) should go to the most frequently used fields. Implementation tip: use arithmetic (`Math.floor(n / 128)`) rather than `>>` if values can exceed 2^31.',
  },

  // ───────────── CODE ─────────────
  {
    id: 'rpc-code-jsonrpc-batch',
    topic: 'rpc', type: 'code', difficulty: 3, lang: 'js',
    title: 'JSON-RPC 2.0 with batches',
    prompt: 'Write `async handleJsonRpc(methods, payload)` for an already-parsed JSON payload.\n• A **single request** returns one response object, or `null` for a notification (no `id` property).\n• Invalid request (not an object, `jsonrpc !== "2.0"`, or `method` not a string) → `{ jsonrpc: "2.0", id: <id or null>, error: { code: -32600, message: "Invalid Request" } }`.\n• Unknown method → `-32601 "Method not found"`; method throws → `-32603` with `err.message`. Success → `{ jsonrpc: "2.0", id, result }` with `result = await methods[name](params)`.\n• A **batch** (array) returns an array of the non-null responses. An **empty array** returns a single Invalid Request error with `id: null`. If every item was a notification return `null`. Invalid items inside a batch get their own -32600 entries.',
    starter: `async function handleJsonRpc(methods, payload) {
  // your code
}`,
    tests: [
      { label: 'single success', expr: `await handleJsonRpc({ add: ([a, b]) => a + b }, { jsonrpc: '2.0', id: 1, method: 'add', params: [2, 3] })`, expected: { jsonrpc: '2.0', id: 1, result: 5 } },
      { label: 'unknown method and notification', expr: `[await handleJsonRpc({}, { jsonrpc: '2.0', id: 7, method: 'nope' }), await handleJsonRpc({}, { jsonrpc: '2.0', method: 'nope' })]`, expected: [{ jsonrpc: '2.0', id: 7, error: { code: -32601, message: 'Method not found' } }, null] },
      { label: 'batch mixes results, drops notifications', expr: `await handleJsonRpc({ add: ([a, b]) => a + b, log: () => {} }, [{ jsonrpc: '2.0', id: 1, method: 'add', params: [1, 1] }, { jsonrpc: '2.0', method: 'log' }, { jsonrpc: '2.0', id: 2, method: 'nope' }])`, expected: [{ jsonrpc: '2.0', id: 1, result: 2 }, { jsonrpc: '2.0', id: 2, error: { code: -32601, message: 'Method not found' } }] },
      { label: 'empty batch is invalid', expr: `await handleJsonRpc({}, [])`, expected: { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } } },
      { label: 'all-notification batch returns null', expr: `await handleJsonRpc({ log: () => {} }, [{ jsonrpc: '2.0', method: 'log' }, { jsonrpc: '2.0', method: 'log' }])`, expected: null },
      { label: 'invalid item in batch', expr: `await handleJsonRpc({}, [1])`, expected: [{ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } }] },
      { label: 'method throws', expr: `await handleJsonRpc({ boom: () => { throw new Error('kaboom'); } }, { jsonrpc: '2.0', id: 'x', method: 'boom' })`, expected: { jsonrpc: '2.0', id: 'x', error: { code: -32603, message: 'kaboom' } } },
    ],
    solution: `async function handleJsonRpc(methods, payload) {
  const one = async (req) => {
    const isObj = typeof req === 'object' && req !== null && !Array.isArray(req);
    const id = isObj && req.id !== undefined ? req.id : null;
    const err = (code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });
    if (!isObj || req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
      return err(-32600, 'Invalid Request');
    }
    const notification = !('id' in req);
    const fn = Object.hasOwn(methods, req.method) ? methods[req.method] : null;
    if (!fn) return notification ? null : err(-32601, 'Method not found');
    try {
      const result = await fn(req.params);
      return notification ? null : { jsonrpc: '2.0', id, result };
    } catch (e) {
      return notification ? null : err(-32603, e.message);
    }
  };

  if (Array.isArray(payload)) {
    if (payload.length === 0) {
      return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
    }
    const out = (await Promise.all(payload.map(one))).filter((r) => r !== null);
    return out.length ? out : null;
  }
  return one(payload);
}`,
    explanation: 'Per-item handling is a single function; the batch is just \`Promise.all\` over it with nulls (notifications) filtered out. Edge cases are what the spec tests: an empty batch is one error object (not an array), and a batch of only notifications yields no response at all.',
    better: 'Run batch items concurrently with `Promise.all` (the spec says order of responses may differ, so match by `id`). Add a max batch size so one request cannot hold the server hostage. MCP uses this same envelope, so this function is the core of a minimal MCP server.',
  },
  {
    id: 'rpc-code-varint',
    topic: 'rpc', type: 'code', difficulty: 2, lang: 'js',
    title: 'Protobuf varint encode and decode',
    prompt: 'Implement both:\n• `encodeVarint(n)` → array of byte values for a non-negative integer (7 bits per byte, least-significant group first, high bit set on all but the last byte).\n• `decodeVarint(bytes)` → the number; throw an `Error` if the last byte still has the continuation bit set (truncated).\nUse arithmetic rather than bit shifts so it works above 2^31.',
    starter: `function encodeVarint(n) {
  // your code
}

function decodeVarint(bytes) {
  // your code
}`,
    tests: [
      { label: 'small values take one byte', expr: `[encodeVarint(0), encodeVarint(1), encodeVarint(127)]`, expected: [[0], [1], [127]] },
      { label: '150 and 300 (classic examples)', expr: `[encodeVarint(150), encodeVarint(300)]`, expected: [[150, 1], [172, 2]] },
      { label: 'above 2^31', expr: `encodeVarint(2 ** 32)`, expected: [128, 128, 128, 128, 16] },
      { label: 'decode', expr: `[decodeVarint([172, 2]), decodeVarint([0]), decodeVarint([128, 128, 128, 128, 16])]`, expected: [300, 0, 4294967296] },
      { label: 'round trip', expr: `[1, 127, 128, 16383, 16384, 123456789, 2 ** 40].every((n) => decodeVarint(encodeVarint(n)) === n)`, expected: true },
      { label: 'truncated input throws', expr: `(() => { try { decodeVarint([128, 128]); return 'no error'; } catch (e) { return 'threw'; } })()`, expected: 'threw' },
    ],
    solution: `function encodeVarint(n) {
  const out = [];
  while (n >= 128) {
    out.push((n % 128) | 128);
    n = Math.floor(n / 128);
  }
  out.push(n);
  return out;
}

function decodeVarint(bytes) {
  let result = 0;
  let multiplier = 1;
  for (const b of bytes) {
    result += (b & 127) * multiplier;
    if ((b & 128) === 0) return result;
    multiplier *= 128;
  }
  throw new Error('truncated varint');
}`,
    explanation: 'Each byte carries 7 payload bits; the top bit says "more follows". Little-endian groups mean you peel off \`n % 128\` first. Small numbers are tiny on the wire, which is a big part of why protobuf is compact.',
    better: 'JS bitwise operators work on 32-bit signed ints, so `>>` silently breaks above 2^31. Real protobuf libraries use BigInt or split hi/lo words for 64-bit values. Reading wire-level code, always check what happens at 2^31 and 2^53.',
  },
  {
    id: 'rpc-code-zigzag',
    topic: 'rpc', type: 'code', difficulty: 2, lang: 'js',
    title: 'ZigZag encode for sint32',
    prompt: 'Implement `zigzagEncode(n)` and `zigzagDecode(z)` for **32-bit** signed integers, as used by protobuf `sint32`. Encoded values are **unsigned** (0 to 4294967295). Mapping: 0→0, -1→1, 1→2, -2→3, 2→4 ...',
    starter: `function zigzagEncode(n) {
  // your code
}

function zigzagDecode(z) {
  // your code
}`,
    tests: [
      { label: 'small values interleave', expr: `[0, -1, 1, -2, 2].map(zigzagEncode)`, expected: [0, 1, 2, 3, 4] },
      { label: '32-bit extremes', expr: `[zigzagEncode(2147483647), zigzagEncode(-2147483648)]`, expected: [4294967294, 4294967295] },
      { label: 'decode', expr: `[0, 1, 2, 3, 4].map(zigzagDecode)`, expected: [0, -1, 1, -2, 2] },
      { label: 'decode extremes', expr: `[zigzagDecode(4294967294), zigzagDecode(4294967295)]`, expected: [2147483647, -2147483648] },
      { label: 'round trip', expr: `[-100000, -3, 0, 7, 99999].every((n) => zigzagDecode(zigzagEncode(n)) === n)`, expected: true },
    ],
    solution: `function zigzagEncode(n) {
  return ((n << 1) ^ (n >> 31)) >>> 0;
}

function zigzagDecode(z) {
  return (z >>> 1) ^ -(z & 1);
}`,
    explanation: '\`n >> 31\` is all ones for negatives and zero for positives, so the XOR flips the shifted bits of negatives, and the small magnitudes stay small. \`>>> 0\` reinterprets the result as unsigned. Decode reverses it: shift right, then flip if the low bit says "was negative".',
    better: 'Plain `int32` encodes a negative as a 10-byte varint, `sint32` as 1-5 bytes. If a field is often negative (deltas, temperatures), `sint` saves bytes. Mind JS `>>` (signed) versus `>>>` (unsigned): mixing them up is the classic bug here.',
  },
  {
    id: 'rpc-code-grpc-retry',
    topic: 'rpc', type: 'code', difficulty: 2, lang: 'js',
    title: 'Retry only retryable gRPC codes',
    prompt: 'Implement `async retryGrpc(fn, { maxAttempts = 3, baseMs = 100, sleep })`.\n• Call `fn(attempt)` (attempt starts at 1) and return its result.\n• Errors carry a string `err.code` such as `"UNAVAILABLE"`. **Only `UNAVAILABLE`** is retried; any other error is rethrown immediately (including `DEADLINE_EXCEEDED`).\n• Between attempts `await sleep(baseMs * 2 ** (attempt - 1))` (exponential, 100, 200, ...).\n• After `maxAttempts` failed attempts, throw the last error.',
    starter: `async function retryGrpc(fn, { maxAttempts = 3, baseMs = 100, sleep } = {}) {
  // your code
}`,
    tests: [
      { label: 'success on first try', expr: `await (async () => { const delays = []; const v = await retryGrpc(async () => 'ok', { sleep: async (ms) => delays.push(ms) }); return [v, delays]; })()`, expected: ['ok', []] },
      { label: 'retries UNAVAILABLE with exponential delays', expr: `await (async () => { const delays = []; let calls = 0; const v = await retryGrpc(async (a) => { calls++; if (a < 3) throw Object.assign(new Error('x'), { code: 'UNAVAILABLE' }); return 'done'; }, { sleep: async (ms) => delays.push(ms) }); return [v, calls, delays]; })()`, expected: ['done', 3, [100, 200]] },
      { label: 'does not retry INVALID_ARGUMENT', expr: `await (async () => { let calls = 0; const delays = []; let code; try { await retryGrpc(async () => { calls++; throw Object.assign(new Error('bad'), { code: 'INVALID_ARGUMENT' }); }, { sleep: async (ms) => delays.push(ms) }); } catch (e) { code = e.code; } return [code, calls, delays]; })()`, expected: ['INVALID_ARGUMENT', 1, []] },
      { label: 'does not retry DEADLINE_EXCEEDED', expr: `await (async () => { let calls = 0; try { await retryGrpc(async () => { calls++; throw Object.assign(new Error('late'), { code: 'DEADLINE_EXCEEDED' }); }, { sleep: async () => {} }); } catch {} return calls; })()`, expected: 1 },
      { label: 'gives up after maxAttempts and throws last error', expr: `await (async () => { let calls = 0; const delays = []; let msg; try { await retryGrpc(async (a) => { calls++; throw Object.assign(new Error('down' + a), { code: 'UNAVAILABLE' }); }, { maxAttempts: 3, baseMs: 50, sleep: async (ms) => delays.push(ms) }); } catch (e) { msg = e.message; } return [msg, calls, delays]; })()`, expected: ['down3', 3, [50, 100]] },
    ],
    solution: `async function retryGrpc(fn, { maxAttempts = 3, baseMs = 100, sleep } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      if (err?.code !== 'UNAVAILABLE' || attempt >= maxAttempts) throw err;
      await sleep(baseMs * 2 ** (attempt - 1));
    }
  }
}`,
    explanation: 'The allow-list is the point: INVALID_ARGUMENT or PERMISSION_DENIED fail identically every time, and DEADLINE_EXCEEDED means the budget is gone and the server may have done the work. Injecting `sleep` makes the policy testable without real waiting.',
    better: 'In production, add jitter to the delay, a cap (`maxBackoff`), a retry budget shared across calls, and only retry idempotent methods. In grpc-js and Go, prefer the built-in `retryPolicy` in service config over hand-rolled loops, and know exactly what it allows.',
  },
  {
    id: 'rpc-code-deadline',
    topic: 'rpc', type: 'code', difficulty: 3, lang: 'js',
    title: 'Deadline propagation helper',
    prompt: 'Implement `createDeadline(timeoutMs, now)` (where `now()` returns the current ms) returning an object with:\n• `remaining()` → ms left, never below `0`.\n• `timeoutFor(capMs)` → the timeout to give a downstream call: `Math.min(capMs, remaining)`. If nothing is left (remaining ≤ 0), **throw** an `Error` with `code = "DEADLINE_EXCEEDED"` instead of making the call.',
    starter: `function createDeadline(timeoutMs, now) {
  // your code
  return { remaining: () => timeoutMs, timeoutFor: (capMs) => capMs };
}`,
    tests: [
      { label: 'remaining shrinks with the clock', expr: `(() => { let t = 1000; const d = createDeadline(500, () => t); const a = d.remaining(); t += 200; const b = d.remaining(); return [a, b]; })()`, expected: [500, 300] },
      { label: 'remaining never negative', expr: `(() => { let t = 0; const d = createDeadline(100, () => t); t = 999; return d.remaining(); })()`, expected: 0 },
      { label: 'timeoutFor uses the smaller of cap and budget', expr: `(() => { let t = 0; const d = createDeadline(500, () => t); const a = d.timeoutFor(1000); t = 400; const b = d.timeoutFor(1000); const c = d.timeoutFor(50); return [a, b, c]; })()`, expected: [500, 100, 50] },
      { label: 'throws DEADLINE_EXCEEDED when spent', expr: `(() => { let t = 0; const d = createDeadline(100, () => t); t = 100; try { d.timeoutFor(10); return 'no error'; } catch (e) { return e.code; } })()`, expected: 'DEADLINE_EXCEEDED' },
    ],
    solution: `function createDeadline(timeoutMs, now) {
  const end = now() + timeoutMs;
  return {
    remaining: () => Math.max(0, end - now()),
    timeoutFor(capMs) {
      const left = end - now();
      if (left <= 0) {
        const err = new Error('deadline exceeded');
        err.code = 'DEADLINE_EXCEEDED';
        throw err;
      }
      return Math.min(capMs, left);
    },
  };
}`,
    explanation: 'Store the **absolute end time** once, and compute what is left on demand. Each hop then gets only what remains, so the whole call tree stops together. Failing fast when the budget is gone avoids useless downstream work.',
    better: 'gRPC does this for you by sending `grpc-timeout` on each call and exposing the deadline in the context: pass the incoming context to outgoing calls. Convert to remaining time at each hop (clocks across machines differ), and subtract a small margin so you can still respond before the caller gives up.',
  },
  {
    id: 'rpc-code-batcher',
    topic: 'rpc', type: 'code', difficulty: 3, lang: 'js',
    title: 'Coalesce calls in the same tick',
    prompt: 'Implement `createBatcher(fetchMany)`. `fetchMany(keys)` is async and returns an array of values in the same order as `keys`. The returned object has `load(key)` → Promise of that key\'s value.\n• All `load` calls made in the **same tick** must trigger **one** `fetchMany` call (use a microtask to flush).\n• Duplicate keys in a batch are sent once, and every caller gets the value.\n• If `fetchMany` rejects, every pending `load` in that batch rejects.\n• Calls made after the flush start a new batch.',
    starter: `function createBatcher(fetchMany) {
  return {
    load(key) {
      // your code
    },
  };
}`,
    tests: [
      { label: 'same-tick calls become one request, deduped', expr: `await (async () => { const calls = []; const b = createBatcher(async (keys) => { calls.push(keys); return keys.map((k) => k.toUpperCase()); }); const r = await Promise.all([b.load('a'), b.load('b'), b.load('a')]); return [r, calls]; })()`, expected: [['A', 'B', 'A'], [['a', 'b']]] },
      { label: 'later ticks form separate batches', expr: `await (async () => { const calls = []; const b = createBatcher(async (keys) => { calls.push(keys); return keys.map((k) => k + '!'); }); const x = await b.load('x'); const y = await b.load('y'); return [x, y, calls]; })()`, expected: ['x!', 'y!', [['x'], ['y']]] },
      { label: 'single load works', expr: `await createBatcher(async (keys) => keys.map((k) => k * 2)).load(21)`, expected: 42 },
      { label: 'failure rejects every caller in the batch', expr: `await (async () => { const b = createBatcher(async () => { throw new Error('backend down'); }); const rs = await Promise.allSettled([b.load(1), b.load(2)]); return rs.map((r) => r.status + ':' + r.reason.message); })()`, expected: ['rejected:backend down', 'rejected:backend down'] },
    ],
    solution: `function createBatcher(fetchMany) {
  let pending = null; // Map<key, {resolve, reject}[]>
  return {
    load(key) {
      if (!pending) {
        pending = new Map();
        queueMicrotask(async () => {
          const batch = pending;
          pending = null;
          const keys = [...batch.keys()];
          try {
            const values = await fetchMany(keys);
            keys.forEach((k, i) => batch.get(k).forEach((w) => w.resolve(values[i])));
          } catch (err) {
            for (const waiters of batch.values()) waiters.forEach((w) => w.reject(err));
          }
        });
      }
      return new Promise((resolve, reject) => {
        if (!pending.has(key)) pending.set(key, []);
        pending.get(key).push({ resolve, reject });
      });
    },
  };
}`,
    explanation: 'The first `load` in a tick schedules a microtask flush; later calls in that tick just add to the map. The microtask runs after the current synchronous code, so everything queued meanwhile goes out as one request. This is DataLoader\'s core trick, and the same idea as tRPC\'s `httpBatchLink`.',
    better: 'It turns N+1 network calls into 1 without changing the call sites: components just `await load(id)`. Real libraries add max batch size, per-request caches and key-order checks. For tRPC, enable `httpBatchLink` (and `maxURLLength`) so parallel queries share one HTTP request.',
  },
  {
    id: 'rpc-code-circuit-breaker',
    topic: 'rpc', type: 'code', difficulty: 3, lang: 'js',
    title: 'Circuit breaker state machine',
    prompt: 'Implement `createBreaker({ failureThreshold, cooldownMs, now })` returning `{ call(fn), state() }`.\n• **closed**: calls go through. Count consecutive failures (a success resets the count); reaching `failureThreshold` opens the circuit.\n• **open**: `call` throws `new Error("circuit open")` without invoking `fn`. After `cooldownMs` since opening, `state()` reports `"half-open"`.\n• **half-open**: the next call is a trial. Success closes the circuit; failure re-opens it (restart the cooldown).\nErrors from `fn` are rethrown unchanged. `now()` is injected.',
    starter: `function createBreaker({ failureThreshold, cooldownMs, now }) {
  return {
    async call(fn) {
      return fn();
    },
    state() {
      return 'closed';
    },
  };
}`,
    tests: [
      { label: 'opens after threshold failures', expr: `await (async () => { const b = createBreaker({ failureThreshold: 2, cooldownMs: 1000, now: () => 0 }); const fail = async () => { throw new Error('x'); }; const s = [b.state()]; for (let i = 0; i < 2; i++) await b.call(fail).catch(() => {}); s.push(b.state()); return s; })()`, expected: ['closed', 'open'] },
      { label: 'open circuit fails fast without calling fn', expr: `await (async () => { const b = createBreaker({ failureThreshold: 1, cooldownMs: 1000, now: () => 0 }); await b.call(async () => { throw new Error('x'); }).catch(() => {}); let called = false; let msg; try { await b.call(async () => { called = true; }); } catch (e) { msg = e.message; } return [called, msg]; })()`, expected: [false, 'circuit open'] },
      { label: 'success resets the failure count', expr: `await (async () => { const b = createBreaker({ failureThreshold: 2, cooldownMs: 1000, now: () => 0 }); const fail = async () => { throw new Error('x'); }; await b.call(fail).catch(() => {}); await b.call(async () => 1); await b.call(fail).catch(() => {}); return b.state(); })()`, expected: 'closed' },
      { label: 'half-open after cooldown, trial success closes', expr: `await (async () => { let t = 0; const b = createBreaker({ failureThreshold: 1, cooldownMs: 1000, now: () => t }); await b.call(async () => { throw new Error('x'); }).catch(() => {}); t = 999; const a = b.state(); t = 1000; const h = b.state(); const r = await b.call(async () => 'ok'); return [a, h, r, b.state()]; })()`, expected: ['open', 'half-open', 'ok', 'closed'] },
      { label: 'failed trial re-opens and restarts cooldown', expr: `await (async () => { let t = 0; const b = createBreaker({ failureThreshold: 1, cooldownMs: 1000, now: () => t }); const fail = async () => { throw new Error('x'); }; await b.call(fail).catch(() => {}); t = 1000; let err; try { await b.call(fail); } catch (e) { err = e.message; } const s1 = b.state(); t = 1999; const s2 = b.state(); t = 2000; return [err, s1, s2, b.state()]; })()`, expected: ['x', 'open', 'open', 'half-open'] },
    ],
    solution: `function createBreaker({ failureThreshold, cooldownMs, now }) {
  let state = 'closed';
  let failures = 0;
  let openedAt = 0;

  const current = () =>
    state === 'open' && now() - openedAt >= cooldownMs ? 'half-open' : state;

  return {
    state: current,
    async call(fn) {
      const s = current();
      if (s === 'open') throw new Error('circuit open');
      try {
        const result = await fn();
        state = 'closed';
        failures = 0;
        return result;
      } catch (err) {
        failures++;
        if (s === 'half-open' || failures >= failureThreshold) {
          state = 'open';
          openedAt = now();
        }
        throw err;
      }
    },
  };
}`,
    explanation: 'The breaker protects a struggling dependency (and your own threads and sockets) from a pile of doomed calls. Open fails fast; after the cooldown a single trial decides whether to close or re-open. Deriving "half-open" from the clock avoids needing a timer.',
    better: 'Production versions limit half-open to **one** concurrent probe, count failures in a sliding window or by error rate, and only count retryable failures (not 4xx). Pair it with timeouts and retries with backoff: breakers stop retry storms. Libraries: opossum (Node), resilience4j (JVM), Polly (.NET).',
  },
  {
    id: 'rpc-code-backoff-jitter',
    topic: 'rpc', type: 'code', difficulty: 1, lang: 'js',
    title: 'Backoff delay with full jitter',
    prompt: 'Implement `backoffDelay(attempt, baseMs, capMs, rand)` using **full jitter**: `Math.floor(rand() * Math.min(capMs, baseMs * 2 ** attempt))`. `attempt` starts at `0`; `rand()` returns a number in `[0, 1)` and is injected so the function is testable.',
    starter: `function backoffDelay(attempt, baseMs, capMs, rand) {
  // your code
}`,
    tests: [
      { label: 'attempt 0 uses the base', expr: `backoffDelay(0, 100, 10000, () => 0.5)`, expected: 50 },
      { label: 'doubles each attempt', expr: `[0, 1, 2, 3].map((a) => backoffDelay(a, 100, 10000, () => 0.5))`, expected: [50, 100, 200, 400] },
      { label: 'capped', expr: `backoffDelay(10, 100, 1000, () => 0.5)`, expected: 500 },
      { label: 'rand extremes', expr: `[backoffDelay(2, 100, 10000, () => 0), backoffDelay(1, 100, 10000, () => 0.999)]`, expected: [0, 199] },
    ],
    solution: `function backoffDelay(attempt, baseMs, capMs, rand) {
  return Math.floor(rand() * Math.min(capMs, baseMs * 2 ** attempt));
}`,
    explanation: 'The ceiling grows exponentially to give a struggling server room, the cap keeps clients from waiting forever, and the random factor spreads simultaneous clients out so they do not retry in lockstep.',
    better: 'Pass `rand` and a `sleep` function as parameters: time and randomness are what make retry code untestable. Keep the cap and the attempt limit in config, not scattered through call sites.',
  },

  // ───────────── EXPLAIN ─────────────
  {
    id: 'rpc-explain-choose-style',
    topic: 'rpc', type: 'explain', difficulty: 2,
    title: 'REST, gRPC, GraphQL or tRPC?',
    prompt: 'Your team has a Next.js app, a Python data service, and plans a public partner API. A colleague says "just use gRPC for everything, it is faster". Explain how you would choose the API style for each boundary.',
    keyPoints: [
      'Choose by who the consumers are and what you control, not raw speed',
      'Next.js to its own Node backend in one TS repo: tRPC gives inferred types with no codegen',
      'Internal polyglot service-to-service: gRPC gives .proto contracts, streaming, deadlines and compact binary',
      'Public/partner API: REST + OpenAPI (curl, caching, every language, no special toolchain)',
      'GraphQL when many clients need different shapes of one graph, at the cost of caching and N+1 complexity',
      'Browsers cannot call plain gRPC; they need gRPC-web or Connect, which adds a proxy or adapter',
    ],
    modelAnswer: 'There is no universal winner; I match the tool to the boundary. Between the Next.js frontend and its Node backend inside one TypeScript monorepo, tRPC removes the schema and codegen step because types flow through `import type { AppRouter }`, and React Query integration comes free. Between the Node and Python services I would use gRPC: a shared `.proto` is language neutral, gives streaming, deadlines and efficient protobuf encoding, and `buf breaking` protects compatibility. For the partner API, REST with an OpenAPI spec wins because unknown developers need curl, standard HTTP caching, simple auth and generated SDKs without learning protobuf; gRPC would force a toolchain on them and browsers cannot call it without gRPC-web or Connect. GraphQL only enters if several clients need very different slices of the same data. Speed matters, but JSON over HTTP is rarely the bottleneck compared with the developer cost of the wrong choice.',
    better: 'One-line cheat sheet: **tRPC** = same TS team; **gRPC** = internal polyglot, streaming; **REST** = public, cacheable; **GraphQL** = many shapes. You can also mix: Connect serves gRPC and a JSON/HTTP protocol from the same handlers.',
  },
  {
    id: 'rpc-explain-grpc-lb',
    topic: 'rpc', type: 'explain', difficulty: 3,
    title: 'Load balancing long-lived HTTP/2',
    prompt: 'After moving a REST service to gRPC, one pod is saturated while nine others idle, even though a load balancer sits in front. Explain why, and what you would change.',
    keyPoints: [
      'gRPC multiplexes many calls over one long-lived HTTP/2 connection',
      'An L4 (TCP) load balancer or Kubernetes ClusterIP picks a backend per connection, not per request',
      'So all of one client\'s calls stick to one pod; new pods get nothing until clients reconnect',
      'Fix: L7 proxy that understands HTTP/2 streams (Envoy, Linkerd, Istio) balancing per request',
      'Or client-side load balancing: headless Service DNS + `round_robin`, or xDS',
      'Recycle connections with server MAX_CONNECTION_AGE so scale-up gets traffic',
    ],
    modelAnswer: 'With HTTP/1.1 each request often used a fresh or pooled connection, so connection-level balancing roughly spread the load. gRPC changes that: a client opens one HTTP/2 connection and multiplexes all its calls as streams over it for a long time. An L4 balancer or a Kubernetes ClusterIP chooses a backend when the connection is made and then just forwards bytes, so every call from that client lands on the same pod, and pods added later stay idle. I would fix it by balancing at the request level: put an L7 proxy such as Envoy or a service mesh in the path, or use client-side balancing with a headless Service so the client resolves all pod IPs and uses a `round_robin` policy. I would also set a max connection age (with a grace period) on servers so connections are periodically recycled and clients rebalance after scaling. To verify, I compare per-pod request rates and connection counts before and after.',
    better: 'Remember: **L4 balances connections, L7 balances requests.** Also check client-side connection pools: a few clients with one channel each means very lumpy traffic. Always reuse a single channel per target rather than creating one per call.',
  },
  {
    id: 'rpc-explain-deadline-retry-storm',
    topic: 'rpc', type: 'explain', difficulty: 3,
    title: 'Deadlines, retries and cascading failure',
    prompt: 'A downstream service slows down and soon the whole call chain (A → B → C) falls over, even though C recovers after a minute. Explain how deadlines, retries and circuit breakers together prevent or cause this.',
    keyPoints: [
      'Without deadlines, calls to the slow service pile up and exhaust threads, sockets and memory upstream',
      'Propagate one overall deadline down the chain so work stops when the original caller has given up',
      'Retries at every layer multiply load (3 attempts across 3 layers is 27 calls to C)',
      'Retry only transient, idempotent failures, with exponential backoff and jitter and a retry budget',
      'Circuit breakers fail fast when a dependency is unhealthy, giving it room to recover',
      'Shed load or return RESOURCE_EXHAUSTED/UNAVAILABLE instead of queueing forever',
    ],
    modelAnswer: 'When C slows down, every call to it ties up resources in B, which ties up resources in A. With no deadline those calls never end, so the failure spreads upstream (a cascading failure). My first line of defence is a deadline on every call, set at the edge and propagated as the remaining budget, so work for a caller who has already given up is cancelled everywhere. Retries need care: if each of three layers retries three times, one user request can become 27 calls against an already struggling C, which is a retry storm that stops it from recovering. So I retry only at one layer or with a shared budget, only for transient codes such as UNAVAILABLE, only for idempotent operations or those with idempotency keys, and with exponential backoff and jitter. Circuit breakers then fail fast once the error rate is high, so callers stop hammering C, and half-open probes detect recovery. Finally, servers should shed load explicitly rather than queue unboundedly.',
    better: 'Checklist for reviewing any remote call: **deadline? retry policy? idempotent? breaker or bulkhead? what happens on failure?** Missing any one is where outages start. Test it with fault injection (slow C, kill C) before production does it for you.',
  },
  {
    id: 'rpc-explain-proto-evolution',
    topic: 'rpc', type: 'explain', difficulty: 2,
    title: 'Evolving a protobuf API safely',
    prompt: 'You must change a published `.proto` while old clients and servers are still deployed. Explain which changes are safe, which are not, and how you would enforce it in the team.',
    keyPoints: [
      'On the wire, fields are identified by number and wire type, not by name',
      'Safe: add new fields with new numbers, add new RPCs/messages/enum values (with care)',
      'Never reuse or renumber a field; reserve removed numbers and names',
      'Never change a field\'s type in place when the wire type differs (e.g. int64 to string)',
      'Renames are binary-safe but break JSON mapping and generated source',
      'Enforce with `buf breaking` in CI; for a real breaking change publish a new package version (v2)',
    ],
    modelAnswer: 'Protobuf was designed so schemas can grow, but only if you follow a few rules. A field is identified on the wire by its number and wire type, so I can add new fields freely with fresh numbers: old readers skip them and new readers see defaults for old data. I never change a number, never reuse a number from a deleted field, and when I delete a field I add `reserved` for its number and name so nobody reintroduces it. I do not change a type when the wire encoding differs, such as int64 to string; instead I add a new field, dual-write while readers migrate, then reserve the old one. Renaming is fine for binary peers but breaks JSON mappings and generated code, so I treat it carefully. To make this a team habit and not tribal knowledge, `buf breaking` runs in CI against main and fails the PR on violations. If I truly need an incompatible redesign, I ship a new package such as `payments.v2` alongside v1 and deprecate v1 on a schedule.',
    better: 'Review habit: in a `.proto` diff, read only the numbers, types and `reserved` lines. Also decide per project whether you need WIRE, WIRE_JSON or FILE compatibility in `buf.yaml`, since that determines what counts as breaking.',
  },
  {
    id: 'rpc-explain-versioning',
    topic: 'rpc', type: 'explain', difficulty: 3,
    title: 'Versioning an API without breaking clients',
    prompt: 'Product wants to change the shape of a widely used API (renaming fields, changing semantics). Explain how you would version and roll it out for REST, gRPC and tRPC consumers.',
    keyPoints: [
      'Prefer additive, backward-compatible changes so no new version is needed',
      'REST: version in the URL or header (`/v2/...`) and run v1 and v2 side by side',
      'gRPC: new package/service (`foo.v2`) with its own .proto; old stays until sunset',
      'tRPC: shipped with the web app, so deploy together; external consumers need a stable layer (REST/OpenAPI)',
      'Deprecate with notice, usage metrics and a sunset date; remove only when traffic is zero',
      'Use contract checks (buf breaking, OpenAPI diff) in CI',
    ],
    modelAnswer: 'My first move is to see whether the change can be made additively: new fields, new endpoints, defaults that keep old behaviour. That needs no new version at all. When a break is unavoidable I run versions side by side and migrate consumers. For REST I introduce `/v2` (or a version header) with its own handlers, sharing business logic underneath. For gRPC I add a new package such as `orders.v2` with its own `.proto`, since renumbering or retyping in place would corrupt data between mixed deployments; both services are served by the same binary during the migration. tRPC is different: types are inferred, so the client and server are normally deployed together from one repo, and breaking changes show up as compile errors; if outside consumers need stability, expose a versioned REST/OpenAPI layer instead of the tRPC router. For all three I announce deprecation, track per-version traffic, set a sunset date and remove the old version only when usage is near zero. CI contract checks (`buf breaking`, OpenAPI diff) catch accidental breaks.',
    better: 'Version the **contract** (package or URL), not each endpoint, and keep the number of live versions small (two). Reading a PR that touches a public schema, ask: "can an old client still do everything it did yesterday?"',
  },
];
