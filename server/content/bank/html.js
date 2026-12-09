// More html questions. Same shape as the core files; see server/content/README.md.
export default [
  // ───────────── MCQ ─────────────
  {
    id: 'html-label-for',
    topic: 'html', type: 'mcq', difficulty: 1,
    title: 'Placeholder is not a label',
    prompt: 'A signup form has `<input type="email" placeholder="Email">` and nothing else. What is the most robust fix for screen-reader users and for click targets?',
    choices: [
      'Add `title="Email"` and keep the placeholder',
      'Add `aria-hidden` to the placeholder text',
      'Add `<label for="email">Email</label>` and `id="email"`',
      'Replace the placeholder with a `<span>` above it',
    ],
    answer: 2,
    explanation: 'A `<label>` tied to the input (via `for`/`id` or by wrapping) gives the input an accessible name, enlarges the click target (clicking the label focuses the input), and stays visible after the user types. A placeholder disappears on input, often has weak contrast, and is not a reliable accessible name.',
    better: 'Rule: **every form control needs a programmatic label.** Wrapping is the shortest form: `<label>Email <input type="email" name="email" autocomplete="email"></label>`. When reading generated forms, grep for inputs without a `label`, `aria-label` or `aria-labelledby`; that is the most common accessibility miss.',
  },
  {
    id: 'html-first-rule-aria',
    topic: 'html', type: 'mcq', difficulty: 1,
    title: 'The first rule of ARIA',
    prompt: 'You need a control that toggles a menu. What does the "first rule of ARIA" tell you to do?',
    choices: [
      'Add `role="button"` to a `<div>` and handle keys yourself',
      'Use a native `<button>` if one exists, before reaching for ARIA',
      'Always add `aria-label` to every interactive element',
      'Put `role="presentation"` on elements you do not style',
    ],
    answer: 1,
    explanation: 'The first rule of ARIA: if a native HTML element already has the semantics and behavior you need, use it instead of repurposing another element and adding ARIA. ARIA only changes what assistive tech is told; it adds no focus, no keyboard handling, no behavior.',
    better: 'ARIA is for gaps HTML cannot fill, for example `aria-expanded` on the toggle button to expose open/closed state: `<button type="button" aria-expanded="false" aria-controls="menu">`. A tip when reading code: `role=` on a `div` or `span` is a smell; check whether a native element does it, and whether keyboard handlers exist.',
  },
  {
    id: 'html-img-alt',
    topic: 'html', type: 'mcq', difficulty: 1,
    title: 'Alt text for a decorative image',
    prompt: 'A purely decorative divider image sits between sections. What should its `alt` be?',
    choices: [
      'Omit the attribute; the browser skips it',
      '`alt="divider image"` so users know it is there',
      '`alt="decorative"` to signal it can be ignored',
      'An empty `alt=""` so assistive tech skips it',
    ],
    answer: 3,
    explanation: 'An empty `alt=""` marks the image as presentational and screen readers skip it. If `alt` is missing entirely, many screen readers read out the file name, which is noise. Descriptive words like "image of" or "decorative" are announced literally.',
    better: 'Ask: what would I say if reading this page aloud on the phone? Informative image: describe its purpose, not its pixels. Decorative: `alt=""`. Functional (a linked logo): describe the destination, e.g. `alt="Acme home"`. For purely decorative visuals, a CSS `background-image` is often cleaner.',
  },
  {
    id: 'html-landmarks',
    topic: 'html', type: 'mcq', difficulty: 1,
    title: 'Landmarks instead of div soup',
    prompt: 'A page is built from `<div id="header">`, `<div id="nav">`, `<div id="content">`. What do you gain by switching to `<header>`, `<nav>`, `<main>`?',
    choices: [
      'Faster parsing because the tags are shorter',
      'Better SEO ranking guaranteed by the element names',
      'Screen-reader users can jump between page regions',
      'Default CSS layout is applied automatically',
    ],
    answer: 2,
    explanation: 'Semantic elements map to ARIA landmark roles (`banner`, `navigation`, `main`). Assistive tech exposes a list of landmarks so users can skip straight to the main content. They do not change layout, parse speed or give guaranteed ranking.',
    better: 'Use one `<main>` per page, label repeated landmarks (`<nav aria-label="Footer">`), and add a "Skip to content" link as the first focusable element. Quick audit: open the browser accessibility tree and check the page reads as header / nav / main / footer.',
  },
  {
    id: 'html-native-validation',
    topic: 'html', type: 'mcq', difficulty: 1,
    title: 'Native form validation',
    prompt: 'You want "required, valid email" checks with no JavaScript and with browser-provided error messages. Which markup does that?',
    choices: [
      '`<input type="text" pattern="email" />`',
      '`<input type="email" required />` inside a `<form>`',
      '`<input type="email" novalidate />`',
      '`<input type="email" aria-required="true" />`',
    ],
    answer: 1,
    explanation: '`required` plus `type="email"` use the browser Constraint Validation API: the form blocks submit and shows a message. `novalidate` belongs on the `<form>` and turns validation off. `aria-required` only informs assistive tech, it does not validate anything. `pattern` takes a regex, not a keyword.',
    better: 'Native validation is the first layer, never the only one: **always re-validate on the server**, since anyone can bypass the browser. Style with `:user-invalid` (only after interaction) instead of `:invalid`, and call `form.reportValidity()` for custom flows.',
  },
  {
    id: 'html-inputmode-zip',
    topic: 'html', type: 'mcq', difficulty: 1,
    title: 'Input for a postal code',
    prompt: 'You need a ZIP/postal code field that shows a numeric keypad on phones. Why is `type="number"` the wrong choice, and what is better?',
    choices: [
      'It strips letters; use `type="tel"` for every code',
      'It adds spinners and drops leading zeros; use `inputmode="numeric"`',
      'It blocks autofill; use `type="search"` instead',
      'It is deprecated; use `<input type="digits">` instead',
    ],
    answer: 1,
    explanation: '`type="number"` is for quantities: it shows spinner buttons, responds to scroll wheel, and parses values as numbers, so `02134` can lose its leading zero. Identifiers like postal codes are text that happens to be digits. `inputmode="numeric"` only chooses the keyboard.',
    better: 'Pattern: `<input type="text" inputmode="numeric" autocomplete="postal-code" pattern="[0-9]{5}">`. Rule of thumb: if you would never do arithmetic on it (phone, ZIP, card number, OTP), do not use `type="number"`. `autocomplete` tokens save users real time.',
  },
  {
    id: 'html-module-script',
    topic: 'html', type: 'mcq', difficulty: 2,
    title: 'What does type="module" change?',
    prompt: 'You switch `<script src="app.js">` in `<head>` to `<script type="module" src="app.js">`. Which statement is true?',
    choices: [
      'It runs immediately and blocks parsing, as before',
      'It runs as soon as downloaded, like `async`, always',
      'It is deferred by default and has its own module scope',
      'It loads only if the browser is offline-capable',
    ],
    answer: 2,
    explanation: 'Module scripts are deferred by default: fetched in parallel, executed in document order after parsing, with strict mode and their own top-level scope (top-level `var` does not become a global). Adding `async` to a module makes it run as soon as it is ready.',
    better: 'That is why moving to modules often fixes "element is null" bugs for free. Reading tip: inline `<script>` in the middle of a page runs at parse time and blocks; `defer`/`module` runs after parse; `async` runs at arrival. Need a legacy fallback? `<script nomodule>`.',
  },
  {
    id: 'html-resource-hints',
    topic: 'html', type: 'mcq', difficulty: 2,
    title: 'preload, prefetch or preconnect?',
    prompt: 'Your checkout page is likely to be the next navigation after the cart page. You want the checkout JS bundle cached in idle time, at low priority. Which hint?',
    choices: [
      '`<link rel="prefetch" href="/checkout.js">`',
      '`<link rel="preload" href="/checkout.js" as="script">`',
      '`<link rel="preconnect" href="/checkout.js">`',
      '`<link rel="dns-prefetch" href="/checkout.js">`',
    ],
    answer: 0,
    explanation: '`prefetch` is a low-priority hint for a resource the **next** navigation may need. `preload` is a high-priority fetch for something the **current** page needs soon (and warns if unused). `preconnect` / `dns-prefetch` only open the connection or resolve DNS for an origin; they do not download a file.',
    better: 'Mnemonic: preconnect = "talk to this server soon", preload = "I need this now", prefetch = "I might need this next page". Overusing `preload` steals bandwidth from the real critical path. Frameworks like Next.js prefetch linked routes in the viewport automatically.',
  },
  {
    id: 'html-csp-basics',
    topic: 'html', type: 'mcq', difficulty: 3,
    title: 'What a CSP actually buys you',
    prompt: 'You add `Content-Security-Policy: script-src \'self\'` to a site. An attacker finds an HTML injection point that inserts `<img src=x onerror=steal()>`. What happens?',
    choices: [
      'The handler runs; CSP only restricts external hosts',
      'The inline handler is blocked; no allowed script source matches',
      'The page fails to load entirely',
      'The `src` is rewritten to the site origin',
    ],
    answer: 1,
    explanation: 'Without `\'unsafe-inline\'`, a `script-src` policy blocks inline event handlers and inline `<script>` blocks. The injection still exists, but the browser refuses to execute the injected script. CSP is defense in depth, not a replacement for output escaping.',
    better: 'Fix the root cause (use `textContent`, escape on output, sanitize with a vetted library when HTML is required) and keep CSP as the safety net. Adding `\'unsafe-inline\'` to make an app work quietly removes most of the protection; prefer nonces or hashes. Roll out with `Content-Security-Policy-Report-Only` first.',
  },
  {
    id: 'html-srcset-sizes',
    topic: 'html', type: 'mcq', difficulty: 2,
    title: 'What is sizes for?',
    prompt: 'In `<img srcset="a-480.jpg 480w, a-960.jpg 960w, a-1920.jpg 1920w" sizes="(min-width: 800px) 50vw, 100vw">`, what does `sizes` tell the browser?',
    choices: [
      'The file size in KB the browser may download',
      'Which image to show, exactly, per breakpoint',
      'How wide the image will be laid out, before CSS loads',
      'The pixel density of the user screen',
    ],
    answer: 2,
    explanation: 'The browser picks a candidate **before** layout and CSS are available, so `sizes` declares the slot width the image will occupy. It then multiplies by the device pixel ratio and picks the best `w` candidate from `srcset`. It is a hint; the browser may choose differently (for example a cached larger file).',
    better: 'If `sizes` is missing it defaults to `100vw`, so the browser over-downloads for small slots. When you need a different crop or format per breakpoint (art direction), use `<picture><source media=... srcset=...>` instead. Always keep `width` and `height` on the `<img>` to avoid layout shift.',
  },
  {
    id: 'html-inp',
    topic: 'html', type: 'mcq', difficulty: 2,
    title: 'Fixing a bad INP',
    prompt: 'Lighthouse shows good LCP and CLS, but field data shows poor INP. Clicking a "Filter" button freezes the UI for 400 ms while the handler sorts 50k rows. Best direction?',
    choices: [
      'Add `loading="lazy"` to every image on the page',
      'Preload the main stylesheet with higher priority',
      'Break up or defer the work so the browser can paint',
      'Set `width` and `height` on all images',
    ],
    answer: 2,
    explanation: 'INP (Interaction to Next Paint) measures the delay from user input until the next frame is painted. Long tasks on the main thread block painting. Fix: do less work in the handler, show feedback first, yield to the event loop, or move computation to a Web Worker. Image and CSS hints affect LCP/CLS, not this.',
    better: 'Pattern: update the UI immediately, then `await scheduler.yield()` (or `setTimeout(0)`) before heavy work; virtualize long lists; debounce expensive input handlers. In DevTools Performance, look for tasks over 50 ms (red corner marks) attributed to your handler.',
  },
  {
    id: 'html-cascade-layers',
    topic: 'html', type: 'mcq', difficulty: 3,
    title: 'Layers vs specificity',
    prompt: 'A design-system rule `@layer components { #app .btn { color: white; } }` and an unlayered `.btn { color: black; }` both match. Which color wins, and why?',
    choices: [
      'White, because the ID selector is more specific',
      'White, because layered styles always win ties',
      'Black, because unlayered styles beat any layered ones',
      'Black, because it was declared later in the file',
    ],
    answer: 2,
    explanation: 'In the cascade, layer order is checked **before** specificity for normal declarations: styles outside any layer win over all layered styles, regardless of specificity or source order. Among layers, later-declared layers win over earlier ones. (`!important` reverses the order.)',
    better: 'Declare the order once at the top: `@layer reset, base, components, utilities;`. Third-party CSS goes into a low layer, so your plain rules override it without `!important` or selector wars. When reading a cascade bug, check layers first, then importance, then specificity, then source order.',
  },
  {
    id: 'html-stacking-context',
    topic: 'html', type: 'mcq', difficulty: 3,
    title: 'z-index: 9999 and still hidden',
    prompt: 'A dropdown inside `.sidebar` has `z-index: 9999` but still renders under the sticky header (`z-index: 10`). `.sidebar` has `transform: translateX(0)`. What is the most likely cause?',
    choices: [
      'z-index values above 999 are ignored by browsers',
      '`transform` makes `.sidebar` a stacking context',
      'Dropdowns need `display: flex` to use z-index',
      'Sticky elements always render above everything',
    ],
    answer: 1,
    explanation: 'Properties like `transform`, `opacity < 1`, `filter`, `will-change`, or `position` with a `z-index` create a **stacking context**. Children can only be ordered inside it; the whole context is stacked as one unit against its siblings. So the dropdown\'s 9999 is relative to `.sidebar`, whose own level is auto/0, below the header.',
    better: 'Do not escalate numbers. Find the ancestor creating the context (DevTools Layers/3D view, or toggle properties) and remove it, or move the dropdown out. For overlays, the `<dialog>` element and the `popover` attribute render in the **top layer**, which sits above all z-index values.',
  },
  {
    id: 'html-container-queries',
    topic: 'html', type: 'mcq', difficulty: 2,
    title: 'Container vs media queries',
    prompt: 'A `.card` component is reused in a wide main column and a narrow sidebar on the same page. Why are container queries a better fit than media queries here?',
    choices: [
      'They react to the viewport faster than media queries',
      'They run in JavaScript, so they are easier to debug',
      'They only work on grid layouts, which fits cards',
      'They respond to the parent size, not the viewport',
    ],
    answer: 3,
    explanation: 'A media query sees the viewport, so the same card in a narrow sidebar on a wide screen gets the wide-screen layout. With `container-type: inline-size` on the parent and `@container (min-width: 400px) { ... }`, the card adapts to the space it actually has.',
    better: 'Use media queries for page-level layout (nav, columns) and container queries for reusable components. Name containers when nesting: `container: card / inline-size;` then `@container card (min-width: 400px)`. Size units like `cqi` are relative to the container.',
  },
  {
    id: 'html-passive-listeners',
    topic: 'html', type: 'mcq', difficulty: 2,
    title: 'Why passive listeners exist',
    prompt: 'You add `el.addEventListener(\'touchstart\', onTouch, { passive: true })`. What is the contract?',
    choices: [
      'It runs after all the other listeners on the element',
      'It never calls `preventDefault()`, so scrolling can proceed',
      'It runs once and is then removed automatically',
      'It also fires for events on every child element',
    ],
    answer: 1,
    explanation: 'Passive promises the browser the listener will not call `preventDefault()`. Otherwise the browser must wait for the handler before it can scroll, because it might cancel it. With passive, scrolling proceeds on another thread, and calls to `preventDefault()` are ignored with a console warning.',
    better: 'Listeners for `touchstart`, `touchmove` and `wheel` on `window`, `document` and `body` are passive by default in modern browsers. If you truly must cancel scroll, pass `{ passive: false }` explicitly, or prefer the CSS `touch-action` and `overscroll-behavior` properties.',
  },
  {
    id: 'html-cookie-httponly',
    topic: 'html', type: 'mcq', difficulty: 2,
    title: 'Which cookie flag hides it from JS?',
    prompt: 'A session cookie must not be readable by an injected script via `document.cookie`. Which attribute do you set?',
    choices: [
      '`Secure`, which hides it from scripts',
      '`SameSite=Strict`, which hides it from scripts',
      '`HttpOnly`, which hides it from scripts',
      '`Path=/`, which hides it from scripts',
    ],
    answer: 2,
    explanation: '`HttpOnly` makes the cookie invisible to `document.cookie`; it is only sent in HTTP requests. `Secure` restricts it to HTTPS, and `SameSite` limits cross-site sending (CSRF), but neither hides it from JS.',
    better: 'Session cookie recipe: `Set-Cookie: sid=...; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=...`. Note that HttpOnly does not stop XSS from making authenticated requests with the cookie; it only stops theft of the token itself. The `__Host-` prefix adds extra guarantees (Secure, Path=/, no Domain).',
  },
  {
    id: 'html-samesite-lax',
    topic: 'html', type: 'mcq', difficulty: 3,
    title: 'SameSite=Lax in practice',
    prompt: 'Your session cookie is `SameSite=Lax`. A malicious site hosts `<form method="POST" action="https://bank.example/transfer">` and auto-submits it. What does the browser do with the cookie?',
    choices: [
      'Sends it, because forms bypass SameSite rules',
      'Omits it, since cross-site POST is not top-level GET',
      'Sends it only if the request is over plain HTTP',
      'Omits it only for requests made via `fetch`',
    ],
    answer: 1,
    explanation: 'Lax cookies are sent on same-site requests and on cross-site **top-level navigations using safe methods** (such as clicking a link: GET). Cross-site POST forms, iframes, `fetch` and images do not carry them. That blocks classic CSRF form posts.',
    better: '`SameSite=Lax` is the default in modern browsers, but do not rely on it alone: use CSRF tokens or `Origin` header checks for state-changing endpoints, and never change state on GET (Lax would send the cookie on a cross-site link click). Use `Strict` for highly sensitive cookies if the UX allows.',
  },
  {
    id: 'html-cors-model',
    topic: 'html', type: 'mcq', difficulty: 2,
    title: 'Who enforces CORS?',
    prompt: 'A `fetch` from `https://app.example` to `https://api.example` fails with a CORS error, yet `curl` to the API works fine. Why?',
    choices: [
      'The server rejected the request; curl is trusted',
      'The browser blocks reading the response without CORS headers',
      'curl sends cookies and the browser does not',
      'The API only accepts HTTP/1.1 requests',
    ],
    answer: 1,
    explanation: 'CORS is enforced by the **browser**: it relaxes the same-origin policy only if the response carries matching `Access-Control-Allow-*` headers. The server often did receive and process the request. curl is not a browser, so there is nothing to enforce. CORS protects users, not your API.',
    better: 'Fix it on the API: `Access-Control-Allow-Origin: https://app.example` (an explicit origin, not `*`, when using credentials) plus `Access-Control-Allow-Credentials: true`, and answer `OPTIONS` preflights for custom headers or methods. A dev-time alternative is a same-origin proxy. Never reflect any `Origin` back blindly.',
  },
  {
    id: 'html-cache-headers',
    topic: 'html', type: 'mcq', difficulty: 3,
    title: 'Caching hashed assets vs HTML',
    prompt: 'Your build emits `app.3f9a1c.js` (content-hashed) and `index.html`. Which cache policy pair is right?',
    choices: [
      'Both `max-age=31536000, immutable`',
      'JS `no-cache`; HTML `max-age=31536000`',
      'JS `max-age=31536000, immutable`; HTML `no-cache`',
      'Both `no-store`, to always be safe',
    ],
    answer: 2,
    explanation: 'A hashed filename changes whenever content changes, so it can be cached for a year and marked `immutable`. The HTML references those names, so it must be revalidated: `no-cache` means "store it, but check with the server (ETag) before reuse". Caching the HTML for a year would pin users to old bundles.',
    better: 'The misleading names: `no-cache` still stores; `no-store` is the one that forbids storage. Use `no-store` for sensitive responses, not for static assets (it wastes bandwidth). When debugging staleness, check the Network panel Size column: "(disk cache)" vs "304" tells you which path was taken.',
  },
  {
    id: 'html-dialog-element',
    topic: 'html', type: 'mcq', difficulty: 2,
    title: 'Why use the dialog element?',
    prompt: 'You are replacing a hand-built modal made of `div`s with `<dialog>` opened via `dialog.showModal()`. Which behavior do you get without extra code?',
    choices: [
      'Auto-focus trapping, Escape to close, and an inert page behind',
      'Automatic animation and form validation on close',
      'Persistence of its open state across page reloads',
      'A guarantee the content is indexed by search engines',
    ],
    answer: 0,
    explanation: '`showModal()` renders in the top layer (above all z-index), makes the rest of the page inert (no focus or clicks), closes on Escape, supports a `::backdrop`, and restores focus to the previously focused element on close. `show()` (non-modal) gives none of the modal behavior.',
    better: 'Prefer `<dialog>` over ARIA-heavy custom modals, which usually miss focus restore or inert background. Put a `<form method="dialog">` with buttons inside to close and return a `returnValue` with no JS. Give it an accessible name via `aria-labelledby`.',
  },

  // ───────────── DIFF ─────────────
  {
    id: 'html-diff-button-type',
    topic: 'html', type: 'diff', difficulty: 1,
    title: 'A new button in a form',
    prompt: 'A PR adds a "Show password" toggle to the login form. After merge, clicking it reloads the page. Why?',
    diff: `--- a/login.html
+++ b/login.html
@@ -4,5 +4,6 @@
 <form action="/login" method="post">
   <input type="email" name="email" required>
   <input type="password" id="pw" name="password" required>
+  <button onclick="togglePw()">Show password</button>
   <button type="submit">Log in</button>
 </form>`,
    choices: [
      'The default button type is `submit`, so it posts the form',
      'Inline `onclick` handlers force a page reload',
      'Two buttons in one form is invalid HTML',
      'The `required` fields trigger a refresh on blur',
    ],
    answer: 0,
    explanation: 'A `<button>` inside a form without a `type` defaults to `type="submit"`. The click runs `togglePw()` and then submits the form. Add `type="button"` for buttons that are not meant to submit.',
    better: 'Fix: `<button type="button" onclick="togglePw()">`. Habit: always write `type` explicitly on buttons. In diff review, scan for new `<button>` elements inside `<form>` and check the `type`. Prefer `addEventListener` over inline handlers, which also conflict with a strict CSP.',
  },
  {
    id: 'html-diff-innerhtml',
    topic: 'html', type: 'diff', difficulty: 2,
    title: 'A "small refactor" to comments',
    prompt: 'This diff is labeled "render comments with formatting". What does it break?',
    diff: `--- a/comments.js
+++ b/comments.js
@@ -9,7 +9,7 @@ function renderComment(c) {
   const li = document.createElement('li');
   const author = document.createElement('strong');
   author.textContent = c.author;
-  li.append(author, ': ', c.text);
+  li.innerHTML = author.outerHTML + ': ' + c.text;
   list.appendChild(li);
 }`,
    choices: [
      'Nothing, `innerHTML` is the faster way to render',
      'Event listeners on the list are removed',
      'User input is parsed as HTML, which allows XSS',
      'The `strong` element is rendered twice',
    ],
    answer: 2,
    explanation: '`c.text` and `c.author` come from users. `append(..., c.text)` inserts a plain text node; `innerHTML` parses the string as markup, so `<img src=x onerror=...>` executes. It is classic stored XSS.',
    better: 'Default to `textContent`, `append()` and `createElement`. If you need rich text, sanitize with a vetted library (DOMPurify) or the Sanitizer API where supported, and add a CSP. Review tip: any `innerHTML`, `outerHTML`, `insertAdjacentHTML` or `dangerouslySetInnerHTML` in a diff deserves a "where does this string come from?" check.',
  },
  {
    id: 'html-diff-viewport-zoom',
    topic: 'html', type: 'diff', difficulty: 1,
    title: 'Fixing the iOS zoom',
    prompt: 'A dev changed the viewport tag to stop the page zooming when inputs are focused. What is the problem?',
    diff: `--- a/index.html
+++ b/index.html
@@ -3,4 +3,4 @@
 <head>
   <meta charset="utf-8">
-  <meta name="viewport" content="width=device-width, initial-scale=1">
+  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
   <title>Shop</title>`,
    choices: [
      'Users who need pinch-zoom for readability lose it',
      'The page now renders at desktop width on phones',
      'Responsive media queries stop matching',
      '`initial-scale=1` conflicts with `width=device-width`',
    ],
    answer: 0,
    explanation: 'Disabling zoom is an accessibility failure (WCAG 1.4.4): low-vision users rely on it. `width=device-width` is still there, so layout and media queries work. The zoom-on-focus issue is caused by input text smaller than 16px.',
    better: 'Keep `width=device-width, initial-scale=1` and fix the cause: `input, select, textarea { font-size: 16px; }` (or `1rem`). Review tip: any `user-scalable=no` or `maximum-scale=1` in a diff should be a reject-by-default.',
  },
  {
    id: 'html-diff-focus-outline',
    topic: 'html', type: 'diff', difficulty: 1,
    title: 'Removing the ugly outline',
    prompt: 'A designer asks to remove the blue ring on buttons. What does this diff break?',
    diff: `--- a/styles.css
+++ b/styles.css
@@ -22,6 +22,10 @@
 button {
   padding: 0.5rem 1rem;
   border-radius: 6px;
 }
+
+button:focus {
+  outline: none;
+}`,
    choices: [
      'Mouse users can no longer click the buttons',
      'Keyboard users cannot see which element has focus',
      'The buttons become disabled for screen readers',
      'The border radius is reset to zero',
    ],
    answer: 1,
    explanation: 'The focus ring is the only cue for keyboard users about where they are. Removing it without a replacement fails WCAG focus visibility. Mouse clicks and the accessibility tree are unaffected.',
    better: 'Use `:focus-visible`, which shows only for keyboard-like focus: `button:focus-visible { outline: 2px solid #1a73e8; outline-offset: 2px; }`. That satisfies designers (no ring on mouse click) and keyboard users. Never remove an outline without replacing it.',
  },
  {
    id: 'html-diff-delegation-target',
    topic: 'html', type: 'diff', difficulty: 3,
    title: 'Delegated click handler stops working',
    prompt: 'The list items were changed to include an icon and a label span. After this diff, clicking the text or the icon sometimes does nothing. Why?',
    diff: `--- a/list.js
+++ b/list.js
@@ -1,6 +1,6 @@
 const list = document.querySelector('#todos');
 list.addEventListener('click', (e) => {
-  if (e.target.matches('li')) {
+  if (e.target.matches('li.todo')) {
     toggle(e.target.dataset.id);
   }
 });
--- a/list.html
+++ b/list.html
@@ -1,3 +1,3 @@
-<li class="todo" data-id="1">Buy milk</li>
+<li class="todo" data-id="1"><svg class="icon"></svg><span>Buy milk</span></li>`,
    choices: [
      '`e.target` is the clicked child, not the `li`',
      '`matches` cannot run on elements containing an `svg`',
      'Click events do not bubble from `span` elements',
      '`dataset` is empty once a child element exists',
    ],
    answer: 0,
    explanation: '`e.target` is the deepest element clicked, here the `span` or `svg`, which does not match `li.todo`. Events do bubble, but the check is on the target, not the element the listener cares about.',
    better: 'Use `e.target.closest(\'li.todo\')` and verify it is inside the list: `const item = e.target.closest(\'li.todo\'); if (item && list.contains(item)) toggle(item.dataset.id);`. `e.currentTarget` is the element the listener is on; `e.target` is where the event started. Remember this whenever markup inside a delegated area changes.',
  },
  {
    id: 'html-diff-cookie-flags',
    topic: 'html', type: 'diff', difficulty: 2,
    title: 'Session cookie "cleanup"',
    prompt: 'A PR adds a "remember me" lifetime to the login cookie. What security regression does it introduce?',
    diff: `--- a/auth.js
+++ b/auth.js
@@ -14,7 +14,5 @@ app.post('/login', async (req, res) => {
   const sid = await createSession(user.id);
-  res.cookie('sid', sid, {
-    httpOnly: true,
-    secure: true,
-    sameSite: 'lax',
-  });
+  res.cookie('sid', sid, { maxAge: 30 * 24 * 3600 * 1000 });
   res.redirect('/');`,
    choices: [
      'The cookie now expires at the end of the session',
      'The cookie is stored in `localStorage` instead',
      'The cookie is no longer sent to subdomains',
      'The cookie is readable by JS and sent over HTTP',
    ],
    answer: 3,
    explanation: 'The options object was replaced rather than extended. Express defaults for `httpOnly` and `secure` are off, so the 30-day session cookie is readable by any XSS payload and may travel over plain HTTP. `sameSite` also falls back to the browser default.',
    better: 'Keep security flags in one shared constant: `const base = { httpOnly: true, secure: true, sameSite: \'lax\' }; res.cookie(\'sid\', sid, { ...base, maxAge })`. In review, a diff that deletes lines that look like security config should always make you ask "where did these go?".',
  },
  {
    id: 'html-diff-script-head',
    topic: 'html', type: 'diff', difficulty: 2,
    title: 'Script moved into the head',
    prompt: 'A PR moves the script tag into `<head>` "so it loads sooner". The console shows "Cannot read properties of null". Why, and what is the minimal fix?',
    diff: `--- a/index.html
+++ b/index.html
@@ -1,10 +1,9 @@
 <head>
   <title>App</title>
+  <script src="/app.js"></script>
 </head>
 <body>
   <div id="root"></div>
-  <script src="/app.js"></script>
 </body>`,
    choices: [
      'The script runs before \`#root\` exists; add \`defer\`',
      'Scripts in `<head>` cannot access the DOM; use `async`',
      'The path is resolved relative to `<head>`; use `./app.js`',
      'The browser skips head scripts until `load`; remove `<title>`',
    ],
    answer: 0,
    explanation: 'A classic script in `<head>` runs as soon as it downloads, blocking the parser, before `<div id="root">` has been parsed, so `getElementById` returns `null`. `defer` downloads in parallel and runs after parsing, in order.',
    better: 'Use `<script src="/app.js" defer></script>` in the head: it starts downloading early without blocking, and runs after the DOM is ready. A `type="module"` script behaves the same way. Do not use `async` for scripts that need the DOM or ordering.',
  },
  {
    id: 'html-diff-position-relative',
    topic: 'html', type: 'diff', difficulty: 1,
    title: 'Tooltip jumps to the corner',
    prompt: 'After this refactor, tooltips appear in the top-left corner of the page instead of beside their badge. What changed?',
    diff: `--- a/badge.css
+++ b/badge.css
@@ -1,9 +1,8 @@
 .badge {
-  position: relative;
   display: inline-block;
 }
 .badge .tooltip {
   position: absolute;
   top: 100%;
   left: 0;
 }`,
    choices: [
      'The tooltip lost its `display` and collapsed',
      '`top: 100%` is invalid inside inline-block elements',
      '`left: 0` now resolves against the document root',
      'The tooltip is anchored to the nearest positioned ancestor',
    ],
    answer: 3,
    explanation: 'An `absolute` element is positioned relative to its nearest **positioned** ancestor (anything other than `static`). With `position: relative` removed from `.badge`, no ancestor qualifies, so the initial containing block (the viewport/page origin) is used.',
    better: 'The pattern is "relative parent, absolute child". When an absolutely positioned element lands in the wrong place, walk up the DOM and look for the nearest positioned ancestor. For modern anchoring, CSS anchor positioning (`anchor-name` / `position-anchor`) is an option in recent browsers.',
  },

  // ───────────── OUTPUT ─────────────
  {
    id: 'html-out-capture-bubble',
    topic: 'html', type: 'output', difficulty: 3,
    title: 'Capture, bubble and stopPropagation',
    prompt: 'The user clicks the button once. What is logged, in order? Answer as space-separated words.',
    lang: 'html',
    code: `<div id="a"><div id="b"><button id="c">Go</button></div></div>
<script>
  const log = console.log;
  a.addEventListener('click', () => log('a-bubble'));
  a.addEventListener('click', () => log('a-capture'), true);
  b.addEventListener('click', (e) => { log('b'); e.stopPropagation(); });
  c.addEventListener('click', () => log('c'));
</script>`,
    answer: 'a-capture c b',
    accept: ['a-capture, c, b', 'a-capture c b.', 'a-capture,c,b'],
    explanation: 'Phase order: **capture** goes from the root down to the target, then the target, then **bubble** back up. On `a`, only the capture listener runs on the way down (`a-capture`). `c` is the target (`c`). Bubbling then reaches `b` (`b`), which stops propagation, so `a-bubble` never runs. The `b` listener is a bubble listener, so it did not run during capture.',
    better: 'Mental model: three phases, and the third argument (`true` or `{ capture: true }`) selects the phase for the listener. `stopPropagation` stops further elements; `stopImmediatePropagation` also stops other listeners on the same element. Prefer not to stop propagation in app code, because it breaks delegated handlers and analytics higher up.',
  },
  {
    id: 'html-out-specificity-winner',
    topic: 'html', type: 'output', difficulty: 2,
    title: 'Which color wins?',
    prompt: 'What color is the text of the paragraph? Answer with one word.',
    lang: 'html',
    code: `<div id="box" class="card">
  <p class="note">Hello</p>
</div>

<style>
  p.note       { color: blue; }
  .card p      { color: green; }
  :where(#box) p { color: purple; }
  div p        { color: orange; }
  p            { color: red; }
</style>`,
    answer: 'green',
    accept: ['Green', 'green.'],
    explanation: 'Specificity as (ids, classes, types): `p.note` = (0,1,1); `.card p` = (0,1,1); `:where(#box) p` = (0,0,1) because `:where()` contributes zero; `div p` = (0,0,2); `p` = (0,0,1). `p.note` and `.card p` tie at the top, so **source order** decides, and `.card p` comes later: green.',
    better: 'Compare specificity left to right: IDs first, then classes/attributes/pseudo-classes, then types. Source order only breaks exact ties. `:where()` is useful to write low-specificity defaults, `:is()` takes the most specific argument. In DevTools, the Styles panel shows overridden rules struck through.',
  },
  {
    id: 'html-out-stop-immediate',
    topic: 'html', type: 'output', difficulty: 3,
    title: 'once and stopImmediatePropagation',
    prompt: 'The user clicks the button **twice**. What is logged in total, in order? Answer as space-separated digits.',
    lang: 'html',
    code: `<div id="p"><button id="btn">x</button></div>
<script>
  const log = console.log;
  btn.addEventListener('click', () => log(1), { once: true });
  btn.addEventListener('click', (e) => { log(2); e.stopImmediatePropagation(); });
  btn.addEventListener('click', () => log(3));
  p.addEventListener('click', () => log(4));
</script>`,
    answer: '1 2 2',
    accept: ['1, 2, 2', '1,2,2', '1 2 2.'],
    explanation: 'First click: listeners on the same element run in registration order. Listener 1 runs and is removed (`once`), listener 2 logs `2` and calls `stopImmediatePropagation`, so listener 3 and the parent listener 4 never run. Second click: listener 1 is gone; listener 2 logs `2` and stops again. Total: `1 2 2`.',
    better: 'Same-element listeners run in the order they were added, which is why order of registration can matter in frameworks. `stopImmediatePropagation` is a blunt tool that can silently disable other code; reach for it only when you own all the handlers.',
  },
  {
    id: 'html-out-script-order',
    topic: 'html', type: 'output', difficulty: 2,
    title: 'defer, module and inline order',
    prompt: 'Assume `deferred.js` contains only `console.log(\'defer\')`. In what order are the four lines logged? Answer as space-separated words.',
    lang: 'html',
    code: `<head>
  <script defer src="deferred.js"></script>
  <script type="module">console.log('module');</script>
  <script>
    console.log('inline');
    document.addEventListener('DOMContentLoaded', () => console.log('DCL'));
  </script>
</head>
<body></body>`,
    answer: 'inline defer module DCL',
    accept: ['inline, defer, module, DCL', 'inline,defer,module,DCL'],
    explanation: 'The classic inline script runs immediately during parsing: `inline`. Deferred scripts and module scripts (inline or external) share one queue that runs **in document order after parsing finishes**: `defer`, then `module`. `DOMContentLoaded` fires after that queue has run: `DCL`.',
    better: 'Remember: classic inline = now, `defer` and `module` = after parse in order, `async` = whenever it arrives (not in this list). `DOMContentLoaded` waits for deferred and module scripts but not for images; `load` waits for images too.',
  },

  // ───────────── CODE ─────────────
  {
    id: 'html-code-escape-html',
    topic: 'html', type: 'code', difficulty: 1,
    title: 'Write escapeHtml',
    prompt: 'Implement `escapeHtml(str)`, which makes a string safe to place inside HTML text **and** inside a quoted attribute value. Escape `&`, `<`, `>`, `"` and `\'` (as `&#39;`). Order matters: `&` must be handled correctly so you do not double-escape.',
    lang: 'js',
    starter: `function escapeHtml(str) {
  return String(str);
}`,
    solution: `function escapeHtml(str) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(str).replace(/[&<>"']/g, (ch) => map[ch]);
}`,
    tests: [
      { label: 'script tag', expr: `escapeHtml('<script>alert(1)</script>')`, expected: '&lt;script&gt;alert(1)&lt;/script&gt;' },
      { label: 'ampersand not double-escaped', expr: `escapeHtml('a & b')`, expected: 'a &amp; b' },
      { label: 'quotes', expr: `escapeHtml('say "hi" it\\'s')`, expected: 'say &quot;hi&quot; it&#39;s' },
      { label: 'existing entity gets escaped once', expr: `escapeHtml('&lt;')`, expected: '&amp;lt;' },
      { label: 'non-string', expr: `escapeHtml(42)`, expected: '42' },
    ],
    explanation: 'A single-pass replace over the character class with a lookup map escapes each character exactly once. Doing chained `.replace(/</g, ...)` after replacing `&` in the wrong order is the classic double-escape bug.',
    better: 'In the browser you rarely need this: `textContent` and `createElement` avoid the issue, and frameworks (React, Vue templates) escape by default. Hand-written escaping is for string-built HTML such as emails or SSR. Escaping is **context-specific**: this is not safe inside `<script>`, URLs (`href="javascript:..."`) or CSS.',
  },
  {
    id: 'html-code-pick-srcset',
    topic: 'html', type: 'code', difficulty: 2,
    title: 'Pick a srcset candidate',
    prompt: 'Implement `pickSrc(srcset, neededWidth)` for a `srcset` string that uses width descriptors, like `"a-480.jpg 480w, a-960.jpg 960w"`. Return the URL of the **smallest** candidate whose width is at least `neededWidth`; if none is big enough, return the largest. Entries may be unsorted and have extra whitespace or newlines.',
    lang: 'js',
    starter: `function pickSrc(srcset, neededWidth) {
  return null;
}`,
    solution: `function pickSrc(srcset, neededWidth) {
  const list = srcset.split(',').map((part) => {
    const [url, desc] = part.trim().split(/\\s+/);
    return { url, w: parseInt(desc, 10) };
  }).filter((c) => c.url && Number.isFinite(c.w)).sort((a, b) => a.w - b.w);
  const hit = list.find((c) => c.w >= neededWidth);
  return (hit || list[list.length - 1]).url;
}`,
    tests: [
      { label: 'exact match', expr: `pickSrc('a-480.jpg 480w, a-960.jpg 960w, a-1920.jpg 1920w', 960)`, expected: 'a-960.jpg' },
      { label: 'rounds up', expr: `pickSrc('a-480.jpg 480w, a-960.jpg 960w', 500)`, expected: 'a-960.jpg' },
      { label: 'unsorted input', expr: `pickSrc('big.jpg 1920w, small.jpg 480w, mid.jpg 960w', 300)`, expected: 'small.jpg' },
      { label: 'none large enough -> largest', expr: `pickSrc('a.jpg 480w, b.jpg 960w', 4000)`, expected: 'b.jpg' },
      { label: 'newlines and extra spaces', expr: `pickSrc('  a.jpg   480w ,\\n  b.jpg \\t 960w  ', 600)`, expected: 'b.jpg' },
    ],
    explanation: 'Parse into `{url, w}`, sort ascending, take the first candidate that is wide enough, otherwise the last. This mirrors what the browser does with `needed = slotWidth * devicePixelRatio`.',
    better: 'You rarely write this, but it shows why `sizes` matters: `neededWidth` is slot width times DPR, so a wrong `sizes` leads to the wrong candidate. Real parsing is trickier (URLs may contain commas), which is a reason to leave it to the browser and just provide good `srcset` and `sizes`.',
  },
  {
    id: 'html-code-specificity',
    topic: 'html', type: 'code', difficulty: 3,
    title: 'Compute CSS specificity',
    prompt: 'Implement `specificity(selector)` returning `[ids, classes, types]` for a **simple** selector: `#id` counts as an id; `.class`, `[attr]` and `:pseudo-class` count as classes; element names and `::pseudo-elements` count as types. Ignore `*` and combinators (` `, `>`, `+`, `~`). No `:not()` / `:is()` / `:where()` needed.',
    lang: 'js',
    starter: `function specificity(selector) {
  return [0, 0, 0];
}`,
    solution: `function specificity(selector) {
  let s = selector;
  let a = 0, b = 0, c = 0;
  s = s.replace(/\\[[^\\]]*\\]/g, () => { b++; return ' '; });
  s = s.replace(/::[\\w-]+/g, () => { c++; return ' '; });
  s = s.replace(/:[\\w-]+/g, () => { b++; return ' '; });
  s = s.replace(/#[\\w-]+/g, () => { a++; return ' '; });
  s = s.replace(/\\.[\\w-]+/g, () => { b++; return ' '; });
  s = s.replace(/[>+~*]/g, ' ');
  for (const tok of s.split(/\\s+/)) if (/^[a-zA-Z]/.test(tok)) c++;
  return [a, b, c];
}`,
    tests: [
      { label: 'type only', expr: `specificity('p')`, expected: [0, 0, 1] },
      { label: 'mixed', expr: `specificity('#nav .item a:hover')`, expected: [1, 2, 1] },
      { label: 'pseudo-element and combinator without spaces', expr: `specificity('ul>li.active::before')`, expected: [0, 1, 3] },
      { label: 'attribute selector with dot inside', expr: `specificity('a[href$=".pdf"]')`, expected: [0, 1, 1] },
      { label: 'universal selector', expr: `specificity('*')`, expected: [0, 0, 0] },
    ],
    explanation: 'Remove each category from the string once it is counted so later regexes do not double count: attributes first (their values can contain `.` or `#`), then `::pseudo-elements` before `:pseudo-classes` (otherwise `::before` matches the single colon pattern), then ids and classes. What is left are element names.',
    better: 'Compare the tuples left to right, never as a sum: one id beats any number of classes (so `[1,0,0]` beats `[0,11,0]`). Prefer low, flat specificity (single classes, `@layer`, `:where()`) so overriding never requires `!important`. Real parsing should use a CSS parser; this is a mental model.',
  },
  {
    id: 'html-code-parse-cookies',
    topic: 'html', type: 'code', difficulty: 1,
    title: 'Parse a Cookie header',
    prompt: 'Implement `parseCookies(header)` for the `Cookie` request header (like `"a=1; b=2"`). Return an object of name to **decoded** value (`decodeURIComponent`). Split each pair on the **first** `=` only, trim whitespace, skip pairs without `=`, and return `{}` for an empty string.',
    lang: 'js',
    starter: `function parseCookies(header) {
  return {};
}`,
    solution: `function parseCookies(header) {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const name = part.slice(0, i).trim();
    if (!name) continue;
    out[name] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}`,
    tests: [
      { label: 'two cookies', expr: `parseCookies('a=1; b=2')`, expected: { a: '1', b: '2' } },
      { label: 'value contains =', expr: `parseCookies('token=abc==; theme=dark')`, expected: { token: 'abc==', theme: 'dark' } },
      { label: 'decoded value', expr: `parseCookies('name=Ada%20Lovelace')`, expected: { name: 'Ada Lovelace' } },
      { label: 'empty header', expr: `parseCookies('')`, expected: {} },
      { label: 'malformed pair skipped', expr: `parseCookies('flag; a=1')`, expected: { a: '1' } },
    ],
    explanation: 'The `Cookie` request header contains only `name=value` pairs separated by `; ` (attributes like `HttpOnly` live only in `Set-Cookie`). Splitting on the first `=` matters because base64 values often end in `=`.',
    better: 'In Express use `cookie-parser` or the `cookie` package rather than hand-rolling. Remember the server cannot see attributes of cookies the browser sends back, only name and value. Never trust a cookie value for authorization unless it is signed or is an opaque session id looked up server-side.',
  },
  {
    id: 'html-code-query-string',
    topic: 'html', type: 'code', difficulty: 1,
    title: 'Build a query string safely',
    prompt: 'Implement `buildQuery(params)`: turn an object into a query string **without** a leading `?`. Encode keys and values with `encodeURIComponent`, repeat the key for array values (`tag=a&tag=b`), and skip `null` and `undefined`. Return `\'\'` for an empty object. (`URL`/`URLSearchParams` are not available in this sandbox, but in a browser you would use them.)',
    lang: 'js',
    starter: `function buildQuery(params) {
  return '';
}`,
    solution: `function buildQuery(params) {
  const parts = [];
  for (const [key, value] of Object.entries(params)) {
    const values = Array.isArray(value) ? value : [value];
    for (const v of values) {
      if (v === null || v === undefined) continue;
      parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(v));
    }
  }
  return parts.join('&');
}`,
    tests: [
      { label: 'basic', expr: `buildQuery({ q: 'a b', page: 2 })`, expected: 'q=a%20b&page=2' },
      { label: 'arrays repeat the key', expr: `buildQuery({ tag: ['x', 'y'] })`, expected: 'tag=x&tag=y' },
      { label: 'skips null and undefined', expr: `buildQuery({ a: null, b: undefined, c: 0 })`, expected: 'c=0' },
      { label: 'reserved characters', expr: `buildQuery({ 'a&b': 'c=d&e' })`, expected: 'a%26b=c%3Dd%26e' },
      { label: 'empty', expr: `buildQuery({})`, expected: '' },
    ],
    explanation: 'Each key and value must be encoded separately; encoding the final string would also encode `=` and `&`, and not encoding values lets a user value inject extra parameters (`c=d&admin=true`). Note `0` and `false` are valid values, so only `null`/`undefined` are skipped.',
    better: 'In real code: `new URLSearchParams({ q, page }).toString()` or `url.searchParams.set(...)`. Never concatenate user input into URLs with template strings. Note `URLSearchParams` encodes spaces as `+`, while `encodeURIComponent` uses `%20`; both are valid in query strings.',
  },

  // ───────────── EXPLAIN ─────────────
  {
    id: 'html-explain-render-path',
    topic: 'html', type: 'explain', difficulty: 2,
    title: 'Why is my page blank for 3 seconds?',
    prompt: 'A page shows a white screen for about 3 seconds on a slow connection. `<head>` has two large CSS files and three synchronous scripts. Explain what the browser is doing and how you would shorten the time to first paint.',
    keyPoints: [
      'CSS is render-blocking: the browser will not paint until the CSSOM is built',
      'Synchronous scripts block HTML parsing and wait for pending CSS',
      'Fix scripts with defer/module (or async if independent)',
      'Inline critical CSS or split non-critical CSS so it does not block',
      'Reduce bytes and round trips: compress, cache, preconnect to needed origins',
    ],
    modelAnswer: 'The browser builds the DOM while parsing, and the CSSOM from stylesheets. It will not paint until it has the CSSOM, so large stylesheets in `<head>` delay first paint. Classic scripts block the HTML parser and also wait for earlier stylesheets, so three sync scripts chain more delay. To improve: mark scripts `defer` (or `type="module"`), inline the small critical CSS for above-the-fold content and load the rest with a non-blocking approach, shrink and compress the files, serve them with long cache headers, and `preconnect` to third-party origins used early. Measure with the Performance panel and Lighthouse rather than guessing.',
    better: 'Order of impact: remove what you do not need, then defer what is not critical, then compress and cache. In DevTools Network, the waterfall shows blocking chains; look at what gates the first paint and the LCP element.',
  },
  {
    id: 'html-explain-xss-layers',
    topic: 'html', type: 'explain', difficulty: 2,
    title: 'Layers of XSS defense',
    prompt: 'Your app shows user-submitted comments. Explain how XSS happens there and list the layers of defense you would apply, saying what each layer does and does not protect.',
    keyPoints: [
      'XSS = untrusted data interpreted as code, for example via innerHTML',
      'Primary fix: treat text as text (textContent, framework escaping)',
      'If HTML is needed, sanitize with a vetted library on an allowlist',
      'CSP blocks inline and unknown scripts as defense in depth',
      'HttpOnly cookies stop token theft but not actions done through the page',
    ],
    modelAnswer: 'XSS happens when user-controlled text is parsed as markup or script, for example by assigning it to `innerHTML`, so an attacker can run JavaScript in your origin. The first defense is output handling: insert as text with `textContent` or let the framework escape. If rich text is required, sanitize with a well-maintained allowlist sanitizer rather than regexes. Add a Content-Security-Policy (no `unsafe-inline`, nonces or hashes) so injected scripts are blocked even if something slips through. Mark session cookies `HttpOnly` so scripts cannot read them, but remember that injected code can still make authenticated requests, so CSP and output encoding stay essential.',
    better: 'Search the code for `innerHTML`, `dangerouslySetInnerHTML`, `document.write`, `eval` and URL sinks (`href`, `src`) built from user data; each needs a justification. Validate input for correctness, but defend at output, where the context (HTML, attribute, URL) is known.',
  },
  {
    id: 'html-explain-token-storage',
    topic: 'html', type: 'explain', difficulty: 3,
    title: 'localStorage or cookie for the session?',
    prompt: 'A teammate stores the JWT in `localStorage` because it "works without server changes". Compare it with an `HttpOnly` cookie for session storage: what are the trade-offs, and what would you recommend?',
    keyPoints: [
      'localStorage is readable by any script on the origin, so XSS steals the token',
      'HttpOnly cookie cannot be read by JS',
      'Cookies are sent automatically, so CSRF must be mitigated (SameSite, tokens)',
      'localStorage tokens are not sent automatically, avoiding CSRF but needing manual attachment',
      'Recommend HttpOnly, Secure, SameSite cookie for browser sessions',
    ],
    modelAnswer: 'localStorage is accessible to every script on the page, so any XSS (including a compromised third-party script) can exfiltrate a long-lived token. An `HttpOnly` cookie cannot be read by JavaScript, so the token itself cannot be stolen that way. The downside is that cookies are attached automatically, which opens CSRF; mitigate with `SameSite=Lax` or `Strict`, CSRF tokens or Origin checks on state-changing requests. Tokens in localStorage need a manual `Authorization` header, which avoids CSRF but moves the risk to XSS. For a normal browser app I would use a server-managed session in an `HttpOnly; Secure; SameSite` cookie with short lifetimes, and keep CSP strict either way.',
    better: 'Neither is a substitute for preventing XSS: with XSS an attacker can still act as the user. Choose by threat model, not convenience. When you see `localStorage.setItem(\'token\'` in a review, ask what happens if one dependency is compromised.',
  },
  {
    id: 'html-explain-event-delegation',
    topic: 'html', type: 'explain', difficulty: 2,
    title: 'Event delegation',
    prompt: 'Explain event delegation: how it works, why it beats attaching a listener to each list item, and which pitfalls to watch for.',
    keyPoints: [
      'Most events bubble, so one listener on a parent sees child events',
      'Use event.target.closest(selector) to find the intended element',
      'Works for dynamically added children and uses fewer listeners',
      'Pitfalls: events that do not bubble (focus, blur), stopPropagation in children',
      'Check the match is inside the container',
    ],
    modelAnswer: 'Because most DOM events bubble up from the target through its ancestors, you can attach a single listener to a container and inspect `event.target` to decide what was clicked. This needs one listener instead of hundreds, handles items added or removed later without rebinding, and simplifies cleanup. In the handler, use `event.target.closest(\'.item\')` rather than comparing `target` directly, since the click may land on a nested child, and make sure the result is within the container. Pitfalls: some events do not bubble (`focus`, `blur`, `mouseenter`; use `focusin`, `focusout`, `mouseover`), a child calling `stopPropagation()` hides the event, and very high-frequency events such as `mousemove` still need throttling.',
    better: 'Frameworks like React already delegate at the root for you. In a vanilla DOM refactor, delegation is the first fix for "handlers lost after re-rendering the list". Use `event.currentTarget` for the container and `closest` for the item.',
  },
  {
    id: 'html-explain-service-worker',
    topic: 'html', type: 'explain', difficulty: 3,
    title: 'What a service worker is',
    prompt: 'Explain what a service worker is, what it needs to run, and how a "stale-while-revalidate" strategy works for static assets. Mention one pitfall around updates.',
    keyPoints: [
      'A worker script that proxies network requests for its scope, separate from the page thread',
      'Requires HTTPS (localhost is exempt) and registration via navigator.serviceWorker.register',
      'Intercepts fetch events and can answer from the Cache API',
      'Stale-while-revalidate: serve cache immediately, fetch in the background to update it',
      'Updates: a new worker waits until old tabs close unless skipWaiting; versioned caches need cleanup',
    ],
    modelAnswer: 'A service worker is a script that the browser runs in the background, independent of any page, and that can intercept `fetch` requests within its scope. It requires a secure context (HTTPS, or localhost for development) and is registered with `navigator.serviceWorker.register()`. In a `fetch` handler it can respond from the Cache API, the network, or a mix. Stale-while-revalidate responds immediately with the cached copy, if there is one, while fetching a fresh copy in the background to update the cache for next time, giving fast loads with eventually fresh content. A common pitfall is updates: a new worker installs but waits until old tabs close (unless `skipWaiting()` is used), so users can be stuck on old assets; use versioned cache names and delete old caches on `activate`.',
    better: 'Do not hand-write it for production: Workbox (or a framework plugin) provides tested strategies. Never cache the service worker file itself with a long max-age, and be careful caching HTML, because a bad cached shell can strand users on a broken version.',
  },
];
