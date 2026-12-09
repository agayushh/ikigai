// More nextjs questions. Same shape as the core files; see server/content/README.md.
export default [
  // ───────────── MCQ ─────────────
  {
    id: 'next-props-function',
    topic: 'nextjs', type: 'mcq', difficulty: 1,
    title: 'Props across the boundary',
    prompt: 'A Server Component renders a Client Component `<Table rows={rows} onSelect={...} />`. Which prop value **cannot** be sent across the server-to-client boundary?',
    choices: [
      'A plain object whose values are strings and numbers',
      'An array of ids loaded from the database',
      'An inline arrow function like `onSelect={(id) => log(id)}`',
      'A string containing pre-formatted text for display',
    ],
    answer: 2,
    explanation: 'Props crossing the boundary are serialized into the RSC payload. Plain data (objects, arrays, strings, numbers) works, but an ordinary function cannot be serialized, so Next throws "Functions cannot be passed directly to Client Components". The one exception is a Server Action (a function marked `"use server"`), which is sent as a reference to a server endpoint.',
    better: 'Move the handler into the client component (it owns the interactivity anyway), or pass a Server Action if the click must run server code. Code-reading tip: when you see a `"use client"` import receiving props, scan each prop and ask "is this plain data?"',
  },
  {
    id: 'next-server-in-client',
    topic: 'nextjs', type: 'mcq', difficulty: 1,
    title: 'Server content inside a client wrapper',
    prompt: 'A client `<Modal>` needs to display the output of an async server component `<CartContents />`. A client file cannot import it usefully. What works?',
    choices: [
      'Render `<Modal><CartContents /></Modal>` from a server parent and let Modal render `children`',
      'Add `"use server"` at the top of `CartContents` so it stays on the server',
      'Wrap `CartContents` in `React.lazy` inside the Modal file',
      'Call `CartContents()` as a plain function inside the Modal body',
    ],
    answer: 0,
    explanation: 'A server parent composes both: it renders `<CartContents />` on the server and hands the result to the client Modal as `children` (a slot). The Modal never imports the server component, so it stays server-rendered. Importing a server component into a client file turns it into client code, where `async` components are not supported. `"use server"` marks Server Actions, not components.',
    better: 'Remember the rule: the boundary is decided by **imports**, not by the render tree. Props/children are the escape hatch. In code review, look for client files importing big data-fetching components: that is usually the bug.',
  },
  {
    id: 'next-server-only-pkg',
    topic: 'nextjs', type: 'mcq', difficulty: 1,
    title: 'What does import "server-only" do?',
    prompt: 'A data module starts with `import "server-only";`. What does that line give you?',
    choices: [
      'It encrypts values before they are sent to the browser',
      'It makes every function in the file a Server Action',
      'It marks the module as a route handler for the API layer',
      'It causes a build error if a client module imports this file',
    ],
    answer: 3,
    explanation: '`server-only` is a guard package that throws at build time when the module ends up in the client bundle. It protects secrets and DB code from an accidental import chain like `Button.tsx -> utils.ts -> db.ts`. It does not encrypt anything and has nothing to do with Server Actions.',
    better: 'Put it at the top of `lib/db.ts`, `lib/auth.ts` and any file reading `process.env` secrets. Its sibling `client-only` guards the reverse. Cheap insurance against AI-generated code that imports "whatever works".',
  },
  {
    id: 'next-loading-tsx',
    topic: 'nextjs', type: 'mcq', difficulty: 1,
    title: 'What loading.tsx really is',
    prompt: 'You add `app/dashboard/loading.tsx` next to a slow async `page.tsx`. What does Next.js do with it?',
    choices: [
      'Runs it as a separate route that the browser polls until the data is ready',
      'Wraps the page in a Suspense boundary using the file as the fallback',
      'Blocks navigation until the page finishes, then shows this file briefly',
      'Replaces the page permanently once the first byte has been sent',
    ],
    answer: 1,
    explanation: '`loading.tsx` is sugar for `<Suspense fallback={<Loading />}>` around the page (inside the layout). The layout and fallback are sent immediately and the page content streams in when ready, so the user sees something instantly and navigation is not blocked.',
    better: 'It is coarse: the whole page waits behind one fallback. For finer control, put your own `<Suspense>` around just the slow component so the fast parts of the page render right away.',
  },
  {
    id: 'next-image-dimensions',
    topic: 'nextjs', type: 'mcq', difficulty: 1,
    title: 'Why next/image wants width and height',
    prompt: 'For a remote image, `<Image src={url} alt="..." />` errors until you give `width` and `height` (or `fill`). Why?',
    choices: [
      'The server resizes the image once and stores that size forever',
      'Browsers refuse to decode images that lack explicit pixel sizes',
      'Next reserves the space up front so the layout does not shift on load',
      'The sizes are used as the file name for the optimizer cache',
    ],
    answer: 2,
    explanation: 'Without known dimensions the browser cannot reserve space, so content jumps when the image arrives (layout shift, bad CLS). Next also uses the intrinsic size to generate a responsive `srcset`, lazy-loads below the fold and serves modern formats like WebP/AVIF. Statically imported local images get their size automatically.',
    better: 'Use `fill` with a sized parent for unknown aspect ratios, set `priority` (or `preload` in newer versions) only on the above-the-fold hero image (LCP), and add remote hosts to `images.remotePatterns` so the optimizer cannot be abused as an open proxy.',
  },
  {
    id: 'next-public-inline-build',
    topic: 'nextjs', type: 'mcq', difficulty: 2,
    title: 'Changing NEXT_PUBLIC_API_URL after build',
    prompt: 'You build a Docker image with `NEXT_PUBLIC_API_URL=https://staging.api`. In production you start the container with `NEXT_PUBLIC_API_URL=https://api`. Client code still calls staging. Why?',
    choices: [
      'The variable must be re-exported from `next.config.js` first',
      '`NEXT_PUBLIC_*` values are inlined into the JS at build time',
      'Browsers cache environment variables between deployments',
      'Only variables declared in `.env.production` can be overridden',
    ],
    answer: 1,
    explanation: 'For client code, `process.env.NEXT_PUBLIC_X` is textually replaced with its value during `next build`. Changing the env var at runtime does nothing for already-built client bundles. Server-side code reads the real `process.env` at runtime.',
    better: 'Either build one image per environment, or serve runtime config: read a non-public variable in a Server Component or route handler and pass it down as a prop. Treat everything with the `NEXT_PUBLIC_` prefix as public text in your JS.',
  },
  {
    id: 'next-cookies-dynamic',
    topic: 'nextjs', type: 'mcq', difficulty: 2,
    title: 'What cookies() does to a route',
    prompt: 'In Next 15 (default config), a deep child Server Component of `/pricing` calls `const c = await cookies()`. What changes for that route?',
    choices: [
      'It is rendered per request (dynamic) instead of being prerendered',
      'It still prerenders at build time and patches cookies in later',
      'It becomes a Client Component because cookies need the browser',
      'Nothing changes, since cookies are read lazily after the response',
    ],
    answer: 0,
    explanation: 'Request-time APIs (`cookies()`, `headers()`, `searchParams`, `connection()`) cannot be known at build time, so using one anywhere in the tree opts the whole route into dynamic rendering. In Next 15 they are async, so you must `await` them (sync access was removed in 15/16). With the newer `cacheComponents` model you instead wrap such parts in `<Suspense>` and keep the rest static.',
    better: 'Read cookies in the smallest possible component, ideally behind `<Suspense>`, so the shell stays fast. In review, treat `cookies()`/`headers()` in a root `layout.tsx` as a red flag: it silently makes the whole app dynamic.',
  },
  {
    id: 'next-fetch-default-15',
    topic: 'nextjs', type: 'mcq', difficulty: 2,
    title: 'fetch caching after upgrading to 15',
    prompt: 'After upgrading from Next 14 to Next 15, a page that calls `fetch("https://api.x.com/rates")` stops showing stale rates. What changed?',
    choices: [
      '`fetch` responses are no longer cached by default; opt in with `cache: "force-cache"`',
      '`fetch` is now cached for 60 seconds by default across all routes',
      'The data cache moved to the browser, so each user gets fresh data',
      'Server Components now ignore the `revalidate` route segment option',
    ],
    answer: 0,
    explanation: 'In Next 14 an un-annotated `fetch` was cached (`force-cache`) indefinitely, which surprised many people. Next 15 flipped the default: `fetch` is **not** cached unless you opt in with `cache: "force-cache"` or `next: { revalidate: n }`. GET route handlers also stopped being cached by default.',
    better: 'Be explicit instead of relying on defaults, which change between versions: `fetch(url, { next: { revalidate: 300, tags: ["rates"] } })`. When reading old code, check the Next version in `package.json` before reasoning about caching.',
  },
  {
    id: 'next-template-vs-layout',
    topic: 'nextjs', type: 'mcq', difficulty: 2,
    title: 'template.tsx vs layout.tsx',
    prompt: 'A feedback form in a shared wrapper keeps its typed text when users navigate between sibling pages. You want it reset on every navigation. Which change does that?',
    choices: [
      'Add `export const dynamic = "force-dynamic"` to the wrapper',
      'Call `router.refresh()` on every route change',
      'Move the wrapper from `layout.tsx` to `template.tsx`',
      'Wrap the layout in `<Suspense>` with a changing key',
    ],
    answer: 2,
    explanation: 'Layouts persist across navigations between their children: they do not re-render or lose state. A `template.tsx` creates a **new instance** for each child on navigation, so state is reset, effects re-run and enter animations can replay. Use layouts by default, templates for per-navigation behaviour.',
    better: 'Default to `layout.tsx`; reach for `template.tsx` for page-view logging in effects, enter/exit animations or resetting form state. Alternative for one component: give it a `key` derived from the pathname.',
  },
  {
    id: 'next-route-groups',
    topic: 'nextjs', type: 'mcq', difficulty: 2,
    title: 'Why folders named (marketing)?',
    prompt: 'The repo has `app/(marketing)/about/page.tsx` and `app/(app)/dashboard/page.tsx`, each group with its own `layout.tsx`. What is the point of the parenthesised folders?',
    choices: [
      'They hide the pages from search engines and the sitemap',
      'They run their code only in the Edge runtime',
      'They add `/marketing` and `/app` as URL prefixes',
      'They group routes under different layouts without changing URLs',
    ],
    answer: 3,
    explanation: 'Route groups are organisational only: the folder name is omitted from the URL (`/about`, `/dashboard`). Their main use is giving subsets of routes different layouts (marketing site vs authenticated app), or splitting several root layouts, without nesting URLs.',
    better: 'Use groups to separate concerns (public vs authed shells, different `<html>` roots) and keep sensitive layouts out of public pages. Two groups defining the same URL cause a build error, which is a good thing to know when scanning a tree.',
  },
  {
    id: 'next-generate-static-params',
    topic: 'nextjs', type: 'mcq', difficulty: 2,
    title: 'generateStaticParams on /blog/[slug]',
    prompt: '`app/blog/[slug]/page.tsx` exports `generateStaticParams` returning the 50 latest slugs. A user requests `/blog/brand-new-post`, which was not in that list (default config). What happens?',
    choices: [
      'A 404 page is returned because only listed params are valid',
      'It renders on demand on first request, then is cached for later visitors',
      'The build fails because the list of params must be complete',
      'The request is redirected to the nearest listed slug',
    ],
    answer: 1,
    explanation: '`generateStaticParams` tells Next which pages to prerender at build time. Params outside the list are still handled: with the default `dynamicParams = true` they render on demand at request time and are then cached. Setting `export const dynamicParams = false` makes unknown params return 404.',
    better: 'Prerender the hot subset (popular posts) at build time and let the long tail render on demand, which keeps builds fast. Use `dynamicParams = false` only when the set of valid slugs is closed (e.g. locales).',
  },
  {
    id: 'next-action-ui-guard',
    topic: 'nextjs', type: 'mcq', difficulty: 2,
    title: 'Hiding the delete button',
    prompt: 'The admin page only renders `<DeleteButton />` for admins. The button calls a Server Action `deletePost(id)` that has no checks inside. Is this safe?',
    choices: [
      'Yes, because Server Actions are private functions inside the bundle',
      'Yes, because Next signs each action call with the user session',
      'No, because forms in Server Components skip CSRF protection',
      'No, actions are public endpoints, so any user can call it directly',
    ],
    answer: 3,
    explanation: 'Every exported `"use server"` function becomes an HTTP POST endpoint with an ID. Anyone can replay or craft that request (curl, devtools) whether or not a button is rendered. Hiding UI is not authorization. (Next does add Origin checks and encrypted IDs for unused actions, but that is not an auth system.)',
    better: 'Authorize and validate inside the action: `const s = await auth(); if (s?.role !== "admin") throw new Error("Forbidden"); const { id } = z.object({ id: z.string().uuid() }).parse(input);`. Treat actions like route handlers when reviewing.',
  },
  {
    id: 'next-runtime-choice',
    topic: 'nextjs', type: 'mcq', difficulty: 2,
    title: 'Edge or Node runtime?',
    prompt: 'A route handler connects to Postgres with the `pg` driver (raw TCP sockets) and uses `fs` to read a template. Which runtime setting fits?',
    choices: [
      '`export const runtime = "edge"` for the lowest latency',
      '`export const runtime = "nodejs"`, the default full Node runtime',
      '`export const runtime = "browser"` so sockets are available',
      'Either one, since both support every Node built-in',
    ],
    answer: 1,
    explanation: 'The Edge runtime is a restricted, Web-standard environment (fetch, Request/Response, Web Crypto) with no `fs`, no raw TCP and only a subset of Node APIs. Drivers like `pg` and anything using `fs` need the Node.js runtime, which is the default for App Router.',
    better: 'Stay on Node unless you have measured a need for edge (global low latency, tiny logic). Edge helps most for auth redirects or header rewrites, and with HTTP-based databases. Always check which runtime a file declares before debugging "module not found: fs".',
  },
  {
    id: 'next-link-prefetch',
    topic: 'nextjs', type: 'mcq', difficulty: 2,
    title: 'How next/link prefetching behaves',
    prompt: 'In a production build, what does a default `<Link href="/pricing">` do?',
    choices: [
      'It fetches the target only after the user clicks, to save bandwidth',
      'It prefetches the target route when the link enters the viewport',
      'It prefetches every route in the app on first page load',
      'It prefetches only when the user hovers for at least one second',
    ],
    answer: 1,
    explanation: '`<Link>` prefetches the linked route in the background when it becomes visible in the viewport (production only: dev does not prefetch), so clicking feels instant. For dynamic routes, only the shared layout up to the nearest `loading` boundary is prefetched. You can turn it off with `prefetch={false}`.',
    better: 'Disable prefetching on long lists of links (huge tables, infinite feeds) to avoid a request storm, and test navigation speed with `next build && next start`, not `next dev`.',
  },
  {
    id: 'next-auth-middleware-only',
    topic: 'nextjs', type: 'mcq', difficulty: 3,
    title: 'Is middleware enough for auth?',
    prompt: 'The team protects `/admin/*` only through a `middleware.ts` redirect and does no checks in pages, actions or route handlers. Why is this fragile? (Next 16 renamed middleware to `proxy`; the argument is the same.)',
    choices: [
      'Middleware cannot read cookies, so it can only check URLs',
      'Middleware always runs after the page, so data is already rendered',
      'Matcher gaps or bypass bugs skip it, so data access needs its own check',
      'Middleware can only redirect to external domains, never within the app',
    ],
    answer: 2,
    explanation: 'Middleware is an optimistic, early filter: it only runs for paths in its `matcher` (easy to miss `/api`, `_next/data`, new routes), and framework bugs have allowed bypasses (e.g. the 2025 `x-middleware-subrequest` issue). Server Actions are also reachable by direct POST to the page URL. Real authorization must sit next to the data.',
    better: 'Defence in depth: middleware/proxy for cheap redirects, plus a `verifySession()` in a data-access layer that every page, action and route handler calls. Reviewing a PR that adds a protected route? Search for where the **data** is read and see whether the check is there.',
  },
  {
    id: 'next-use-cache-args',
    topic: 'nextjs', type: 'mcq', difficulty: 3,
    title: '"use cache" and per-user data',
    prompt: 'In a recent Next version with `cacheComponents` enabled, `getInvoices()` is marked `"use cache"` and calls `cookies()` inside to find the user. What is the right fix?',
    choices: [
      'Add `cacheLife("max")` so that the cookies become part of the key',
      'Mark the function `"use client"` so cookies are read in the browser',
      'Read the user id outside, then pass it as an argument to the cached function',
      'Disable the cache for the whole route using `export const dynamic = "auto"`',
    ],
    answer: 2,
    explanation: 'A `"use cache"` function must not read request-time data like `cookies()` or `headers()` directly: the cached result would be shared with other users. Arguments (and closed-over serializable values) become part of the cache key, so read the cookie in an uncached parent and pass `userId` in; each user then gets their own entry.',
    better: '```ts\nasync function Invoices() {\n  const userId = await getUserId(); // uses cookies(), uncached\n  return <List rows={await getInvoices(userId)} />;\n}\nasync function getInvoices(userId: string) {\n  "use cache";\n  cacheTag(`invoices:${userId}`);\n  return db.invoice.findMany({ where: { userId } });\n}\n```\nTag with the same id so `revalidateTag` can purge exactly one user.',
  },
  {
    id: 'next-parallel-default',
    topic: 'nextjs', type: 'mcq', difficulty: 3,
    title: 'Parallel route slot gives 404 on refresh',
    prompt: 'You have `app/@modal/(.)photo/[id]/page.tsx` and `app/layout.tsx` rendering `{modal}`. Navigating via a link works, but a hard refresh on an unrelated URL such as `/settings` shows a 404. What is usually missing?',
    choices: [
      'A `default.tsx` in `app/@modal` that renders `null` for unmatched URLs',
      'A `loading.tsx` file at the root of the app folder',
      '`export const dynamic = "force-static"` in `layout.tsx`',
      'A matching `app/photo/[id]/page.tsx` marked as the intercepting route',
    ],
    answer: 0,
    explanation: 'During soft navigation Next remembers each slot\'s active state, but on a hard load it cannot know what a slot should show for a URL the slot has no page for. Without a `default.tsx` the slot falls back to a 404. A `default.tsx` returning `null` says "render nothing here". (A real `photo/[id]` page is also needed for the direct-URL case, but it is not what breaks `/settings`.)',
    better: 'For every `@slot` folder add `default.tsx` returning `null` (and one for the parent when needed). When reading a parallel/intercepting route setup, list: the slots, their `default`s, and the real route that the intercepted URL resolves to on refresh.',
  },
  {
    id: 'next-hydration-timestamp',
    topic: 'nextjs', type: 'mcq', difficulty: 2,
    title: 'Hydration mismatch with dates',
    prompt: 'A client component renders `<span>{new Date().toLocaleTimeString()}</span>`. The console shows "Hydration failed because the server rendered text didn\'t match the client". What is the best fix?',
    choices: [
      'Render a stable placeholder first, then set the time inside `useEffect`',
      'Wrap the whole page in `try/catch` around `hydrateRoot`',
      'Change `"use client"` to `"use server"` for this component',
      'Add `async` to the component so React waits for the time',
    ],
    answer: 0,
    explanation: 'Client components are also rendered on the server for the initial HTML. The server and browser compute different times (and may use different locales/timezones), so React sees different markup during hydration. Anything that differs between server and client (`Date.now`, `Math.random`, `window`, locale formatting) must be deferred to an effect or made deterministic.',
    better: 'For a one-off timestamp, `<time suppressHydrationWarning>` is acceptable; for real UI state use `useEffect`/`useSyncExternalStore`. Other classic causes: invalid HTML nesting (`<div>` in `<p>`), browser extensions modifying the DOM, and reading `localStorage` during render.',
  },

  // ───────────── DIFF ─────────────
  {
    id: 'next-diff-action-idor',
    topic: 'nextjs', type: 'diff', difficulty: 2,
    title: 'PR: "let users update their email"',
    prompt: 'What is the most serious problem with this change?',
    diff: `--- /dev/null
+++ b/app/settings/actions.ts
@@ -0,0 +1,9 @@
+'use server';
+import { db } from '@/lib/db';
+
+export async function updateEmail(formData: FormData) {
+  const userId = formData.get('userId') as string;
+  const email = formData.get('email') as string;
+  await db.user.update({ where: { id: userId }, data: { email } });
+}
--- a/app/settings/page.tsx
+++ b/app/settings/page.tsx
@@ -8,3 +8,5 @@
-  return <h1>Settings</h1>;
+  return (
+    <form action={updateEmail}>
+      <input type="hidden" name="userId" value={user.id} />
+      <input name="email" defaultValue={user.email} />`,
    choices: [
      'The hidden field makes the form fail when JavaScript is disabled',
      'Anyone can POST another userId and change that account\'s email',
      '`formData.get` returns null, so the update always throws an error',
      'Server Actions cannot call the database without an API route',
    ],
    answer: 1,
    explanation: 'The action trusts a client-supplied `userId` (an IDOR), with no session check and no validation of `email`. Because actions are public endpoints, an attacker can send any `userId` directly. Identity must come from the server-side session, never from form fields.',
    better: '```ts\nconst session = await auth();\nif (!session) throw new Error("Unauthorized");\nconst { email } = z.object({ email: z.string().email() }).parse(Object.fromEntries(formData));\nawait db.user.update({ where: { id: session.userId }, data: { email } });\n```\nScan-reading habit: in every action, ask "where does the **identity** come from?" Anything from `formData`/args is attacker-controlled.',
  },
  {
    id: 'next-diff-leak-user',
    topic: 'nextjs', type: 'diff', difficulty: 3,
    title: 'PR: "show avatar in the profile menu"',
    prompt: 'What does this change leak?',
    diff: `--- a/app/(app)/layout.tsx
+++ b/app/(app)/layout.tsx
@@ -3,8 +3,9 @@
 export default async function Layout({ children }) {
-  const user = await getUser();
+  const user = await getUser(); // returns the full DB row
   return (
     <>
-      <Header name={user.name} />
+      <ProfileMenu user={user} />
       {children}
--- a/components/ProfileMenu.tsx
+++ b/components/ProfileMenu.tsx
@@ -1,3 +1,4 @@
+'use client';
 export function ProfileMenu({ user }) {
   const [open, setOpen] = useState(false);`,
    choices: [
      'Every field of the user row, even `passwordHash`, ends up in page HTML',
      'Only the avatar URL, which is public anyway, so nothing sensitive',
      'The layout now re-fetches the user on every client-side navigation',
      'The session cookie, since client components can read all cookies',
    ],
    answer: 0,
    explanation: 'Everything passed as a prop to a Client Component is serialized into the RSC payload / initial HTML, so the browser receives the **whole object**: password hash, email, internal flags, tokens. `Header name={user.name}` only exposed one field.',
    better: 'Pass only what the UI needs: `<ProfileMenu name={user.name} avatar={user.avatarUrl} />`, or return a DTO from the data layer (`getPublicUser()`). React also offers `experimental_taintObjectReference` as a safety net. Review habit: every prop entering a `"use client"` file is public.',
  },
  {
    id: 'next-diff-async-client',
    topic: 'nextjs', type: 'diff', difficulty: 2,
    title: 'PR: "add a like counter to the post page"',
    prompt: 'What happens when this runs?',
    diff: `--- a/app/posts/[id]/page.tsx
+++ b/app/posts/[id]/page.tsx
@@ -1,9 +1,14 @@
+'use client';
+import { useState } from 'react';
 import { getPost } from '@/lib/posts';

 export default async function Page({ params }) {
   const { id } = await params;
   const post = await getPost(id);
+  const [likes, setLikes] = useState(post.likes);
   return (
     <article>
       <h1>{post.title}</h1>
+      <button onClick={() => setLikes(likes + 1)}>{likes}</button>`,
    choices: [
      'It works, since state hooks are allowed in async components',
      'It errors: a Client Component cannot be async, and getPost would leak',
      'It renders but the counter resets whenever the post is fetched again',
      'It builds fine and only breaks once the page is statically exported',
    ],
    answer: 1,
    explanation: '`"use client"` turns the whole page into a Client Component, and async Client Components are not supported, so it errors. Even if it worked, the data-fetching code would now ship to the browser. Hooks and `await` for data belong in different component types.',
    better: 'Split it: keep `page.tsx` as an async Server Component that fetches, and extract `LikeButton.tsx` (`"use client"`, takes `initial` as a prop). The client boundary should wrap the smallest interactive piece, not the page.',
  },
  {
    id: 'next-diff-waterfall',
    topic: 'nextjs', type: 'diff', difficulty: 2,
    title: 'PR: "show orders and recommendations"',
    prompt: 'What is the performance issue in this page?',
    diff: `--- a/app/account/page.tsx
+++ b/app/account/page.tsx
@@ -1,8 +1,10 @@
 export default async function Page() {
   const session = await auth();
-  const orders = await getOrders(session.userId);
+  const orders = await getOrders(session.userId);
+  const recs = await getRecommendations(session.userId);
   return (
     <>
       <Orders items={orders} />
+      <Recs items={recs} />
     </>`,
    choices: [
      'Server Components cannot call two data functions in one render',
      'The two independent queries run one after another instead of together',
      '`auth()` must be called twice, once for each of the data queries',
      'Recommendations should be fetched in a client component using SWR',
    ],
    answer: 1,
    explanation: 'The second `await` starts only after the first finishes, so latency adds up (a request waterfall). `getRecommendations` does not depend on `orders`, so the two can run concurrently. (The dependency on `session` is real and fine.)',
    better: '```ts\nconst [orders, recs] = await Promise.all([\n  getOrders(session.userId),\n  getRecommendations(session.userId),\n]);\n```\nEven better, render `<Recs />` as its own async component inside `<Suspense>` so slow recommendations never block the orders.',
  },
  {
    id: 'next-diff-public-secret',
    topic: 'nextjs', type: 'diff', difficulty: 1,
    title: 'PR: "fix undefined API key in the widget"',
    prompt: 'The widget (a client component) was getting `undefined`. What is wrong with this "fix"?',
    diff: `--- a/.env.local
+++ b/.env.local
@@ -1,2 +1,2 @@
-OPENAI_API_KEY=sk-live-abc123
+NEXT_PUBLIC_OPENAI_API_KEY=sk-live-abc123
--- a/components/Chat.tsx
+++ b/components/Chat.tsx
@@ -4,3 +4,3 @@
-  const key = process.env.OPENAI_API_KEY;
+  const key = process.env.NEXT_PUBLIC_OPENAI_API_KEY;`,
    choices: [
      'The prefix is only honoured in `.env.production`, not `.env.local`',
      'The key is now embedded in the client JS, readable by anybody',
      'Variables with that prefix are limited to 32 characters in length',
      'The key will work in dev but be rotated automatically in builds',
    ],
    answer: 1,
    explanation: '`NEXT_PUBLIC_` vars are inlined into the browser bundle at build time, so the live secret is now visible to every visitor and must be considered leaked (rotate it). The `undefined` was Next correctly protecting the secret.',
    better: 'Keep the key server-side: the Chat component posts to a route handler or Server Action that calls the provider, adds auth and rate limiting, and streams back the result. Scan `.env*` diffs for any `NEXT_PUBLIC_` name containing KEY, SECRET or TOKEN.',
  },
  {
    id: 'next-diff-webhook',
    topic: 'nextjs', type: 'diff', difficulty: 2,
    title: 'PR: "fulfil orders from payment webhook"',
    prompt: 'What is the key flaw in this route handler?',
    diff: `--- /dev/null
+++ b/app/api/webhooks/stripe/route.ts
@@ -0,0 +1,10 @@
+import { fulfil } from '@/lib/orders';
+
+export async function POST(req: Request) {
+  const event = await req.json();
+  if (event.type === 'checkout.session.completed') {
+    await fulfil(event.data.object.id);
+  }
+  return new Response('ok');
+}`,
    choices: [
      'Route handlers cannot read the body of a POST request',
      'It should return JSON, since webhooks reject plain text bodies',
      'Anyone can forge an event, because the signature is never verified',
      'It must be marked `"use server"` so that it can run on the server',
    ],
    answer: 2,
    explanation: 'A webhook URL is public. Without verifying the provider\'s signature header, anyone can POST a fake `checkout.session.completed` and get free orders. Signature verification also needs the **raw** body, so use `await req.text()` and the SDK\'s `constructEvent`, not `req.json()`.',
    better: '```ts\nconst body = await req.text();\nconst sig = req.headers.get("stripe-signature")!;\nconst event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);\n```\nAlso make `fulfil` idempotent (providers retry) by keying on the event id.',
  },
  {
    id: 'next-diff-layout-cookies',
    topic: 'nextjs', type: 'diff', difficulty: 3,
    title: 'PR: "greet the user in the header"',
    prompt: 'In Next 15 (default config), what is the side effect of this change on the marketing pages?',
    diff: `--- a/app/layout.tsx
+++ b/app/layout.tsx
@@ -1,9 +1,12 @@
+import { cookies } from 'next/headers';
+
 export default async function RootLayout({ children }) {
+  const token = (await cookies()).get('session')?.value;
   return (
     <html>
       <body>
-        <Header />
+        <Header loggedIn={!!token} />
         {children}`,
    choices: [
      'Every route now renders on each request instead of being static',
      'Only the layout re-renders, and the pages stay fully static',
      'The pages become Client Components since they read cookies',
      'Nothing changes because layouts are always cached across requests',
    ],
    answer: 0,
    explanation: 'A request-time API in the root layout means no route under it can be prerendered, so every page (including static marketing ones) is rendered per request, losing CDN caching and raising TTFB and server cost.',
    better: 'Isolate the dynamic bit: render a small `<AuthStatus />` that reads cookies inside `<Suspense fallback={<LoggedOutHeader />}>`, or fetch auth state on the client for purely cosmetic use. Check the build output table: `○` means static, `ƒ` means dynamic; a surprising `ƒ` points at a request-time API.',
  },
  {
    id: 'next-diff-redirect-catch',
    topic: 'nextjs', type: 'diff', difficulty: 3,
    title: 'PR: "handle errors in createPost"',
    prompt: 'After this PR, saving a post succeeds but the user is not redirected. Why?',
    diff: `--- a/app/posts/actions.ts
+++ b/app/posts/actions.ts
@@ -5,8 +5,12 @@
 export async function createPost(formData: FormData) {
-  const post = await db.post.create({ data: parse(formData) });
-  redirect(\`/posts/\${post.id}\`);
+  try {
+    const post = await db.post.create({ data: parse(formData) });
+    redirect(\`/posts/\${post.id}\`);
+  } catch (e) {
+    return { error: 'Could not save post' };
+  }
 }`,
    choices: [
      '`redirect` only works inside route handlers, not in Server Actions',
      'The action returns a value, and the return value cancels the redirect',
      'The post is saved asynchronously, so the id is undefined at that time',
      '`redirect` works by throwing, so the catch block swallows it',
    ],
    answer: 3,
    explanation: '`redirect()` (and `notFound()`) work by throwing a special error that Next catches higher up. A broad `try/catch` around it intercepts that throw, so the redirect never happens and the user sees the generic error. The same applies to `notFound()`.',
    better: 'Call `redirect` **outside** the try block (after it), or, if you must catch broadly, call `unstable_rethrow(err)` from `next/navigation` (Next 15+) first in the `catch` so framework errors pass through. Simplest: keep the try only around the DB call and redirect after. Scan-reading: any `redirect(`/`notFound(` inside `try {` is a bug candidate.',
  },
  {
    id: 'next-diff-module-cache',
    topic: 'nextjs', type: 'diff', difficulty: 3,
    title: 'PR: "cache the profile lookup"',
    prompt: 'This is deployed on a long-running Node server. What breaks?',
    diff: `--- a/lib/profile.ts
+++ b/lib/profile.ts
@@ -1,5 +1,10 @@
+const cache = new Map<string, Profile>();
+
 export async function getProfile() {
   const { userId } = await requireSession();
-  return loadProfile(userId);
+  if (!cache.has('profile')) {
+    cache.set('profile', await loadProfile(userId));
+  }
+  return cache.get('profile')!;
 }`,
    choices: [
      'The Map is reset on every request, so the cache never gets any hits',
      'Maps cannot be used in server code since they are not serializable',
      'The first cached profile is returned to every other user afterwards',
      'It is only a problem in dev, where hot reload clears the module state',
    ],
    answer: 2,
    explanation: 'Module-level state lives for the lifetime of the server process and is shared by **all requests and users**. The constant key `"profile"` means whoever loads first poisons the cache for everyone: a cross-user data leak. (On serverless, instances are reused unpredictably, which makes this a heisenbug.)',
    better: 'Use request-scoped memoization: `import { cache } from "react"; export const getProfile = cache(async () => { ... })` dedupes within **one render** and is discarded after. For cross-request caching use `"use cache"`/`unstable_cache` with the userId in the key, or Redis.',
  },

  // ───────────── OUTPUT ─────────────
  {
    id: 'next-output-log-where',
    topic: 'nextjs', type: 'output', difficulty: 2,
    title: 'Where do these logs appear?',
    prompt: 'A **dynamic** page (production build, `next start`) is loaded once in the browser. `Page` is a Server Component; `Counter` has `"use client"`. Write what appears in the **server terminal**, then `|`, then the **browser console**, in order, e.g. `X Y | Z`.',
    lang: 'js',
    code: `// app/page.tsx (Server Component)
export default function Page() {
  console.log('S');
  return <Counter />;
}

// app/Counter.tsx
'use client';
export default function Counter() {
  console.log('R');
  useEffect(() => console.log('E'), []);
  return <p>hi</p>;
}`,
    answer: 'S R | R E',
    accept: ['S R|R E', 'S, R | R, E', 'S R | R E'],
    explanation: 'The server renders the whole tree to HTML: `Page` logs `S`, and `Counter` is **also** rendered on the server for the initial HTML, so `R` appears in the terminal. Effects never run on the server. In the browser the Server Component is not re-run (only its output arrives); `Counter` renders again during hydration (`R`) and then its effect fires (`E`).',
    better: 'Mental model: client components run in **two places**. That is why `window` access during render crashes on the server and why mismatches cause hydration errors. Note that `next dev` additionally mirrors server logs into the browser console, which can fool you.',
  },
  {
    id: 'next-output-waterfall-time',
    topic: 'nextjs', type: 'output', difficulty: 2,
    title: 'How long does the page take?',
    prompt: 'Roughly how many milliseconds does each function take? Answer as `seq par` (two numbers).',
    lang: 'js',
    code: `const wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));

async function seq() {            // await one after the other
  const user = await wait(100, 'u');
  const posts = await wait(200, 'p');
  return user + posts;
}

async function par() {            // start both, then wait
  const [user, posts] = await Promise.all([wait(100, 'u'), wait(200, 'p')]);
  return user + posts;
}`,
    answer: '300 200',
    accept: ['300, 200', '300ms 200ms', '~300 ~200'],
    explanation: 'Sequential awaits add up (100 + 200). `Promise.all` starts both timers at once, so the total is the slowest one (200). This is the classic data-fetching **waterfall** in Server Components.',
    better: 'Beyond `Promise.all`: start promises early and pass them down (`const posts = getPosts(); ... <Posts promise={posts} />`, read with `use()`), or put each slow section in its own `<Suspense>`. Also wrap shared lookups in React `cache()` so parallel components do not duplicate work.',
  },
  {
    id: 'next-output-module-state',
    topic: 'nextjs', type: 'output', difficulty: 3,
    title: 'Module state across requests',
    prompt: 'This module is imported by a Server Component on a long-running `next start` server. Three **different users** open the page one after another. What do they see? (space-separated)',
    lang: 'js',
    code: `// lib/visits.js
let count = 0;

export function nextVisit() {
  count += 1;
  return count;
}

// app/page.js (dynamic, rendered per request)
export default function Page() {
  return <p>You are visitor #{nextVisit()}</p>;
}`,
    answer: '1 2 3',
    accept: ['1, 2, 3', '1,2,3', '#1 #2 #3'],
    explanation: 'The module is evaluated once per server process and its variables persist between requests, so users share the same `count` (1, 2, 3). Useful for deliberate process-wide caches, dangerous for per-user data. Serverless deployments may reset it at random, which makes the behaviour unpredictable.',
    better: 'Rule of thumb: in server code, **module-level mutable state is global state**. Keep per-request state in function scope, `React.cache()`, `AsyncLocalStorage`, or an external store (DB/Redis). When scanning a diff, a top-level `let` or `new Map()` in a server file deserves a second look.',
  },

  // ───────────── CODE ─────────────
  {
    id: 'next-code-match-route',
    topic: 'nextjs', type: 'code', difficulty: 3, lang: 'js',
    title: 'Match a path against App Router patterns',
    prompt: 'Write `matchRoute(pattern, pathname)` returning a params object or `null`. Segments: static (`blog`), dynamic `[id]` (one segment, value as string), catch-all `[...slug]` (1+ segments, array, must be last), optional catch-all `[[...slug]]` (0+ segments; key **absent** when there are none; must be last). Ignore leading/trailing slashes.',
    starter: `function matchRoute(pattern, pathname) {
  // your code
  return null;
}`,
    tests: [
      { label: 'dynamic segment', expr: `matchRoute('/blog/[slug]', '/blog/hello')`, expected: { slug: 'hello' } },
      { label: 'static mismatch returns null', expr: `matchRoute('/blog/[slug]', '/news/hello')`, expected: null },
      { label: 'too many segments returns null', expr: `matchRoute('/blog/[slug]', '/blog/a/b')`, expected: null },
      { label: 'catch-all collects an array', expr: `matchRoute('/docs/[...slug]', '/docs/a/b/c')`, expected: { slug: ['a', 'b', 'c'] } },
      { label: 'catch-all needs at least one segment', expr: `matchRoute('/docs/[...slug]', '/docs')`, expected: null },
      { label: 'optional catch-all matches the bare path with no key', expr: `matchRoute('/shop/[[...slug]]', '/shop')`, expected: {} },
      { label: 'optional catch-all with segments', expr: `matchRoute('/shop/[[...slug]]', '/shop/shoes/red/')`, expected: { slug: ['shoes', 'red'] } },
    ],
    solution: `function matchRoute(pattern, pathname) {
  const pat = pattern.split('/').filter(Boolean);
  const parts = pathname.split('/').filter(Boolean);
  const params = {};
  for (let i = 0; i < pat.length; i++) {
    const seg = pat[i];
    let m = /^\\[\\[\\.\\.\\.(\\w+)\\]\\]$/.exec(seg);
    if (m) {
      const rest = parts.slice(i);
      if (rest.length) params[m[1]] = rest;
      return i === pat.length - 1 ? params : null;
    }
    m = /^\\[\\.\\.\\.(\\w+)\\]$/.exec(seg);
    if (m) {
      const rest = parts.slice(i);
      if (!rest.length || i !== pat.length - 1) return null;
      params[m[1]] = rest;
      return params;
    }
    if (i >= parts.length) return null;
    m = /^\\[(\\w+)\\]$/.exec(seg);
    if (m) params[m[1]] = decodeURIComponent(parts[i]);
    else if (seg !== parts[i]) return null;
  }
  return parts.length === pat.length ? params : null;
}`,
    explanation: 'Walk both segment lists in step. Catch-all patterns must be last and swallow the rest of the path; the optional form accepts an empty rest and then leaves the key out (Next gives `undefined`). Everything else is an exact-length match.',
    better: 'Real Next compiles each route to a regex (via `path-to-regexp`-like logic) and **ranks** matches: static beats dynamic beats catch-all. When reading a route tree, apply the same priority order to predict which file serves a URL.',
  },
  {
    id: 'next-code-cache-tags',
    topic: 'nextjs', type: 'code', difficulty: 2, lang: 'js',
    title: 'Build hierarchical cache tags',
    prompt: 'Write `cacheTags(entity, id, parent)` returning the tags to attach to cached data, so `revalidateTag` can purge at different granularity. Always include `entity` (e.g. `post`); if `id` is not `undefined`/`null` also `entity:id` (note `0` is a valid id); if `parent` (`{ entity, id }`) is given also `parentEntity:parentId:entities` using the plural `entity + "s"`.',
    starter: `function cacheTags(entity, id, parent) {
  // your code
  return [];
}`,
    tests: [
      { label: 'entity only', expr: `cacheTags('post')`, expected: ['post'] },
      { label: 'entity and id', expr: `cacheTags('post', 7)`, expected: ['post', 'post:7'] },
      { label: 'id 0 is still an id', expr: `cacheTags('post', 0)`, expected: ['post', 'post:0'] },
      { label: 'with parent', expr: `cacheTags('comment', 3, { entity: 'post', id: 9 })`, expected: ['comment', 'comment:3', 'post:9:comments'] },
      { label: 'parent without own id', expr: `cacheTags('comment', undefined, { entity: 'post', id: 9 })`, expected: ['comment', 'post:9:comments'] },
    ],
    solution: `function cacheTags(entity, id, parent) {
  const tags = [entity];
  if (id !== undefined && id !== null) tags.push(entity + ':' + id);
  if (parent) tags.push(parent.entity + ':' + parent.id + ':' + entity + 's');
  return tags;
}`,
    explanation: 'Tags are plain strings, so a naming scheme is the whole design. Coarse tags (`post`) purge everything of a kind; fine ones (`post:7`) purge one item; relation tags (`post:9:comments`) purge a list that depends on a parent. The `id != null` check avoids the classic falsy-zero bug.',
    better: 'Centralise tag builders in one file so a fetch and its `revalidateTag` call can never drift apart by a typo: `fetch(url, { next: { tags: cacheTags("post", id) } })` and `cacheTags("post", id).forEach(revalidateTag)`. Tags are limited in length, so keep them short.',
  },
  {
    id: 'next-code-ttl-cache',
    topic: 'nextjs', type: 'code', difficulty: 2, lang: 'js',
    title: 'A time-based revalidating cache',
    prompt: 'Write `createCache(fetcher, ttlMs)` returning `{ get(key), revalidate(key) }`. `get` calls `fetcher(key)` (async) and caches the **promise** for `ttlMs`; calls within the window (including concurrent ones) share it and do not call `fetcher` again. `revalidate(key)` drops the entry. A rejected fetch must not stay cached.',
    starter: `function createCache(fetcher, ttlMs) {
  return {
    async get(key) {
      return fetcher(key);
    },
    revalidate(key) {},
  };
}`,
    tests: [
      { label: 'second call within ttl reuses the value', expr: `await (async () => { let n = 0; const c = createCache(async (k) => { n++; return k + n; }, 100); const a = await c.get('x'); const b = await c.get('x'); return [a, b, n]; })()`, expected: ['x1', 'x1', 1] },
      { label: 'concurrent calls share one fetch', expr: `await (async () => { let n = 0; const c = createCache(async () => { n++; await sleep(20); return 'v'; }, 100); await Promise.all([c.get('a'), c.get('a'), c.get('a')]); return n; })()`, expected: 1 },
      { label: 'refetches after ttl expires', expr: `await (async () => { let n = 0; const c = createCache(async () => ++n, 30); await c.get('a'); await sleep(60); return await c.get('a'); })()`, expected: 2 },
      { label: 'revalidate forces a refetch', expr: `await (async () => { let n = 0; const c = createCache(async () => ++n, 1000); await c.get('a'); c.revalidate('a'); return await c.get('a'); })()`, expected: 2 },
      { label: 'keys are independent and failures are not cached', expr: `await (async () => { let n = 0; const c = createCache(async (k) => { n++; if (n === 1) throw new Error('boom'); return k; }, 1000); const first = await c.get('a').catch(() => 'err'); const second = await c.get('a'); return [first, second, await c.get('b')]; })()`, expected: ['err', 'a', 'b'] },
    ],
    solution: `function createCache(fetcher, ttlMs) {
  const store = new Map();
  return {
    get(key) {
      const hit = store.get(key);
      if (hit && Date.now() - hit.at < ttlMs) return hit.promise;
      const promise = Promise.resolve().then(() => fetcher(key));
      const entry = { promise, at: Date.now() };
      store.set(key, entry);
      promise.catch(() => {
        if (store.get(key) === entry) store.delete(key);
      });
      return promise;
    },
    revalidate(key) {
      store.delete(key);
    },
  };
}`,
    explanation: 'This is the core of `fetch(..., { next: { revalidate } })`: a key -> entry map with a timestamp. Caching the **promise** (not the value) deduplicates concurrent requests, which stops a thundering herd. Failed fetches are evicted so one error does not stick for the whole TTL.',
    better: 'Next\'s version is **stale-while-revalidate**: after the TTL it serves the stale value instantly and refreshes in the background, so no user waits for a refetch. Add that by returning the old value and kicking off `fetcher` without awaiting. In code review, ask for each cache: what is the key, the TTL and the invalidation path?',
  },
  {
    id: 'next-code-matcher',
    topic: 'nextjs', type: 'code', difficulty: 3, lang: 'js',
    title: 'Middleware matcher patterns',
    prompt: 'Write `matches(pathname, patterns)` returning `true` if any pattern matches the whole path. Supported: static segments (`/about`), `:name` (exactly one segment), `:name*` (zero or more segments), `:name+` (one or more), `:name?` (zero or one). A trailing slash on the path is ignored. Do not match prefixes accidentally (`/dashboard` must not match `/dashboardx`).',
    starter: `function matches(pathname, patterns) {
  // your code
  return false;
}`,
    tests: [
      { label: 'static pattern', expr: `matches('/about', ['/about'])`, expected: true },
      { label: 'star matches zero segments', expr: `matches('/dashboard', ['/dashboard/:path*'])`, expected: true },
      { label: 'star matches nested segments', expr: `matches('/dashboard/a/b', ['/dashboard/:path*'])`, expected: true },
      { label: 'no accidental prefix match', expr: `matches('/dashboardx', ['/dashboard/:path*'])`, expected: false },
      { label: 'plus needs at least one segment', expr: `[matches('/api', ['/api/:p+']), matches('/api/x', ['/api/:p+'])]`, expected: [false, true] },
      { label: ':name is exactly one segment', expr: `[matches('/u/1', ['/u/:id']), matches('/u/1/2', ['/u/:id'])]`, expected: [true, false] },
      { label: 'any of several patterns', expr: `matches('/settings', ['/admin/:p*', '/settings'])`, expected: true },
    ],
    solution: `function matches(pathname, patterns) {
  return patterns.some((p) => {
    const body = p
      .split('/')
      .filter(Boolean)
      .map((seg) => {
        const m = /^:[A-Za-z_]+([*+?])?$/.exec(seg);
        if (!m) return '/' + seg.split('.').join('[.]');
        if (m[1] === '*') return '(?:/[^/]+)*';
        if (m[1] === '+') return '(?:/[^/]+)+';
        if (m[1] === '?') return '(?:/[^/]+)?';
        return '/[^/]+';
      })
      .join('');
    return new RegExp('^' + body + '/?$').test(pathname) || (body === '' && pathname === '/');
  });
}`,
    explanation: 'Each pattern is compiled to an anchored regex: static segments match literally and modifiers choose the quantifier. Anchoring both ends (`^...$`) is what stops `/dashboardx` matching. This is the same idea as the `config.matcher` array in Next middleware.',
    better: 'Run middleware on as few paths as possible: the matcher exists so static assets do not pay for it, e.g. `matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]`. Matchers must be static constants (analysed at build time), and a missed path means unprotected routes, so test the matcher with a list of real URLs.',
  },

  // ───────────── EXPLAIN ─────────────
  {
    id: 'next-explain-action-security',
    topic: 'nextjs', type: 'explain', difficulty: 2,
    title: 'Server Actions are public endpoints',
    prompt: 'A junior says "my Server Action is safe, it is only called from a form that logged-in users see". Explain why that is wrong and what every action should do.',
    keyPoints: [
      'Each exported "use server" function is reachable via a POST request; anyone can craft it without the UI',
      'Hiding buttons or protecting the page is not authorization; checks belong inside the action',
      'Authenticate with the server-side session and authorize the specific resource (ownership/role)',
      'Validate all arguments and FormData with a schema (Zod); never trust types or hidden fields',
      'Identity (userId) comes from the session, not from the arguments',
      'Return safe errors and revalidate affected paths/tags after mutating',
    ],
    modelAnswer: 'Next compiles every exported `"use server"` function into an HTTP endpoint with an ID, so any client (curl, a modified browser request) can call it with arbitrary arguments, whether or not a button exists. Page-level protection and hidden UI are only convenience. Each action should: get the user from the session, check they are allowed to touch **that** resource (not just "logged in"), validate the input shape with a schema, and take identity from the session rather than from form fields. Then it mutates and calls `revalidatePath` or `revalidateTag`. Treat actions exactly like public API routes in review.',
    better: 'Make it hard to forget: wrap actions in a helper such as `authedAction(schema, handler)` that does the session check and parsing, so unsafe actions look different from safe ones in a diff. Only export what must be callable: unused exports in a `"use server"` file still become endpoints.',
  },
  {
    id: 'next-explain-caching-layers',
    topic: 'nextjs', type: 'explain', difficulty: 3,
    title: 'Why is my page stale?',
    prompt: 'A product page shows an old price after the database was updated. Explain how you would reason about Next.js caching to find the cause, and how to fix it properly.',
    keyPoints: [
      'First decide whether the route is static (prerendered/cached) or dynamic (rendered per request); build output shows this',
      'Data layer: a fetch or "use cache" entry may be cached; check revalidate times and tags (defaults differ: fetch cached in 14, not in 15)',
      'Client-side Router Cache can serve an already-visited page; mutations should call revalidatePath/revalidateTag or router.refresh',
      'The CDN/browser may add its own caching via Cache-Control headers',
      'Fix with explicit tags and revalidateTag in the mutation, or a short revalidate window, not by disabling caching everywhere',
    ],
    modelAnswer: 'Work from the top down. Check whether the route was prerendered (the build table shows static vs dynamic) and whether anything in it forces dynamic rendering. Next, look at the data: is the `fetch` or `"use cache"` function cached, for how long, and under which tags? Defaults changed between versions (cached by default in 14, not in 15), so check the version. Then consider the client Router Cache and any CDN or `Cache-Control` header. The proper fix is explicit: tag the product data (`product:123`), call `revalidateTag` from the mutation path (Server Action or webhook), and use a TTL only as a safety net. Disabling caching globally throws away the performance benefit.',
    better: 'Debug by observation: `next build` output, `curl -I` for `x-nextjs-cache`/`cache-control`, and `NEXT_PRIVATE_DEBUG_CACHE=1` or the `logging.fetches` option in dev. Write down, per page, "what is the freshness requirement?" before choosing a cache setting.',
  },
  {
    id: 'next-explain-intercepting-modal',
    topic: 'nextjs', type: 'explain', difficulty: 3,
    title: 'Photo modal with a shareable URL',
    prompt: 'You want clicking a photo in a grid to open a modal over the grid, while `/photo/42` still works as a full page on refresh or when shared. Explain how parallel and intercepting routes achieve this.',
    keyPoints: [
      'A parallel route slot (`@modal`) is rendered as a prop in the layout next to `children`',
      'An intercepting route like `@modal/(.)photo/[id]` catches the navigation to `/photo/42` on soft (client) navigation',
      'A real `app/photo/[id]/page.tsx` serves the same URL on hard load, refresh or a shared link',
      'The slot needs a `default.tsx` returning null so unrelated URLs show nothing in it',
      'Closing the modal uses `router.back()`, since it is a real history entry',
    ],
    modelAnswer: 'The layout renders `{children}` and a `{modal}` slot from the `@modal` folder. Inside `@modal`, the intercepting route `(.)photo/[id]` matches `/photo/42` when the user navigates from within the app, so the grid stays in `children` and the photo renders in the modal slot while the URL changes. On refresh or from a shared link there is no soft navigation, so Next resolves the URL normally to the full page `app/photo/[id]/page.tsx`. A `default.tsx` returning `null` in `@modal` covers URLs where the slot has nothing to show, and the modal closes with `router.back()`.',
    better: 'It is powerful but intricate; for a simple modal, local state or a `?photo=42` search param is often enough. Use this pattern when the URL must be shareable **and** keep context. When reading such a tree, mentally draw two cases: soft navigation vs hard load.',
  },
  {
    id: 'next-explain-streaming',
    topic: 'nextjs', type: 'explain', difficulty: 2,
    title: 'Streaming with Suspense',
    prompt: 'A dashboard has a fast header and a slow analytics chart (2s query). Currently the whole page takes 2s to show anything. Explain how Suspense streaming fixes this and why it beats fetching in the browser.',
    keyPoints: [
      'Wrap the slow async Server Component in `<Suspense fallback={...}>`, instead of awaiting it in the page',
      'The server sends the shell (header + fallback) immediately and streams the chart HTML when ready',
      'It improves perceived performance (TTFB/FCP) without extra round trips from the browser',
      'No client JS or loading-state code needed for the data; HTML arrives in the same response',
      'loading.tsx is the route-level version of the same mechanism',
    ],
    modelAnswer: 'If the page awaits the analytics query at the top, nothing can be sent until it finishes. By moving the query into its own async component and wrapping it in `<Suspense fallback={<ChartSkeleton />}>`, Next sends the header and the skeleton right away, and streams the chart as soon as the query resolves, replacing the fallback in place. The user sees a useful page after tens of milliseconds, and no extra client request or `useEffect` is needed, because the data arrives in the same HTTP response. `loading.tsx` does the same for a whole route segment; finer boundaries give finer control.',
    better: 'Place boundaries around **independent** slow parts, and start the fetches in parallel (they begin when the components render). Give fallbacks the same dimensions as the final content to avoid layout shift. Do not wrap everything: dozens of tiny spinners feel worse than one.',
  },
  {
    id: 'next-explain-mutation-tool',
    topic: 'nextjs', type: 'explain', difficulty: 2,
    title: 'Server Action or Route Handler?',
    prompt: 'You need (a) a "save profile" form in your own app and (b) an endpoint a mobile app and third-party webhooks will call. Explain which Next.js tool fits each and why.',
    keyPoints: [
      'Server Actions suit mutations triggered from your own UI: less boilerplate, work with forms, progressive enhancement, easy revalidation',
      'Route Handlers (route.ts) expose stable HTTP endpoints with explicit methods, status codes and headers for external clients',
      'Actions are not a stable public API: IDs and calling convention are internal to Next',
      'Both are public endpoints, so both need auth and input validation',
      'Reading data for rendering should be done in Server Components, not either of these',
    ],
    modelAnswer: 'For (a), use a Server Action: `<form action={saveProfile}>` needs no API route, no fetch code and no manual JSON handling, it works before hydration, and the action can call `revalidatePath` directly. For (b), use a Route Handler: external clients need a documented URL, HTTP method, status codes and headers, which Server Actions do not provide (their wire format is an internal detail). Webhooks additionally need signature verification. Both are reachable by anyone, so each must authenticate, authorize and validate. And for plain reads on a page, skip both and fetch in a Server Component.',
    better: 'Share logic: put the real work in `lib/profile.ts` (auth + validate + write) and let both the action and the handler call it, so rules live in one place. A quick heuristic: "who is the caller?" Your own React UI means action; anyone else means route handler.',
  },
  {
    id: 'next-explain-font-image',
    topic: 'nextjs', type: 'explain', difficulty: 1,
    title: 'next/font instead of a Google Fonts link',
    prompt: 'A teammate loads fonts with `<link href="https://fonts.googleapis.com/...">` in the layout. Explain the advantages of `next/font` instead.',
    keyPoints: [
      'Fonts are downloaded at build time and self-hosted with your assets: no request to Google at runtime',
      'Better privacy and one less third-party connection (DNS/TLS) on the critical path',
      'Automatic fallback font metric adjustment reduces layout shift when the web font swaps in',
      'Only the needed subsets/weights are included; it exposes a className or CSS variable to apply',
    ],
    modelAnswer: '`next/font` (for example `Inter({ subsets: ["latin"] })`) fetches the font files at build time and serves them from your own domain along with the rest of the assets. That removes the extra network hop to Google, avoids third-party privacy concerns, and lets the browser fetch fonts with the same connection and cache policy as the app. It also generates a size-adjusted fallback font so text does not jump when the real font loads (lower CLS), and limits the download to the subsets and weights you ask for. You apply it via the returned `className` or CSS variable on `<html>`.',
    better: 'Prefer variable fonts (one file, all weights), declare fonts once in the root layout and expose a CSS variable for Tailwind. In the same spirit use `next/image` for images and the Metadata API (`export const metadata` / `generateMetadata`) for titles and Open Graph tags instead of hand-written `<head>` tags.',
  },
];
