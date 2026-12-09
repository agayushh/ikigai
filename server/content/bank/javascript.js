// Modern JavaScript: scope, async, immutability, data structures, utilities.
export default [
  // ───────────────────────── MCQ ─────────────────────────
  {
    id: 'js-tdz-let-vs-var',
    topic: 'javascript', type: 'mcq', difficulty: 1,
    title: 'Hoisting: var vs let',
    prompt: 'What happens when this runs?\n```js\nconsole.log(typeof a);\nconsole.log(typeof b);\nvar a = 1;\nlet b = 2;\n```',
    choices: [
      'Prints "undefined" twice, because both are hoisted the same way',
      'Prints "undefined", then throws a ReferenceError',
      'Throws a ReferenceError on the very first line',
      'Prints "undefined", then prints "number"',
    ],
    answer: 1,
    explanation: 'Both declarations are hoisted, but differently. `var a` is initialised to `undefined` at the top of its function, so `typeof a` is `"undefined"`. `let b` is hoisted too but stays **uninitialised** until its declaration line runs: that window is the **temporal dead zone (TDZ)**, and touching `b` in it throws, even through `typeof`.',
    better: 'Prefer `const` by default, `let` when you must reassign, and never `var`. The TDZ is a feature: it turns "used before defined" bugs into loud errors instead of silent `undefined`. When reading code, scan for the declaration line: any use above it in the same scope is a bug (or a function that is only called later).',
  },
  {
    id: 'js-nullish-vs-or-default',
    topic: 'javascript', type: 'mcq', difficulty: 1,
    title: 'Default values: || vs ??',
    prompt: 'A caller passes `{ retries: 0 }` to mean "do not retry".\n```js\nfunction run(opts) {\n  const retries = opts.retries || 3;\n  // ...\n}\n```\nWhat is `retries` inside `run`?',
    choices: [
      '3, because 0 is falsy and `||` replaces every falsy value',
      '0, because `||` only replaces null and undefined',
      'undefined, because 0 is not a valid retry count',
      'It throws, because `0 || 3` mixes number types',
    ],
    answer: 0,
    explanation: '`||` falls back on **any falsy** value: `0`, `""`, `false`, `NaN`, `null`, `undefined`. So the caller\'s explicit `0` silently becomes `3`. `??` (nullish coalescing) only falls back on `null` and `undefined`.',
    better: 'Use `opts.retries ?? 3`, or a destructuring default `function run({ retries = 3 } = {})` (note: that default only triggers for `undefined`, not `null`). Review tip: every `||` that supplies a default is suspect when the value can legitimately be `0`, `""` or `false` (counts, ports, timeouts, flags).',
  },
  {
    id: 'js-tagged-template-sql',
    topic: 'javascript', type: 'mcq', difficulty: 3,
    title: 'Why tagged templates for SQL',
    prompt: 'Libraries such as `postgres` and `sql-template-tag` let you write:\n```js\nconst rows = await sql`SELECT * FROM users WHERE id = ${id}`;\n```\nWhy is this safer than building the same string with a plain template literal?',
    choices: [
      'The runtime escapes every interpolated value for SQL syntax automatically',
      'The tag function runs lazily, so the query only executes once the result is awaited',
      'The engine caches the compiled query plan for each unique template call site',
      'The tag gets text and values separately, so values go as bound parameters',
    ],
    answer: 3,
    explanation: 'A tag function is called with `(strings, ...values)`: the literal parts and the interpolated values arrive **separately**. The library can turn the text into `... WHERE id = $1` and ship `id` as a bound parameter, so user input is never parsed as SQL. A plain template literal concatenates everything into one string first, and the information about which part was user data is lost. The engine does no escaping itself, and the tag runs immediately.',
    better: 'The same mechanism powers `html` tags (auto-escaping), `css` tags, GraphQL `gql`, and i18n. Reading tip: a backtick right after an identifier (`sql`...``) is a **function call**, not a string. Never "fix" it by wrapping it in parentheses or building the string yourself, or you reintroduce SQL injection.',
  },
  {
    id: 'js-structuredclone-limits',
    topic: 'javascript', type: 'mcq', difficulty: 2,
    title: 'What structuredClone refuses',
    prompt: '`structuredClone` deep-copies Dates, Maps, Sets, typed arrays, and even circular structures. Which of these inputs makes it **throw**?',
    choices: [
      'An object with a method property, such as `{ id: 1, run() {} }`',
      'An object holding a Date and a Map of other objects',
      'An object that contains a reference back to itself',
      'An array that contains `undefined` and sparse holes',
    ],
    answer: 0,
    explanation: 'Functions are not cloneable, so `structuredClone({ run() {} })` throws a `DataCloneError`. Dates, Maps, Sets and cycles are all supported. Also remember that class instances come back as **plain objects** (the prototype is dropped) and getters are evaluated into plain values.',
    better: 'Spread (`{ ...o }`) and `Object.assign` are **shallow**: nested objects stay shared. `JSON.parse(JSON.stringify(o))` loses Dates, Maps, `undefined`, and throws on cycles. Often you do not need a full deep copy at all: copy only the path you change (`{ ...s, user: { ...s.user, name } }`) so untouched branches keep their identity, which is also what React and Redux rely on for cheap change detection.',
  },
  {
    id: 'js-proxy-vs-defineproperty',
    topic: 'javascript', type: 'mcq', difficulty: 3,
    title: 'Why Proxy for reactivity',
    prompt: 'Vue 2 made objects reactive with `Object.defineProperty` getters/setters; Vue 3 switched to `Proxy`. What does a Proxy handle that per-property getters/setters cannot?',
    choices: [
      'It makes property reads faster than reading them directly',
      'It intercepts adding and deleting keys that did not exist at setup',
      'It deep-freezes the target so nothing can ever change it',
      'It edits the original object in place, so no wrapper is returned',
    ],
    answer: 1,
    explanation: '`defineProperty` must be applied to each **known** key up front, so a later `obj.newKey = 1` or `delete obj.key` or `arr[5] = x` goes unnoticed. A `Proxy` traps the operation itself (`set`, `deleteProperty`, `has`, `ownKeys`...), whatever the key is. The cost: Proxies are slower than plain access, return a **wrapper** (the original is untouched, and `proxy !== target`), and do not freeze anything.',
    better: 'Use a Proxy for validation layers, observable state, default values (`get` returning `0` for missing keys), or lazy loading. For everyday needs prefer plain objects, `Object.freeze`, or `Map`: Proxies are hard to debug and hot-path unfriendly. Gotcha when reading code: a Proxy can make `obj.x` do anything (network, throw), so check where the object came from.',
  },
  {
    id: 'js-weakmap-metadata',
    topic: 'javascript', type: 'mcq', difficulty: 2,
    title: 'Caching data per object',
    prompt: 'You want to attach computed metadata to objects you do not own (DOM nodes, request objects) and never keep those objects alive just because they have metadata. What fits best?',
    choices: [
      'A Map keyed by the object, since entries are cleared automatically',
      'A Set of the objects plus a parallel array holding the metadata',
      'A WeakMap keyed by the object, so entries die with the object',
      'A Map keyed by an id string that a timer cleans up every minute',
    ],
    answer: 2,
    explanation: 'A `WeakMap` holds its **keys weakly**: once nothing else references the key object, the entry becomes collectable. A normal `Map` holds a strong reference, so every key (and its value) stays alive until you delete it, which is a classic memory leak. The trade-offs: WeakMap keys must be objects, and it is **not iterable** and has no `size`.',
    better: 'WeakMap is also the modern way to get truly private per-instance data and memoization keyed by object identity. Use `WeakRef`/`FinalizationRegistry` only for rare cache cases (collection timing is not guaranteed). Reading tip: a module-level `Map` that only ever gets `.set` calls is a leak waiting to happen. Look for the matching `.delete`.',
  },
  {
    id: 'js-esm-vs-cjs',
    topic: 'javascript', type: 'mcq', difficulty: 2,
    title: 'ESM vs CommonJS',
    prompt: 'Which statement about ES modules (`import`/`export`) versus CommonJS (`require`/`module.exports`) is **true**?',
    choices: [
      '`require` loads asynchronously while `import` blocks until loaded',
      'ESM exports are live bindings, while CJS hands you a copied value',
      'ESM re-runs the module body on every `import` of the same file',
      'ESM imports can be placed anywhere, like inside an `if` block',
    ],
    answer: 1,
    explanation: 'ES modules export **live bindings**: if the exporting module reassigns `export let count`, importers see the new value. `require` returns the `module.exports` object as it was when called, so primitives are effectively copied. Both kinds run a module body **once** and cache it. Static `import` declarations must be top-level (use dynamic `import()` for conditional loading), and that static shape is exactly what lets bundlers tree-shake. Loading is async-capable for ESM (top-level `await` works) while `require` is synchronous.',
    better: 'New code: use ESM (`"type": "module"` in package.json, or `.mjs`). Use `await import(path)` for lazy or conditional loading. Tell-tale signs when reading unfamiliar files: `__dirname`, `require`, `module.exports` mean CJS; use `import.meta.url` / `import.meta.dirname` in ESM. Mixing them is the usual source of "ERR_REQUIRE_ESM" and "default export is undefined" errors.',
  },
  {
    id: 'js-includes-in-filter-set',
    topic: 'javascript', type: 'mcq', difficulty: 1,
    title: 'Hidden quadratic filter',
    prompt: '`blocked` has 10,000 ids and `posts` has 50,000 items:\n```js\nconst visible = posts.filter((p) => !blocked.includes(p.authorId));\n```\nIt takes seconds. What is the best fix?',
    choices: [
      'Replace `includes` with `indexOf` because it stops searching earlier',
      'Turn the `filter` into a `for` loop, which avoids the nested scan',
      'Sort `blocked` first, so `includes` can stop as soon as it passes',
      'Build `new Set(blocked)` once, then test with `.has` per post',
    ],
    answer: 3,
    explanation: '`Array.prototype.includes` is a linear scan, so the loop is **O(posts x blocked)**, about 500 million comparisons. A `Set` lookup is O(1) on average, so building the Set once makes the whole thing O(posts + blocked). `indexOf` scans just as much, a `for` loop changes nothing about the scan, and `includes` never uses sortedness.',
    better: '```js\nconst blockedSet = new Set(blocked);\nconst visible = posts.filter((p) => !blockedSet.has(p.authorId));\n```\nSame idea for joins: index one side in a `Map` keyed by id, then look up. Review tip: **`.includes/.find/.indexOf` inside `.map/.filter/.forEach` is an O(n^2) alarm** when both arrays can grow.',
  },
  {
    id: 'js-date-only-string-utc',
    topic: 'javascript', type: 'mcq', difficulty: 2,
    title: 'The off-by-one-day Date',
    prompt: 'The server runs in New York (UTC-5, no daylight saving at that date). What is the result of this?\n```js\nnew Date("2024-01-10").getDate()\n```',
    choices: [
      'It returns 9: date-only ISO strings parse as UTC, getDate reads local time',
      'It returns 10: date-only strings always parse as local midnight',
      'It returns NaN: the Date constructor requires a time component',
      'It returns 10: getDate always reads UTC, regardless of timezone',
    ],
    answer: 0,
    explanation: 'The spec parses a **date-only** ISO string (`"2024-01-10"`) as **UTC midnight**, but a date-time without offset (`"2024-01-10T00:00"`) as **local** time. UTC midnight on Jan 10 is 19:00 on Jan 9 in New York, and `getDate()` reads the **local** calendar (`getUTCDate()` would give 10).',
    better: 'Store and transmit instants in UTC (ISO with `Z`) and format at the edge with `Intl.DateTimeFormat(locale, { timeZone })`. For calendar dates with no time (birthdays, due dates) keep them as strings or `{y, m, d}` and avoid `Date` arithmetic. Prefer `Temporal` (where available) or date-fns/Luxon over hand-rolled math; adding `24*3600*1000` ms to "tomorrow" breaks across DST changes.',
  },
  {
    id: 'js-listener-leak',
    topic: 'javascript', type: 'mcq', difficulty: 2,
    title: 'Why memory grows per navigation',
    prompt: 'This runs on every route change in a long-lived single-page app. Heap snapshots show `bigData` copies piling up.\n```js\nfunction mountChart(bigData) {\n  const onResize = () => draw(bigData);\n  window.addEventListener("resize", onResize);\n}\n```\nWhat is the cause?',
    choices: [
      'Each call registers a new handler on `window`, and each closure keeps its `bigData` alive',
      'Closures copy their variables, so `bigData` is duplicated on every call',
      'Duplicate listeners are ignored, so only the first handler is ever kept',
      'Handlers fire once per event and are then garbage collected automatically',
    ],
    answer: 0,
    explanation: 'Garbage collection frees what is **unreachable**. `window` lives forever and holds every registered handler; each handler\'s closure holds its `bigData`. So nothing is collectable. (Duplicate registration is only ignored when the **same function reference** is added again; here each call creates a new function.) Closures capture variables by reference, not by copy.',
    better: 'Always pair setup with teardown: `removeEventListener`, or pass `{ signal }` from an `AbortController` and call `controller.abort()` on unmount (one abort removes every listener that used it). In React, return a cleanup function from `useEffect`. Other usual leak suspects: module-level Maps/arrays that only grow, forgotten `setInterval`, detached DOM nodes still referenced.',
  },
  {
    id: 'js-float-money',
    topic: 'javascript', type: 'mcq', difficulty: 1,
    title: 'Money and floating point',
    prompt: '`0.1 + 0.2 === 0.3` is `false` in JavaScript (the sum is `0.30000000000000004`). For an invoice total, which approach is sound?',
    choices: [
      'Call `toFixed(2)` after every addition so errors never accumulate',
      'Use BigInt for dollars, since BigInt supports decimal fractions',
      'Keep integer cents, do math on integers, format only for display',
      'Compare totals with `===` after multiplying everything by 100 once',
    ],
    answer: 2,
    explanation: 'Numbers are IEEE-754 binary doubles, and most decimal fractions (0.1, 0.2) are not exactly representable. **Integers up to 2^53 are exact**, so storing cents makes addition and subtraction exact; convert only at the edges (`Intl.NumberFormat`). `toFixed` returns a **string** and rounds each time, which can compound errors. BigInt is integer-only, and multiplying floats by 100 still carries error (`1.15 * 100` is `114.99999999999999`).',
    better: '```js\nconst cents = Math.round(parseFloat(input) * 100);\nnew Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);\n```\nFor tolerance comparisons of real floats use `Math.abs(a - b) < Number.EPSILON * scale`. For tax/FX with many decimals use a decimal library (decimal.js, big.js) or do it in the database with `NUMERIC`.',
  },
  {
    id: 'js-error-cause',
    topic: 'javascript', type: 'mcq', difficulty: 2,
    title: 'Wrapping errors with cause',
    prompt: 'What does the `cause` option accomplish here?\n```js\ntry {\n  await db.save(user);\n} catch (err) {\n  throw new Error("Could not save user", { cause: err });\n}\n```',
    choices: [
      'It makes the outer error catchable only by this same catch block',
      'It retries the failed call once before the outer error propagates',
      'It keeps the original error and stack attached as `error.cause`',
      'It replaces the new message with the original error message',
    ],
    answer: 2,
    explanation: 'The `{ cause }` option (ES2022) stores the underlying error on `error.cause`, so you can add **context** at each layer ("Could not save user") without destroying the original stack and details (driver error code, SQL state). Node and browsers print the cause chain in stack traces.',
    better: 'Avoid `throw new Error(err.message)`: it throws away the original stack and error type. Add context at boundaries, rethrow, and log once at the top. When you must match on kind, use custom subclasses (`class DbError extends Error {}`) and `instanceof` or a `code` field instead of parsing messages. Also remember that `catch (e)` can receive **anything** (`throw "text"`), so normalise with `e instanceof Error ? e : new Error(String(e))`.',
  },

  // ───────────────────────── DIFF ─────────────────────────
  {
    id: 'js-diff-sequential-await',
    topic: 'javascript', type: 'diff', difficulty: 2,
    title: 'PR: "make the loader easier to read"',
    prompt: 'A teammate simplifies a page loader and says "same behaviour, fewer brackets". What does the change actually cost?',
    diff: `--- a/src/loadDashboard.js
+++ b/src/loadDashboard.js
@@ -1,9 +1,8 @@
 export async function loadDashboard(id) {
-  const [user, posts, prefs] = await Promise.all([
-    getUser(id),
-    getPosts(id),
-    getPrefs(id),
-  ]);
+  const user = await getUser(id);
+  const posts = await getPosts(id);
+  const prefs = await getPrefs(id);
   return { user, posts, prefs };
 }`,
    choices: [
      'If one request fails, the other two keep running with no handler',
      'The three requests no longer overlap, so latencies add up',
      'Without destructuring, `user` may be undefined on the first call',
      'An outer try/catch can no longer catch errors from these calls',
    ],
    answer: 1,
    explanation: 'None of the three calls depends on another, so `Promise.all` starts them **all at once** and total time is the slowest one (say 300ms). With three sequential `await`s each request starts only after the previous finishes: 100 + 150 + 300 = 550ms. Behaviour is otherwise the same, which is why the regression is easy to wave through.',
    better: 'Rule: `await` only when the next line **needs** the result. Independent work: start promises first, await together (`Promise.all`, or `Promise.allSettled` when partial results are fine). To cap concurrency on big lists use a limiter (see pLimit). Review tip: scan diffs for **consecutive `await` lines that do not use each other\'s results**.',
  },
  {
    id: 'js-diff-shallow-copy-push',
    topic: 'javascript', type: 'diff', difficulty: 2,
    title: 'PR: "avoid creating a new array"',
    prompt: 'A reducer used to build a new tags array. A PR "saves an allocation". The UI stops updating when tags are added. Why?',
    diff: `--- a/src/store/tags.js
+++ b/src/store/tags.js
@@ -1,3 +1,5 @@
 export function addTag(state, tag) {
-  return { ...state, tags: [...state.tags, tag] };
+  const next = { ...state };
+  next.tags.push(tag);
+  return next;
 }`,
    choices: [
      'Spreading an object copies only own enumerable keys, so `tags` is lost',
      '`push` returns the new length, so `next.tags` becomes a number',
      'The spread is shallow, so `tags` is the same array and gets mutated',
      '`const next` cannot be modified after creation, so `push` will throw',
    ],
    answer: 2,
    explanation: '`{ ...state }` copies the **top level only**: `next.tags` and `state.tags` are the **same array**. `push` mutates it in place, so the old state changes too and `state.tags === next.tags` is still true. Anything that detects change by reference (React `memo`, `useEffect` deps, selectors, Redux) sees "no change" and skips the update. `const` only prevents reassigning the variable, not mutating the object it points to.',
    better: 'Copy every level you change: `{ ...state, tags: [...state.tags, tag] }` (or `state.tags.concat(tag)`, `toSpliced`, `toSorted`, `with`). For deep trees use Immer (`produce`) so you can write mutating-style code that stays immutable. Review tip: in reducers/stores, any `.push`, `.splice`, `.sort()` or `x.y = ...` on something that came from `state` is a bug.',
  },
  {
    id: 'js-diff-nullish-to-or',
    topic: 'javascript', type: 'diff', difficulty: 1,
    title: 'PR: "lint: prefer ||"',
    prompt: 'A one-line "style fix" lands. Which input now behaves differently from before?',
    diff: `--- a/src/http.js
+++ b/src/http.js
@@ -12,5 +12,5 @@ export function request(url, options = {}) {
-  const timeoutMs = options.timeoutMs ?? 5000;
+  const timeoutMs = options.timeoutMs || 5000;
   const signal = AbortSignal.timeout(timeoutMs);
   return fetch(url, { signal });
 }`,
    choices: [
      'Callers passing `null` now get a thrown TypeError',
      'Callers passing `timeoutMs: 0` now silently get 5000',
      'Callers passing a string like "3000" now get NaN',
      'Callers who pass nothing now get `undefined` as the timeout',
    ],
    answer: 1,
    explanation: '`??` only substitutes for `null`/`undefined`; `||` substitutes for every falsy value, so an explicit `0` (and `""`, `false`, `NaN`) is replaced by 5000. For a timeout, `0` might mean "fire immediately" or "no timeout" in a test, and now it is silently ignored. Callers passing nothing get 5000 in both versions, and `null` also falls back in both.',
    better: 'Keep `??` for defaults where falsy values are meaningful. If you do want "treat 0 as unset", say so explicitly (`timeoutMs > 0 ? timeoutMs : 5000`). Reading tip: when a diff swaps one operator for a "equivalent" one (`??` to `||`, `===` to `==`, `.map` to `.forEach`), assume it is **not** equivalent and ask which values differ.',
  },
  {
    id: 'js-diff-find-in-map',
    topic: 'javascript', type: 'diff', difficulty: 2,
    title: 'PR: "remove the extra Map"',
    prompt: 'This PR deletes a lookup Map "because find is simpler". It passes tests with 20 orders, then production (200k orders, 50k users) times out. What changed?',
    diff: `--- a/src/attachUsers.js
+++ b/src/attachUsers.js
@@ -1,6 +1,5 @@
 export function attachUsers(orders, users) {
-  const byId = new Map(users.map((u) => [u.id, u]));
-  return orders.map((o) => ({ ...o, user: byId.get(o.userId) }));
+  return orders.map((o) => ({ ...o, user: users.find((u) => u.id === o.userId) }));
 }`,
    choices: [
      'It went from linear to O(orders x users), scanning users per order',
      'It now mutates `orders` in place, so later calls see wrong data',
      '`find` returns an array, so `user` is wrapped in an extra list',
      'It now holds two copies of every user in memory at the same time',
    ],
    answer: 0,
    explanation: 'The Map version builds an index in O(users) and does an O(1) lookup per order: total O(orders + users). `find` scans the users array from the start for **each** order: up to 200,000 x 50,000 = 10 billion comparisons. Small test data hides it, which is why complexity regressions pass review.',
    better: 'Index once, look up many: `new Map(arr.map(x => [x.id, x]))` or `Object.groupBy` / `Map.groupBy` when keys repeat. Review tip: a callback that contains `.find`, `.filter`, `.includes` or `.indexOf` over **another collection** is a nested loop. Ask "how big can each side get?"; if both are unbounded, require an index.',
  },
  {
    id: 'js-diff-return-await-try',
    topic: 'javascript', type: 'diff', difficulty: 3,
    title: 'PR: "remove redundant await"',
    prompt: 'A linter-driven cleanup removes an `await` as "redundant". What does this break?',
    diff: `--- a/src/config.js
+++ b/src/config.js
@@ -1,8 +1,8 @@
 async function loadConfig(path) {
   try {
-    return await readJson(path);
+    return readJson(path);
   } catch (err) {
     logger.warn("falling back to defaults", err);
     return DEFAULTS;
   }
 }`,
    choices: [
      'Nothing: returning a promise from an async function is equivalent',
      'The function now returns a promise of a promise, not the config',
      'Callers can no longer use `await` on the result of loadConfig',
      'A rejected `readJson` now skips the catch and rejects the caller',
    ],
    answer: 3,
    explanation: 'Without `await`, `readJson(path)` returns the promise **immediately** and the function leaves the `try` block before the promise settles. If it later rejects, the `catch` is no longer on the stack, so the rejection flows out to the caller and the defaults fallback never runs. (Promises are flattened, so there is no "promise of a promise", and callers can await it fine.) Outside `try/catch`, `return await` is indeed redundant.',
    better: 'Inside `try/catch/finally` always keep `return await` (the ESLint rule `no-return-await` is wrong here; `@typescript-eslint/return-await` with "in-try-catch" gets it right). It also gives a nicer stack trace. Reading tip: when a `try` contains an async call, check that the promise is **awaited inside** the block.',
  },
  {
    id: 'js-diff-map-parseint',
    topic: 'javascript', type: 'diff', difficulty: 2,
    title: 'PR: "use the built-in parser"',
    prompt: 'For `raw = "1,2,3"` the old code returned `[1, 2, 3]`. What does the new code return, and why?',
    diff: `--- a/src/parseIds.js
+++ b/src/parseIds.js
@@ -1,3 +1,3 @@
 export function parseIds(raw) {
-  return raw.split(",").map(Number);
+  return raw.split(",").map(parseInt);
 }`,
    choices: [
      '[1, 2, 3], since `parseInt` and `Number` agree on integer strings',
      '[1, NaN, NaN], since `map` passes the index, read as the radix',
      '[NaN, NaN, NaN], since `parseInt` rejects strings with commas',
      '[1, 2, 3], but as strings, since `parseInt` returns text',
    ],
    answer: 1,
    explanation: '`map` calls its callback with `(value, index, array)`. `parseInt(string, radix)` takes the **second argument as radix**, so the calls are `parseInt("1", 0)` (radix 0 means default 10, so 1), `parseInt("2", 1)` (radix 1 is invalid, so NaN) and `parseInt("3", 2)` (digit 3 is invalid in binary, so NaN).',
    better: 'Pass only what you mean: `.map((s) => parseInt(s, 10))` or `.map(Number)` (`Number` ignores extra arguments). Same trap with `["a","b"].map(String.prototype.trim.call, ...)`-style point-free code, and `forEach(console.log)` printing extra columns. Reading tip: point-free callbacks (`.map(fn)`) are only safe if `fn` ignores or accepts `(item, index, array)`.',
  },

  // ───────────────────────── OUTPUT ─────────────────────────
  {
    id: 'js-out-await-order',
    topic: 'javascript', type: 'output', difficulty: 2,
    title: 'Where does await pause?',
    prompt: 'This is an ES module. What is printed? Give the tokens in order, space-separated.',
    lang: 'js',
    code: `async function a() {
  console.log('a1');
  await b();
  console.log('a2');
}
async function b() {
  console.log('b');
}
console.log('start');
a();
Promise.resolve().then(() => console.log('p'));
setTimeout(() => console.log('t'), 0);
console.log('end');`,
    answer: 'start a1 b end a2 p t',
    accept: ['start, a1, b, end, a2, p, t'],
    explanation: 'An `async` function runs **synchronously until its first `await`**: `a1` and `b` print before the caller continues, then `a()` returns a pending promise. `end` follows. The `await` continuation (`a2`) was queued as a microtask **before** the `.then` callback (`p`), so it runs first; both beat the timer macrotask (`t`).',
    better: 'Mental model: `await x` is roughly `Promise.resolve(x).then(rest)`; the code after it becomes a microtask. Do not rely on the relative order of unrelated microtasks in real code; chain explicitly. Reading tip: mark the first `await` in each async function. Everything above it is synchronous with the caller.',
  },
  {
    id: 'js-out-coercion',
    topic: 'javascript', type: 'output', difficulty: 1,
    title: 'Coercion quiz',
    prompt: 'What does this print? (space-separated tokens; the third value is a string)',
    lang: 'js',
    code: `console.log(1 + '2', '3' - 1, [] + 1, [] == false, null == 0, null >= 0);`,
    answer: '12 2 1 true false true',
    explanation: '`+` with a string concatenates: `"12"`. `-` always converts to numbers: `2`. `[]` becomes `""` so `[] + 1` is `"1"`; `[] == false` compares `"" == false`, which both become `0` (true). `null == 0` is **false** because `==` treats `null` specially (it only equals `undefined` and `null`), but the relational `null >= 0` converts `null` to `0`, so it is true.',
    better: 'Use `===` and `!==` by default; the one idiomatic `==` is `x == null` (matches `null` and `undefined`). Convert explicitly (`Number(x)`, `String(x)`, `Boolean(x)`) instead of relying on operators. TypeScript and `eqeqeq` lint rules catch most of this for you.',
  },
  {
    id: 'js-out-default-sort',
    topic: 'javascript', type: 'output', difficulty: 1,
    title: 'Array sort default',
    prompt: 'What does this print? (comma- or space-separated)',
    lang: 'js',
    code: `console.log([10, 9, 1, 100].sort().join(','));`,
    answer: '1,10,100,9',
    accept: ['1 10 100 9'],
    explanation: 'Without a comparator, `sort` converts elements to **strings** and compares UTF-16 code units, so `"10"` < `"100"` < `"9"`. It also **mutates** the array in place.',
    better: 'Always pass a comparator for numbers: `arr.sort((a, b) => a - b)`. Use `arr.toSorted(...)` (ES2023) to get a sorted copy without mutating, and `localeCompare` (or `Intl.Collator`) for human-readable string ordering. Sorting is O(n log n); do not sort just to find the min or max, scan once or use `Math.min(...)`.',
  },
  {
    id: 'js-out-generator-next',
    topic: 'javascript', type: 'output', difficulty: 2,
    title: 'Two-way generators',
    prompt: 'What is printed, line by line? (space-separated tokens)',
    lang: 'js',
    code: `function* gen() {
  const x = yield 1;
  console.log('got', x);
  const y = yield x * 2;
  console.log('got', y);
  return 'done';
}
const it = gen();
console.log(it.next('ignored').value);
console.log(it.next(5).value);
const r = it.next(7);
console.log(r.value, r.done);
console.log(it.next().value);`,
    answer: '1 got 5 10 got 7 done true undefined',
    explanation: 'The first `next()` runs to the first `yield` (its argument is discarded) and returns `1`. `next(5)` makes that `yield` expression evaluate to `5`, so `x = 5`, logs `got 5`, then yields `10`. `next(7)` sets `y = 7`, logs `got 7`, and the function **returns** `"done"`, giving `{ value: "done", done: true }`. After that, `next()` yields `{ value: undefined, done: true }`.',
    better: 'Generators are pausable functions: use them for lazy sequences (infinite ids, paginated fetches with `for await`), and custom iterables (`[Symbol.iterator]`). `for...of` ignores the **return** value, so `"done"` would never appear there. For plain transformations, array methods are simpler; reach for generators when the data is large or unbounded and you want to stop early.',
  },
  {
    id: 'js-out-class-this-lost',
    topic: 'javascript', type: 'output', difficulty: 3,
    title: 'Class fields vs prototype methods',
    prompt: 'This runs in an ES module (class bodies are always strict). What is printed? (space-separated tokens)',
    lang: 'js',
    code: `class Counter {
  count = 0;
  inc = () => { this.count++; return this.count; };
  dec() { this.count--; return this.count; }
}
const c = new Counter();
const { inc, dec } = c;
inc();
try { dec(); } catch (e) { console.log(e.constructor.name); }
console.log(c.count, Object.hasOwn(c, 'inc'), Object.hasOwn(c, 'dec'));`,
    answer: 'TypeError 1 true false',
    explanation: '`inc` is a class **field** holding an arrow function created per instance: it closes over the instance, so detaching it still works (`count` becomes 1) and it is an **own** property. `dec` is a normal method on `Counter.prototype`, shared by all instances (not own). Calling the detached `dec()` has `this === undefined` in strict code, so `this.count--` throws a `TypeError`.',
    better: 'Arrow fields fix lost `this` for callbacks (`onClick={this.inc}`) but cost one function per instance and cannot be overridden via `super`. Prototype methods are shared and cheaper. In new code prefer plain functions and closures over classes with `this`. Reading tip: `x = () => ...` inside a class body is an own property; `x() {...}` lives on the prototype.',
  },
  {
    id: 'js-out-finally-overrides',
    topic: 'javascript', type: 'output', difficulty: 3,
    title: 'return, continue and finally',
    prompt: 'What is printed? (space-separated tokens)',
    lang: 'js',
    code: `function f() {
  try {
    return 'try';
  } finally {
    console.log('finally');
  }
}
function g() {
  for (let i = 0; i < 3; i++) {
    try {
      if (i === 1) continue;
      console.log('body', i);
    } finally {
      console.log('cleanup', i);
    }
  }
  try { return 'a'; } finally { return 'b'; }
}
console.log(f());
console.log(g());`,
    answer: 'finally try body 0 cleanup 0 cleanup 1 body 2 cleanup 2 b',
    explanation: '`finally` always runs before control leaves the `try`, even on `return` and `continue`, so `finally` is logged **before** `f()`\'s returned value is printed. In the loop, `cleanup` prints for every iteration (including the `continue` one). A `return` inside `finally` **overrides** the earlier return (and swallows any thrown error), so `g()` gives `"b"`.',
    better: 'Use `finally` for cleanup only (close handles, release locks, stop spinners). Never `return`/`throw` from it: it hides real errors (ESLint `no-unsafe-finally`). Newer code can use `using` declarations (explicit resource management) where supported. Reading tip: in a `try`/`finally`, the finally output appears **before** the value the function returns.',
  },
  {
    id: 'js-out-promise-chain',
    topic: 'javascript', type: 'output', difficulty: 3,
    title: 'then, catch and finally',
    prompt: 'What is printed? (space-separated tokens)',
    lang: 'js',
    code: `Promise.resolve(1)
  .then((v) => { console.log('A', v); throw new Error('x'); })
  .then(() => console.log('B'))
  .catch((e) => { console.log('C', e.message); return 2; })
  .finally(() => { console.log('D'); return 99; })
  .then((v) => console.log('E', v));`,
    answer: 'A 1 C x D E 2',
    explanation: 'The throw in the first `then` rejects the chain, so the second `then` (B) is **skipped** and `catch` handles it. `catch` returns `2`, which **recovers** the chain into a fulfilled promise of `2`. `finally` runs without arguments and its return value is **ignored** (only a throw or rejected promise would change the outcome), so the next `then` still receives `2`.',
    better: 'A `.catch` placed mid-chain converts errors into values: always log or rethrow, or failures vanish. With async/await the same flow is `try { ... } catch { ... } finally { ... }`, which is usually easier to read. Reading tip: follow the **value** through each link: if a handler returns, the next link is fulfilled; if it throws, the next link is rejected.',
  },
  {
    id: 'js-out-regex-global-test',
    topic: 'javascript', type: 'output', difficulty: 2,
    title: 'Regex with the g flag',
    prompt: 'What does this print? (four space-separated booleans)',
    lang: 'js',
    code: `const re = /a/g;
console.log(re.test('a'), re.test('a'), re.test('a'), re.test('a'));`,
    answer: 'true false true false',
    explanation: 'A regex with the `g` (or `y`) flag keeps state in `lastIndex`. After the first successful `test`, `lastIndex` is 1, so the next call starts searching at index 1 of `"a"`, fails, and **resets** `lastIndex` to 0. The results alternate.',
    better: 'For a yes/no check, use a regex literal **without** `g` (`/a/.test(s)`), or create the regex inside the function so state is not shared. Use `str.matchAll(/x/g)` to iterate all matches and `str.replaceAll` for global replacement. Reading tip: a regex stored in a module-level `const` with `g` and used in `.test` or `.exec` is a latent bug.',
  },

  // ───────────────────────── CODE ─────────────────────────
  {
    id: 'js-once',
    topic: 'javascript', type: 'code', difficulty: 1, lang: 'js',
    title: 'Implement once',
    prompt: 'Write `once(fn)`. The returned function calls `fn` the **first** time only, and every later call returns that first result without calling `fn` again. Useful for lazy init, one-time setup, and idempotent cleanup.',
    starter: `function once(fn) {
  // your code
}`,
    tests: [
      { label: 'fn runs only once across calls', expr: `(() => { let n = 0; const f = once(() => ++n); f(); f(); f(); return n; })()`, expected: 1 },
      { label: 'later calls return the first result', expr: `(() => { let n = 0; const f = once(() => ++n); return [f(), f(), f()]; })()`, expected: [1, 1, 1] },
      { label: 'forwards the first call\'s arguments', expr: `(() => { const f = once((a, b) => a + b); return [f(2, 3), f(10, 20)]; })()`, expected: [5, 5] },
      { label: 'still only once when the result is undefined', expr: `(() => { let n = 0; const f = once(() => { n++; }); f(); f(); return n; })()`, expected: 1 },
    ],
    solution: `function once(fn) {
  let called = false;
  let result;
  return function (...args) {
    if (!called) {
      called = true;
      result = fn.apply(this, args);
    }
    return result;
  };
}`,
    explanation: 'The closure holds two private variables: a `called` flag and the cached `result`. A separate flag (rather than checking `result === undefined`) is needed so functions that legitimately return `undefined` are still not re-run.',
    better: 'If `fn` throws, this version marks it called and then returns `undefined` forever; decide whether a failed first call should be retried (set `called = true` only after success). For async init, cache the **promise** (`result = fn()`) so concurrent callers share one in-flight call. In Node, `events.once` is something different (awaiting an event).',
  },
  {
    id: 'js-flatten',
    topic: 'javascript', type: 'code', difficulty: 1, lang: 'js',
    title: 'Implement flatten',
    prompt: 'Write `flatten(arr, depth = Infinity)` **without** using `Array.prototype.flat`. It returns a new array with nested arrays flattened up to `depth` levels. Do not mutate the input.',
    starter: `function flatten(arr, depth = Infinity) {
  // your code
}`,
    tests: [
      { label: 'flattens fully by default', expr: `flatten([1, [2, [3, [4]], 5]])`, expected: [1, 2, 3, 4, 5] },
      { label: 'respects depth = 1', expr: `flatten([1, [2, [3]], [4]], 1)`, expected: [1, 2, [3], 4] },
      { label: 'depth = 0 returns a shallow copy', expr: `(() => { const a = [1, [2]]; const r = flatten(a, 0); return [r, r === a]; })()`, expected: [[1, [2]], false] },
      { label: 'empty and nested-empty arrays', expr: `flatten([[], [[]], 1])`, expected: [1] },
      { label: 'does not mutate input', expr: `(() => { const a = [1, [2, [3]]]; flatten(a); return a; })()`, expected: [1, [2, [3]]] },
    ],
    solution: `function flatten(arr, depth = Infinity) {
  const out = [];
  for (const item of arr) {
    if (Array.isArray(item) && depth > 0) {
      out.push(...flatten(item, depth - 1));
    } else {
      out.push(item);
    }
  }
  return out;
}`,
    explanation: 'Recurse into arrays while `depth` remains, decrementing it each level; everything else is pushed as is. `depth = 0` just copies the elements into a new array.',
    better: 'In real code use the built-in `arr.flat(depth)` and `flatMap` (map + flatten one level in a single pass). `push(...hugeArray)` can hit the argument-count limit with very large arrays; for those use an explicit loop or an iterative stack. Deeply nested input can overflow the call stack, so an explicit stack version is more robust.',
  },
  {
    id: 'js-memoize-map',
    topic: 'javascript', type: 'code', difficulty: 2, lang: 'js',
    title: 'Implement memoize',
    prompt: 'Write `memoize(fn, keyFn = (...args) => JSON.stringify(args))`. The returned function caches results in a `Map` by key and only calls `fn` on a cache miss. It must also cache results that are `undefined` or falsy.',
    starter: `function memoize(fn, keyFn) {
  // your code
}`,
    tests: [
      { label: 'same args hit the cache', expr: `(() => { let n = 0; const m = memoize((a, b) => { n++; return a + b; }); m(1, 2); m(1, 2); m(1, 2); return n; })()`, expected: 1 },
      { label: 'different args compute separately', expr: `(() => { const m = memoize((a, b) => a * b); return [m(2, 3), m(3, 4), m(2, 3)]; })()`, expected: [6, 12, 6] },
      { label: 'caches falsy / undefined results', expr: `(() => { let n = 0; const m = memoize((x) => { n++; return x === 1 ? 0 : undefined; }); m(1); m(1); m(2); m(2); return n; })()`, expected: 2 },
      { label: 'custom keyFn is used', expr: `(() => { let n = 0; const m = memoize((o) => { n++; return o.id; }, (o) => o.id); m({ id: 7, x: 1 }); m({ id: 7, x: 2 }); return n; })()`, expected: 1 },
    ],
    solution: `function memoize(fn, keyFn = (...args) => JSON.stringify(args)) {
  const cache = new Map();
  return function (...args) {
    const key = keyFn(...args);
    if (cache.has(key)) return cache.get(key);
    const value = fn.apply(this, args);
    cache.set(key, value);
    return value;
  };
}`,
    explanation: 'Compute a key from the arguments, check with `cache.has` (not `if (cache.get(key))`, which would recompute falsy and `undefined` results), then store. `Map` accepts any key type and keeps insertion order.',
    better: 'Caveats: `JSON.stringify` keys are slow for big args and break for functions, cycles, and key order. For single-object args use a `WeakMap` keyed by identity so entries can be collected. An unbounded cache is a **memory leak**: add a max size (LRU) or TTL. For async functions cache the **promise**, and delete it on rejection. Only memoize pure functions.',
  },
  {
    id: 'js-throttle',
    topic: 'javascript', type: 'code', difficulty: 2, lang: 'js',
    title: 'Implement throttle',
    prompt: 'Write `throttle(fn, ms)` (leading-edge). The first call runs `fn` immediately; further calls during the next `ms` milliseconds are **ignored**. After the window passes, the next call runs again. Forward arguments. Used for scroll/pointer handlers and rate-limited actions.',
    starter: `function throttle(fn, ms) {
  // your code
}`,
    tests: [
      { label: 'first call runs immediately, burst ignored', expr: `(() => { let n = 0; const t = throttle(() => n++, 50); t(); t(); t(); return n; })()`, expected: 1 },
      { label: 'runs again after the window', expr: `await (async () => { let n = 0; const t = throttle(() => n++, 30); t(); await sleep(60); t(); t(); return n; })()`, expected: 2 },
      { label: 'ignored calls do not extend the window', expr: `await (async () => { let n = 0; const t = throttle(() => n++, 40); t(); await sleep(25); t(); await sleep(25); t(); return n; })()`, expected: 2 },
      { label: 'forwards the arguments of the call that ran', expr: `(() => { const got = []; const t = throttle((x) => got.push(x), 50); t('a'); t('b'); return got; })()`, expected: ['a'] },
    ],
    solution: `function throttle(fn, ms) {
  let last = -Infinity;
  return function (...args) {
    const now = Date.now();
    if (now - last >= ms) {
      last = now;
      return fn.apply(this, args);
    }
  };
}`,
    explanation: 'Remember when `fn` last actually ran, and only run it if at least `ms` have passed. Ignored calls do not update `last`, so the window is measured from the last real run, not from the last attempt.',
    better: 'Throttle vs debounce: **throttle** guarantees a steady rate while events keep coming (scroll, drag); **debounce** waits for quiet (typing, resize end). Production throttles also support a **trailing** call so the final value is not lost, plus `cancel()`. Prefer `requestAnimationFrame` for visual updates and `IntersectionObserver` instead of scroll handlers where possible. Use `performance.now()` when you need a monotonic clock.',
  },
  {
    id: 'js-curry',
    topic: 'javascript', type: 'code', difficulty: 2, lang: 'js',
    title: 'Implement curry',
    prompt: 'Write `curry(fn)` that returns a function accepting arguments in any grouping until `fn.length` arguments have been collected, then calls `fn` with all of them. So `curry(add3)(1)(2)(3)`, `curry(add3)(1, 2)(3)` and `curry(add3)(1)(2, 3)` all equal `add3(1, 2, 3)`.',
    starter: `function curry(fn) {
  // your code
}`,
    tests: [
      { label: 'one argument at a time', expr: `curry((a, b, c) => a + b + c)(1)(2)(3)`, expected: 6 },
      { label: 'mixed groupings', expr: `(() => { const f = curry((a, b, c) => [a, b, c]); return [f(1, 2)(3), f(1)(2, 3), f(1, 2, 3)]; })()`, expected: [[1, 2, 3], [1, 2, 3], [1, 2, 3]] },
      { label: 'partial application can be reused', expr: `(() => { const add = curry((a, b) => a + b); const inc = add(1); return [inc(5), inc(10)]; })()`, expected: [6, 11] },
      { label: 'argument order is preserved', expr: `curry((a, b, c) => a + '-' + b + '-' + c)('x')('y')('z')`, expected: 'x-y-z' },
    ],
    solution: `function curry(fn) {
  return function curried(...args) {
    if (args.length >= fn.length) return fn.apply(this, args);
    return (...more) => curried.apply(this, [...args, ...more]);
  };
}`,
    explanation: '`fn.length` is the number of declared parameters. Each call either has enough accumulated arguments (call `fn`) or returns a new function that appends its arguments and tries again. Closures keep the partial arguments alive, and each partial application creates a fresh array, so partials are reusable.',
    better: '`fn.length` ignores default and rest parameters, so curry such functions with an explicit arity argument: `curry(fn, arity)`. In everyday code a small arrow (`const inc = (x) => add(1, x)`) or `fn.bind(null, 1)` is clearer than a generic curry. Currying shines with `pipe`/`compose` data-last helper libraries (Ramda, lodash/fp).',
  },
  {
    id: 'js-event-emitter',
    topic: 'javascript', type: 'code', difficulty: 2, lang: 'js',
    title: 'Implement EventEmitter',
    prompt: 'Write `class EventEmitter` with:\n- `on(event, fn)`: registers a listener and **returns an unsubscribe function**\n- `off(event, fn)`: removes that listener\n- `once(event, fn)`: listener that runs at most once\n- `emit(event, ...args)`: calls listeners in registration order, returns `true` if there was at least one listener, else `false`\n\nA listener removing itself (or another) during `emit` must not make the others get skipped.',
    starter: `class EventEmitter {
  // your code
}`,
    tests: [
      { label: 'listeners run in order with the arguments', expr: `(() => { const e = new EventEmitter(); const log = []; e.on('x', (a, b) => log.push(['one', a, b])); e.on('x', (a) => log.push(['two', a])); e.emit('x', 1, 2); return log; })()`, expected: [['one', 1, 2], ['two', 1]] },
      { label: 'on() returns an unsubscribe function', expr: `(() => { const e = new EventEmitter(); let n = 0; const off = e.on('x', () => n++); e.emit('x'); off(); e.emit('x'); return n; })()`, expected: 1 },
      { label: 'once fires a single time and does not skip neighbours', expr: `(() => { const e = new EventEmitter(); const log = []; e.once('x', () => log.push('once')); e.on('x', () => log.push('b')); e.emit('x'); e.emit('x'); return log; })()`, expected: ['once', 'b', 'b'] },
      { label: 'emit returns whether anyone listened', expr: `(() => { const e = new EventEmitter(); const none = e.emit('x'); e.on('x', () => {}); return [none, e.emit('x'), e.emit('other')]; })()`, expected: [false, true, false] },
      { label: 'off removes a specific listener', expr: `(() => { const e = new EventEmitter(); const log = []; const a = () => log.push('a'); const b = () => log.push('b'); e.on('x', a); e.on('x', b); e.off('x', a); e.emit('x'); return log; })()`, expected: ['b'] },
    ],
    solution: `class EventEmitter {
  #listeners = new Map();

  on(event, fn) {
    if (!this.#listeners.has(event)) this.#listeners.set(event, []);
    this.#listeners.get(event).push(fn);
    return () => this.off(event, fn);
  }

  off(event, fn) {
    const list = this.#listeners.get(event);
    if (!list) return;
    const i = list.indexOf(fn);
    if (i !== -1) list.splice(i, 1);
  }

  once(event, fn) {
    const wrapper = (...args) => {
      this.off(event, wrapper);
      fn(...args);
    };
    return this.on(event, wrapper);
  }

  emit(event, ...args) {
    const list = this.#listeners.get(event);
    if (!list || list.length === 0) return false;
    for (const fn of [...list]) fn(...args);
    return true;
  }
}`,
    explanation: 'Listeners live in a `Map` of arrays (private `#listeners`). `emit` iterates over a **copy** of the array so that `off`/`once` mutating the original during the loop cannot skip anyone. `once` registers a wrapper that unsubscribes itself first, then calls the real listener.',
    better: 'Details real emitters handle: `off` with a `once` listener (store `wrapper.listener = fn`), error isolation between listeners, and a max-listeners warning because forgotten `on` calls are a classic leak. In Node use `events.EventEmitter`; in browsers `EventTarget` + `AbortSignal` (`addEventListener(type, fn, { signal })`) for one-shot teardown.',
  },
  {
    id: 'js-deep-equal',
    topic: 'javascript', type: 'code', difficulty: 3, lang: 'js',
    title: 'Implement deepEqual',
    prompt: 'Write `deepEqual(a, b)` for JSON-like data plus Dates. Rules: primitives compare by `Object.is` (so `NaN` equals `NaN`); arrays compare element-wise and are **not** equal to objects; objects must have the same keys (order irrelevant); Dates compare by time value. You may ignore cycles, Maps/Sets and class instances.',
    starter: `function deepEqual(a, b) {
  return a === b;
}`,
    tests: [
      { label: 'equal nested structures', expr: `deepEqual({ a: [1, { b: 2 }], c: 'x' }, { c: 'x', a: [1, { b: 2 }] })`, expected: true },
      { label: 'differs deep inside', expr: `deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 3 }] })`, expected: false },
      { label: 'extra or missing keys', expr: `[deepEqual({ a: 1 }, { a: 1, b: undefined }), deepEqual({ a: 1, b: 2 }, { a: 1 })]`, expected: [false, false] },
      { label: 'array vs object with same keys', expr: `deepEqual([1, 2], { 0: 1, 1: 2 })`, expected: false },
      { label: 'NaN equals NaN, null is not an object here', expr: `[deepEqual(NaN, NaN), deepEqual(null, {}), deepEqual({}, null)]`, expected: [true, false, false] },
      { label: 'Dates compare by time', expr: `[deepEqual(new Date(5), new Date(5)), deepEqual(new Date(5), new Date(6))]`, expected: [true, false] },
    ],
    solution: `function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  }
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => Object.hasOwn(b, k) && deepEqual(a[k], b[k]));
}`,
    explanation: 'Fast path: `Object.is`. After that only two objects can still be equal, so reject mismatched primitives and `null`. Then check array-ness, Dates, and compare key counts plus every key recursively. Checking `hasOwn(b, k)` matters: otherwise `{a: undefined}` would equal `{b: undefined}`.',
    better: 'Do not hand-roll this for production: use `node:util` `isDeepStrictEqual`, `assert.deepStrictEqual`, or lodash `isEqual` (they handle Maps, Sets, cycles, typed arrays, prototypes). Note `Object.is(0, -0)` is false, which is stricter than `===`. In React, deep comparisons on every render are a smell; fix identity (memoize/derive) instead of deep-comparing.',
  },
  {
    id: 'js-plimit',
    topic: 'javascript', type: 'code', difficulty: 3, lang: 'js',
    title: 'Implement a concurrency limiter',
    prompt: 'Write `pLimit(n)` which returns `limit(fn)`. `limit` takes an **async function**, returns a promise for its result, and guarantees no more than `n` such functions run at the same time. Others wait in FIFO order. A failing task must reject its own promise **without blocking** the queue. Used to avoid hammering an API when fetching 1,000 items.',
    starter: `function pLimit(n) {
  return function limit(fn) {
    return fn();
  };
}`,
    tests: [
      { label: 'never exceeds the concurrency limit', expr: `await (async () => { const limit = pLimit(2); let active = 0, max = 0; const task = async () => { active++; max = Math.max(max, active); await sleep(10); active--; }; await Promise.all(Array.from({ length: 6 }, () => limit(task))); return max; })()`, expected: 2 },
      { label: 'resolves with each task\'s result, in call order', expr: `await (async () => { const limit = pLimit(2); return Promise.all([1, 2, 3, 4].map((x) => limit(async () => { await sleep(5 * (5 - x)); return x * 10; }))); })()`, expected: [10, 20, 30, 40] },
      { label: 'tasks start in FIFO order', expr: `await (async () => { const limit = pLimit(1); const started = []; await Promise.all(['a', 'b', 'c'].map((x) => limit(async () => { started.push(x); await sleep(3); }))); return started; })()`, expected: ['a', 'b', 'c'] },
      { label: 'a rejection does not block the queue', expr: `await (async () => { const limit = pLimit(1); const a = limit(async () => { throw new Error('bad'); }).catch((e) => e.message); const b = limit(async () => 'ok'); return [await a, await b]; })()`, expected: ['bad', 'ok'] },
      { label: 'uses the full limit (not serial)', expr: `await (async () => { const limit = pLimit(3); const t = Date.now(); await Promise.all(Array.from({ length: 3 }, () => limit(() => sleep(40)))); return Date.now() - t < 100; })()`, expected: true },
    ],
    solution: `function pLimit(n) {
  let active = 0;
  const queue = [];

  const next = () => {
    if (active >= n || queue.length === 0) return;
    active++;
    const { fn, resolve, reject } = queue.shift();
    Promise.resolve()
      .then(fn)
      .then(resolve, reject)
      .finally(() => {
        active--;
        next();
      });
  };

  return function limit(fn) {
    return new Promise((resolve, reject) => {
      queue.push({ fn, resolve, reject });
      next();
    });
  };
}`,
    explanation: 'A counter of running tasks and a FIFO queue. `limit` enqueues a job wrapped in its own promise and tries to start work. When a task settles (success **or** failure) the `finally` frees a slot and starts the next one. `Promise.resolve().then(fn)` also converts a synchronous throw in `fn` into a rejection.',
    better: 'In production use `p-limit`, `p-queue` (priorities, rate limits) or `Promise.all` over **batches**. Batching is simpler but wasteful: one slow item holds up the whole batch, whereas a limiter keeps `n` slots busy. Pair it with retries/backoff and an `AbortSignal` so a cancelled job leaves the queue. Reviewing tip: `await Promise.all(items.map(fetch))` on user-sized lists is **unbounded concurrency**, so look for a limiter.',
  },

  // ───────────────────────── EXPLAIN ─────────────────────────
  {
    id: 'js-explain-prototype-chain',
    topic: 'javascript', type: 'explain', difficulty: 2,
    title: 'Prototypes vs classes',
    prompt: 'A teammate says "JavaScript classes are just like Java classes". Explain what `class` really is in JavaScript, how method lookup works, and one practical consequence of that design.',
    keyPoints: [
      '`class` is syntax over **prototype-based inheritance**: methods live on `Class.prototype`',
      'Property lookup walks the **prototype chain** (instance, then prototype, then `Object.prototype`, then null)',
      'Methods are shared by all instances; fields and arrow functions in constructors/fields are per-instance own properties',
      '`this` depends on **how** a method is called, so detached methods lose it',
      '`extends` links prototypes (`Child.prototype` to `Parent.prototype`); `super` calls follow that link',
      'Consequence examples: shadowing, `hasOwn` vs `in`, patching prototypes affects every instance',
    ],
    modelAnswer: 'A `class` is a nicer syntax over JavaScript\'s prototype-based inheritance, not a blueprint copied into each object. Methods are stored once on `Class.prototype`, and when you read `obj.method`, the engine looks at the object itself, then follows its internal prototype link to `Class.prototype`, then to `Object.prototype`, until it finds the property or hits `null`. `extends` simply links `Child.prototype` to `Parent.prototype`, so `super.method()` is another step along that chain. This means methods are shared (cheap) and later changes to a prototype are visible to all instances, while class fields and arrow-function fields are created per instance as own properties. Practically, `this` is decided at call time, so `const f = obj.method; f()` loses the instance; use an arrow wrapper, `bind`, or an arrow field. It also explains `Object.hasOwn(obj, "x")` vs `"x" in obj`, and why deep inheritance trees are fragile; composition (plain objects and functions) is usually simpler.',
    better: 'Prefer composition: small functions and plain objects, with classes only when you need instances with identity and private state (`#field`). Check ownership with `Object.hasOwn`. When debugging, `Object.getPrototypeOf(obj)` and the DevTools `[[Prototype]]` view show exactly where a method comes from.',
  },
  {
    id: 'js-explain-abortcontroller',
    topic: 'javascript', type: 'explain', difficulty: 3,
    title: 'Cancelling async work',
    prompt: 'A search box fires a `fetch` on every keystroke. Old responses sometimes arrive after newer ones and overwrite the results. Explain how `AbortController` solves this, what it does and does not cancel, and what else you might add.',
    keyPoints: [
      'Create a new `AbortController` per request and pass `signal` to `fetch`; call `abort()` on the previous controller when a new request starts',
      'Aborting rejects the fetch promise with an `AbortError`, which should be caught and ignored (not shown as a failure)',
      'It cancels the **request/work that honours the signal**; it cannot stop arbitrary promises or code that ignores the signal',
      'The server may still process the request; abort only stops the client from waiting (and closes the connection)',
      'Signals compose: `AbortSignal.timeout(ms)` and `AbortSignal.any([...])`; one signal can also remove many event listeners',
      'Debouncing reduces requests; abort/ignore-stale prevents out-of-order results',
    ],
    modelAnswer: 'The bug is a race: requests finish in a different order than they started, so a slow old response overwrites a newer one. With `AbortController` you keep the controller of the in-flight request; when the user types again you call `abort()` on it and start a new request with a fresh controller, passing `controller.signal` to `fetch`. The aborted fetch rejects with an `AbortError`, which the code should treat as expected and ignore. Note what it does and does not do: it cancels work that listens to the signal (fetch, many Node APIs, your own functions that check `signal.aborted` or listen for `abort`), and it closes the connection, but it cannot cancel arbitrary promises, and the server may already have done the work. Signals compose (`AbortSignal.timeout(5000)`, `AbortSignal.any([a, b])`) and the same signal can tear down event listeners (`addEventListener(type, fn, { signal })`) or be wired to a React effect cleanup. Debouncing the input still helps by cutting the number of requests, but only cancellation (or an "ignore stale" flag) fixes ordering.',
    better: 'In React, create the controller inside `useEffect` and `return () => controller.abort()`; or let TanStack Query / SWR do it for you. For your own async functions accept `{ signal }` and call `signal.throwIfAborted()` between steps so they cancel cooperatively.',
  },
  {
    id: 'js-explain-gc-leaks',
    topic: 'javascript', type: 'explain', difficulty: 2,
    title: 'Garbage collection and leaks',
    prompt: 'JavaScript has automatic garbage collection, yet a long-running Node server or SPA can still run out of memory. Explain how the collector decides what to free and name common ways code leaks anyway.',
    keyPoints: [
      'GC frees objects that are **unreachable** from roots (globals, the stack, active closures, timers, listeners), not objects that are merely unused',
      'Modern engines use mark-and-sweep (and generational collection); reference counting cycles are not a problem',
      'A leak is an **unintentional reference** that keeps garbage reachable',
      'Common causes: unbounded caches/Maps/arrays, forgotten event listeners, uncleared `setInterval`, closures capturing large data, detached DOM nodes',
      'Fixes: bounded caches (LRU/TTL), WeakMap/WeakRef, removing listeners (AbortSignal), clearing timers, cleanup functions',
      'Diagnose with heap snapshots (compare two) and the allocation timeline, and watch RSS/heap used over time',
    ],
    modelAnswer: 'The garbage collector starts from roots (global object, current call stack, live closures, pending timers and event listeners) and marks everything reachable; the rest is freed. So memory is released when an object becomes unreachable, not when you stop using it. A leak is therefore any unintended reference that keeps garbage reachable: a module-level Map or array that only grows (a cache with no limit), event listeners or intervals that are never removed (the registry holds the handler and its closure), closures that capture a big object, or DOM nodes still referenced after being removed. Fix them by bounding caches (LRU or TTL), using WeakMap/WeakRef for object-keyed metadata, pairing every `addEventListener`/`setInterval` with teardown (AbortController signal, `clearInterval`, effect cleanup), and not capturing more than you need. To find a leak, take heap snapshots before and after repeating an action and compare retained objects, or watch heap size over time in Node (`process.memoryUsage()`).',
    better: 'A sawtooth heap graph is normal; a staircase that never drops after a GC is a leak. In Node run with `--inspect` and use Chrome DevTools "Memory" > "Comparison" between two snapshots; look at **retainers** to see which reference holds an object alive.',
  },
];
