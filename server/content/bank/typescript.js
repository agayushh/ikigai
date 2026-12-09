// More typescript questions. Same shape as the core files; see server/content/README.md.
export default [
  // ───────────────────────── MCQ ─────────────────────────
  {
    id: 'ts-in-narrowing',
    topic: 'typescript', type: 'mcq', difficulty: 1,
    title: 'Narrowing a union with in',
    prompt: '```\ntype Fish = { swim(): void };\ntype Bird = { fly(): void };\n\nfunction move(pet: Fish | Bird) {\n  if ("swim" in pet) {\n    pet; // ← type here?\n  } else {\n    pet; // ← type here?\n  }\n}\n```\nWhat are the types of `pet` in the two branches?',
    choices: [
      '`Fish` in the `if`, `Bird` in the `else`',
      '`Fish | Bird` in both, `in` does not narrow',
      '`Fish` in the `if`, `never` in the `else`',
      '`Bird` in the `if`, `Fish` in the `else`',
    ],
    answer: 0,
    explanation: 'The `in` operator is a narrowing check: if `"swim" in pet` is true, only union members that can have a `swim` property remain (`Fish`); in the else branch they are removed, leaving `Bird`. Narrowing works by control flow, not by annotation.',
    better: 'When variants share a field name this gets ambiguous, so give every variant a literal **discriminant** (`kind: "fish"`) and switch on it. Code-reading tip: when you see an `if` containing `typeof`, `in`, `instanceof`, `===` or a call to an `x is T` function, ask "what did the compiler remove from the union here?"',
  },
  {
    id: 'ts-no-unchecked-indexed',
    topic: 'typescript', type: 'mcq', difficulty: 1,
    title: 'Array access with noUncheckedIndexedAccess',
    prompt: '```\n// tsconfig: "strict": true, "noUncheckedIndexedAccess": true\nconst names: string[] = ["ada"];\nconst first = names[0];\nconst len = first.length;\n```\nWhat does the compiler say?',
    choices: [
      'Nothing: `first` is `string`',
      'Error: `names[0]` is not allowed on a `string[]`',
      'Error: `first` is possibly `undefined`',
      'Nothing: `first` is `string | null`',
    ],
    answer: 2,
    explanation: 'Without the flag, `names[0]` is typed `string` even when the array is empty, which is a lie. With `noUncheckedIndexedAccess`, every index access (arrays and `Record<string, T>`) gets `| undefined`, so you must handle the missing case.',
    better: 'Turn it on for new projects; it is not part of `strict`. Handle it with `const first = names[0]; if (first === undefined) return;`, or `names.at(0) ?? fallback`. Iterating with `for...of` or `.map` avoids the check entirely because no index is involved. In a diff, a sudden wave of `!` after `[i]` means someone fought the flag instead of fixing the logic.',
  },
  {
    id: 'ts-awaited-returntype',
    topic: 'typescript', type: 'mcq', difficulty: 2,
    title: 'Type of an async function result',
    prompt: '```\nasync function loadUser(id: string) {\n  return { id, name: "Ada", admin: false };\n}\n\ntype A = ReturnType<typeof loadUser>;\ntype B = Awaited<ReturnType<typeof loadUser>>;\n```\nWhich pair is correct?',
    choices: [
      'Both are the plain object type',
      '`A` is the object, `B` is a `Promise`',
      '`A` is `Promise<unknown>`, `B` is `unknown`',
      '`A` is a `Promise` of the object, `B` is the object',
    ],
    answer: 3,
    explanation: 'An `async` function always returns a `Promise`, so `ReturnType` gives `Promise<{...}>`. `Awaited<T>` unwraps promises (recursively, like `await` does) and gives the plain object type.',
    better: 'Derive types from the function instead of hand-writing a duplicate interface: `type User = Awaited<ReturnType<typeof loadUser>>`. The type can never drift from the implementation. For parameters use `Parameters<typeof fn>[0]`. Reading tip: `typeof x` in a type position means "the type of the value x".',
  },
  {
    id: 'ts-omit-union',
    topic: 'typescript', type: 'mcq', difficulty: 3,
    title: 'Omit on a union',
    prompt: '```\ntype A = { kind: "a"; x: number; shared: string };\ntype B = { kind: "b"; y: number; shared: string };\n\ntype NoShared = Omit<A | B, "shared">;\n```\nWhat is `NoShared`?',
    choices: [
      '`{ kind: "a"; x: number } | { kind: "b"; y: number }`',
      '`{ kind: "a" | "b" }`',
      '`{ kind: "a"; x: number; y: number }`',
      '`never`',
    ],
    answer: 1,
    explanation: '`Omit<T, K>` is `Pick<T, Exclude<keyof T, K>>` and is **not distributive**. `keyof (A | B)` only contains keys common to both members (`kind`, `shared`), so after removing `shared` you get one object with `kind: "a" | "b"`: the discriminated union is flattened and `x`/`y` are gone.',
    better: 'Write a distributive version: `type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;`. The `T extends unknown` forces TypeScript to apply `Omit` to each union member separately. Verify by hovering over the resulting type; if a union you expected has collapsed, a non-distributive helper is the usual culprit.',
  },
  {
    id: 'ts-excess-property',
    topic: 'typescript', type: 'mcq', difficulty: 1,
    title: 'Which line is an error?',
    prompt: '```\ntype Point = { x: number; y: number };\n\nconst a: Point = { x: 1, y: 2, z: 3 };   // line 1\n\nconst raw = { x: 1, y: 2, z: 3 };\nconst b: Point = raw;                      // line 2\n```\nWhich lines produce a compile error?',
    choices: [
      'Only line 2',
      'Both lines',
      'Only line 1',
      'Neither line',
    ],
    answer: 2,
    explanation: 'Types are **structural**: anything with at least `x` and `y` is a `Point`, so `raw` is fine (line 2). Fresh object **literals** assigned directly get an extra check, **excess property checking**, because an unknown key there is almost certainly a typo (line 1).',
    better: 'Do not rely on excess property checks as a safety net: they vanish as soon as the value goes through a variable, a spread, or a function return. If you need exact keys, validate at runtime (Zod `.strict()`) or build the object from a known set of keys. Reading tip: "extra properties are allowed unless it is a fresh literal" explains most surprising non-errors.',
  },
  {
    id: 'ts-keyof-typeof',
    topic: 'typescript', type: 'mcq', difficulty: 2,
    title: 'Deriving a key union from a value',
    prompt: '```\nconst PRICES = { basic: 5, pro: 20, team: 99 };\n\ntype Plan = ???;\n```\nWhich definition makes `Plan` equal to `"basic" | "pro" | "team"`?',
    choices: [
      '`keyof typeof PRICES`',
      '`keyof PRICES`',
      '`typeof PRICES[number]`',
      '`typeof keyof PRICES`',
    ],
    answer: 0,
    explanation: '`PRICES` is a **value**, and `keyof` works on **types**, so first take its type with `typeof PRICES` and then its keys: `keyof typeof PRICES`. `keyof PRICES` is an error because `PRICES` is not a type.',
    better: 'This keeps one source of truth: add a plan to the object and the union updates. The mirror pattern for arrays is `const ROLES = ["a", "b"] as const; type Role = (typeof ROLES)[number];`. Then `Record<Plan, string>` forces you to supply a value for every plan.',
  },
  {
    id: 'ts-distributive-conditional',
    topic: 'typescript', type: 'mcq', difficulty: 3,
    title: 'Distributive conditional types',
    prompt: '```\ntype ToArray<T> = T extends unknown ? T[] : never;\ntype ToArrayBoxed<T> = [T] extends [unknown] ? T[] : never;\n\ntype X = ToArray<string | number>;\ntype Y = ToArrayBoxed<string | number>;\n```\nWhat are `X` and `Y`?',
    choices: [
      '`X` is `(string | number)[]`, `Y` is `string[] | number[]`',
      'Both are `(string | number)[]`',
      'Both are `string[] | number[]`',
      '`X` is `string[] | number[]`, `Y` is `(string | number)[]`',
    ],
    answer: 3,
    explanation: 'When the checked type is a **naked type parameter** (`T extends ...`), the conditional distributes over a union: `string` and `number` are handled separately and the results are unioned. Wrapping in a tuple (`[T] extends [...]`) turns distribution off, so the union is treated as one type.',
    better: 'Rule: naked `T` on the left means distribute; `[T]` means do not. Use `[T] extends [never]` to test for `never` reliably, because a distributive conditional over `never` yields `never` (an empty union). When a custom utility returns a surprising union, check whether distribution is the cause.',
  },
  {
    id: 'ts-infer-tuple',
    topic: 'typescript', type: 'mcq', difficulty: 2,
    title: 'infer in a conditional type',
    prompt: '```\ntype First<T> = T extends [infer H, ...unknown[]] ? H : never;\n\ntype A = First<[string, number]>;\ntype B = First<[]>;\n```\nWhat are `A` and `B`?',
    choices: [
      '`string` and `undefined`',
      '`string` and `never`',
      '`string | number` and `never`',
      '`[string]` and `[]`',
    ],
    answer: 1,
    explanation: '`infer H` declares a type variable the compiler fills in when the pattern matches. `[string, number]` matches `[H, ...rest]` with `H = string`. `[]` has no first element, so the pattern does not match and the false branch gives `never`.',
    better: 'Read `infer` as "capture this part of the matched type". Built-ins use it: `ReturnType<T> = T extends (...args: any) => infer R ? R : any`. In a code review, a conditional type with `infer` is just pattern matching: pattern on the right of `extends`, captured variable in the true branch, fallback after the colon.',
  },
  {
    id: 'ts-template-literal-count',
    topic: 'typescript', type: 'mcq', difficulty: 2,
    title: 'Template literal types',
    prompt: '```\ntype Event = `${"click" | "hover"}:${"on" | "off"}`;\n```\nHow many distinct string types are in `Event`?',
    choices: ['2', '4', '5', 'Unlimited, it is just `string`'],
    answer: 1,
    explanation: 'Template literal types distribute over unions in each slot, producing the cross product: 2 x 2 = 4 (`"click:on"`, `"click:off"`, `"hover:on"`, `"hover:off"`). They stay precise literals, not `string`.',
    better: 'Great for typed event names (`on${Capitalize<Name>}`), CSS units (`${number}px`), and route params. Careful: unions multiply, so three slots of 10 members each is 1000 types and slows the compiler. For open-ended pieces use `${string}` and let a runtime check handle the rest.',
  },
  {
    id: 'ts-erasable-syntax',
    topic: 'typescript', type: 'mcq', difficulty: 2,
    title: 'Running .ts directly in Node',
    prompt: 'You run `node app.ts` (Node strips types, with `erasableSyntaxOnly` in tsconfig). Which of these fails?',
    choices: [
      '`enum Role { Admin, User }`',
      '`type Role = "admin" | "user"`',
      '`const r = "admin" as const`',
      '`function f<T>(x: T): T { return x }`',
    ],
    answer: 0,
    explanation: 'Type stripping just deletes type annotations, leaving the same JavaScript. `enum` (also `namespace` with values, parameter properties like `constructor(private x: number)`, and legacy decorators) needs **code generation**, so it is not erasable and Node rejects it.',
    better: 'Replace enums with a const object plus a derived union: `const Role = { Admin: "admin", User: "user" } as const; type Role = (typeof Role)[keyof typeof Role];`. You get runtime values, a union type, no codegen, no reverse-mapping surprises, and no bundler quirks (`isolatedModules` and `const enum` problems disappear too). Turn on `erasableSyntaxOnly` so the editor flags non-erasable syntax before runtime does.',
  },
  {
    id: 'ts-import-type',
    topic: 'typescript', type: 'mcq', difficulty: 2,
    title: 'Why import type?',
    prompt: '```\nimport { User, createUser } from "./user";   // User is only a type\n```\nWith `verbatimModuleSyntax` enabled, why should this be written `import { type User, createUser }`?',
    choices: [
      'It makes the import faster at runtime',
      'Type imports are required for interfaces to be exported',
      'The compiler can drop `User` and never mistake it for a value',
      'It prevents circular imports from ever occurring',
    ],
    answer: 2,
    explanation: 'Types do not exist at runtime. `type` modifiers make the erasure explicit: the compiler (or Node\'s type stripper, which cannot see other files) can delete the specifier without guessing. Without it, an unmarked import of a type-only name can crash at runtime with "does not provide an export named User" when types are only stripped, not resolved.',
    better: 'Enable `verbatimModuleSyntax` and let the editor auto-fix with `import type`. Bundlers and single-file transpilers (esbuild, SWC, Node strip mode) compile each file alone, so they need this hint. It also avoids accidentally keeping a heavy module in the bundle just for a type.',
  },
  {
    id: 'ts-callback-variance',
    topic: 'typescript', type: 'mcq', difficulty: 3,
    title: 'Which assignment is unsafe?',
    prompt: '```\ninterface Animal { name: string }\ninterface Dog extends Animal { bark(): void }\n\nlet a: (x: Animal) => void = (d: Dog) => d.bark();   // line 1\nlet b: (x: Dog) => void = (a: Animal) => {};          // line 2\n```\nUnder `strict`, which line errors, and why?',
    choices: [
      'Line 2: a function taking `Animal` cannot stand in for one taking `Dog`',
      'Both: parameter types must match exactly',
      'Neither: `Dog` is a subtype of `Animal`, so both are fine',
      'Line 1: callers may pass any `Animal`, but the function needs a `Dog`',
    ],
    answer: 3,
    explanation: 'Function parameters are **contravariant** under `strictFunctionTypes`. A `(x: Animal) => void` promises to accept any `Animal`; the implementation `(d: Dog) => d.bark()` would crash on a plain `Animal`, so line 1 errors. Line 2 is safe: a function that handles any `Animal` can certainly handle a `Dog`.',
    better: 'Mnemonic: return types are covariant (can be more specific), parameter types are contravariant (can be more general). Method shorthand (`{ set(a: Animal): void }`) is exempt and stays bivariant, which is why unsound callbacks sneak through in method-style interfaces. Prefer property syntax (`set: (a: Animal) => void`) when you want the strict check.',
  },
  {
    id: 'ts-module-resolution',
    topic: 'typescript', type: 'mcq', difficulty: 2,
    title: 'tsconfig for a Node ESM service',
    prompt: 'A backend service runs on Node as native ES modules (`"type": "module"`), compiled with `tsc`. Which `module` / `moduleResolution` pair should it use?',
    choices: [
      '`"module": "commonjs"` with `"moduleResolution": "node10"`',
      '`"module": "nodenext"` (which implies `"moduleResolution": "nodenext"`)',
      '`"module": "esnext"` with `"moduleResolution": "classic"`',
      '`"module": "amd"` with `"moduleResolution": "bundler"`',
    ],
    answer: 1,
    explanation: '`nodenext` makes TypeScript mimic Node\'s real resolver: package `exports`, the `"type"` field deciding ESM vs CJS per file, and mandatory file extensions on relative imports (write `./util.js` even though the source is `util.ts`). The checker then agrees with what Node will actually do.',
    better: 'Rule of thumb: code that Node runs directly (servers, CLIs, libraries) uses `nodenext`; code processed by a bundler (Vite, Next, esbuild) uses `"module": "esnext"` plus `"moduleResolution": "bundler"`. Picking `bundler` for a Node app lets extensionless imports type-check and then crash at startup with ERR_MODULE_NOT_FOUND.',
  },
  {
    id: 'ts-declaration-merging',
    topic: 'typescript', type: 'mcq', difficulty: 3,
    title: 'Declaration merging',
    prompt: '```\ninterface Config { port: number }\ninterface Config { host: string }\n\ntype Opts = { port: number };\ntype Opts = { host: string };\n```\nWhat happens?',
    choices: [
      'Both pairs merge into one object type',
      'The second declaration silently overrides the first in both cases',
      'The `interface` pair merges; the `type` pair is a duplicate identifier error',
      'Both pairs are duplicate identifier errors',
    ],
    answer: 2,
    explanation: 'Interfaces with the same name in the same scope are **merged** (open-ended). Type aliases are closed: redeclaring one is an error. Merging is how libraries let you augment them, e.g. adding `user` to Express\'s `Request` via `declare global { namespace Express { interface Request { user?: User } } }`.',
    better: 'Default to `type` for unions and compositions, and `interface` for object shapes that others may extend. Merging is a feature for module augmentation, and a footgun when two files accidentally declare the same interface name globally. In a diff, a new `interface Foo` that silently joins an existing `Foo` is easy to miss: search for the name.',
  },
  {
    id: 'ts-noinfer',
    topic: 'typescript', type: 'mcq', difficulty: 3,
    title: 'What does NoInfer fix?',
    prompt: '```\nfunction pick<T extends string>(options: T[], fallback: T): T { /* ... */ }\n\npick(["red", "green"], "blue");\n```\nWithout `NoInfer`, this compiles with `T = "red" | "green" | "blue"`. What does `fallback: NoInfer<T>` change?',
    choices: [
      '`T` is inferred only from `options`, so `"blue"` becomes an error',
      '`T` is inferred from `fallback` only, so `options` is checked against it',
      '`T` is widened to `string`, so any value is accepted',
      'The generic is removed and `fallback` becomes `unknown`',
    ],
    answer: 0,
    explanation: 'TypeScript infers a type parameter from **every** place it appears, then widens candidates into a union. `NoInfer<T>` (TS 5.4+) blocks inference at that position: `T` comes only from `options`, and `fallback` must then be assignable to it. A typo in the default is now caught.',
    better: 'Use it for "default value", "initial state", or "current selection" parameters that should be checked against another argument, not help define the type. Before 5.4 the workaround was `fallback: T & {}` or a second type parameter. Reading tip: if a generic function accepts values that clearly do not belong, look for a parameter that is feeding inference.',
  },

  // ───────────────────────── DIFF ─────────────────────────
  {
    id: 'ts-diff-cast-instead-of-parse',
    topic: 'typescript', type: 'diff', difficulty: 2,
    title: 'PR: "remove validation boilerplate"',
    prompt: 'This PR touches an HTTP handler. What type hole does it open?',
    diff: `--- a/src/routes/users.ts
+++ b/src/routes/users.ts
@@ -1,14 +1,10 @@
-import { z } from "zod";
-
-const CreateUser = z.object({
-  email: z.string().email(),
-  age: z.number().int().min(0),
-});
+type CreateUser = { email: string; age: number };

 export async function createUser(req: Request) {
-  const input = CreateUser.parse(await req.json());
+  const input = (await req.json()) as CreateUser;
   return db.users.insert(input);
 }`,
    choices: [
      'Nothing, the type is the same so it is equally safe',
      '`req.json()` can no longer be awaited',
      'The `CreateUser` type becomes `any`',
      'Untrusted JSON is declared valid; nothing checks it at runtime',
    ],
    answer: 3,
    explanation: '`as` is a compile-time claim, not a conversion or a check. `req.json()` returns `any`/`unknown` data from the network; after the change a body like `{"email": 5, "age": "x", "admin": true}` flows straight into `db.users.insert`. Zod\'s `parse` validated at runtime and produced the static type from the same schema.',
    better: 'Keep the schema and derive the type: `type CreateUser = z.infer<typeof CreateUser>`. Diff-scanning tip: any `as SomeType` applied to data from `req`, `fetch`, `JSON.parse`, `localStorage` or `process.env` is a red flag; every deleted validation import in a PR deserves a look at what replaced it.',
  },
  {
    id: 'ts-diff-default-break',
    topic: 'typescript', type: 'diff', difficulty: 2,
    title: 'PR: "silence the never error"',
    prompt: 'A new variant `"refund"` was added to `Event` in another PR. What does the change below do to that safety net?',
    diff: `--- a/src/billing/handle.ts
+++ b/src/billing/handle.ts
@@ -1,16 +1,14 @@
 type Event =
   | { type: "charge"; cents: number }
   | { type: "cancel"; reason: string }
   | { type: "refund"; cents: number };

 export function handle(e: Event) {
   switch (e.type) {
     case "charge":
       return charge(e.cents);
     case "cancel":
       return cancel(e.reason);
-    default: {
-      const _exhaustive: never = e;
-      throw new Error("unhandled " + JSON.stringify(_exhaustive));
-    }
+    default:
+      return;
   }
 }`,
    choices: [
      'It is a harmless cleanup: both versions behave the same',
      'It removes the compile error, so refunds are silently ignored',
      'It makes the `switch` run slower because of the fallthrough',
      'It changes `Event` into a non-discriminated union',
    ],
    answer: 1,
    explanation: 'The `never` assignment was the exhaustiveness check: it errored exactly because `"refund"` was unhandled. Replacing it with `return;` makes the error go away by hiding it, so refunds now fall into `default` and nothing happens at runtime.',
    better: 'The right fix for that compile error is to add `case "refund":`. Keep the `assertNever(e)` default so the next variant also fails at compile time (and throws at runtime if a bad value slips in). Diff-scanning tip: when a PR "fixes" a type error by deleting the line that raised it, ask what that line was protecting.',
  },
  {
    id: 'ts-diff-tsconfig-flags',
    topic: 'typescript', type: 'diff', difficulty: 3,
    title: 'PR: "unblock the migration" (tsconfig)',
    prompt: 'This change makes `tsc` pass on the migration branch. Which classes of bug can now reach production unnoticed?',
    diff: `--- a/tsconfig.json
+++ b/tsconfig.json
@@ -2,9 +2,8 @@
   "compilerOptions": {
     "target": "es2022",
     "module": "nodenext",
-    "strict": true,
-    "noUncheckedIndexedAccess": true,
-    "exactOptionalPropertyTypes": true,
+    "strict": false,
+    "skipLibCheck": true,
     "outDir": "dist"
   }
 }`,
    choices: [
      'Null/undefined dereferences and unsound implicit `any`',
      'None: strict flags only affect editor warnings',
      'Only formatting and import-order problems',
      'Only bugs inside `node_modules` type declarations',
    ],
    answer: 0,
    explanation: '`strict: false` turns off `strictNullChecks` (so `null`/`undefined` are assignable to everything: the classic "cannot read properties of undefined"), `noImplicitAny`, `strictFunctionTypes` and more. Removing `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` loosens array indexing and optional property checks further. These are compile-time checks only, so nothing warns at runtime.',
    better: 'Migrations should tighten gradually, not flip everything off: keep `strict: true` and suppress individual errors with `// @ts-expect-error TODO` (it fails when the error disappears, unlike `@ts-ignore`), or enable flags per package with project references. Diff-scanning tip: tsconfig changes are tiny in line count but huge in blast radius; always read them first.',
  },
  {
    id: 'ts-diff-record-string',
    topic: 'typescript', type: 'diff', difficulty: 2,
    title: 'PR: "make handlers extensible"',
    prompt: 'What does this refactor cost the callers of `on`?',
    diff: `--- a/src/events.ts
+++ b/src/events.ts
@@ -1,9 +1,6 @@
-type Handlers = {
-  login: (userId: string) => void;
-  logout: () => void;
-};
+type Handlers = Record<string, (...args: any[]) => void>;

 export function on<K extends keyof Handlers>(name: K, fn: Handlers[K]) {
   registry.set(name, fn);
 }`,
    choices: [
      'Nothing: `Record` is the idiomatic way to write this',
      '`on` can no longer be called with a string',
      'Event names and payloads are no longer checked',
      'The handlers become read-only at runtime',
    ],
    answer: 2,
    explanation: '`keyof Record<string, ...>` is just `string`, so `on("logni", () => {})` compiles, and `(...args: any[])` accepts any callback signature. The per-event mapping (`login` takes a `userId`) was the whole value of the type.',
    better: '"Extensible" should mean the **map** is extensible, not the checks. Keep an interface that others can augment (declaration merging) or make the emitter generic: `createEmitter<Events extends Record<string, unknown[]>>()`. Use `Record<K, V>` with a **literal union** `K`, never with plain `string`, when you want exhaustiveness.',
  },
  {
    id: 'ts-diff-overloads-to-union',
    topic: 'typescript', type: 'diff', difficulty: 3,
    title: 'PR: "simplify the parse helpers"',
    prompt: 'Call sites like `const n = parse("42", "int");` then do `n + 1`. What breaks for them after this diff?',
    diff: `--- a/src/parse.ts
+++ b/src/parse.ts
@@ -1,9 +1,5 @@
-export function parse(input: string, as: "int"): number;
-export function parse(input: string, as: "bool"): boolean;
-export function parse(input: string, as: "int" | "bool") {
+export function parse(input: string, as: "int" | "bool"): number | boolean {
   if (as === "int") return Number.parseInt(input, 10);
   return input === "true";
 }`,
    choices: [
      'Nothing: a union return type is more accurate',
      '`parse` can no longer be called with the string "bool"',
      'The runtime behaviour of `parse` changes for "int"',
      'The result is now `number | boolean`, so arithmetic fails to compile',
    ],
    answer: 3,
    explanation: 'Overloads tied each argument literal to a precise return type. A single union signature loses the link between the two, so callers get `number | boolean` and must narrow it before use (or add casts). Runtime behaviour is identical: only the types changed.',
    better: 'If the return type depends on the argument, either keep the overloads or use a generic map: `type Out = { int: number; bool: boolean }; function parse<K extends keyof Out>(input: string, as: K): Out[K]`. Overloads: only the declaration lines are the public API; the implementation signature is hidden from callers. In a diff, a deleted overload list means call-site types likely changed.',
  },
  {
    id: 'ts-diff-satisfies-to-annotation',
    topic: 'typescript', type: 'diff', difficulty: 3,
    title: 'PR: "type the routes table"',
    prompt: 'Elsewhere the code does `navigate(routes.settings.path)`. What does this change cost?',
    diff: `--- a/src/routes.ts
+++ b/src/routes.ts
@@ -1,8 +1,8 @@
 type Route = { path: string; auth: boolean };

-export const routes = {
+export const routes: Record<string, Route> = {
   home: { path: "/", auth: false },
   settings: { path: "/settings", auth: true },
-} satisfies Record<string, Route>;
+};`,
    choices: [
      'Nothing: the annotation checks the same constraints',
      'Typos like `routes.setings` compile and give `undefined` at runtime',
      'Every route\'s `auth` field must now be a literal `true`',
      'It stops the object from being iterated with `Object.entries`',
    ],
    answer: 1,
    explanation: 'An annotation **replaces** the inferred type, so `routes` is a string-keyed record: any key is "valid" and (without `noUncheckedIndexedAccess`) typed as a `Route`. `satisfies` checked conformance but kept the exact keys `home` and `settings`.',
    better: 'Use `satisfies` for tables you read by key (routes, config, theme, feature flags), and an annotation when you deliberately want the wider type (e.g. a function parameter). Add `as const` if you need literal paths too: `{...} as const satisfies Record<string, Route>`. Scanning tip: `: Record<string, X>` on a constant is almost always a smell.',
  },

  // ───────────────────────── OUTPUT ─────────────────────────
  {
    id: 'ts-out-erased-types',
    topic: 'typescript', type: 'output', difficulty: 1,
    title: 'Types do not exist at runtime',
    prompt: 'This file is run by Node with type stripping (`node file.ts`). What is printed? (space-separated)',
    lang: 'ts',
    code: `function kind(x: number): string {
  return typeof x;
}

console.log(kind(5), kind("5" as any));`,
    answer: 'number string',
    explanation: 'Annotations are deleted before execution, so `kind` is a plain `typeof` check. `"5" as any` only silences the compiler; at runtime the value is still the string `"5"`.',
    better: 'A parameter type like `x: number` constrains only code the compiler can see. Data from JSON, forms, `localStorage`, or other services bypasses it. For trust boundaries, validate with Zod/Valibot rather than trusting the annotation.',
  },
  {
    id: 'ts-out-as-no-conversion',
    topic: 'typescript', type: 'output', difficulty: 1,
    title: 'as is not a conversion',
    prompt: 'What does this print?',
    lang: 'ts',
    code: `const input: unknown = "41";
const n = input as number;

console.log(n + 1);
console.log(typeof n);`,
    answer: '411 string',
    accept: ['411\nstring', '411, string'],
    explanation: '`as number` is erased at compile time: it never calls `Number(...)`. The value is still the string `"41"`, so `+` concatenates and gives `"411"`, and `typeof` reports `"string"`.',
    better: 'If you need a number, convert and check it: `const n = Number(input); if (Number.isNaN(n)) throw ...`. Reading tip: a cast on `unknown` (`x as T`) is a sign the author skipped narrowing; ask what happens when the data is not a `T`.',
  },
  {
    id: 'ts-out-lying-type-guard',
    topic: 'typescript', type: 'output', difficulty: 2,
    title: 'A type guard that lies',
    prompt: 'What is printed? (Assume this compiles without errors.)',
    lang: 'ts',
    code: `function isString(x: unknown): x is string {
  return true;
}

const value: unknown = 123;
if (isString(value)) {
  console.log(value.length);
  console.log(typeof value);
}`,
    answer: 'undefined number',
    accept: ['undefined\nnumber', 'undefined, number'],
    explanation: 'The `x is string` predicate is trusted blindly: the compiler narrows `value` to `string` inside the `if`, so `.length` type-checks. But the function body returns `true` for anything, so at runtime `123.length` is `undefined` and `typeof` is `"number"`.',
    better: 'A type predicate is an **unchecked assertion** you write: nothing verifies that the body matches the claim. Keep guards tiny and test them (this is what Zod\'s `.safeParse` and `isUser`-style helpers exist for). In review, read the guard body whenever you see `x is T`.',
  },
  {
    id: 'ts-out-index-undefined',
    topic: 'typescript', type: 'output', difficulty: 2,
    title: 'Out-of-range index at runtime',
    prompt: 'The compiler is happy with this (no `noUncheckedIndexedAccess`). What is printed? (space-separated)',
    lang: 'ts',
    code: `const prices: number[] = [10, 20, 30];
const p = prices[5];

console.log(typeof p, p?.toFixed(2) ?? "missing");`,
    answer: 'undefined missing',
    explanation: 'Index access on `number[]` is typed `number` even when out of range, but at runtime it is `undefined`. Optional chaining short-circuits to `undefined` and `??` supplies `"missing"`.',
    better: 'Enable `noUncheckedIndexedAccess` so `prices[5]` is `number | undefined` and the compiler forces the check you just wrote by hand. Use `.at()`, `.find()` or destructuring with defaults when a missing element is a normal case.',
  },

  // ───────────────────────── CODE ─────────────────────────
  {
    id: 'ts-assert-never',
    topic: 'typescript', type: 'code', difficulty: 1, lang: 'ts',
    title: 'Write assertNever',
    prompt: 'Implement `assertNever(x: never): never` for exhaustive `switch` defaults. It must **throw** an `Error` whose message is `Unhandled: ` followed by `JSON.stringify(x)`.',
    starter: `function assertNever(x: never): never {
  // your code
}`,
    tests: [
      { label: 'message for an object', expr: `(() => { try { assertNever({ kind: 'x' }); } catch (e) { return e.message; } })()`, expected: 'Unhandled: {"kind":"x"}' },
      { label: 'message for a string', expr: `(() => { try { assertNever('boom'); } catch (e) { return e.message; } })()`, expected: 'Unhandled: "boom"' },
      { label: 'throws an Error instance', expr: `(() => { try { assertNever(1); } catch (e) { return e instanceof Error; } return 'no throw'; })()`, expected: true },
    ],
    solution: `function assertNever(x: never): never {
  throw new Error('Unhandled: ' + JSON.stringify(x));
}`,
    explanation: 'In a `default:` branch the argument has type `never` only if every case was handled, so passing it to a `never` parameter compiles. If a variant is added later, the call becomes a compile error; if bad data sneaks in at runtime, it throws instead of continuing silently.',
    better: 'Use it as `default: return assertNever(e);` in every switch over a discriminated union. Return type `never` also tells the compiler the code after the call is unreachable, so you do not need a fake return value.',
  },
  {
    id: 'ts-is-defined-filter',
    topic: 'typescript', type: 'code', difficulty: 1, lang: 'ts',
    title: 'isDefined for filter',
    prompt: 'Implement `isDefined<T>(x: T | null | undefined): x is T` so that `items.filter(isDefined)` removes only `null` and `undefined` and gives a `T[]` type. Falsy values like `0`, `""` and `false` must be kept.',
    starter: `function isDefined<T>(x: T | null | undefined): x is T {
  // your code
}`,
    tests: [
      { label: 'removes null and undefined', expr: `[1, null, 2, undefined, 3].filter(isDefined)`, expected: [1, 2, 3] },
      { label: 'keeps falsy values', expr: `[0, '', false, null, NaN].filter(isDefined)`, expected: [0, '', false, NaN] },
      { label: 'empty array', expr: `[].filter(isDefined)`, expected: [] },
      { label: 'single checks', expr: `[isDefined(null), isDefined(undefined), isDefined(0)]`, expected: [false, false, true] },
    ],
    solution: `function isDefined<T>(x: T | null | undefined): x is T {
  return x !== null && x !== undefined;
}`,
    explanation: '`.filter(Boolean)` still returns `(T | null | undefined)[]` in the type system (and drops `0` and `""`), whereas a type predicate lets `filter` pick its overload that narrows the element type. `x != null` is the idiomatic shorthand for both checks.',
    better: 'TS 5.5 infers type predicates for simple arrow functions like `x => x !== undefined`, but an explicit shared `isDefined` is clearer and works with `null` too. Never use `.filter(Boolean)` when `0`, `""` or `false` are valid data.',
  },
  {
    id: 'ts-typed-emitter',
    topic: 'typescript', type: 'code', difficulty: 2, lang: 'ts',
    title: 'A typed event emitter',
    prompt: 'Implement `createEmitter<Events extends Record<string, unknown>>()` returning `{ on, emit }`. `on(name, fn)` registers a listener and returns an **unsubscribe function**; `emit(name, payload)` calls listeners for that name in registration order and returns how many were called.',
    starter: `function createEmitter<Events extends Record<string, unknown>>() {
  const listeners = new Map<keyof Events, Array<(p: any) => void>>();

  function on<K extends keyof Events>(name: K, fn: (payload: Events[K]) => void): () => void {
    // your code
  }

  function emit<K extends keyof Events>(name: K, payload: Events[K]): number {
    // your code
  }

  return { on, emit };
}`,
    tests: [
      { label: 'listeners receive payload in order', expr: `(() => { const e = createEmitter(); const seen = []; e.on('a', p => seen.push('1:' + p)); e.on('a', p => seen.push('2:' + p)); e.emit('a', 'x'); return seen; })()`, expected: ['1:x', '2:x'] },
      { label: 'emit returns the number of listeners', expr: `(() => { const e = createEmitter(); e.on('a', () => {}); e.on('a', () => {}); return [e.emit('a', 1), e.emit('b', 1)]; })()`, expected: [2, 0] },
      { label: 'unsubscribe stops delivery', expr: `(() => { const e = createEmitter(); let n = 0; const off = e.on('a', () => { n++; }); e.emit('a', 0); off(); e.emit('a', 0); return n; })()`, expected: 1 },
      { label: 'unsubscribing one leaves the others', expr: `(() => { const e = createEmitter(); let n = 0; const off = e.on('a', () => { n += 1; }); e.on('a', () => { n += 10; }); off(); e.emit('a', 0); return n; })()`, expected: 10 },
    ],
    solution: `function createEmitter<Events extends Record<string, unknown>>() {
  const listeners = new Map<keyof Events, Array<(p: any) => void>>();

  function on<K extends keyof Events>(name: K, fn: (payload: Events[K]) => void): () => void {
    const list = listeners.get(name) ?? [];
    listeners.set(name, [...list, fn]);
    return () => {
      listeners.set(name, (listeners.get(name) ?? []).filter((f) => f !== fn));
    };
  }

  function emit<K extends keyof Events>(name: K, payload: Events[K]): number {
    const list = listeners.get(name) ?? [];
    for (const fn of list) fn(payload);
    return list.length;
  }

  return { on, emit };
}`,
    explanation: '`K extends keyof Events` ties the event name to its payload: `emit("login", ...)` must receive `Events["login"]`. Copying the array when adding or removing means an `emit` in progress is not corrupted by a listener unsubscribing itself.',
    better: 'Usage: `const bus = createEmitter<{ login: { id: string }; logout: void }>();` and a typo like `bus.emit("logni", ...)` fails to compile. The one `any` is contained inside the implementation; the public signature stays fully typed. Returning the unsubscribe function (as React effects do) avoids needing a separate `off(name, fn)` with a matching reference.',
  },
  {
    id: 'ts-result-map-unwrap',
    topic: 'typescript', type: 'code', difficulty: 2, lang: 'ts',
    title: 'A Result type with map and unwrap',
    prompt: 'Given `type Result<T, E> = { ok: true; value: T } | { ok: false; error: E }`, implement `ok(value)`, `err(error)`, `map(result, fn)` (applies `fn` to the value only when `ok`; errors pass through unchanged) and `unwrap(result)` (returns the value, or **throws** the stored error).',
    starter: `type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

function ok<T>(value: T): Result<T, never> {
  // your code
}

function err<E>(error: E): Result<never, E> {
  // your code
}

function map<T, U, E>(r: Result<T, E>, fn: (v: T) => U): Result<U, E> {
  // your code
}

function unwrap<T, E>(r: Result<T, E>): T {
  // your code
}`,
    tests: [
      { label: 'ok shape', expr: `ok(5)`, expected: { ok: true, value: 5 } },
      { label: 'map on ok', expr: `map(ok(2), n => n * 10)`, expected: { ok: true, value: 20 } },
      { label: 'map skips err and does not call fn', expr: `(() => { let called = false; const r = map(err('bad'), () => { called = true; }); return [r, called]; })()`, expected: [{ ok: false, error: 'bad' }, false] },
      { label: 'unwrap returns value', expr: `unwrap(map(ok('hi'), s => s + '!'))`, expected: 'hi!' },
      { label: 'unwrap throws the stored error', expr: `(() => { try { unwrap(err('nope')); } catch (e) { return e; } return 'no throw'; })()`, expected: 'nope' },
    ],
    solution: `type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

function map<T, U, E>(r: Result<T, E>, fn: (v: T) => U): Result<U, E> {
  return r.ok ? ok(fn(r.value)) : r;
}

function unwrap<T, E>(r: Result<T, E>): T {
  if (r.ok) return r.value;
  throw r.error;
}`,
    explanation: 'The boolean \`ok\` is a discriminant, so after \`if (r.ok)\` the compiler knows \`value\` exists, and in the other branch that \`error\` exists. \`Result<T, never>\` and \`Result<never, E>\` are assignable to any wider \`Result\` because \`never\` is the empty type.',
    better: 'Returning `Result` makes failure part of the **signature**, unlike `throw`, which is invisible in types. Use it for expected failures (parsing, validation, "not found") and keep exceptions for bugs. Libraries: `neverthrow`, `effect`. Do not wrap everything in `Result`: if every caller just rethrows, it is noise.',
  },
  {
    id: 'ts-safe-json-parse',
    topic: 'typescript', type: 'code', difficulty: 2, lang: 'ts',
    title: 'Safe JSON parse returning a Result',
    prompt: 'Implement `safeJsonParse(text: string): ParseResult` which never throws. On success return `{ ok: true, value }` (value typed `unknown`); on invalid JSON return `{ ok: false, error }` where `error` is the string message of the thrown error.',
    starter: `type ParseResult = { ok: true; value: unknown } | { ok: false; error: string };

function safeJsonParse(text: string): ParseResult {
  // your code
}`,
    tests: [
      { label: 'valid object', expr: `safeJsonParse('{"a":1}')`, expected: { ok: true, value: { a: 1 } } },
      { label: 'valid null is still ok', expr: `safeJsonParse('null')`, expected: { ok: true, value: null } },
      { label: 'invalid JSON does not throw', expr: `safeJsonParse('{bad').ok`, expected: false },
      { label: 'error is a non-empty string', expr: `(() => { const r = safeJsonParse(''); return !r.ok && typeof r.error === 'string' && r.error.length > 0; })()`, expected: true },
    ],
    solution: `type ParseResult = { ok: true; value: unknown } | { ok: false; error: string };

function safeJsonParse(text: string): ParseResult {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}`,
    explanation: '`JSON.parse` returns `any`; declaring the result as `unknown` forces callers to narrow or validate before use. `catch (e)` is `unknown` under `strict`, so check `instanceof Error` instead of assuming `.message` exists. Note `null` is a valid parse result, which is why `ok` is the discriminant rather than checking `value`.',
    better: 'Next step: feed `value` into a schema, `const r = safeJsonParse(body); if (!r.ok) return 400; const user = User.safeParse(r.value);`. Parse errors and validation errors are then handled explicitly, and no `as` appears anywhere.',
  },
  {
    id: 'ts-parse-command-union',
    topic: 'typescript', type: 'code', difficulty: 3, lang: 'ts',
    title: 'Exhaustively parse a discriminated union',
    prompt: 'Implement `parseCommand(input: unknown): Command` for `type Command = { type: "add"; n: number } | { type: "reset" } | { type: "rename"; name: string }`. Return the command if it is valid for its `type`; otherwise **throw** `new Error("invalid command")`. Extra properties are allowed. `n` must be a finite number and `name` a non-empty string.',
    starter: `type Command =
  | { type: "add"; n: number }
  | { type: "reset" }
  | { type: "rename"; name: string };

function parseCommand(input: unknown): Command {
  // your code
}`,
    tests: [
      { label: 'add', expr: `parseCommand({ type: 'add', n: 3 })`, expected: { type: 'add', n: 3 } },
      { label: 'reset', expr: `parseCommand({ type: 'reset' })`, expected: { type: 'reset' } },
      { label: 'rename', expr: `parseCommand({ type: 'rename', name: 'x' })`, expected: { type: 'rename', name: 'x' } },
      { label: 'wrong payload type throws', expr: `(() => { try { parseCommand({ type: 'add', n: '3' }); } catch (e) { return e.message; } return 'no throw'; })()`, expected: 'invalid command' },
      { label: 'unknown type throws', expr: `(() => { try { parseCommand({ type: 'drop' }); } catch (e) { return e.message; } return 'no throw'; })()`, expected: 'invalid command' },
      { label: 'non-objects throw', expr: `[null, 42, 'add', undefined].map(v => { try { parseCommand(v); return 'no throw'; } catch (e) { return e.message; } })`, expected: ['invalid command', 'invalid command', 'invalid command', 'invalid command'] },
    ],
    solution: `type Command =
  | { type: "add"; n: number }
  | { type: "reset" }
  | { type: "rename"; name: string };

function parseCommand(input: unknown): Command {
  if (typeof input !== 'object' || input === null) throw new Error('invalid command');
  const o = input as Record<string, unknown>;
  switch (o.type) {
    case 'add':
      if (typeof o.n === 'number' && Number.isFinite(o.n)) return { type: 'add', n: o.n };
      break;
    case 'reset':
      return { type: 'reset' };
    case 'rename':
      if (typeof o.name === 'string' && o.name.length > 0) return { type: 'rename', name: o.name };
      break;
  }
  throw new Error('invalid command');
}`,
    explanation: 'Start from \`unknown\`, narrow the object, then switch on the discriminant and validate that variant\'s payload. Building a fresh object (instead of returning \`input\`) makes sure only known fields come out, and the return type is checked against \`Command\`.',
    better: 'This hand-written parser is the part Zod replaces: `z.discriminatedUnion("type", [...])` gives you the same switch, error messages and the `Command` type from one definition. Hand-roll only when you cannot afford a dependency. When you add a variant to `Command`, update the parser; a schema makes that automatic.',
  },
  {
    id: 'ts-retry-typed',
    topic: 'typescript', type: 'code', difficulty: 3, lang: 'ts',
    title: 'Typed retry helper',
    prompt: 'Implement `retry<T>(fn: () => Promise<T>, opts: { retries: number; shouldRetry?: (e: unknown) => boolean }): Promise<T>`. It calls `fn` once, and on failure retries up to `retries` more times, for a maximum of `retries + 1` calls. If `shouldRetry` is given and returns `false` for an error, stop immediately and rethrow that error. After the last failure, rethrow the last error. No delay needed.',
    starter: `async function retry<T>(
  fn: () => Promise<T>,
  opts: { retries: number; shouldRetry?: (e: unknown) => boolean },
): Promise<T> {
  // your code
}`,
    tests: [
      { label: 'returns first success without retrying', expr: `(async () => { let calls = 0; const v = await retry(async () => { calls++; return 'ok'; }, { retries: 3 }); return [v, calls]; })()`, expected: ['ok', 1] },
      { label: 'retries until success', expr: `(async () => { let calls = 0; const v = await retry(async () => { calls++; if (calls < 3) throw new Error('flaky'); return calls; }, { retries: 5 }); return [v, calls]; })()`, expected: [3, 3] },
      { label: 'gives up after retries + 1 calls and rethrows last error', expr: `(async () => { let calls = 0; try { await retry(async () => { calls++; throw new Error('fail ' + calls); }, { retries: 2 }); } catch (e) { return [e.message, calls]; } })()`, expected: ['fail 3', 3] },
      { label: 'shouldRetry false stops immediately', expr: `(async () => { let calls = 0; try { await retry(async () => { calls++; throw new Error('fatal'); }, { retries: 5, shouldRetry: () => false }); } catch (e) { return [e.message, calls]; } })()`, expected: ['fatal', 1] },
      { label: 'retries: 0 means one attempt', expr: `(async () => { let calls = 0; try { await retry(async () => { calls++; throw new Error('x'); }, { retries: 0 }); } catch (e) { return calls; } })()`, expected: 1 },
    ],
    solution: `async function retry<T>(
  fn: () => Promise<T>,
  opts: { retries: number; shouldRetry?: (e: unknown) => boolean },
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= opts.retries; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      if (opts.shouldRetry && !opts.shouldRetry(e)) throw e;
    }
  }
  throw lastError;
}`,
    explanation: 'The generic `T` flows from `fn` to the return type, so `await retry(() => fetchUser(), ...)` is typed `User`. Errors are `unknown` in `catch`, so `shouldRetry` takes `unknown` and callers narrow it themselves. `return await` inside `try` is needed so a rejection is caught here.',
    better: 'Production version: add exponential backoff with jitter, an `AbortSignal`, and retry only idempotent calls on retryable errors (429, 503, network resets). Typing `opts` as an object rather than positional booleans keeps call sites readable: `retry(fn, { retries: 3 })`.',
  },
  {
    id: 'ts-pick-omit',
    topic: 'typescript', type: 'code', difficulty: 2, lang: 'ts',
    title: 'Typed pick and omit',
    prompt: 'Implement `pick(obj, keys)` returning a new object with only the listed keys, and `omit(obj, keys)` returning a new object without them. Neither may mutate the input. `pick` ignores keys that are not present on `obj` (does not add `undefined` entries).',
    starter: `function pick<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Pick<T, K> {
  // your code
}

function omit<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Omit<T, K> {
  // your code
}`,
    tests: [
      { label: 'pick', expr: `pick({ a: 1, b: 2, c: 3 }, ['a', 'c'])`, expected: { a: 1, c: 3 } },
      { label: 'omit', expr: `omit({ a: 1, b: 2, c: 3 }, ['b'])`, expected: { a: 1, c: 3 } },
      { label: 'pick skips absent keys', expr: `pick({ a: 1 }, ['a', 'z'])`, expected: { a: 1 } },
      { label: 'input is not mutated', expr: `(() => { const o = { a: 1, b: 2 }; omit(o, ['a']); pick(o, ['a']); return o; })()`, expected: { a: 1, b: 2 } },
      { label: 'omit with no keys is a copy', expr: `(() => { const o = { a: 1 }; const r = omit(o, []); return [r, r !== o]; })()`, expected: [{ a: 1 }, true] },
    ],
    solution: `function pick<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Pick<T, K> {
  const out = {} as Pick<T, K>;
  for (const k of keys) {
    if (k in obj) out[k] = obj[k];
  }
  return out;
}

function omit<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Omit<T, K> {
  const out = { ...obj } as T;
  for (const k of keys) delete out[k];
  return out as Omit<T, K>;
}`,
    explanation: '`K extends keyof T` restricts keys to real properties and makes the return type exact (`Pick<T, K>`). Inside the implementation a cast on the empty object is the standard, contained exception: the compiler cannot prove a loop fills in every `K`.',
    better: 'For a one-off, destructuring is clearer and fully checked: `const { password, ...safe } = user;` is `omit` with no helper. Use these helpers when the key list is dynamic or shared. Remember `Omit<T, K>` accepts any string for `K` (it is not constrained to `keyof T`), so typos in raw `Omit<User, "pasword">` compile; a helper with `K extends keyof T` catches them.',
  },

  // ───────────────────────── EXPLAIN ─────────────────────────
  {
    id: 'ts-explain-unknown-any-never',
    topic: 'typescript', type: 'explain', difficulty: 2,
    title: 'unknown vs any vs never',
    prompt: 'Explain what `unknown`, `any` and `never` each mean, and give one practical use of each.',
    keyPoints: [
      '`any` disables type checking: assignable to and from everything, and it spreads silently through code that touches it',
      '`unknown` is the type-safe top type: anything can be assigned to it, but you must narrow it (typeof, instanceof, a guard, a schema) before using it',
      '`never` is the empty type (bottom): no value exists; used for functions that never return and for exhaustiveness checks',
      'Practical uses: `unknown` for JSON/catch variables/external input, `never` in `default:` of a switch via `assertNever`',
      '`any` is a last resort (e.g. a contained escape hatch inside a generic helper), preferably localised and commented',
    ],
    modelAnswer: '`any` means "stop checking": you can call anything on it and assign it to anything, so one `any` (say from `JSON.parse`) quietly turns off checking for everything derived from it. `unknown` is the safe counterpart: any value can be assigned to it, but you cannot do anything with it until you narrow it with `typeof`, `instanceof`, a type guard, or a schema parser. Use it for data from outside your program (`JSON.parse`, `catch (e)`, request bodies). `never` is the type with no values. Functions that always throw return it, and in a `switch` over a discriminated union the leftover value after all cases is `never`, so assigning it to a `never` parameter (`assertNever`) makes a forgotten variant a compile error. So: `unknown` for what you do not know yet, `never` for what cannot happen, `any` only as a deliberate, contained escape hatch.',
    better: 'Turn on `noImplicitAny` (part of `strict`) and use the ESLint rule `@typescript-eslint/no-explicit-any` so `any` has to be justified in review. In a diff, search for `: any`, `as any` and `as unknown as`: each one is a spot where the compiler stopped helping.',
  },
  {
    id: 'ts-explain-types-vs-runtime',
    topic: 'typescript', type: 'explain', difficulty: 2,
    title: 'Why types are not validation',
    prompt: 'A teammate says "the endpoint is safe, the body is typed `CreateUser`". Explain why that is not enough and what you would do instead.',
    keyPoints: [
      'Types are erased at compile time: nothing from `type CreateUser` exists when the server runs',
      'The compiler only checks what it can see; a request body is data from outside, so any annotation or `as` is just a claim',
      'Wrong shapes cause bugs deeper in the system (DB errors, NaN, injection), far from where the bad data entered',
      'Validate at the boundary with a runtime schema (Zod, Valibot, ArkType) and derive the static type from it (`z.infer`)',
      'After parsing, the rest of the code can trust the type: validate once at the edge, not everywhere',
    ],
    modelAnswer: 'TypeScript checks the program you wrote, not the data that arrives while it runs. After compilation `type CreateUser` is gone, and `req.json()` happily returns whatever the client sent: strings where numbers were expected, missing fields, extra fields like `admin: true`. Writing `as CreateUser` or annotating a variable just tells the compiler to believe it. The bug then surfaces far away, as a database constraint error or a silent `NaN`. The fix is to validate at the trust boundary (HTTP, WebSocket, env vars, LLM tool output, `localStorage`) with a runtime schema, for example Zod, and derive the static type from the same schema with `z.infer`, so the runtime check and the type cannot drift apart. Once parsed, inner code can rely on the type without re-checking.',
    better: 'Use the same pattern for `process.env` (parse once at startup, export a typed `env`), for third-party API responses, and for LLM tool arguments. Code-reading tip: follow where external data enters, and look for the parse step between "arrives" and "is typed".',
  },
  {
    id: 'ts-explain-branded-types',
    topic: 'typescript', type: 'explain', difficulty: 3,
    title: 'Why use branded types?',
    prompt: 'Two functions both take plain `string` IDs: `getUser(id: string)` and `getOrder(id: string)`. Explain how branded (nominal-style) types prevent mixing them up, how to create one safely, and what the cost is.',
    keyPoints: [
      'TypeScript is structural: `UserId` and `OrderId` aliases of `string` are interchangeable, so swapped arguments compile',
      'A brand adds a phantom property: `type UserId = string & { readonly __brand: "UserId" }`',
      'The brand exists only in the type system; at runtime it is still a plain string with zero cost',
      'Create values in one place via a validating constructor or parser (`toUserId(s)`), the only place that uses `as`',
      'Cost: ceremony at boundaries, and the brand is not verified by itself, so it is only as good as the constructor',
    ],
    modelAnswer: 'Because TypeScript compares shapes, `type UserId = string` and `type OrderId = string` are the same type, so `getOrder(userId)` compiles and fails at runtime (or worse, returns the wrong row). A brand makes them different: `type UserId = string & { readonly __brand: "UserId" }`. A plain `string` is no longer assignable to it, and `UserId` is not assignable to `OrderId`, since their brand fields differ. The brand never exists at runtime; it is erased, so there is no overhead. The only place you cast is in a constructor that validates the value, for example `function toUserId(s: string): UserId { if (!/^u_/.test(s)) throw ...; return s as UserId; }`. The cost is that you must go through the constructor at the edges (DB rows, request params), and the brand is only a promise as strong as that function. Worth it for IDs, money in cents vs dollars, and sanitized vs raw HTML.',
    better: 'Zod supports this directly: `z.string().uuid().brand<"UserId">()` gives a validating parser and the branded type in one line. Use brands sparingly, for values where mixing two up has real consequences (IDs, currencies, units, trusted vs untrusted strings).',
  },
  {
    id: 'ts-explain-satisfies-annotation-as',
    topic: 'typescript', type: 'explain', difficulty: 2,
    title: 'Annotation vs satisfies vs as',
    prompt: 'Compare `const x: T = value`, `const x = value satisfies T` and `const x = value as T`. When do you use each, and which one is the dangerous one?',
    keyPoints: [
      'Annotation `: T` checks the value against T and then **widens** the variable to T (specific literal info is lost)',
      '`satisfies T` checks the value against T but keeps the narrower inferred type (precise keys and literals, better autocomplete)',
      '`as T` is an assertion: it overrides the compiler without checking the value (it only blocks clearly unrelated types)',
      '`as` is the dangerous one: it can hide wrong data, and `as unknown as T` bypasses even that safety',
      'Use annotation for function params/returns and public contracts, `satisfies` for config tables, `as` only after real validation or for things the compiler cannot know',
    ],
    modelAnswer: 'An annotation (`const x: Config = {...}`) validates the value and then gives the variable the declared type, so a `Record<string, Route>` stops knowing which keys exist. `satisfies` (TS 4.9+) validates against `T` but keeps the narrower inferred type, so you still get exact keys and literal values with autocomplete, and a missing or misspelled property is still an error. `as T` does no validation: it tells the compiler "trust me", and TypeScript only objects if the types are completely unrelated; `as unknown as T` turns even that off. So `as` is the dangerous one: a wrong cast is invisible until runtime. Use annotations for function signatures and public contracts, `satisfies` for constant tables (routes, themes, feature flags), and `as` only right after a real runtime check or for something like a DOM element lookup the compiler cannot know, ideally wrapped in a small helper.',
    better: 'Review rule of thumb: count the `as` in a diff. Each one should have a nearby runtime check or a comment explaining why the compiler cannot see it. `as const` is the exception: it is a safe narrowing, not an assertion of unknown facts.',
  },
];
