// React hooks & rendering model. Each question teaches WHEN and WHY, not just syntax.
export default [
  {
    id: 'react-ref-vs-state',
    topic: 'react', type: 'mcq', difficulty: 1,
    title: 'Where do you keep an interval ID?',
    prompt: 'You start a `setInterval` in a component and need its ID later to clear it. The ID is **never shown in the UI**. Where should it live?',
    choices: [
      '`useState` — so React tracks it',
      '`useRef` — a mutable box that survives re-renders without causing one',
      '`useMemo(() => setInterval(...), [])`',
      'A `let` variable at module level, outside the component',
    ],
    answer: 1,
    explanation: '`useRef` gives you `{ current }` that persists for the component\'s lifetime, and writing to it does **not** trigger a render. `useState` would cause a pointless re-render. A module-level variable is shared by *every instance* of the component, so two counters would clobber each other. `useMemo` is a cache hint for pure computations, not a place for side effects.',
    better: 'Rule of thumb: **"Does the UI need to show it?"** → state. **"Do I just need to remember it between renders?"** → ref. Also start/stop the interval inside `useEffect` and clear it in the cleanup, so it never leaks on unmount:\n```\nuseEffect(() => {\n  const id = setInterval(tick, 1000);\n  return () => clearInterval(id);\n}, []);\n```\nWhen the cleanup can see the ID through closure like this, you don\'t even need the ref.',
  },
  {
    id: 'react-batched-setstate',
    topic: 'react', type: 'output', difficulty: 1,
    title: 'Three setCount calls',
    prompt: 'The button starts at `0`. You click it **once**. What number does it display?',
    lang: 'jsx',
    code: `function Counter() {
  const [count, setCount] = useState(0);

  function onClick() {
    setCount(count + 1);
    setCount(count + 1);
    setCount(count + 1);
  }

  return <button onClick={onClick}>{count}</button>;
}`,
    answer: '1',
    explanation: '`count` is a constant **snapshot** for this render: it is `0` in all three calls, so you queue "set to 1" three times. React batches them into one re-render, which shows `1`.',
    better: 'When the next value depends on the previous one, use the **updater form**, which receives the latest queued value:\n```\nsetCount(c => c + 1);\nsetCount(c => c + 1);\nsetCount(c => c + 1); // → 3\n```\nReading tip: whenever you see `setX(x ...)` written more than once, or inside a callback that may run later (timers, sockets), suspect a stale snapshot.',
  },
  {
    id: 'react-effect-deps-diff',
    topic: 'react', type: 'diff', difficulty: 2,
    title: 'PR: "fix double fetching"',
    prompt: 'A teammate opens this PR saying "the profile was fetching twice in dev, fixed it". What does this change actually break?',
    diff: `--- a/components/Profile.tsx
+++ b/components/Profile.tsx
@@ -4,9 +4,9 @@ export function Profile({ userId }: { userId: string }) {
   const [user, setUser] = useState<User | null>(null);

   useEffect(() => {
     fetchUser(userId).then(setUser);
-  }, [userId]);
+  }, []);

   return user ? <Card user={user} /> : <Spinner />;
 }`,
    choices: [
      'Nothing — this is the correct fix for double fetching',
      'A new `userId` prop no longer triggers a refetch',
      'It causes an infinite render loop',
      'It throws because `userId` is undefined on first render',
    ],
    answer: 1,
    explanation: 'With `[]` the effect runs only on mount, so it captures the **first** `userId` forever. Navigating from user A to user B re-renders `Profile` with a new prop but never refetches. The "double fetch" was React **StrictMode** in development deliberately mounting → unmounting → mounting to surface missing cleanups; it does not happen in production.',
    better: 'Keep `[userId]` and make the effect safe to run twice by ignoring stale responses:\n```\nuseEffect(() => {\n  let ignore = false;\n  fetchUser(userId).then(u => { if (!ignore) setUser(u); });\n  return () => { ignore = true; };\n}, [userId]);\n```\nBetter still in real apps: TanStack Query / SWR, or fetch in a Next.js Server Component. Reviewing tip: **a dependency removed from an effect array is a red flag** — ask "what value is now frozen?"',
  },
  {
    id: 'react-usecallback-memo',
    topic: 'react', type: 'mcq', difficulty: 2,
    title: 'useCallback that does nothing',
    prompt: 'You wrapped `handleSelect` in `useCallback` with correct deps and pass it to `<Row onSelect={handleSelect} />`, but React DevTools shows `Row` still re-renders every time the parent renders. Most likely reason?',
    choices: [
      '`Row` isn\'t wrapped in `React.memo`',
      '`useCallback` only works with an empty dependency array',
      'Functions can\'t be memoized; only values can',
      'You need `useMemo` instead of `useCallback` for event handlers',
    ],
    answer: 0,
    explanation: 'By default a child re-renders whenever its parent re-renders. `useCallback` only keeps the **function identity** stable; that only pays off when someone *compares* it: `React.memo` on the child, or a dependency array of an effect/memo that uses it. On its own, `useCallback` just adds overhead.',
    better: 'Use `useCallback` when (1) the function is passed to a `memo`ized child, or (2) it is a dependency of `useEffect`/`useMemo`. Otherwise skip it. (`useCallback(fn, deps)` is literally `useMemo(() => fn, deps)`.) If you use the **React Compiler**, it does this memoization automatically and you can delete most manual `useCallback`/`useMemo`.',
  },
  {
    id: 'react-when-not-effect',
    topic: 'react', type: 'explain', difficulty: 2,
    title: 'You might not need an effect',
    prompt: 'Explain at least **three situations** where developers reach for `useEffect` but shouldn\'t, and what to do instead in each.',
    keyPoints: [
      'Deriving data from props/state (e.g. fullName, filtered list) → compute it during render (useMemo if expensive), don\'t sync it into state with an effect',
      'Responding to a user event (submit, click → POST/toast) → do it in the event handler, not an effect watching state',
      'Resetting component state when a prop changes → give the component a `key` so React remounts it',
      'Chains of effects that set state that trigger other effects → collapse into one event handler or derived values',
      'Effects ARE for syncing with external systems: subscriptions, timers, DOM APIs, network connections',
    ],
    modelAnswer: 'Effects are an escape hatch for synchronizing with things outside React (sockets, timers, browser APIs, third-party widgets). Misuses: (1) `useEffect(() => setFullName(first + " " + last), [first, last])` — just compute `const fullName = first + " " + last` during render; it avoids an extra render and stale frames. (2) Sending a POST because `submitted` became true — put the request in the submit handler; the effect version re-fires on remounts and is hard to follow. (3) Clearing a comment draft when `postId` changes — render `<Comment key={postId} />` so state resets naturally. (4) Effect chains (A sets B, B effect sets C) — compute in one place. The question to ask: "is this caused by the component being displayed (effect) or by a specific user interaction (handler)?"',
    better: 'Mental model to keep: **render = pure calculation, handlers = things the user did, effects = sync with the outside world.** When reading code, every `useEffect` that only calls `setState` with values computed from props/state is a refactor candidate.',
  },
  {
    id: 'react-search-race',
    topic: 'react', type: 'mcq', difficulty: 2,
    title: 'Search results flicker to the wrong query',
    prompt: 'A search box fetches on every keystroke inside `useEffect(..., [query])`. Users type "react" fast and sometimes see results for "rea". Best fix?',
    choices: [
      'Add `query` to a `useRef` and read it after the fetch',
      'Abort or ignore the stale request in the effect cleanup',
      'Wrap the fetch in `useCallback`',
      'Use `useLayoutEffect` so it runs earlier',
    ],
    answer: 1,
    explanation: 'Responses can arrive out of order: the request for "rea" may finish after "react". When `query` changes, React runs the previous effect\'s **cleanup** first; that\'s exactly where you cancel or invalidate the old request.',
    better: '```\nuseEffect(() => {\n  const ctrl = new AbortController();\n  fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: ctrl.signal })\n    .then(r => r.json()).then(setResults)\n    .catch(e => { if (e.name !== "AbortError") setError(e); });\n  return () => ctrl.abort();\n}, [query]);\n```\nAdd **debouncing** (≈250ms) on top to avoid sending a request for every keystroke. Same race exists on the server with WebSocket messages and retries — always ask "what if these complete out of order?"',
  },
  {
    id: 'react-effect-cleanup-order',
    topic: 'react', type: 'output', difficulty: 2,
    title: 'Effect cleanup order',
    prompt: 'The component mounts with `id=1`, then re-renders with `id=2` (no StrictMode). Write the **three log lines in order**, separated by commas.',
    lang: 'jsx',
    code: `function Channel({ id }) {
  useEffect(() => {
    console.log('subscribe', id);
    return () => console.log('unsubscribe', id);
  }, [id]);
  return null;
}`,
    answer: 'subscribe 1, unsubscribe 1, subscribe 2',
    explanation: 'When a dependency changes, React runs the **previous** effect\'s cleanup (which closed over `id = 1`) before running the new effect with `id = 2`. Each render\'s effect and cleanup see that render\'s props.',
    better: 'This is why cleanup is the right place to unsubscribe from sockets/channels: each effect "owns" its own subscription. In StrictMode dev you\'d see `subscribe 1, unsubscribe 1, subscribe 1` first; if your code breaks under that, your cleanup is missing something.',
  },
  {
    id: 'react-usememo-when',
    topic: 'react', type: 'mcq', difficulty: 2,
    title: 'A good use of useMemo',
    prompt: 'Which one is a **worthwhile** `useMemo`?',
    choices: [
      '`const total = useMemo(() => price * qty, [price, qty])`',
      'Filter+sort of 10k rows passed to a `memo` `<Table>`',
      '`const style = useMemo(() => ({ color: "red" }), [])` in a component rendered once',
      '`const data = useMemo(() => fetch("/api"), [])` to fetch once',
    ],
    answer: 1,
    explanation: 'useMemo pays off when the computation is **expensive** (filter+sort of 10k rows) and/or the result\'s **identity** matters to a memoized child or an effect dependency. Multiplying two numbers is cheaper than the memo bookkeeping. Fetching in useMemo is a side effect during render: never do that.',
    better: 'Measure first (React Profiler, `console.time`). If the list is huge, also consider virtualization (`@tanstack/react-virtual`). An object/array literal created inline is a new reference every render: that\'s the usual reason a `memo` child or an effect re-runs unexpectedly.',
  },
  {
    id: 'react-index-key',
    topic: 'react', type: 'mcq', difficulty: 2,
    title: 'Draft text jumps to the wrong row',
    prompt: 'A todo list renders `todos.map((t, i) => <TodoRow key={i} todo={t} />)`. Each row has its own `useState` draft input. After deleting the **first** todo, the second todo shows the deleted one\'s draft. Why?',
    choices: [
      'State is shared between all rows because they use the same component',
      'Index keys make React match rows by position',
      'Deleting from an array mutates state, which React doesn\'t detect',
      '`useState` resets only on page reload',
    ],
    answer: 1,
    explanation: 'Keys tell React **which item is which** across renders. After deleting index 0, the old item at index 1 now has key 0, so React reuses the component (and its state) that belonged to the deleted item.',
    better: 'Use a stable, unique ID from the data: `key={t.id}`. Index keys are only OK for static lists that never reorder, insert, or delete. Bonus trick: changing a component\'s `key` on purpose is the idiomatic way to **reset** its state.',
  },
  {
    id: 'react-layout-effect',
    topic: 'react', type: 'mcq', difficulty: 3,
    title: 'Tooltip flashes in the wrong spot',
    prompt: 'A tooltip measures its own size with `getBoundingClientRect()` in `useEffect` and then repositions. Users see it flash at the wrong place for one frame. What fixes the flicker?',
    choices: [
      'Measure in `useLayoutEffect` instead',
      'Add the tooltip size to the dependency array',
      'Use `useRef` instead of state for the position',
      'Wrap the tooltip in `React.memo`',
    ],
    answer: 0,
    explanation: '`useEffect` runs after paint, so the user briefly sees the first layout. `useLayoutEffect` runs synchronously after the DOM updates but before paint; the setState inside it re-renders before anything is shown.',
    better: 'Use `useLayoutEffect` only for measure-then-adjust DOM work; it blocks painting, so keep it cheap. It does not run on the server; for SSR, render a hidden/neutral state first. Often CSS (anchor positioning, `position: sticky`, flex) removes the need to measure at all.',
  },
];
