// React hooks & rendering model, React 19 era. Each question teaches WHEN and WHY.
export default [
  {
    id: 'react-ref-as-prop',
    topic: 'react', type: 'mcq', difficulty: 1,
    title: 'Passing a ref to a child in React 19',
    prompt: `You build a reusable \`<TextInput>\` **function component** and want parents to pass a \`ref\` that lands on the inner \`<input>\`. In React 19, what is the simplest correct way?`,
    choices: [
      `Wrap it in \`forwardRef\`; there is no other way to receive a ref`,
      `Take \`ref\` as a regular prop and put it on the \`<input>\``,
      `Pass it under another name; \`ref\` is reserved and stripped`,
      `Use \`useImperativeHandle\`; function components can't get refs`,
    ],
    answer: 1,
    explanation: `Since React 19, **function components receive \`ref\` as an ordinary prop**, so \`function TextInput({ ref, ...rest }) { return <input ref={ref} {...rest} />; }\` just works. \`forwardRef\` still functions but is no longer needed and is slated for deprecation. \`useImperativeHandle\` is for exposing a *custom* API (e.g. \`focus()\`/\`reset()\`) instead of the raw DOM node, not for receiving refs at all.`,
    better: `Delete \`forwardRef\` wrappers when you touch the file (a codemod exists). Also new in 19: ref callbacks may **return a cleanup function**, replacing the old "called with null on unmount" dance:
\`\`\`
<input ref={node => {
  const ro = new ResizeObserver(onResize);
  ro.observe(node);
  return () => ro.disconnect();
}} />
\`\`\`
Reading tip: \`forwardRef(\` in a diff of a React 19 codebase is legacy; \`ref\` inside the props destructuring is the modern form.`,
  },
  {
    id: 'react-derived-not-state',
    topic: 'react', type: 'mcq', difficulty: 1,
    title: 'Where does the filtered list live?',
    prompt: `A component has \`todos\` and \`filter\` in state and needs the list of visible todos. What is the best way to get it?`,
    choices: [
      `Keep \`visible\` in state and refresh it in an effect on \`[todos, filter]\``,
      `Keep \`visible\` in a ref and refresh it in an effect on \`[todos, filter]\``,
      `Compute \`const visible = todos.filter(...)\` directly during render`,
      `Keep \`visible\` in state and update it inside every setter that matters`,
    ],
    answer: 2,
    explanation: `Anything you can calculate from props/state is **derived data**: compute it during render. Mirroring it into state with an effect gives you an extra render pass with a stale value first, plus a chance to forget one of the places that must update it. A ref would not even re-render the UI.`,
    better: `Single source of truth: store the minimal state (\`todos\`, \`filter\`), derive the rest. If the computation is genuinely expensive and you are not on the React Compiler, wrap it in \`useMemo\`. Reading tip: a \`useState\` whose only writer is a \`useEffect\` that depends on other state is almost always derived data in disguise.`,
  },
  {
    id: 'react-lazy-state-init',
    topic: 'react', type: 'mcq', difficulty: 1,
    title: 'The initial value that runs every render',
    prompt: `Typing in a form feels slow. The component starts with:
\`\`\`
const [rows] = useState(buildRows(5000));
\`\`\`
\`buildRows\` is expensive. Why does the form lag, and what is the fix?`,
    choices: [
      `Wrap the call in \`useEffect\` and set the rows after mount`,
      `Move \`buildRows\` into \`useMemo\` with no dependency array`,
      `Replace \`useState\` with \`useRef\` so nothing re-renders`,
      `Pass an initializer: \`useState(() => buildRows(5000))\``,
    ],
    answer: 3,
    explanation: `React only *uses* the initial argument on the first render, but JavaScript still **evaluates** \`buildRows(5000)\` on every render and throws the result away. Passing a function (a "lazy initializer") makes React call it once, on mount.`,
    better: `\`useState(() => expensive())\` (also works for \`useReducer\`'s third \`init\` argument). Do **not** write \`useState(() => value)\` for cheap values; it is just noise. Reading tip: a function *call* inside \`useState(...)\` parentheses is a smell; a function *reference* or arrow is intentional.`,
  },
  {
    id: 'react-controlled-flip',
    topic: 'react', type: 'mcq', difficulty: 1,
    title: 'Uncontrolled to controlled warning',
    prompt: `An edit form renders \`<input value={user.name} onChange={onChange} />\`, where \`user.name\` is \`undefined\` until the profile loads. The console warns: *"A component is changing an uncontrolled input to be controlled."* Why?`,
    choices: [
      `\`value={undefined}\` means uncontrolled; a later string flips it to controlled`,
      `React forbids \`value\` unless a matching \`defaultValue\` is also set`,
      `\`onChange\` must be wrapped in \`useCallback\` on controlled inputs`,
      `Controlled inputs must be initialised from a ref, not from props`,
    ],
    answer: 0,
    explanation: `An input is *controlled* when \`value\` is not \`undefined\`. Starting at \`undefined\` makes React treat it as uncontrolled (the DOM owns the text), and when the string arrives it switches ownership, which loses/mismatches user typing and triggers the warning.`,
    better: `Always give a controlled input a defined value: \`value={user.name ?? ''}\`. Or avoid controlled inputs entirely: an **uncontrolled** input with \`defaultValue\` plus a \`<form action={...}>\`/\`FormData\` is less code and re-renders nothing per keystroke. Use controlled only when you need to react to every keystroke (live validation, formatting, dependent fields).`,
  },
  {
    id: 'react-context-inline-value',
    topic: 'react', type: 'mcq', difficulty: 2,
    title: 'Every consumer re-renders for no reason',
    prompt: `\`AuthProvider\` renders \`<AuthContext.Provider value={{ user, setUser }}>{children}</AuthContext.Provider>\` and also holds unrelated state that changes often. Profiler shows **every** \`useContext(AuthContext)\` consumer re-rendering even though \`user\` never changed. Why, and what is the fix?`,
    choices: [
      `Consumers re-render whenever any Provider ancestor does, by design`,
      `\`{ user, setUser }\` is a new object each render; memoize it`,
      `Wrap every consumer in \`useMemo\` to ignore context updates`,
      `Store the value in a ref so React stops comparing it`,
    ],
    answer: 1,
    explanation: `React compares context values with \`Object.is\`. The inline object literal is a **new reference on each Provider render**, so every consumer is told "value changed" and re-renders, even if \`user\` is identical. (\`children\` passed from outside keep the same element identity, so only actual *consumers* re-render, but all of them.)`,
    better: `\`const value = useMemo(() => ({ user, setUser }), [user]);\` (setState functions are stable). For bigger wins, **split contexts**: one for rarely-changing data/dispatch, one for frequently-changing data, so components subscribe only to what they need. For high-frequency data, an external store with \`useSyncExternalStore\` selectors beats context. The React Compiler memoizes this object for you.`,
  },
  {
    id: 'react-why-usesyncexternalstore',
    topic: 'react', type: 'mcq', difficulty: 2,
    title: 'Why not useState + useEffect for a store?',
    prompt: `You subscribe to a non-React store with \`useEffect(() => store.subscribe(() => setValue(store.get())), [])\`. Why do libraries (Redux, Zustand) use \`useSyncExternalStore\` instead?`,
    choices: [
      `It batches store updates, which plain \`setState\` calls never do`,
      `It avoids needing a store, because React keeps the value for you`,
      `It reads one consistent snapshot per render and prevents tearing`,
      `It stops the store from notifying subscribers more than once per tick`,
    ],
    answer: 2,
    explanation: `With concurrent rendering a render can be paused and resumed. If the store changes mid-render, different components may read **different values in the same pass** ("tearing"). \`useSyncExternalStore(subscribe, getSnapshot)\` makes React re-check the snapshot and, if it changed during render, re-render synchronously so the tree is consistent. It also handles the subscribe-after-render gap (a change between render and effect) and offers \`getServerSnapshot\` for SSR/hydration. React 18+ already batches \`setState\`, so batching is not the reason.`,
    better: `Rules for \`getSnapshot\`: it must return a **cached, referentially stable** value when nothing changed (returning a fresh object each call causes an infinite loop). Subscribe/getSnapshot should be defined outside the component or memoized. Use it for browser APIs too: \`useSyncExternalStore(sub, () => navigator.onLine)\` replaces hand-rolled online/media-query effects.`,
  },
  {
    id: 'react-deferred-value',
    topic: 'react', type: 'mcq', difficulty: 2,
    title: 'transition or deferred value?',
    prompt: `\`<ResultsList query={query} />\` receives \`query\` as a **prop** from a parent you cannot change. Filtering 20k rows makes typing in the parent's input lag. Which tool fits?`,
    choices: [
      `\`useTransition\`, passing the prop through \`startTransition\``,
      `\`useMemo\` on the prop so the parent stops re-rendering`,
      `\`useEffect\` copying \`query\` into state after a short delay`,
      `\`useDeferredValue(query)\` so the heavy list lags behind the input`,
    ],
    answer: 3,
    explanation: `\`startTransition\` wraps a **state update you control** (\`startTransition(() => setQuery(v))\`). When you only *receive* the value, \`useDeferredValue\` gives you a copy that may lag: urgent updates (the input) render first with the old deferred value, then React re-renders the list in the background and abandons that render if the user types again.`,
    better: `Pair the deferred value with \`memo\` on the expensive child, otherwise it re-renders in the urgent pass anyway. Show staleness with \`const stale = query !== deferredQuery\` (e.g. dim the list). Transition/deferral beats debouncing for **rendering** cost since there is no fixed delay; still debounce for **network** requests.`,
  },
  {
    id: 'react-suspense-transition',
    topic: 'react', type: 'mcq', difficulty: 2,
    title: 'Tab switch flashes a spinner',
    prompt: `Tabs render lazy content inside one \`<Suspense fallback={<Spinner />}>\`. Clicking a tab replaces the already-visible content with the spinner, which feels jarring. Smallest fix?`,
    choices: [
      `Wrap \`setTab(next)\` in \`startTransition\` so the old tab stays visible`,
      `Remove the Suspense boundary; lazy components then load synchronously`,
      `Call \`setTab\` inside \`useLayoutEffect\` to beat the fallback`,
      `Wrap the tab content in \`React.memo\` so the fallback never renders`,
    ],
    answer: 0,
    explanation: `A state update inside a **transition** is low priority: when the new tree suspends, React keeps showing the *current* UI (and \`isPending\` from \`useTransition\` becomes true) instead of swapping in the fallback of a boundary that is already revealed. Without a Suspense boundary, a suspending component would just throw to the nearest one above; \`memo\` does not affect suspending.`,
    better: `\`const [isPending, startTransition] = useTransition();\` then fade the old tab while \`isPending\`. Fallbacks still appear for boundaries that were *never* shown yet (first load), and that is intended. Router libraries and \`<Suspense>\`-aware data layers wrap navigations in transitions for you; check before adding it manually.`,
  },
  {
    id: 'react-portal-bubbling',
    topic: 'react', type: 'mcq', difficulty: 2,
    title: 'Clicks inside a portal',
    prompt: `A modal is rendered with \`createPortal(<Modal />, document.body)\` from a component that sits inside \`<div onClick={() => console.log('card')}>\`. The user clicks a button inside the modal. Does the \`card\` handler fire?`,
    choices: [
      `No; the modal's DOM node is outside the div, so nothing bubbles`,
      `Yes; React events bubble along the React tree, not the DOM tree`,
      `Only for capture handlers; bubble handlers are skipped by portals`,
      `Only if the portal target container is inside that div in the DOM`,
    ],
    answer: 1,
    explanation: `A portal changes **where the DOM nodes go**, not where the component lives in the React tree. Synthetic events propagate through the React tree, so ancestors of the portal-creating component receive them. This surprises people with "click outside to close" or card-level click handlers.`,
    better: `Stop propagation at the modal root if the ancestor must not see it (\`<div onClick={e => e.stopPropagation()}>\`), or better, make ancestors check \`e.target\`/\`e.currentTarget.contains(e.target)\`. For dialogs, prefer the native \`<dialog>\` with \`showModal()\`: it gives focus trapping, Esc handling and top-layer stacking without a portal or z-index fights.`,
  },
  {
    id: 'react-use-uncached-promise',
    topic: 'react', type: 'mcq', difficulty: 3,
    title: 'use() with a promise made in render',
    prompt: `In a **Client Component**: \`function Comments({ id }) { const comments = use(fetchComments(id)); ... }\` inside a Suspense boundary. The page loops on the fallback and the console warns about an *uncached promise*. What is wrong?`,
    choices: [
      `\`use\` can only read context, never promises`,
      `Nothing; \`use\` caches the promise by call site automatically`,
      `A new promise is made every render; create it upstream and pass it in`,
      `\`use\` must be called inside \`useEffect\` to await the data`,
    ],
    answer: 2,
    explanation: `\`use(promise)\` suspends until the promise resolves, then React re-renders the component. But a promise created *during* render is a **new promise on every render**, so after it resolves the retry creates another pending promise and suspends again, forever. The promise must be stable across renders.`,
    better: `Create it where it is stable: in a **Server Component** and pass the promise as a prop (\`<Comments commentsPromise={fetchComments(id)} />\`), or from a cache layer (TanStack Query, a router loader, \`cache()\`/a module-level Map keyed by id). Unlike hooks, \`use\` can be called conditionally and in loops, and also reads context (\`use(ThemeContext)\`), but it still must not be wrapped in try/catch; use an error boundary.`,
  },
  {
    id: 'react-error-boundary-scope',
    topic: 'react', type: 'mcq', difficulty: 3,
    title: 'What an error boundary cannot catch',
    prompt: `You wrap a subtree in an error boundary (\`getDerivedStateFromError\` / \`react-error-boundary\`). Which failure does it **not** catch?`,
    choices: [
      `An error thrown in a child's render function`,
      `An error thrown in a child's \`useEffect\` callback`,
      `An error thrown in a child's class constructor`,
      `An error thrown inside a child's \`onClick\` handler`,
    ],
    answer: 3,
    explanation: `Boundaries catch errors thrown **while React is rendering, in lifecycle methods/effects, and in constructors** of the tree below. Event handlers run outside React's render, so a throw there just propagates as a normal uncaught error (same for \`setTimeout\`, promises, and SSR). The boundary also does not catch errors in itself.`,
    better: `In handlers use \`try/catch\` and put the failure into state (\`setError(e)\`). To funnel async/handler errors into the boundary, rethrow during render: \`const [, setState] = useState(); setState(() => { throw error; })\` (what \`useErrorBoundary().showBoundary\` does). Place boundaries around **independent regions** (a widget, a route), not just once at the root, and offer a reset (\`resetKeys\`).`,
  },
  {
    id: 'react-compiler-bailout',
    topic: 'react', type: 'mcq', difficulty: 3,
    title: 'React Compiler meets impure code',
    prompt: `You enable the React Compiler. One component mutates its props during render (\`props.items.sort(...)\`). What does the compiler do by default?`,
    choices: [
      `Skips that component and leaves it unoptimized as written`,
      `Rewrites the mutation into an immutable update automatically`,
      `Memoizes it anyway, so the mutation yields stale UI`,
      `Fails the whole build; there is no way to bypass it`,
    ],
    answer: 0,
    explanation: `The compiler assumes components and hooks follow the **Rules of React** (pure render, no mutation of props/state/hook values). When it detects a violation in a function it cannot compile safely, it **bails out for that function** and keeps compiling the rest (you can raise \`panicThreshold\` to make it fail the build). It never rewrites your semantics. Violations it cannot detect may still produce wrong results, so the rules matter.`,
    better: `Fix the source: \`[...props.items].sort(...)\` or \`props.items.toSorted(...)\`. Run \`eslint-plugin-react-hooks\` (it includes compiler-powered rules) and \`react-compiler-healthcheck\` to find bailouts; the DevTools mark compiled components with a "Memo" badge. Adopt incrementally with the \`"use memo"\`/opt-out \`"use no memo"\` directives.`,
  },
  {
    id: 'react-useoptimistic-revert',
    topic: 'react', type: 'mcq', difficulty: 3,
    title: 'What happens to an optimistic value?',
    prompt: `\`const [optimisticTodos, addOptimistic] = useOptimistic(todos, reducer)\` is called inside a form action that awaits \`saveTodo()\`. When the action finishes, what is \`optimisticTodos\`?`,
    choices: [
      `It stays at the optimistic value until you call a reset function`,
      `It becomes \`undefined\` as soon as the action finishes`,
      `It falls back to the real state passed as the first argument`,
      `It is written into the real state automatically on success`,
    ],
    answer: 2,
    explanation: `Optimistic state is a **temporary overlay** that exists only while the transition/action is pending. When it ends, React renders \`useOptimistic\` from the real value you passed in again. On success you must have updated the real state (\`setTodos\`, or a revalidated server fetch) so the final value matches; on failure the real state is unchanged, so the UI **rolls back automatically**.`,
    better: `Pattern:
\`\`\`
async function action(formData) {
  addOptimistic({ text: formData.get('text'), pending: true });
  await saveTodo(formData);   // then update real state / revalidate
}
\`\`\`
Mark optimistic items (\`pending: true\`) so you can grey them out. Call \`addOptimistic\` **inside** an action or \`startTransition\`; outside one React warns and the update has no stable lifetime.`,
  },
  {
    id: 'react-diff-mutate-state',
    topic: 'react', type: 'diff', difficulty: 1,
    title: 'PR: "avoid copying the array"',
    prompt: `A reviewer-skipped PR claims to save an array copy on every add. What does it break?`,
    diff: `--- a/components/TodoList.tsx
+++ b/components/TodoList.tsx
@@ -8,7 +8,8 @@ export function TodoList() {
   const [items, setItems] = useState<Todo[]>([]);

   function add(newItem: Todo) {
-    setItems([...items, newItem]);
+    items.push(newItem);
+    setItems(items);
   }`,
    choices: [
      `Same array reference, so React bails out and the list never updates`,
      `A compile error: \`push\` is not allowed on state arrays`,
      `Items are added twice because \`push\` runs, then \`setItems\``,
      `Nothing; it is faster and behaves the same as before`,
    ],
    answer: 0,
    explanation: `React decides whether state changed with \`Object.is(prev, next)\`. \`push\` mutates the array in place and \`setItems(items)\` passes the **same reference**, so React skips the re-render (and memoized children would not see a new prop either). Even when something else triggers a render later, the mutation can show up inconsistently.`,
    better: `Treat state as immutable: \`setItems(prev => [...prev, newItem])\` (the updater form also avoids stale \`items\`). Copy cost is negligible for typical lists; for deep objects use Immer (\`useImmerReducer\`) rather than mutating. Reviewing tip: any \`.push/.splice/.sort/.reverse\` or \`obj.x = ...\` on a variable that came from \`useState\` is a bug until proven otherwise.`,
  },
  {
    id: 'react-diff-derived-effect',
    topic: 'react', type: 'diff', difficulty: 2,
    title: 'PR: "make the filter reactive"',
    prompt: `The author says the list now updates properly when \`showDone\` toggles. What is wrong with this change?`,
    diff: `--- a/components/TodoList.tsx
+++ b/components/TodoList.tsx
@@ -5,9 +5,13 @@ export function TodoList({ todos }: { todos: Todo[] }) {
   const [showDone, setShowDone] = useState(false);
-  const visible = todos.filter(t => t.done === showDone);
+  const [visible, setVisible] = useState(todos);
+
+  useEffect(() => {
+    setVisible(todos.filter(t => t.done === showDone));
+  }, [todos, showDone]);

   return <List items={visible} />;
 }`,
    choices: [
      `The effect never runs, because \`todos\` is an array`,
      `It loops forever, because \`setVisible\` is missing from the deps`,
      `\`visible\` only updates after \`showDone\` has toggled twice`,
      `Each change renders a stale list first, then re-renders; derive it`,
    ],
    answer: 3,
    explanation: `The original was already correct: \`visible\` was derived during render. The new version renders once with the **old** \`visible\`, runs the effect, calls \`setVisible\`, and renders again. That is an extra render, a frame of inconsistent UI (the checkbox says "done" while the list still shows the old filter), and an initial state (\`todos\`) that ignores the filter entirely.`,
    better: `Revert to computing in render (wrap in \`useMemo\` only if profiling shows it is slow). Review heuristic for diffs: **a \`useState\` + \`useEffect\` pair that copies one value into another is the "derived state" anti-pattern.** Ask the author: "what event makes this change that render itself cannot see?"`,
  },
  {
    id: 'react-diff-random-key',
    topic: 'react', type: 'diff', difficulty: 2,
    title: 'PR: "silence the duplicate key warning"',
    prompt: `Rows used to log a duplicate-key warning. This PR fixes it. What new problem appears?`,
    diff: `--- a/components/Table.tsx
+++ b/components/Table.tsx
@@ -12,5 +12,5 @@ export function Table({ rows }: { rows: Row[] }) {
   return (
     <tbody>
-      {rows.map(r => <RowView key={r.id} row={r} />)}
+      {rows.map(r => <RowView key={Math.random()} row={r} />)}
     </tbody>
   );`,
    choices: [
      `React throws because keys must be strings or numbers`,
      `Every render gives new keys, so all rows remount and lose state/focus`,
      `Rows no longer update when their data changes`,
      `Only the first row is rendered; the rest are dropped as duplicates`,
    ],
    answer: 1,
    explanation: `A key is the row's identity. A fresh random key on every render tells React "all old rows are gone, here are brand-new ones": it unmounts and remounts every row each render, throwing away local state, losing input focus, restarting animations, and re-running effects. It is also slow (DOM nodes are recreated).`,
    better: `The warning means **ids are duplicated in the data**: find out why (bad merge of two lists, missing server id) and fix the data or build a composite key (\`\${type}-\${id}\`). If items truly have no id, generate one **once when the item is created** (\`crypto.randomUUID()\` when adding to state), never during render.`,
  },
  {
    id: 'react-diff-listener-cleanup',
    topic: 'react', type: 'diff', difficulty: 2,
    title: 'PR: "inline the resize handler"',
    prompt: `This refactor looks tidier. What bug does it introduce?`,
    diff: `--- a/hooks/useWidth.ts
+++ b/hooks/useWidth.ts
@@ -3,9 +3,8 @@ export function useWidth() {
   const [width, setWidth] = useState(window.innerWidth);

   useEffect(() => {
-    const onResize = () => setWidth(window.innerWidth);
-    window.addEventListener('resize', onResize);
-    return () => window.removeEventListener('resize', onResize);
+    window.addEventListener('resize', () => setWidth(window.innerWidth));
+    return () => window.removeEventListener('resize', () => setWidth(window.innerWidth));
   }, []);
   return width;
 }`,
    choices: [
      `The handler only fires once, since inline arrows are one-shot`,
      `\`setWidth\` is stale, because the effect has no dependencies`,
      `The cleanup removes a different function, so the listener leaks`,
      `\`removeEventListener\` throws when called during unmount`,
    ],
    answer: 2,
    explanation: `\`removeEventListener\` matches by **function identity**. The arrow in the cleanup is a different function object from the one added, so nothing is removed. After unmount (and under StrictMode's mount/unmount/mount) listeners pile up and call \`setWidth\` on dead components. \`setWidth\` is stable, so the empty deps are fine.`,
    better: `Keep the handler in a named const so add/remove share it, or pass an \`AbortController\` signal, which removes the listener without needing the reference:
\`\`\`
const ctrl = new AbortController();
window.addEventListener('resize', () => setWidth(window.innerWidth), { signal: ctrl.signal });
return () => ctrl.abort();
\`\`\`
Even better for this case: \`useSyncExternalStore\` with \`resize\` as the subscription.`,
  },
  {
    id: 'react-diff-nested-component',
    topic: 'react', type: 'diff', difficulty: 3,
    title: 'PR: "extract Field to clean up the form"',
    prompt: `After this refactor the input loses focus after every keystroke. Why?`,
    diff: `--- a/components/Page.tsx
+++ b/components/Page.tsx
@@ -2,11 +2,14 @@ export function Page() {
   const [text, setText] = useState('');

+  function Field() {
+    return <input value={text} onChange={e => setText(e.target.value)} />;
+  }
+
   return (
     <form>
-      <input value={text} onChange={e => setText(e.target.value)} />
+      <Field />
     </form>
   );
 }`,
    choices: [
      `Controlled inputs cannot live in child components`,
      `\`setText\` is called during render, which resets the focus`,
      `\`Field\` lacks a \`key\`, so React reuses the wrong input`,
      `\`Field\` is a new component type each render, so it remounts`,
    ],
    answer: 3,
    explanation: `React reconciles by **component type identity**. \`Field\` is redefined inside \`Page\`, so every render creates a *new function* and React sees a different type at that position: it unmounts the old subtree and mounts a fresh \`<input>\`, which has no focus. Local state inside such a component would reset too.`,
    better: `Define components at **module level** and pass what they need as props (\`<Field value={text} onChange={setText} />\`), or just keep the JSX inline / call a render helper \`renderField()\`. Reading tip: a capitalised \`function Foo\` declared *inside* another component's body is nearly always a bug; the linter rule \`react/no-unstable-nested-components\` catches it.`,
  },
  {
    id: 'react-diff-ref-counter',
    topic: 'react', type: 'diff', difficulty: 1,
    title: 'PR: "perf: use a ref to avoid re-renders"',
    prompt: `The author benchmarked fewer renders for the counter. What is the catch?`,
    diff: `--- a/components/Counter.tsx
+++ b/components/Counter.tsx
@@ -1,6 +1,6 @@
 export function Counter() {
-  const [count, setCount] = useState(0);
+  const count = useRef(0);

-  return <button onClick={() => setCount(c => c + 1)}>{count}</button>;
+  return <button onClick={() => count.current++}>{count.current}</button>;
 }`,
    choices: [
      `Refs are read-only after the first render, so it throws`,
      `Clicks change the ref, but no re-render happens; UI is stale`,
      `\`count.current++\` is not valid syntax inside JSX`,
      `It works in production builds, but not in development`,
    ],
    answer: 1,
    explanation: `Writing to \`ref.current\` does not schedule a render, so the button keeps showing \`0\` (the ref value changes silently). "Fewer renders" was achieved by never updating the screen. Refs are for values the **UI does not display**; also, reading \`ref.current\` during render is discouraged because render must be pure.`,
    better: `If it appears on screen, it is state. Reach for \`useRef\` for timers, DOM nodes, previous values, or "latest value" boxes read inside handlers/effects. If renders really are too costly, fix the cause (memoize children, colocate state lower) instead of hiding updates.`,
  },
  {
    id: 'react-diff-stale-interval',
    topic: 'react', type: 'diff', difficulty: 2,
    title: 'PR: "simplify the timer update"',
    prompt: `The updater function seemed unnecessary, so the author removed it. What happens?`,
    diff: `--- a/components/Timer.tsx
+++ b/components/Timer.tsx
@@ -4,7 +4,7 @@ export function Timer() {
   const [seconds, setSeconds] = useState(0);

   useEffect(() => {
-    const id = setInterval(() => setSeconds(s => s + 1), 1000);
+    const id = setInterval(() => setSeconds(seconds + 1), 1000);
     return () => clearInterval(id);
   }, []);`,
    choices: [
      `The timer sticks at 1, because the closure keeps the first \`seconds\``,
      `The interval is recreated on every tick, so it drifts`,
      `It counts twice as fast, because of StrictMode in production`,
      `\`clearInterval\` stops working, because \`id\` is shadowed`,
    ],
    answer: 0,
    explanation: `The effect runs once (\`[]\`), so the interval callback closes over the \`seconds\` from the **first render**: always \`0\`. Every tick sets \`0 + 1\`, so the display goes 0 → 1 and stays. The updater form \`s => s + 1\` reads the latest queued state and does not need \`seconds\` in the closure at all.`,
    better: `Prefer the updater form for "next from previous" updates inside long-lived callbacks. If you must read current state in an interval/subscription, either list it in deps (and re-create the timer) or keep a ref updated each render. The \`react-hooks/exhaustive-deps\` rule would have flagged the missing dependency: do not silence it, restructure the code.`,
  },
  {
    id: 'react-out-strictmode-mount',
    topic: 'react', type: 'output', difficulty: 2,
    title: 'StrictMode and a mount effect',
    prompt: `In a **development** build the app is rendered inside \`<StrictMode>\`. What does the console show after the first mount? Write the lines in order, separated by commas.`,
    lang: 'jsx',
    code: `function Chat() {
  useEffect(() => {
    console.log('connect');
    return () => console.log('disconnect');
  }, []);
  return null;
}

root.render(<StrictMode><Chat /></StrictMode>);`,
    answer: 'connect, disconnect, connect',
    accept: ['connect,disconnect,connect', 'connect disconnect connect'],
    explanation: `In development StrictMode **mounts, simulates an unmount, then mounts again** to prove your effect has a working cleanup. So the effect runs, its cleanup runs, and the effect runs again. In production only \`connect\` is logged.`,
    better: `Do not "fix" the double log; fix the effect so connect/disconnect is symmetric (the connection is closed in cleanup, listeners removed, requests ignored/aborted). If a one-time action must not repeat (analytics, a POST), it belongs in an event handler or a server-side action, not a mount effect.`,
  },
  {
    id: 'react-out-updater-mix',
    topic: 'react', type: 'output', difficulty: 1,
    title: 'Updater functions mixed with values',
    prompt: `The state starts at \`0\` and the button is clicked **once**. What number is displayed afterwards?`,
    lang: 'jsx',
    code: `function Counter() {
  const [count, setCount] = useState(0);

  function onClick() {
    setCount(c => c + 1);
    setCount(count + 5);
    setCount(c => c * 2);
  }

  return <button onClick={onClick}>{count}</button>;
}`,
    answer: '10',
    explanation: `React processes the queue in order, carrying the result forward: \`c => c + 1\` gives \`1\`; \`setCount(count + 5)\` is a plain value (\`0 + 5\`, using this render's snapshot) so it *replaces* the value with \`5\`; \`c => c * 2\` receives \`5\` and gives \`10\`.`,
    better: `Plain values **replace**, updater functions **transform** the latest queued value. Mixing the two in one handler is hard to read. Pick one style per update chain, preferably updaters. For multi-step logic on related fields, a \`useReducer\` makes each step a named action.`,
  },
  {
    id: 'react-out-timeout-snapshot',
    topic: 'react', type: 'output', difficulty: 2,
    title: 'Each click remembers its own render',
    prompt: `The user clicks the button **three times**, pausing between clicks so each re-render completes. About a second later, what is logged? Write the lines in order, separated by commas.`,
    lang: 'jsx',
    code: `function Button() {
  const [n, setN] = useState(0);

  function onClick() {
    setN(n + 1);
    setTimeout(() => console.log('timeout', n), 1000);
  }

  return <button onClick={onClick}>{n}</button>;
}`,
    answer: 'timeout 0, timeout 1, timeout 2',
    accept: ['timeout 0,timeout 1,timeout 2', 'timeout 0 timeout 1 timeout 2'],
    explanation: `Each render has its own \`n\`, and the handler created in that render closes over **that** value. Click 1 happens in the render where \`n = 0\`, click 2 in the render where \`n = 1\`, click 3 where \`n = 2\`. The timeouts do not see later state; they log the snapshot they were created with.`,
    better: `If you need the *latest* value in a delayed callback, keep it in a ref (\`latest.current = n\`, updated on each render). In React 19 you can also reach for \`useEffectEvent\` (stable in React 19.2) for effect callbacks that must read fresh props/state without re-subscribing.`,
  },
  {
    id: 'react-out-memo-rerender',
    topic: 'react', type: 'output', difficulty: 3,
    title: 'Who re-renders on the click?',
    prompt: `The page has mounted (initial logs ignored). The button is clicked **once**, changing \`n\`. No StrictMode. Which lines are logged for that click, in order, separated by commas?`,
    lang: 'jsx',
    code: `const A = memo(function A({ label }) { console.log('A'); return null; });
const B = memo(function B({ items }) { console.log('B'); return null; });
function C() { console.log('C'); return null; }

function Parent() {
  const [n, setN] = useState(0);
  console.log('Parent');
  return (
    <>
      <button onClick={() => setN(n + 1)}>+</button>
      <A label="x" />
      <B items={['x']} />
      <C />
    </>
  );
}`,
    answer: 'Parent, B, C',
    accept: ['Parent,B,C', 'Parent B C'],
    explanation: `\`Parent\` re-renders (its state changed). \`A\` is memoized and its prop \`"x"\` is a primitive equal to last time, so it is **skipped**. \`B\` is memoized but \`['x']\` is a **new array each render**, so the shallow comparison fails and it re-renders. \`C\` is not memoized, so it re-renders along with its parent. Order follows the tree.`,
    better: `\`memo\` only helps if props are referentially stable. Hoist constants (\`const ITEMS = ['x']\` outside the component), or \`useMemo\` them, or let the **React Compiler** handle it (it would stabilize \`['x']\` automatically). Often the better fix is to move \`n\` state into a smaller component so \`Parent\` never re-renders at all.`,
  },
  {
    id: 'react-out-state-init-ignored',
    topic: 'react', type: 'output', difficulty: 1,
    title: 'Does the prop update the state?',
    prompt: `\`<Greeting name="Ann" />\` mounts. Later the parent re-renders the **same position** with \`<Greeting name="Bob" />\`. What text does the \`<h1>\` show?`,
    lang: 'jsx',
    code: `function Greeting({ name }) {
  const [shown] = useState(name);
  return <h1>{shown}</h1>;
}`,
    answer: 'Ann',
    accept: ['"Ann"', 'Ann.'],
    explanation: `\`useState(initial)\` uses its argument only on the **first render** of that component instance. The same component type at the same position is *updated*, not remounted, so \`shown\` keeps \`"Ann"\` while the \`name\` prop changes to \`"Bob"\`.`,
    better: `Don't copy props into state unless it is meant to be an editable *draft*. Use the prop directly (\`<h1>{name}</h1>\`). If you do want a draft that resets when the identity changes, give the component a key from the parent: \`<Greeting key={userId} name={name} />\`, which remounts it. Name such props \`initialName\` so readers know later changes are ignored.`,
  },
  {
    id: 'react-out-effect-order',
    topic: 'react', type: 'output', difficulty: 3,
    title: 'Render and effect order across a tree',
    prompt: `The tree mounts once (no StrictMode). Write the four log lines in order, separated by commas.`,
    lang: 'jsx',
    code: `function Parent() {
  console.log('render Parent');
  useEffect(() => { console.log('effect Parent'); }, []);
  return <Child />;
}

function Child() {
  console.log('render Child');
  useEffect(() => { console.log('effect Child'); }, []);
  return null;
}`,
    answer: 'render Parent, render Child, effect Child, effect Parent',
    accept: ['render Parent,render Child,effect Child,effect Parent'],
    explanation: `Rendering goes **top-down** (a parent must render to produce the child element). Effects run **bottom-up** after commit: children's effects fire before their parent's, so a parent effect can assume child DOM and child effects (e.g. a child's ref callbacks and subscriptions) are already set up.`,
    better: `Never depend on this order for correctness across *unrelated* components; depend on it only for parent/child relationships. Rule of thumb for reading code: render = pure and top-down, commit = refs attached, layout effects, then passive effects, all bottom-up. Cleanups run in the same child-first order on unmount.`,
  },
  {
    id: 'react-code-todo-reducer',
    topic: 'react', type: 'code', difficulty: 1, lang: 'js',
    title: 'Write a todo reducer',
    prompt: `Write \`todoReducer(state, action)\` for \`useReducer\`. \`state\` is an array of \`{ id, text, done }\`. Actions: \`{ type: 'add', id, text }\` (appends with \`done: false\`), \`{ type: 'toggle', id }\`, \`{ type: 'remove', id }\`. Unknown actions return the **same state reference**. It must be **pure**: never mutate \`state\`.`,
    starter: `function todoReducer(state, action) {
  // your code
  return state;
}`,
    tests: [
      { label: 'add appends an undone todo', expr: `todoReducer([{ id: 1, text: 'a', done: false }], { type: 'add', id: 2, text: 'b' })`, expected: [{ id: 1, text: 'a', done: false }, { id: 2, text: 'b', done: false }] },
      { label: 'toggle flips only the matching todo', expr: `todoReducer([{ id: 1, text: 'a', done: false }, { id: 2, text: 'b', done: true }], { type: 'toggle', id: 1 })`, expected: [{ id: 1, text: 'a', done: true }, { id: 2, text: 'b', done: true }] },
      { label: 'remove drops the matching todo', expr: `todoReducer([{ id: 1, text: 'a', done: false }, { id: 2, text: 'b', done: false }], { type: 'remove', id: 1 })`, expected: [{ id: 2, text: 'b', done: false }] },
      { label: 'does not mutate the previous state', expr: `(() => { const s = [{ id: 1, text: 'a', done: false }]; todoReducer(s, { type: 'toggle', id: 1 }); todoReducer(s, { type: 'add', id: 2, text: 'b' }); return [s.length, s[0].done]; })()`, expected: [1, false] },
      { label: 'unknown action returns the same reference', expr: `(() => { const s = []; return todoReducer(s, { type: 'nope' }) === s; })()`, expected: true },
    ],
    solution: `function todoReducer(state, action) {
  switch (action.type) {
    case 'add':
      return [...state, { id: action.id, text: action.text, done: false }];
    case 'toggle':
      return state.map(t => (t.id === action.id ? { ...t, done: !t.done } : t));
    case 'remove':
      return state.filter(t => t.id !== action.id);
    default:
      return state;
  }
}`,
    explanation: `A reducer is a pure function \`(state, action) => newState\`. React compares old and new state with \`Object.is\`, so you must return **new objects when something changed** (\`map\` with a spread for the one toggled item, \`filter\`, array spread) and the **same reference when nothing did** (the default case), which lets React skip the re-render.`,
    better: `Why \`useReducer\` over several \`useState\`s: related fields change together, the transitions are named actions that are trivial to unit-test (as here, with no React needed), and \`dispatch\` is stable so you can pass it down or via context without re-render churn. Reading tip: in a reducer, any \`state.x = ...\`, \`push\` or \`splice\` is a bug.`,
  },
  {
    id: 'react-code-shallow-equal',
    topic: 'react', type: 'code', difficulty: 1, lang: 'js',
    title: 'Implement shallowEqual',
    prompt: `\`React.memo\` compares props **shallowly**. Write \`shallowEqual(a, b)\`: \`true\` if both are the same value (\`Object.is\`), or both are non-null objects with the **same own keys** whose values are each \`Object.is\`-equal. No deep comparison.`,
    starter: `function shallowEqual(a, b) {
  return a === b;
}`,
    tests: [
      { label: 'same props, different objects', expr: `shallowEqual({ a: 1, b: 'x' }, { a: 1, b: 'x' })`, expected: true },
      { label: 'different value', expr: `shallowEqual({ a: 1 }, { a: 2 })`, expected: false },
      { label: 'different key sets', expr: `shallowEqual({ a: 1 }, { a: 1, b: 2 })`, expected: false },
      { label: 'nested objects compared by reference', expr: `shallowEqual({ o: { x: 1 } }, { o: { x: 1 } })`, expected: false },
      { label: 'NaN equals NaN, +0 differs from -0 (Object.is)', expr: `[shallowEqual({ a: NaN }, { a: NaN }), shallowEqual({ a: 0 }, { a: -0 })]`, expected: [true, false] },
      { label: 'null / primitives', expr: `[shallowEqual(null, {}), shallowEqual(null, null), shallowEqual(1, 1), shallowEqual({ a: undefined }, { b: undefined })]`, expected: [false, true, true, false] },
    ],
    solution: `function shallowEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every(k => Object.prototype.hasOwnProperty.call(b, k) && Object.is(a[k], b[k]));
}`,
    explanation: `Shallow equality is one level deep: same keys, and each value is identical by \`Object.is\` (so nested objects only match if they are the *same reference*). The \`hasOwnProperty\` check matters: \`{a: undefined}\` vs \`{b: undefined}\` have the same length and \`undefined\` values but different keys.`,
    better: `This is why passing \`style={{...}}\` or \`items={[...]}\` inline defeats \`memo\`: new reference each render, so \`shallowEqual\` says "changed". Fix the identity (hoist, \`useMemo\`, compiler), not the comparator: a custom deep-equal in \`memo(Comp, deepEqual)\` often costs more than the render it avoids.`,
  },
  {
    id: 'react-code-hook-deps-equal',
    topic: 'react', type: 'code', difficulty: 2, lang: 'js',
    title: 'How React decides to re-run an effect',
    prompt: `Write \`areHookDepsEqual(prevDeps, nextDeps)\` returning \`true\` when React would **skip** re-running an effect/memo. Rules: if \`prevDeps\` is \`null\`/\`undefined\` (first render) or \`nextDeps\` is \`undefined\` (no array given: runs every render) return \`false\`; arrays of different length are not equal; otherwise compare each pair with \`Object.is\`.`,
    starter: `function areHookDepsEqual(prevDeps, nextDeps) {
  return prevDeps === nextDeps;
}`,
    tests: [
      { label: 'same values, different arrays', expr: `areHookDepsEqual([1, 'a'], [1, 'a'])`, expected: true },
      { label: 'one value changed', expr: `areHookDepsEqual([1, 2], [1, 3])`, expected: false },
      { label: 'empty arrays are equal (mount-only effect)', expr: `areHookDepsEqual([], [])`, expected: true },
      { label: 'first render (no previous deps) always runs', expr: `areHookDepsEqual(null, [1])`, expected: false },
      { label: 'no deps array means run every render', expr: `areHookDepsEqual([1], undefined)`, expected: false },
      { label: 'objects compared by identity; NaN is equal; 0 vs -0 differs', expr: `[areHookDepsEqual([{}], [{}]), areHookDepsEqual([NaN], [NaN]), areHookDepsEqual([0], [-0])]`, expected: [false, true, false] },
    ],
    solution: `function areHookDepsEqual(prevDeps, nextDeps) {
  if (prevDeps == null || nextDeps === undefined) return false;
  if (prevDeps.length !== nextDeps.length) return false;
  for (let i = 0; i < prevDeps.length; i++) {
    if (!Object.is(prevDeps[i], nextDeps[i])) return false;
  }
  return true;
}`,
    explanation: `This is essentially what React does for \`useEffect\`, \`useMemo\` and \`useCallback\`: it stores the previous deps array on the hook and compares element by element with \`Object.is\`. That is why an **object/array/function created in render** in the deps makes the effect run every time (new identity), while primitives are compared by value.`,
    better: `Practical consequences: (1) depend on primitives (\`user.id\`) rather than the whole object (\`user\`) when only the id matters; (2) hoist constants out of the component; (3) never "fix" a looping effect by removing deps, stabilize the dependency instead (\`useMemo\`, \`useCallback\`, move it inside the effect). The compiler and \`exhaustive-deps\` lint exist to keep this list honest.`,
  },
  {
    id: 'react-code-memoize-one',
    topic: 'react', type: 'code', difficulty: 2, lang: 'js',
    title: 'Write memoizeOne',
    prompt: `\`useMemo\` remembers only the **last** result. Write \`memoizeOne(fn)\` with the same policy: it returns a function that re-uses the previous result when called again with arguments that are each \`Object.is\`-equal (same count) to the *last call's*, otherwise calls \`fn\` and remembers that call instead.`,
    starter: `function memoizeOne(fn) {
  return function (...args) {
    return fn(...args);
  };
}`,
    tests: [
      { label: 'same args twice → fn runs once', expr: `(() => { let n = 0; const f = memoizeOne((a, b) => { n++; return a + b; }); f(1, 2); f(1, 2); return n; })()`, expected: 1 },
      { label: 'returns the correct value', expr: `(() => { const f = memoizeOne((a, b) => a + b); return [f(1, 2), f(1, 2), f(5, 5)]; })()`, expected: [3, 3, 10] },
      { label: 'only the LAST call is remembered', expr: `(() => { let n = 0; const f = memoizeOne(x => { n++; return x; }); f(1); f(2); f(1); return n; })()`, expected: 3 },
      { label: 'objects compare by reference', expr: `(() => { let n = 0; const f = memoizeOne(o => { n++; return o; }); const o = {}; f(o); f(o); f({}); return n; })()`, expected: 2 },
      { label: 'different argument count is a miss', expr: `(() => { let n = 0; const f = memoizeOne((...a) => { n++; return a.length; }); f(1); f(1, undefined); return n; })()`, expected: 2 },
    ],
    solution: `function memoizeOne(fn) {
  let lastArgs = null;
  let lastResult;
  return function (...args) {
    if (
      lastArgs &&
      lastArgs.length === args.length &&
      args.every((a, i) => Object.is(a, lastArgs[i]))
    ) {
      return lastResult;
    }
    lastResult = fn(...args);
    lastArgs = args;
    return lastResult;
  };
}`,
    explanation: `Keep only the last arguments and last result (O(1) memory). A hit requires the same length and \`Object.is\` equality per argument. Set the cache **after** \`fn\` succeeds so a throwing call does not poison it. \`useMemo\`/\`useCallback\` are this idea per component instance, using the deps array as the "arguments".`,
    better: `Because only one entry is kept, the cache is per-instance by design: React stores it on the hook in each component, so two list rows do not evict each other. A module-level \`memoizeOne\` shared by many callers with different args thrashes. For many keys use a \`Map\` or a lib (\`reselect\` selectors are memoizeOne with a cache size of 1).`,
  },
  {
    id: 'react-code-external-store',
    topic: 'react', type: 'code', difficulty: 3, lang: 'js',
    title: 'A store for useSyncExternalStore',
    prompt: `Write \`createStore(initialState)\` returning \`{ getState, setState, subscribe }\`, shaped for \`useSyncExternalStore\`.
- \`getState()\` returns the current snapshot.
- \`setState(partialOrUpdater)\`: takes an object patch or a function \`state => patch\`, **merges into a new object** (never mutate the old snapshot).
- If every patched key is already \`Object.is\`-equal, do **nothing**: keep the same snapshot reference and notify nobody.
- Otherwise swap the snapshot, then call each listener once.
- \`subscribe(listener)\` returns an unsubscribe function.`,
    starter: `function createStore(initialState) {
  let state = initialState;
  return {
    getState: () => state,
    setState(partial) {},
    subscribe(listener) {
      return () => {};
    },
  };
}`,
    tests: [
      { label: 'getState returns the initial snapshot', expr: `createStore({ n: 0 }).getState()`, expected: { n: 0 } },
      { label: 'setState merges and notifies once', expr: `(() => { const s = createStore({ a: 1, b: 2 }); let calls = 0; s.subscribe(() => calls++); s.setState({ a: 5 }); return [s.getState(), calls]; })()`, expected: [{ a: 5, b: 2 }, 1] },
      { label: 'unchanged patch keeps the reference and does not notify', expr: `(() => { const s = createStore({ a: 1 }); const before = s.getState(); let calls = 0; s.subscribe(() => calls++); s.setState({ a: 1 }); return [s.getState() === before, calls]; })()`, expected: [true, 0] },
      { label: 'unsubscribe stops notifications', expr: `(() => { const s = createStore({ a: 1 }); let calls = 0; const off = s.subscribe(() => calls++); off(); s.setState({ a: 2 }); return calls; })()`, expected: 0 },
      { label: 'updater form; old snapshot untouched', expr: `(() => { const s = createStore({ n: 0 }); const old = s.getState(); s.setState(x => ({ n: x.n + 1 })); s.setState(x => ({ n: x.n + 1 })); return [old.n, s.getState().n]; })()`, expected: [0, 2] },
    ],
    solution: `function createStore(initialState) {
  let state = initialState;
  const listeners = new Set();
  return {
    getState: () => state,
    setState(partial) {
      const patch = typeof partial === 'function' ? partial(state) : partial;
      const changed = Object.keys(patch).some(k => !Object.is(state[k], patch[k]));
      if (!changed) return;
      state = { ...state, ...patch };
      [...listeners].forEach(l => l());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}`,
    explanation: `\`useSyncExternalStore(store.subscribe, store.getState)\` calls \`getSnapshot\` during render and after every notification, comparing results with \`Object.is\`. So the snapshot must be **immutable and referentially stable** while nothing changed: mutating in place would never re-render, and returning a fresh object on every call would loop forever. Skipping no-op updates avoids pointless renders, and iterating over a copy of the listeners makes unsubscribing during a notification safe.`,
    better: `With a store like this, components should subscribe to a **slice**: \`useSyncExternalStore(store.subscribe, () => store.getState().count)\` re-renders only when \`count\` changes (a selector returning a primitive is automatically stable). Zustand is essentially this plus selectors. Define \`subscribe\` outside the component (or \`useCallback\`) so React does not resubscribe each render.`,
  },
  {
    id: 'react-explain-colocate-state',
    topic: 'react', type: 'explain', difficulty: 2,
    title: 'Colocate state before you reach for context',
    prompt: `A dashboard re-renders the whole page on every keystroke in a small search box, and the team proposes wrapping everything in \`useMemo\`/\`memo\`. Explain a better first approach and when context or a store is justified.`,
    keyPoints: [
      `Keep state in the lowest component that needs it (colocation); a keystroke then re-renders only that subtree`,
      `If siblings need it, lift it to the nearest common parent, no further`,
      `Pass expensive subtrees as children/props from above so they keep the same element identity and skip re-render`,
      `Context is for truly app-wide, slow-changing values (theme, auth, locale); every consumer re-renders when its value changes`,
      `High-frequency shared state belongs in an external store with selectors (useSyncExternalStore / Zustand), not one big context`,
      `memo/useMemo/useCallback are a later, measured optimisation (or left to the React Compiler)`,
    ],
    modelAnswer: `A parent re-renders its children by default, so state held too high makes everything below it re-render. First move the state down: extract \`<SearchBox>\` that owns its \`query\` state (and only pushes the committed value up on submit or after a transition). If two siblings need the value, lift it to their closest common parent. Another trick: render expensive parts as \`children\` of the stateful wrapper; they are created by the grandparent so React sees identical elements and skips them. Reach for context for values that many distant components read and that rarely change (theme, current user); changing a context value re-renders every consumer, so split contexts and memoize the value. For frequently changing shared state, use an external store with selectors so components subscribe to slices. Only after that do you add \`memo\`, \`useMemo\`, \`useCallback\` guided by the Profiler, or enable the React Compiler.`,
    better: `Before adding any memoization, open the React DevTools Profiler with "Record why each component rendered" and look at the *first* component in the chain: moving its state down usually removes ten memo calls. Reading tip: a \`useState\` at the top of a big page component whose value is used by one small child is a colocation candidate.`,
  },
  {
    id: 'react-explain-render-commit',
    topic: 'react', type: 'explain', difficulty: 3,
    title: 'Render phase vs commit phase',
    prompt: `Describe React's render phase and commit phase. Why must render be pure, and how do StrictMode and concurrent features (transitions, Suspense) rely on that?`,
    keyPoints: [
      `Render phase: React calls your components to compute the next tree; it has no side effects on the DOM and may run more than once`,
      `Commit phase: React applies DOM changes, attaches refs, runs layout effects, then passive effects after paint`,
      `Concurrent rendering can pause, restart or throw away a render (transition interrupted, Suspense), so render must be pure and idempotent`,
      `StrictMode double-invokes render (and mounts effects twice in dev) to expose impurity and missing cleanups`,
      `Side effects belong in event handlers or effects, never in render (no mutation of props/state/outer variables, no fetch/subscribe)`,
    ],
    modelAnswer: `In the render phase React runs component functions (and \`useMemo\` callbacks, reducers, state initializers) to figure out what the UI should look like. It should be a pure calculation from props, state and context, with the same inputs giving the same JSX. Nothing is shown yet and React is free to call it again, pause, or discard the result, which is what makes transitions, Suspense and \`useDeferredValue\` possible. Then the commit phase is synchronous: React updates the DOM, attaches refs, runs layout effects, and later (after paint) passive effects \`useEffect\`. Because render can be repeated, impure code (mutating a module variable, \`array.push\` on props, starting a request) causes bugs such as duplicated work or torn UI. StrictMode in development calls render twice and re-mounts effects to surface exactly those mistakes. Put user-triggered work in event handlers, and syncing with the outside world in effects with cleanup.`,
    better: `A quick purity test when reading a component: "if React called this function twice in a row and threw away the first result, would anything differ or break?" Mutating objects *created during this render* is fine (local variables); mutating anything that existed before render is not. The React Compiler relies on this same assumption to memoize safely.`,
  },
  {
    id: 'react-explain-form-actions',
    topic: 'react', type: 'explain', difficulty: 2,
    title: 'Form actions vs controlled inputs',
    prompt: `Compare a React 19 form using \`<form action={fn}>\` with \`useActionState\` against the classic pattern of controlled inputs plus \`onSubmit\`. When is each appropriate, and what does \`useActionState\` give you?`,
    keyPoints: [
      `With an action, inputs can be uncontrolled; the function receives FormData, so no state or re-render per keystroke`,
      `useActionState(action, initialState) returns [state, formAction, isPending]: the last result (errors/success) and a pending flag`,
      `React runs the action in a transition and resets uncontrolled fields after a successful action (form reset)`,
      `Actions can be server functions, so forms can work before hydration (progressive enhancement)`,
      `Use controlled inputs when you need per-keystroke behavior: live validation, formatting, dependent fields, or a preview`,
      `useFormStatus (react-dom) lets nested buttons read pending state without prop drilling`,
    ],
    modelAnswer: `With the classic pattern each input has a \`useState\`, \`onChange\` re-renders the component per keystroke, and \`onSubmit\` calls \`preventDefault\` and manually tracks \`isSubmitting\` and errors. A React 19 form passes a function to \`<form action={...}>\`: React hands it the \`FormData\`, runs it inside a transition, and \`useActionState(action, initial)\` returns \`[state, formAction, isPending]\` so the returned value (validation errors, a success message) becomes state without extra \`useState\`. Inputs can stay uncontrolled with \`name\`s and \`defaultValue\`, so typing does not re-render, and when the action is a server function the form works even before JavaScript loads. Pair it with \`useOptimistic\` for instant UI and \`useFormStatus\` in child buttons for pending state. Keep controlled inputs where the UI must respond to every keystroke, such as live validation, input masks, or fields that depend on one another.`,
    better: `Return validation errors from the action as data (\`{ errors: { email: 'Invalid' }, values }\`) rather than throwing; echo \`values\` back so \`defaultValue\` can restore what the user typed, since React resets the form after the action. Reading tip: a form with five \`useState\` + \`onChange\` pairs that only read them in \`onSubmit\` is a candidate for uncontrolled inputs plus \`FormData\`.`,
  },
  {
    id: 'react-explain-custom-hooks',
    topic: 'react', type: 'explain', difficulty: 2,
    title: 'What a custom hook is (and is not)',
    prompt: `When should you extract a custom hook, what does it share between components, and what common misconceptions should you avoid?`,
    keyPoints: [
      `A custom hook is a function that calls other hooks, so it shares logic, not state: each call gets its own state`,
      `Extract when stateful logic repeats or when state + effect belong together (useOnlineStatus, useDebouncedValue)`,
      `Name it useX so the linter applies the rules of hooks to it`,
      `Hooks only run at the top level of components or other hooks, never conditionally (use() is the exception)`,
      `Do not wrap one-off effects in a hook with a vague name (useMount); hooks should have a clear purpose and a stable interface`,
      `To share state between components, lift it up, use context, or an external store`,
    ],
    modelAnswer: `A custom hook packages a pattern, such as a subscription with cleanup, debounced state or form logic, behind a function whose name starts with \`use\`. Each component calling it gets **its own independent state and effects**: two components using \`useCounter()\` do not share the count. If they need the same data, the state must live higher up, in context, or in an external store that the hook reads (\`useSyncExternalStore\`). Extract when the logic repeats or when it makes the component read as intent ("useOnlineStatus") instead of mechanics (add listeners, clean up). The \`use\` prefix lets the linter enforce that hooks run unconditionally at the top level and in the same order every render. Avoid lifecycle-flavored wrappers like \`useMount(fn)\`, which hide dependencies from the exhaustive-deps lint and encourage effects that should be event handlers.`,
    better: `Good hook design: take plain inputs, return the minimum (a value, or \`[value, actions]\`), keep returned functions stable if consumers put them in deps, and keep effects inside focused on one external system. Easy to test too: with \`renderHook\` from React Testing Library, or, as in the reducer/store questions here, keep the logic pure and test it without React at all.`,
  },
];
