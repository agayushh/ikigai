// JavaScript runtime semantics + TypeScript type-system fluency.
export default [
  // ───────────────────────── JavaScript ─────────────────────────
  {
    id: 'js-event-loop-order',
    topic: 'javascript', type: 'output', difficulty: 2,
    title: 'Microtasks vs macrotasks',
    prompt: 'What does this print? Write the letters in order, separated by spaces.',
    lang: 'js',
    code: `console.log('A');
setTimeout(() => console.log('B'), 0);
Promise.resolve().then(() => console.log('C'));
queueMicrotask(() => console.log('D'));
console.log('E');`,
    answer: 'A E C D B',
    explanation: 'Synchronous code runs first (A, E). Then the **microtask queue** drains completely, in FIFO order (C, D). Only then does the event loop pick the next **macrotask**, the timer (B). `setTimeout(fn, 0)` never means "now"; it means "after the current task and all microtasks".',
    better: 'This is why a long chain of `.then`/`await` can starve timers and I/O: microtasks always cut in line. To yield to the event loop inside a heavy loop, use `await new Promise(r => setTimeout(r))` or `setImmediate` (Node), or `scheduler.yield()` in browsers.',
  },
  {
    id: 'js-var-closure-loop',
    topic: 'javascript', type: 'output', difficulty: 1,
    title: 'var in a loop with timers',
    prompt: 'What does this print? (space-separated)',
    lang: 'js',
    code: `for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log(i));
}`,
    answer: '3 3 3',
    explanation: '`var` is function-scoped: there is **one** `i` shared by all three callbacks. By the time the timers fire, the loop finished and `i === 3`.',
    better: 'Use `let`: `for (let i = 0; ...)` creates a fresh binding per iteration → `0 1 2`. Same class of bug appears in React as a **stale closure**: a callback capturing a variable from an old render.',
  },
  {
    id: 'js-this-binding',
    topic: 'javascript', type: 'output', difficulty: 2,
    title: 'Who is `this`?',
    prompt: 'This runs in an **ES module** (strict mode). What is printed? (space-separated)',
    lang: 'js',
    code: `const obj = {
  name: 'ikigai',
  regular() { return this?.name; },
  arrow: () => this?.name,
};
const f = obj.regular;
console.log(obj.regular(), obj.arrow(), f());`,
    answer: 'ikigai undefined undefined',
    explanation: '`this` in a regular function is decided by **how it\'s called**: `obj.regular()` → `obj`. Arrow functions don\'t have their own `this`; they use the surrounding scope\'s, and at module top-level that is `undefined`. `f()` is a plain call, so in strict mode `this` is `undefined`.',
    better: 'Detached methods (`const f = obj.method`, `onClick={this.handle}`, `arr.map(obj.method)`) lose `this`. Fix with an arrow wrapper `() => obj.method()` or `obj.method.bind(obj)`. In modern code, prefer plain functions & closures over `this` entirely.',
  },
  {
    id: 'js-debounce',
    topic: 'javascript', type: 'code', difficulty: 2, lang: 'js',
    title: 'Implement debounce',
    prompt: 'Write `debounce(fn, ms)`. The returned function delays calling `fn` until `ms` milliseconds have passed **without another call**. It must forward the latest arguments. Used for search inputs, resize handlers, autosave.',
    starter: `function debounce(fn, ms) {
  // your code
}`,
    tests: [
      { label: 'three rapid calls → fn runs once', expr: `await (async () => { let n = 0; const d = debounce(() => n++, 30); d(); d(); d(); await sleep(80); return n; })()`, expected: 1 },
      { label: 'uses the LAST arguments', expr: `await (async () => { let got; const d = debounce((x) => { got = x; }, 20); d('a'); d('b'); d('c'); await sleep(60); return got; })()`, expected: 'c' },
      { label: 'calls spaced apart each fire', expr: `await (async () => { let n = 0; const d = debounce(() => n++, 15); d(); await sleep(45); d(); await sleep(45); return n; })()`, expected: 2 },
      { label: 'does not fire synchronously', expr: `(() => { let n = 0; const d = debounce(() => n++, 10); d(); return n; })()`, expected: 0 },
    ],
    solution: `function debounce(fn, ms) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), ms);
  };
}`,
    explanation: 'Each call cancels the pending timer and schedules a new one. The closure keeps `timer` private per debounced function. `fn.apply(this, args)` preserves both the caller\'s `this` and the latest arguments.',
    better: 'Production versions add `.cancel()` / `.flush()` and a `leading` option. In React, create the debounced function once (`useMemo`/`useRef`) or it resets on every render, and cancel it in an effect cleanup. **Throttle** is the sibling: run at most once per interval (scroll handlers).',
  },
  {
    id: 'js-promise-all',
    topic: 'javascript', type: 'code', difficulty: 3, lang: 'js',
    title: 'Implement Promise.all',
    prompt: 'Write `promiseAll(items)` **without** using `Promise.all/allSettled/any/race`. It resolves to an array of results **in input order**, rejects as soon as any item rejects, accepts plain values, and resolves `[]` for an empty array.',
    starter: `function promiseAll(items) {
  // your code
}`,
    tests: [
      { label: 'mixes values and promises', expr: `await promiseAll([1, Promise.resolve(2), sleep(10).then(() => 3)])`, expected: [1, 2, 3] },
      { label: 'keeps input order, not finish order', expr: `await promiseAll([sleep(30).then(() => 'slow'), sleep(5).then(() => 'fast')])`, expected: ['slow', 'fast'] },
      { label: 'empty array resolves to []', expr: `await promiseAll([])`, expected: [] },
      { label: 'rejects with the first error', expr: `await promiseAll([Promise.resolve(1), Promise.reject(new Error('boom'))]).catch(e => e.message)`, expected: 'boom' },
      { label: 'fails fast: doesn\'t wait for slow items before rejecting', expr: `await (async () => { const t = Date.now(); await promiseAll([sleep(400).then(() => 1), sleep(10).then(() => { throw new Error('x'); })]).catch(() => {}); return Date.now() - t < 200; })()`, expected: true },
    ],
    solution: `function promiseAll(items) {
  return new Promise((resolve, reject) => {
    const results = new Array(items.length);
    let remaining = items.length;
    if (remaining === 0) return resolve(results);
    items.forEach((item, i) => {
      Promise.resolve(item).then((value) => {
        results[i] = value;
        if (--remaining === 0) resolve(results);
      }, reject);
    });
  });
}`,
    explanation: 'Write each result into its **index** (not `push`, which records finish order), count down remaining items, and pass `reject` directly; a promise can only settle once, so later rejections are ignored. `Promise.resolve(item)` normalizes plain values.',
    better: 'Know the family: `all` (fail fast), `allSettled` (never rejects, gives status per item: great for batch jobs), `any` (first success), `race` (first settled; used for timeouts). For 1000 requests, don\'t `Promise.all` them all at once: limit concurrency (e.g. `p-limit`) so you don\'t exhaust sockets or DB connections.',
  },
  {
    id: 'js-lru-cache',
    topic: 'javascript', type: 'code', difficulty: 3, lang: 'js',
    title: 'LRU cache in O(1)',
    prompt: 'Implement `class LRUCache` with `constructor(capacity)`, `get(key)` (returns value or `undefined`, and marks the key as recently used), and `put(key, value)` (evicts the **least recently used** key when over capacity). Both operations should be O(1).',
    starter: `class LRUCache {
  constructor(capacity) {
  }
  get(key) {
  }
  put(key, value) {
  }
}`,
    tests: [
      { label: 'basic get/put', expr: `(() => { const c = new LRUCache(2); c.put('a', 1); return c.get('a'); })()`, expected: 1 },
      { label: 'evicts least recently used', expr: `(() => { const c = new LRUCache(2); c.put('a', 1); c.put('b', 2); c.put('c', 3); return [c.get('a'), c.get('b'), c.get('c')]; })()`, expected: [undefined, 2, 3] },
      { label: 'get() refreshes recency', expr: `(() => { const c = new LRUCache(2); c.put('a', 1); c.put('b', 2); c.get('a'); c.put('c', 3); return [c.get('a'), c.get('b')]; })()`, expected: [1, undefined] },
      { label: 'put() on existing key updates & refreshes', expr: `(() => { const c = new LRUCache(2); c.put('a', 1); c.put('b', 2); c.put('a', 10); c.put('c', 3); return [c.get('a'), c.get('b')]; })()`, expected: [10, undefined] },
    ],
    solution: `class LRUCache {
  #map = new Map();
  constructor(capacity) { this.capacity = capacity; }
  get(key) {
    if (!this.#map.has(key)) return undefined;
    const value = this.#map.get(key);
    this.#map.delete(key);      // move to the end (most recent)
    this.#map.set(key, value);
    return value;
  }
  put(key, value) {
    this.#map.delete(key);
    this.#map.set(key, value);
    if (this.#map.size > this.capacity) {
      this.#map.delete(this.#map.keys().next().value); // oldest = first
    }
  }
}`,
    explanation: 'A JS `Map` iterates in **insertion order**. Deleting and re-inserting a key moves it to the end, so the first key is always the least recently used. That gives O(1) get/put without writing a doubly-linked list.',
    better: 'In other languages (or interviews that forbid this trick) you combine a hash map with a doubly-linked list. In production Node, `lru-cache` adds TTLs and size-based eviction. This exact pattern is how you\'d cache DB lookups or Claude responses in-process.',
  },
  {
    id: 'js-async-foreach',
    topic: 'javascript', type: 'mcq', difficulty: 1,
    title: '"done" prints before anything is saved',
    prompt: '```\nitems.forEach(async (item) => {\n  await save(item);\n});\nconsole.log("done");\n```\nWhy does `done` print before any item is saved, and what\'s the best fix if saves are independent?',
    choices: [
      '`forEach` ignores returned promises; use `await Promise.all(items.map(save))`',
      '`await` doesn\'t work inside arrow functions; use `function` instead',
      '`save` must return a callback; promisify it',
      '`console.log` is async; use `process.stdout.write`',
    ],
    answer: 0,
    explanation: '`forEach` calls your async callback, gets a promise back, and **throws it away**. Nothing waits. `items.map(save)` collects the promises and `Promise.all` awaits them concurrently. Errors are also swallowed in the forEach version, because nobody handles those rejections.',
    better: 'Pick deliberately: **parallel** → `await Promise.all(items.map(save))`; **sequential** (ordering or rate limits matter) → `for (const item of items) await save(item);`; **bounded parallel** → a concurrency limiter. Reading code fast: an `async` callback passed to `forEach`, `setTimeout`, or an event emitter is almost always a bug.',
  },
  {
    id: 'js-retry-backoff',
    topic: 'javascript', type: 'code', difficulty: 2, lang: 'js',
    title: 'Retry with exponential backoff',
    prompt: 'Write `async function retry(fn, { retries, baseMs })`. Call `fn()`; if it throws, wait `baseMs * 2 ** attempt` ms (attempt starts at 0) and try again, up to `retries` **extra** attempts. If all fail, throw the **last** error.',
    starter: `async function retry(fn, { retries, baseMs }) {
  // your code
}`,
    tests: [
      { label: 'returns on first success', expr: `await retry(async () => 'ok', { retries: 3, baseMs: 1 })`, expected: 'ok' },
      { label: 'succeeds on the 3rd try', expr: `await (async () => { let n = 0; const r = await retry(async () => { n++; if (n < 3) throw new Error('fail ' + n); return 'ok after ' + n; }, { retries: 3, baseMs: 1 }); return r; })()`, expected: 'ok after 3' },
      { label: 'throws the LAST error when exhausted', expr: `await (async () => { let n = 0; try { await retry(async () => { n++; throw new Error('fail ' + n); }, { retries: 2, baseMs: 1 }); } catch (e) { return [e.message, n]; } })()`, expected: ['fail 3', 3] },
      { label: 'actually backs off (≈5+10ms)', expr: `await (async () => { let n = 0; const t = Date.now(); await retry(async () => { if (n++ < 2) throw new Error('x'); }, { retries: 2, baseMs: 5 }); return Date.now() - t >= 14; })()`, expected: true },
    ],
    solution: `async function retry(fn, { retries, baseMs }) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, baseMs * 2 ** attempt));
      }
    }
  }
  throw lastError;
}`,
    explanation: '`return await fn()` inside `try` matters: without `await`, a rejected promise would escape the `try/catch`. Exponential delay gives a struggling service room to recover instead of hammering it.',
    better: 'In production add **jitter** (randomize the delay) so 1000 clients don\'t retry in lockstep, a max delay cap, and only retry **retryable** errors (timeouts, 429, 503; not 400/401). Only retry **idempotent** operations, or use idempotency keys for POSTs (Stripe-style).',
  },

  // ───────────────────────── TypeScript ─────────────────────────
  {
    id: 'ts-unknown-vs-any',
    topic: 'typescript', type: 'mcq', difficulty: 1,
    title: 'Typing JSON.parse output',
    prompt: 'You parse a request body from an external client. What\'s the safest type to give the result before using it?',
    choices: [
      '`any` — it\'s dynamic data anyway',
      '`unknown`, then validate/narrow it',
      'Cast it: `JSON.parse(body) as User`',
      '`object`',
    ],
    answer: 1,
    explanation: '`any` turns type checking **off**: errors spread silently through everything it touches. `as User` is a promise to the compiler that nobody verified. `unknown` forces you to prove the shape before use.',
    better: '```\nconst User = z.object({ id: z.string(), email: z.string().email() });\nconst user = User.parse(JSON.parse(body)); // typed AND validated\ntype User = z.infer<typeof User>;\n```\nOne schema → runtime validation + static type. This is also exactly what tRPC\'s `.input(schema)` does at API boundaries.',
  },
  {
    id: 'ts-group-by',
    topic: 'typescript', type: 'code', difficulty: 2, lang: 'ts',
    title: 'Generic groupBy',
    prompt: 'Implement a **typed** `groupBy<T, K extends PropertyKey>(items: T[], keyFn: (item: T) => K): Record<K, T[]>`. Groups appear in the order their key is first seen. (Types are stripped before running, so tests check behavior; write the types anyway for practice.)',
    starter: `function groupBy<T, K extends PropertyKey>(
  items: T[],
  keyFn: (item: T) => K,
): Record<K, T[]> {
  // your code
}`,
    tests: [
      { label: 'groups by a field', expr: `groupBy([{ t: 'a', v: 1 }, { t: 'b', v: 2 }, { t: 'a', v: 3 }], x => x.t)`, expected: { a: [{ t: 'a', v: 1 }, { t: 'a', v: 3 }], b: [{ t: 'b', v: 2 }] } },
      { label: 'computed keys', expr: `groupBy([1, 2, 3, 4, 5], n => (n % 2 ? 'odd' : 'even'))`, expected: { odd: [1, 3, 5], even: [2, 4] } },
      { label: 'empty input', expr: `groupBy([], x => x)`, expected: {} },
    ],
    solution: `function groupBy<T, K extends PropertyKey>(
  items: T[],
  keyFn: (item: T) => K,
): Record<K, T[]> {
  const out = {} as Record<K, T[]>;
  for (const item of items) {
    const key = keyFn(item);
    (out[key] ??= []).push(item);
  }
  return out;
}`,
    explanation: '`K extends PropertyKey` (string | number | symbol) guarantees the key can index an object, and the caller gets a precise `Record<"odd" | "even", number[]>` back. `??=` creates the bucket only when missing.',
    better: 'Modern runtimes ship `Object.groupBy(items, keyFn)` (and `Map.groupBy` for non-string keys), so use the built-in when your target supports it. A `Map` is better when keys are objects or when you need insertion order with numeric-like keys.',
  },
  {
    id: 'ts-exhaustive-switch',
    topic: 'typescript', type: 'mcq', difficulty: 2,
    title: 'Catch the unhandled variant',
    prompt: '```\ntype Status = { kind: "idle" } | { kind: "loading" } | { kind: "error"; message: string };\n```\nHow do you make the **compiler** fail when someone adds `{ kind: "success" }` and forgets to handle it in a `switch (s.kind)`?',
    choices: [
      'Add `default: return null;` so every case returns',
      'In `default`, assign `s` to a `never` variable',
      'Mark the union type `readonly` so it cannot grow',
      'Use an `enum` instead of a union',
    ],
    answer: 1,
    explanation: 'After all cases are handled, TypeScript narrows `s` to `never` in the default branch. If a new variant exists, `s` has that type there, and assigning it to `never` is a compile error, pointing exactly at the switch you forgot to update.',
    better: 'A `default: return null` silently swallows new variants: the worst outcome. Pattern: `function assertNever(x: never): never { throw new Error("Unhandled: " + JSON.stringify(x)); }`. Discriminated unions + exhaustive switches are how you model Redux actions, WebSocket messages, and API states safely.',
  },
  {
    id: 'ts-as-const',
    topic: 'typescript', type: 'mcq', difficulty: 1,
    title: 'What type is Mode?',
    prompt: '```\nconst config = { mode: "dark", retries: 3 } as const;\ntype Mode = typeof config.mode;\n```\nWhat is `Mode`?',
    choices: ['`string`', '`"dark"`', '`"dark" | "light"`', '`readonly string`'],
    answer: 1,
    explanation: '`as const` freezes literal types and makes properties `readonly`, so `mode` is the literal `"dark"`, not widened to `string`. Without `as const` it would be `string`.',
    better: 'Classic use: derive a union from an array: `const ROLES = ["admin", "user"] as const; type Role = typeof ROLES[number];` One source of truth for the runtime list and the type.',
  },
  {
    id: 'ts-satisfies',
    topic: 'typescript', type: 'mcq', difficulty: 3,
    title: 'Annotation vs satisfies',
    prompt: '```\nconst routes = {\n  home: { path: "/" },\n  post: { path: "/p/:id" },\n} satisfies Record<string, { path: string }>;\n```\nWhat does `satisfies` give you over writing `const routes: Record<string, { path: string }> = {...}`?',
    choices: [
      'Nothing, they are identical',
      'Checks the type but keeps the narrow inferred keys',
      'It makes the object immutable at runtime',
      'It converts the object to a Map',
    ],
    answer: 1,
    explanation: 'A type annotation **replaces** the inferred type with `Record<string, ...>`, so every string key is "valid" and you lose the specific keys. `satisfies` validates conformance while preserving the narrow inferred type.',
    better: 'Use `satisfies` for config objects, route tables, theme tokens, and tool definitions where you want both validation and precise autocomplete. Combine with `as const` (`{...} as const satisfies X`) to also keep literal values.',
  },
  {
    id: 'ts-type-guard',
    topic: 'typescript', type: 'code', difficulty: 2, lang: 'ts',
    title: 'Write a user-defined type guard',
    prompt: 'Implement `isUser(x: unknown): x is User` where `type User = { id: number; email: string; name?: string }`. Requirements: `id` is a number, `email` is a string containing `@`, and `name` if present must be a string.',
    starter: `type User = { id: number; email: string; name?: string };

function isUser(x: unknown): x is User {
  // your code
}`,
    tests: [
      { label: 'valid user', expr: `isUser({ id: 1, email: 'a@b.co' })`, expected: true },
      { label: 'valid with name', expr: `isUser({ id: 1, email: 'a@b.co', name: 'Ayu' })`, expected: true },
      { label: 'null', expr: `isUser(null)`, expected: false },
      { label: 'id as string', expr: `isUser({ id: '1', email: 'a@b.co' })`, expected: false },
      { label: 'email without @', expr: `isUser({ id: 1, email: 'nope' })`, expected: false },
      { label: 'name wrong type', expr: `isUser({ id: 1, email: 'a@b.co', name: 42 })`, expected: false },
      { label: 'array', expr: `isUser([1, 'a@b'])`, expected: false },
    ],
    solution: `type User = { id: number; email: string; name?: string };

function isUser(x: unknown): x is User {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.id === 'number' &&
    typeof o.email === 'string' && o.email.includes('@') &&
    (o.name === undefined || typeof o.name === 'string')
  );
}`,
    explanation: '`typeof null === "object"`, the classic trap, so check `x === null` explicitly. The `x is User` return type tells the compiler that after `if (isUser(v))`, `v` is a `User`.',
    better: 'Hand-written guards drift out of sync with the type. For anything at a trust boundary (HTTP bodies, WebSocket messages, LLM tool inputs), generate both from one schema with Zod/Valibot.',
  },
  {
    id: 'ts-keyof-generic',
    topic: 'typescript', type: 'explain', difficulty: 2,
    title: 'Why <T, K extends keyof T>?',
    prompt: '`function getProp(obj: object, key: string) { return (obj as any)[key]; }` compiles fine. Explain what\'s wrong with it and how `function getProp<T, K extends keyof T>(obj: T, key: K): T[K]` fixes it.',
    keyPoints: [
      'The loose version returns `any`, so callers lose type information and errors propagate',
      'It accepts any string key, so typos like "emial" compile and fail at runtime',
      '`K extends keyof T` restricts the key to actual property names of T (autocomplete + compile errors)',
      '`T[K]` (indexed access type) gives the exact property type as the return type',
      'T and K are inferred from the call site; no need to pass them explicitly',
    ],
    modelAnswer: 'The loose version erases types: the return is `any`, and `key: string` accepts typos, so `getProp(user, "emial")` compiles and returns undefined at runtime. With generics, `T` is inferred from `obj`, `K extends keyof T` limits `key` to that object\'s real keys (union of literal names, with autocomplete), and the return type `T[K]` is the exact type of that property: `getProp(user, "email")` is `string`, `getProp(user, "id")` is `number`. Generics let the function stay reusable while the type information flows through instead of being thrown away.',
    better: 'Read generic signatures as "relationships between inputs and outputs." `K extends keyof T` → "K is one of T\'s keys"; `T[K]` → "the type at that key." Those two show up everywhere: ORMs, form libraries, tRPC, Zod.',
  },
];
