// ikigai · recall gym — single-page client. No framework, no build step.
const $app = document.getElementById('app');
let META = null;

// ───────────────────────── utilities ─────────────────────────
async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const pct = (x) => `${Math.round(x * 100)}%`;
const scoreClass = (s) => (s >= 0.999 ? 'good' : s >= 0.5 ? 'mid' : 'bad');

function toast(msg) {
  const el = h(`<div class="toast" role="status">${esc(msg)}</div>`);
  document.body.append(el);
  setTimeout(() => el.remove(), 2600);
}

// Tiny syntax highlighter for JS/TS/JSX/SQL: tokenize raw text, escape each piece.
const KW = 'const|let|var|function|return|if|else|for|while|of|in|new|class|async|await|import|export|from|default|type|interface|extends|implements|try|catch|finally|throw|switch|case|break|continue|typeof|instanceof|as|satisfies|keyof|null|undefined|true|false|this|void|readonly|never|unknown|any|string|number|boolean';
const SQLKW = 'SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|ON|GROUP|BY|ORDER|LIMIT|AS|AND|OR|NOT|NULL|IS|DESC|ASC|OVER|PARTITION|WITH|INSERT|UPDATE|SET|DELETE|INTO|VALUES|HAVING|EXISTS|SUM|COUNT|AVG|MAX|MIN|ROW_NUMBER|DISTINCT|IN|FOR';
function highlight(code, lang = 'js') {
  // Shell, C, HTML and plain text get no token colours rather than wrong ones.
  if (!['js', 'ts', 'jsx', 'tsx', 'sql'].includes(lang)) return esc(code);
  const sql = lang === 'sql';
  const re = new RegExp(
    String.raw`(\/\/[^\n]*|\/\*[\s\S]*?\*\/${sql ? String.raw`|--[^\n]*` : ''})` +
    String.raw`|(\x60(?:\\[\s\S]|[^\x60\\])*\x60|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*")` +
    String.raw`|\b(\d+(?:\.\d+)?)\b` +
    `|\\b(${sql ? SQLKW : KW})\\b` +
    String.raw`|(<\/?[A-Z][\w.]*)` +
    String.raw`|([A-Za-z_$][\w$]*)(?=\s*\()`,
    sql ? 'gi' : 'g',
  );
  let out = '', last = 0, m;
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index));
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : m[4] ? 'k' : m[5] ? 't' : 'f';
    out += `<span class="tok-${cls}">${esc(m[0])}</span>`;
    last = re.lastIndex;
  }
  return out + esc(code.slice(last));
}

function highlightDiff(diff) {
  return diff.split('\n').map((line) => {
    if (/^(---|\+\+\+) /.test(line)) return `<span class="diff-file">${esc(line)}</span>`;
    if (line.startsWith('@@')) return `<span class="diff-hunk">${esc(line)}</span>`;
    if (line.startsWith('+')) return `<span class="diff-add">${esc(line)}</span>`;
    if (line.startsWith('-')) return `<span class="diff-del">${esc(line)}</span>`;
    return esc(line) + '\n';
  }).join('');
}

/** Minimal markdown: ``` fences, `inline`, **bold**, paragraphs, line breaks. */
function md(text = '') {
  return String(text).split('```').map((part, i) => {
    if (i % 2) {
      const code = part.replace(/^[a-z]*\n/, '').replace(/\n$/, '');
      return `<pre class="code"><code>${highlight(code)}</code></pre>`;
    }
    return part.split(/\n{2,}/).filter((p) => p.trim()).map((p) =>
      `<p>${esc(p.trim())
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\n/g, '<br>')}</p>`).join('');
  }).join('');
}

// Make a textarea behave a bit like an editor: Tab indents, Enter keeps indentation.
function editorize(ta, onSubmit) {
  ta.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); onSubmit(); return; }
    const { selectionStart: s, selectionEnd: end, value } = ta;
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      ta.setRangeText('  ', s, end, 'end');
    } else if (e.key === 'Enter') {
      const lineStart = value.lastIndexOf('\n', s - 1) + 1;
      const indent = value.slice(lineStart, s).match(/^\s*/)[0];
      const extra = /[{([]\s*$/.test(value.slice(lineStart, s)) ? '  ' : '';
      e.preventDefault();
      ta.setRangeText('\n' + indent + extra, s, end, 'end');
    }
  });
}

// Answers come from memory. Text pasted or dropped in from outside the page is refused;
// copying within the page (your own code, the starter) still works.
const pageClips = [];
function rememberClip(e) {
  const t = e.target;
  const text = (t instanceof HTMLTextAreaElement || t instanceof HTMLInputElement)
    ? t.value.slice(t.selectionStart ?? 0, t.selectionEnd ?? 0) : String(getSelection());
  if (text.trim()) { pageClips.push(text.trim()); if (pageClips.length > 20) pageClips.shift(); }
}
document.addEventListener('copy', rememberClip);
document.addEventListener('cut', rememberClip);
const NO_PASTE = 'Pasting is off in answers. Type it from memory: that is the rep.';
function fromMemory(el) {
  el.addEventListener('paste', (e) => {
    const text = e.clipboardData?.getData('text/plain') ?? '';
    if (!text.trim() || pageClips.includes(text.trim())) return;
    e.preventDefault();
    toast(NO_PASTE);
  });
  el.addEventListener('drop', (e) => { e.preventDefault(); toast(NO_PASTE); });
  return el;
}

// Saying how sure you are before you see the answer: a lucky guess is not knowledge,
// and being confidently wrong is the most useful thing to find out.
const CONFIDENCE = [['sure', 'Sure', 's'], ['unsure', 'Think so', 't'], ['guess', 'Guessing', 'g']];
const confidenceHtml = ({ keys = true } = {}) => `
  <div class="confidence" role="radiogroup" aria-label="How sure are you?">
    <span class="conf-q">How sure are you?</span>
    ${CONFIDENCE.map(([v, label, key]) => `<button type="button" role="radio" aria-checked="false" data-conf="${v}">${keys ? `<kbd>${key.toUpperCase()}</kbd>` : ''}${label}</button>`).join('')}
  </div>`;
function bindConfidence(root, onPick) {
  const pick = (v) => {
    root.querySelectorAll('[data-conf]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.conf === v)));
    onPick(v);
  };
  root.querySelectorAll('[data-conf]').forEach((b) => b.addEventListener('click', () => pick(b.dataset.conf)));
  return (key) => { const c = CONFIDENCE.find(([, , k]) => k === key.toLowerCase()); if (c) pick(c[0]); return Boolean(c); };
}

// ───────────────────────── router ─────────────────────────
const routes = [
  [/^#?\/?$/, renderHome],
  [/^#\/library$/, renderLibrary],
  [/^#\/session\/(\d+)$/, renderSession],
  [/^#\/summary\/(\d+)$/, renderSummary],
  [/^#\/q\/([\w-]+)$/, renderSingle],
];
let cleanup = () => {};
async function route() {
  cleanup(); cleanup = () => {};
  const hash = location.hash || '#/';
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active',
    (a.dataset.nav === 'library' && hash.startsWith('#/library')) || (a.dataset.nav === 'home' && !hash.startsWith('#/library'))));
  META ??= await api('/meta');
  for (const [re, fn] of routes) {
    const m = hash.match(re);
    if (m) {
      try { await fn(...m.slice(1)); } catch (e) { $app.innerHTML = `<div class="empty-state">${esc(e.message)}</div>`; }
      window.scrollTo(0, 0);
      return;
    }
  }
  location.hash = '#/';
}
window.addEventListener('hashchange', route);
route();

// ───────────────────────── home ─────────────────────────
async function startSession(mode, topic, size) {
  try {
    const s = await api('/sessions', { method: 'POST', body: { mode, topic, size } });
    sessionStorage.setItem(`session:${s.id}`, JSON.stringify({ ...s, index: 0, scores: {} }));
    location.hash = `#/session/${s.id}`;
  } catch (e) { toast(e.message); }
}

const CELL_STATES = {
  unseen: 'Not tried',
  learning: 'Learning',
  weak: 'Weak',
  due: 'Due now',
  mastered: 'Mastered',
};
function cellState(q) {
  if (q.lastScore == null) return 'unseen';
  if (q.isDue) return 'due';
  if ((q.held ?? q.lastScore) < 0.8) return 'weak'; // a lucky guess is held as weak
  if ((q.intervalDays ?? 0) >= 7) return 'mastered';
  return 'learning';
}
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function renderHome() {
  const [s, qs] = await Promise.all([api('/stats'), api('/questions')]);
  const fresh = s.attempts === 0;
  const maxDay = Math.max(1, ...s.days.map((d) => d.n));
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const n = s.days.find((x) => x.d === dayKey(d))?.n ?? 0;
    days.push({ n, label: d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }), today: i === 0 });
  }
  const counts = Object.fromEntries(Object.keys(CELL_STATES).map((k) => [k, 0]));
  qs.forEach((q) => counts[cellState(q)]++);

  const headline = fresh ? 'Rebuild the foundations.'
    : s.dueNow ? `${s.dueNow} card${s.dueNow > 1 ? 's' : ''} due today.`
    : 'All caught up for today.';
  const lede = fresh
    ? `${s.total} rounds across your stack, answered from memory: no options until you have committed to an answer, no pasting, and a guess never counts as knowing. Misses come back until they stick.`
    : s.dueNow ? 'Reviews first, while they are on the edge of forgetting. That is when recall builds the most strength.'
    : 'Nothing is due. A short drill of new material keeps the streak and the map moving.';

  $app.innerHTML = `
    <section class="hero">
      <div class="hero-text">
        <h1>${esc(headline)}</h1>
        <p class="lede">${esc(lede)}</p>
      </div>
      <dl class="figures">
        <div><dt>Streak</dt><dd>${s.streak}<small>${s.streak === 1 ? 'day' : 'days'}</small></dd></div>
        <div class="${s.dueNow ? 'hot' : ''}"><dt>Due</dt><dd>${s.dueNow}</dd></div>
        <div><dt>Seen</dt><dd>${s.seen}<small>of ${s.total}</small></dd></div>
        <div><dt>Avg score</dt><dd>${s.accuracy ?? '–'}${s.accuracy == null ? '' : '<small>%</small>'}</dd></div>
      </dl>
    </section>

    <section class="board">
      <div class="map-panel">
        <div class="map-head">
          <h2>Mastery map</h2>
          <ul class="legend">${Object.entries(CELL_STATES).map(([k, label]) => `<li><i class="cell s-${k}"></i>${label} <b>${counts[k]}</b></li>`).join('')}</ul>
        </div>
        <div class="map">
          ${s.topics.map((t, row) => `
            <div class="mrow">
              <button class="mlabel" data-topic="${t.key}" title="Practice ${esc(t.label)}">
                <span class="mname">${esc(t.label)}</span>
                <span class="mpct">${t.mastery}%</span>
              </button>
              <div class="cells">${qs.filter((q) => q.topic === t.key).map((q, col) => {
                const st = cellState(q);
                return `<a class="cell s-${st}" style="--d:${Math.min((row + col) * 9, 500)}ms" href="#/q/${q.id}" title="${esc(q.title)} · ${CELL_STATES[st]}${q.lastScore != null ? ` · last ${pct(q.lastScore)}` : ''}"><span class="sr">${esc(q.title)}</span></a>`;
              }).join('')}</div>
            </div>`).join('')}
        </div>
        <p class="map-foot">Each square is one question. Click a square to practice it, or a topic name to drill that topic.</p>
      </div>

      <aside class="train">
        <button class="go primary" data-mode="daily">
          <span class="go-name">Daily drill</span>
          <span class="go-desc">${s.dueNow ? `${Math.min(s.dueNow, 12)} reviews, then new material` : 'New material and weak spots, mixed'}</span>
          <span class="go-meta">12 rounds, about 15 min</span>
        </button>
        <button class="go" data-mode="gauntlet">
          <span class="go-name">Phase 1 gauntlet</span>
          <span class="go-desc">The whole stack, interleaved. Your baseline exam.</span>
          <span class="go-meta">60 rounds, about 75 min</span>
        </button>
        <button class="go" data-mode="weak" ${counts.weak + counts.due ? '' : 'disabled'}>
          <span class="go-name">Weak spots</span>
          <span class="go-desc">${counts.weak + counts.due ? 'Only what you scored under 80% on.' : 'Unlocks once you miss something.'}</span>
          <span class="go-meta">10 rounds</span>
        </button>
        ${s.calibration.sureAnswers ? `
        <div class="cal">
          <h3>When you say "sure"</h3>
          <p><b>${s.calibration.sureRight}%</b> right, over ${s.calibration.sureAnswers} answer${s.calibration.sureAnswers === 1 ? '' : 's'}.${s.calibration.lucky ? ` ${s.calibration.lucky} lucky guess${s.calibration.lucky === 1 ? '' : 'es'} did not count.` : ''}</p>
        </div>` : ''}
        <div class="days">
          <h3>Last 14 days</h3>
          <div class="day-cells">${days.map((d) => `<i class="day ${d.today ? 'today' : ''}" style="--a:${d.n ? 0.25 + 0.75 * (d.n / maxDay) : 0}" title="${esc(d.label)}: ${d.n} answer${d.n === 1 ? '' : 's'}"></i>`).join('')}</div>
        </div>
      </aside>
    </section>

    ${s.misconceptions.length ? `
    <section class="weakest misconceptions">
      <h2>Confidently wrong</h2>
      <p class="lede">You were sure and you were wrong. These are the ones you would have shipped, so fix them first.</p>
      <ol class="wlist">${s.misconceptions.map((w) => `
        <li><a href="#/q/${w.id}"><span class="wscore">${pct(w.score)}</span><span class="wtitle">${esc(w.title)}</span><span class="wtopic">${esc(META.topics[w.topic].label)}</span></a></li>`).join('')}
      </ol>
    </section>` : ''}

    ${s.weakest.length ? `
    <section class="weakest">
      <h2>Weakest right now</h2>
      <ol class="wlist">${s.weakest.map((w) => `
        <li><a href="#/q/${w.id}"><span class="wscore">${pct(w.score)}</span><span class="wtitle">${esc(w.title)}</span><span class="wtopic">${esc(META.topics[w.topic].label)}</span></a></li>`).join('')}
      </ol>
    </section>` : ''}`;

  $app.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => startSession(b.dataset.mode)));
  $app.querySelectorAll('[data-topic]').forEach((b) => b.addEventListener('click', () => startSession('topic', b.dataset.topic)));
}

// ───────────────────────── session ─────────────────────────
function loadSession(id) {
  const raw = sessionStorage.getItem(`session:${id}`);
  return raw ? JSON.parse(raw) : null;
}
const saveSession = (s) => sessionStorage.setItem(`session:${s.id}`, JSON.stringify(s));

async function renderSession(id) {
  const s = loadSession(id);
  if (!s) { location.hash = `#/summary/${id}`; return; }
  if (s.index >= s.questions.length) { await api(`/sessions/${id}/finish`, { method: 'POST' }); location.hash = `#/summary/${id}`; return; }

  const q = s.questions[s.index];
  const progress = s.questions.map((qq, i) => {
    const sc = s.scores[qq.id];
    const cls = sc == null ? (i === s.index ? 'current' : '') : `done-${scoreClass(sc)}`;
    return `<span class="${cls}"></span>`;
  }).join('');

  const modeName = s.mode === 'topic' ? META.topics[s.topic]?.label : { daily: 'Daily drill', gauntlet: 'Phase 1 gauntlet', weak: 'Weak spots' }[s.mode];
  $app.innerHTML = `
    <div class="sessbar">
      <div class="sess-meta"><strong>${esc(modeName)}</strong><span>Round ${s.index + 1} of ${s.questions.length}</span></div>
      <div class="progress" aria-hidden="true">${progress}</div>
      <button class="btn ghost" id="quit">End session</button>
    </div>
    <div id="qslot"></div>`;
  $app.querySelector('#quit').addEventListener('click', async () => {
    await api(`/sessions/${id}/finish`, { method: 'POST' });
    location.hash = `#/summary/${id}`;
  });

  mountQuestion($app.querySelector('#qslot'), q, {
    sessionId: s.id,
    onGraded(score) { s.scores[q.id] = score; saveSession(s); },
    nextLabel: s.index + 1 < s.questions.length ? 'Next round' : 'See results',
    onNext() { s.index += 1; saveSession(s); route(); },
  });
}

async function renderSingle(id) {
  const q = await api(`/questions/${id}`);
  $app.innerHTML = `<div class="sessbar"><a href="#/library" class="back">← Library</a></div><div id="qslot"></div>`;
  mountQuestion($app.querySelector('#qslot'), q, { sessionId: null, nextLabel: 'Back to library', onNext() { location.hash = '#/library'; } });
}

/** Render a question, its answer UI, and (after submission) the result. */
function mountQuestion(slot, q, { sessionId, onGraded = () => {}, onNext, nextLabel }) {
  const started = performance.now();
  const diff = ['', 'Warm-up', 'Working', 'Deep'][q.difficulty];
  let answered = false;
  let lastAnswerText = '';

  slot.innerHTML = `
    <article class="qcard">
      <div class="qhead">
        <span class="tag">${esc(q.topicLabel)}</span>
        <span class="tag type">${esc(q.typeLabel)}</span>
        <span class="tag lvl lvl-${q.difficulty}">${diff}</span>
      </div>
      <h1>${esc(q.title)}</h1>
      <div class="prompt">${md(q.prompt)}</div>
      ${q.code ? `<pre class="code"><code>${highlight(q.code, q.lang)}</code></pre>` : ''}
      ${q.diff ? `<pre class="code"><code>${highlightDiff(q.diff)}</code></pre>` : ''}
      <div id="answer"></div>
    </article>
    <div id="result"></div>`;

  const $answer = slot.querySelector('#answer');
  const $result = slot.querySelector('#result');

  async function submit(answer, answerText) {
    if (answered) return;
    answered = true;
    lastAnswerText = answerText;
    slot.querySelectorAll('#answer button, #answer textarea, #answer input').forEach((el) => { el.disabled = true; });
    $result.innerHTML = '<p class="muted" style="margin-top:16px">Grading…</p>';
    try {
      const r = await api(`/questions/${q.id}/attempts`, { method: 'POST', body: { sessionId, answer, timeMs: performance.now() - started } });
      onGraded(r.strength ?? r.score);
      showResult(r, answer);
    } catch (e) {
      answered = false;
      slot.querySelectorAll('#answer button, #answer textarea, #answer input').forEach((el) => { el.disabled = false; });
      $result.innerHTML = `<div class="errbox" style="margin-top:16px">${esc(e.message)}</div>`;
    }
  }

  // ── answer UIs by type ──
  if (q.type === 'mcq' || q.type === 'diff') {
    // Recall before recognition: answer from memory first, then see the options.
    let selected = null;
    let confidence = null;
    let pickConfidence = () => false;
    let optionsShown = false;
    const order = q.choiceOrder ?? q.choices.map((_, i) => i);
    const recallPrompt = q.type === 'diff'
      ? 'Before the options: what is wrong with this change? Name the line and what breaks.'
      : 'Before the options: what is your answer, and why? One line is enough.';
    $answer.innerHTML = `
      <div class="recall">
        <label class="muted small" for="recall">${recallPrompt}</label>
        <textarea class="text" id="recall" rows="2" placeholder="From memory…"></textarea>
        <div class="actions" id="recall-actions">
          <button class="btn primary" id="show">Show the options</button>
          <button class="btn ghost" id="dunno">No idea, show them</button>
          <span class="hint"><kbd>Ctrl</kbd>+<kbd>Enter</kbd>. Saying "no idea" counts as a guess.</span>
        </div>
      </div>
      <div id="opts"></div>`;
    const ta = fromMemory($answer.querySelector('#recall'));
    const $opts = $answer.querySelector('#opts');
    const ready = () => selected != null && confidence != null;

    const showOptions = (unknown) => {
      const text = ta.value.trim();
      if (!unknown && text.length < 4) { toast('Commit to an answer first, even a rough one. Or press "No idea".'); ta.focus(); return; }
      optionsShown = true;
      ta.readOnly = true;
      if (unknown) { ta.value = ''; ta.placeholder = 'No idea'; confidence = 'guess'; }
      $answer.querySelector('#recall-actions').remove();
      $opts.innerHTML = `<div class="choices">${order.map((i, pos) =>
        `<button class="choice" data-i="${i}"><span class="key">${pos + 1}</span><span>${md(q.choices[i]).replace(/^<p>|<\/p>$/g, '')}</span></button>`).join('')}</div>
        ${unknown ? '<p class="conf-note">Counts as a guess, so it comes back tomorrow either way.</p>' : confidenceHtml()}
        <div class="actions"><button class="btn primary" id="go" disabled>Submit</button><span class="hint"><kbd>1</kbd>–<kbd>${q.choices.length}</kbd> to pick${unknown ? '' : ', <kbd>S</kbd> <kbd>T</kbd> <kbd>G</kbd> for how sure'}, <kbd>Enter</kbd> to submit</span></div>`;
      $opts.querySelectorAll('.choice').forEach((b) => b.addEventListener('click', () => select(Number(b.dataset.i))));
      $opts.querySelector('#go').addEventListener('click', go);
      if (!unknown) pickConfidence = bindConfidence($opts, (v) => { confidence = v; $opts.querySelector('#go').disabled = !ready(); });
      ta.blur();
    };
    const select = (i) => {
      if (answered) return;
      selected = i;
      $opts.querySelectorAll('.choice').forEach((b) => b.classList.toggle('selected', Number(b.dataset.i) === i));
      $opts.querySelector('#go').disabled = !ready();
    };
    const go = () => {
      if (selected == null) return;
      if (confidence == null) { toast('Say how sure you are first.'); return; }
      submit({ choice: selected, confidence, recall: ta.value.trim() }, q.choices[selected]);
    };

    $answer.querySelector('#show').addEventListener('click', () => showOptions(false));
    $answer.querySelector('#dunno').addEventListener('click', () => showOptions(true));
    ta.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); if (!optionsShown) showOptions(false); }
    });
    ta.focus();
    const onKey = (e) => {
      if (answered || !optionsShown || e.target.closest('textarea, input') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[1-9]$/.test(e.key) && Number(e.key) <= q.choices.length) select(order[Number(e.key) - 1]);
      // Enter on a focused button activates that button (a choice or a confidence level), not submit.
      else if (e.key === 'Enter' && !e.target.closest('button')) go();
      else pickConfidence(e.key);
    };
    document.addEventListener('keydown', onKey);
    cleanup = chain(cleanup, () => document.removeEventListener('keydown', onKey));
  }

  if (q.type === 'output') {
    let confidence = null;
    $answer.innerHTML = `
      <label class="muted small" for="out">Your answer</label>
      <input class="text" id="out" autocomplete="off" spellcheck="false" style="font-family:var(--mono);margin-top:6px" placeholder="e.g. A B C" />
      ${confidenceHtml({ keys: false })}
      <div class="actions"><button class="btn primary" id="go">Submit</button><span class="hint">Spacing and punctuation are ignored.</span></div>`;
    const input = fromMemory($answer.querySelector('#out'));
    bindConfidence($answer, (v) => { confidence = v; });
    const go = () => {
      if (!input.value.trim()) return;
      if (confidence == null) { toast('Say how sure you are first.'); return; }
      submit({ text: input.value, confidence }, input.value);
    };
    $answer.querySelector('#go').addEventListener('click', go);
    input.addEventListener('keydown', (e) => e.key === 'Enter' && go());
    input.focus();
  }

  if (q.type === 'code' || q.type === 'sql') {
    $answer.innerHTML = `
      <div class="row" style="margin-top:14px"><span class="edlang">${q.type === 'sql' ? 'SQLite' : q.lang === 'ts' ? 'TypeScript' : 'JavaScript'}</span><span class="spacer"></span>
      ${q.testLabels ? `<span class="hint">${q.testLabels.length} hidden tests</span>` : ''}</div>
      <textarea class="editor" id="ed" spellcheck="false" style="margin-top:6px">${esc(q.starter ?? '')}</textarea>
      ${q.testLabels ? `<details style="margin-top:8px"><summary class="small">What the tests check</summary><ul class="small muted">${q.testLabels.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></details>` : ''}
      <div class="actions"><button class="btn primary" id="go">Run tests & submit</button><span class="hint"><kbd>Ctrl</kbd>+<kbd>Enter</kbd>. The first run counts; after that, practice freely.</span></div>`;
    const ta = fromMemory($answer.querySelector('#ed'));
    const go = () => submit({ code: ta.value }, ta.value);
    editorize(ta, go);
    $answer.querySelector('#go').addEventListener('click', go);
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  }

  if (q.type === 'explain') {
    $answer.innerHTML = `
      <label class="muted small" for="ex">Explain it in your own words, as if teaching a teammate. No peeking.</label>
      <textarea class="text" id="ex" style="margin-top:6px" placeholder="Write your explanation…"></textarea>
      <div class="actions"><button class="btn primary" id="go">Check against rubric</button><span class="hint">Then tick what you actually covered.</span></div>
      <div id="rubric"></div>`;
    const ta = fromMemory($answer.querySelector('#ex'));
    ta.focus();
    $answer.querySelector('#go').addEventListener('click', async () => {
      const words = ta.value.trim().split(/\s+/).filter(Boolean).length;
      if (words < 15) { toast(`Keep going: ${words} of at least 15 words. Explaining it fully is the exercise.`); return; }
      ta.readOnly = true;
      $answer.querySelector('#go').remove();
      // Fetch rubric only now, so you can't see it while writing.
      const full = await api(`/questions/${q.id}/attempts`, { method: 'POST', body: { answer: { covered: [] }, practice: true } });
      const box = $answer.querySelector('#rubric');
      box.innerHTML = `<h3 style="margin-top:16px">Rubric: tick each point your answer genuinely covered</h3>
        <ul class="rubric">${full.reveal.keyPoints.map((k, i) => `<li><label><input type="checkbox" value="${i}"><span>${esc(k)}</span></label></li>`).join('')}</ul>
        <div class="actions"><button class="btn primary" id="grade">Submit self-grade</button></div>`;
      box.querySelector('#grade').addEventListener('click', () => {
        const covered = [...box.querySelectorAll('input:checked')].map((x) => Number(x.value));
        box.querySelectorAll('input').forEach((x) => { x.disabled = true; });
        submit({ covered, text: ta.value }, ta.value);
      });
    });
  }

  // ── result ──
  function showResult(r, answer) {
    const lucky = r.calibration === 'lucky';
    const misconception = r.calibration === 'misconception';
    const cls = lucky ? 'mid' : scoreClass(r.score);
    const verdict = lucky ? 'Right, but a guess' : misconception ? 'Confidently wrong'
      : r.correct ? (r.score === 1 ? 'Correct' : 'Good') : r.score > 0 ? 'Partially right' : 'Not quite';
    const icon = cls === 'good' ? '✓' : cls === 'mid' ? '◐' : '✗';
    const when = r.nextReviewDays == null ? 'Practice run, your schedule is unchanged.'
      : `Back for review in ${r.nextReviewDays} day${r.nextReviewDays === 1 ? '' : 's'}.`;
    const sub = lucky ? `A guess is not knowledge yet. ${when}`
      : misconception ? `You were sure, so this is the one worth fixing. It stays on your dashboard until you get it right. ${when}`
      : `Scored ${pct(r.score)}. ${when}`;
    // A miss (or a lucky guess) only turns into learning once you say the rule in your own words.
    const teachBack = r.score < 1 || lucky;
    const isCode = q.type === 'code' || q.type === 'sql';

    if (q.type === 'mcq' || q.type === 'diff') {
      $answer.querySelectorAll('.choice').forEach((b) => {
        const i = Number(b.dataset.i);
        if (i === r.details.correctChoice) b.classList.add('correct');
        else if (i === answer.choice) b.classList.add('wrong');
      });
    }

    let details = '';
    if (q.type === 'output' && !r.correct) details = `<section><h3>Expected</h3><pre class="code"><code>${esc(r.details.expected)}</code></pre></section>`;
    if (r.details.error) details += `<section><h3>Error</h3><div class="errbox">${esc(r.details.error)}</div></section>`;
    if (r.details.results) {
      details += `<section><h3>Tests</h3><ul class="tests">${r.details.results.map((t) => `
        <li><div class="lbl"><span class="${t.pass ? 'ok' : 'no'}">${t.pass ? '✓' : '✗'}</span><span>${esc(t.label)}</span></div>
        ${t.pass ? '' : `<div class="io">expected: ${esc(t.expected)}\nactual:   ${esc(t.actual)}</div>`}</li>`).join('')}</ul></section>`;
    }
    if (r.details.table) details += `<section class="tables"><div><h3>Your result</h3>${table(r.details.table)}</div>${r.details.expectedTable ? `<div><h3>Expected</h3>${table(r.details.expectedTable)}</div>` : ''}</section>`;
    if (r.details.logs?.length) details += `<section><h3>Console output</h3><pre class="code"><code>${esc(r.details.logs.join('\n'))}</code></pre></section>`;

    const rv = r.reveal;
    const canAskClaude = ['code', 'sql', 'explain', 'output'].includes(q.type);
    const recall = answer.recall ?? '';

    $result.innerHTML = `
      <div class="result ${cls}">
        <header class="verdict"><span class="vicon" aria-hidden="true">${icon}</span>
          <div class="vtext"><strong>${verdict}</strong><span>${esc(sub)}</span></div></header>
        <div class="result-body">
        ${recall ? `<section><h3>What you said before seeing the options</h3><blockquote class="said">${esc(recall)}</blockquote></section>` : ''}
        ${details}
        ${isCode ? `<section><details ${r.correct ? '' : 'open'}><summary>${r.correct ? 'Keep practicing this one' : 'Fix it yourself first'} (not recorded)</summary>
          <p class="hint" style="margin-top:8px">${r.correct ? 'Try a different approach, or the better way below.' : 'Read the failing tests and fix your code before you look at the reference.'}</p>
          <textarea class="editor" id="ed2" spellcheck="false" style="margin-top:8px">${esc(answer.code)}</textarea>
          <div class="actions"><button class="btn" id="rerun">Run tests</button></div><div id="rerun-out"></div></details></section>` : ''}
        <section><h3>Why</h3>${md(rv.explanation)}</section>
        ${rv.modelAnswer ? `<section><h3>Model answer</h3>${md(rv.modelAnswer)}</section>` : ''}
        ${rv.solution ? `<section><details><summary>Reveal the reference solution</summary><pre class="code"><code>${highlight(rv.solution, q.type === 'sql' ? 'sql' : q.lang)}</code></pre></details></section>` : ''}
        <section class="better"><h3>The better way</h3>${md(rv.better)}</section>
        <section class="takeaway ${teachBack ? 'required' : ''}">
          <h3>${teachBack ? 'Now say it in your own words' : 'Note to future me'}</h3>
          <div id="prev-note"></div>
          <textarea class="text" id="note" style="min-height:70px" placeholder="${teachBack ? 'The rule I will remember is…' : 'What tripped you up? This shows next time you answer this question.'}"></textarea>
          ${teachBack ? '<p class="hint">Required after a miss: putting it in your own words is what makes it stick. You will see it next time.</p>' : ''}
        </section>
        ${canAskClaude ? `<section><div class="row"><button class="btn" id="ask" ${teachBack ? 'disabled' : ''}>Ask Claude to review my answer</button><span class="hint" id="ask-hint">${teachBack ? 'Write your own takeaway first, then compare.' : 'Specific gaps in your answer and a better approach.'}</span></div><div id="claude" style="margin-top:10px"></div></section>` : ''}
        <div class="actions"><button class="btn primary" id="next" ${teachBack ? 'disabled' : ''}>${esc(nextLabel)} →</button><span class="hint"><kbd>Enter</kbd></span></div>
        </div>
      </div>`;

    // Takeaway: optional notes are prefilled; after a miss you write it fresh, next to what you wrote last time.
    const noteEl = fromMemory($result.querySelector('#note'));
    const nextBtn = $result.querySelector('#next');
    const askBtn = $result.querySelector('#ask');
    let savedNote = null;
    api(`/questions/${q.id}`).then((full) => {
      savedNote = full.note ?? '';
      if (!teachBack) noteEl.value = savedNote;
      else if (savedNote.trim()) $result.querySelector('#prev-note').innerHTML = `<p class="small muted">Last time you wrote</p><blockquote class="said">${esc(savedNote)}</blockquote>`;
    }).catch(() => {});
    const MIN_TAKEAWAY = 20;
    const gateOpen = () => !teachBack || noteEl.value.trim().length >= MIN_TAKEAWAY;
    const saveNote = async () => {
      const body = noteEl.value.trim();
      if (savedNote === null && !body) return;
      if (body === (savedNote ?? '').trim() || (teachBack && !body)) return;
      await api(`/questions/${q.id}/note`, { method: 'PUT', body: { body } });
      savedNote = body;
      toast('Note saved');
    };
    noteEl.addEventListener('input', () => {
      if (!teachBack) return;
      const open = gateOpen();
      nextBtn.disabled = !open;
      if (askBtn && !askBtn.dataset.done) askBtn.disabled = !open;
      const hint = $result.querySelector('#ask-hint');
      if (hint) hint.textContent = open ? 'Compare your takeaway and answer with a review.' : 'Write your own takeaway first, then compare.';
    });
    noteEl.addEventListener('change', () => { saveNote().catch(() => {}); });

    askBtn?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const out = $result.querySelector('#claude');
      btn.disabled = true;
      btn.dataset.done = '1';
      out.innerHTML = '<p class="muted small">Claude is reading your answer…</p>';
      try {
        const rv2 = await api(`/questions/${q.id}/review`, { method: 'POST', body: { answer: lastAnswerText, takeaway: noteEl.value, gradeResult: { score: r.score, details: r.details } } });
        out.innerHTML = `<div class="claude">
          <div class="row"><span class="score-badge">${rv2.score}/100</span><strong>${esc(rv2.verdict)}</strong></div>
          ${rv2.strengths?.length ? `<p class="small muted" style="margin-top:10px">Strengths</p><ul>${rv2.strengths.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
          ${rv2.gaps?.length ? `<p class="small muted">Gaps</p><ul>${rv2.gaps.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
          <p class="small muted">Better approach</p>${md(rv2.betterApproach)}
          <p class="small muted">Remember</p><p><strong>${esc(rv2.rememberThis)}</strong></p></div>`;
      } catch (err) {
        out.innerHTML = `<div class="errbox">${esc(err.message)}</div>`;
        btn.disabled = false;
        delete btn.dataset.done;
      }
    });

    const ed2 = $result.querySelector('#ed2');
    if (ed2) {
      fromMemory(ed2);
      const rerun = async () => {
        const o = $result.querySelector('#rerun-out');
        o.innerHTML = '<p class="muted small">Running…</p>';
        const rr = await api(`/questions/${q.id}/attempts`, { method: 'POST', body: { answer: { code: ed2.value }, practice: true } });
        lastAnswerText = ed2.value;
        o.innerHTML = rr.details.error ? `<div class="errbox">${esc(rr.details.error)}</div>`
          : `<ul class="tests">${rr.details.results.map((t) => `<li><div class="lbl"><span class="${t.pass ? 'ok' : 'no'}">${t.pass ? '✓' : '✗'}</span>${esc(t.label)}</div>${t.pass ? '' : `<div class="io">expected: ${esc(t.expected)}\nactual:   ${esc(t.actual)}</div>`}</li>`).join('')}</ul>`;
      };
      editorize(ed2, rerun);
      $result.querySelector('#rerun').addEventListener('click', rerun);
    }

    let leaving = false; // one Next per round, even if saving the note is slow
    const goNext = async () => {
      if (leaving) return;
      if (!gateOpen()) { toast(`Write your takeaway first (at least ${MIN_TAKEAWAY} characters).`); noteEl.focus(); return; }
      leaving = true;
      nextBtn.disabled = true;
      try {
        await saveNote();
      } catch (err) {
        leaving = false;
        nextBtn.disabled = false;
        toast(`Could not save your takeaway: ${err.message}`);
        return;
      }
      onNext();
    };
    nextBtn.addEventListener('click', goNext);
    const onKey = (e) => { if (e.key === 'Enter' && !e.target.closest('textarea, input, button, summary')) goNext(); };
    setTimeout(() => document.addEventListener('keydown', onKey), 0);
    cleanup = chain(cleanup, () => document.removeEventListener('keydown', onKey));
    $result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

const chain = (a, b) => () => { a(); b(); };

function table({ columns, rows }) {
  if (!columns.length) return '<p class="muted small">(no rows)</p>';
  return `<div class="scroll"><table class="grid"><thead><tr>${columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((v) => `<td>${esc(v ?? 'NULL')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

// ───────────────────────── summary ─────────────────────────
async function renderSummary(id) {
  const s = await api(`/sessions/${id}`);
  sessionStorage.removeItem(`session:${id}`);
  const n = s.items.length;
  // Scored on what the schedule keeps: a guess that landed is not counted as known.
  const held = (it) => it.held ?? it.score;
  const avg = n ? s.items.reduce((a, b) => a + held(b), 0) / n : 0;
  const byTopic = {};
  for (const it of s.items) (byTopic[it.topic] ??= []).push(held(it));
  const topicRows = Object.entries(byTopic).map(([t, xs]) => ({ t, avg: xs.reduce((a, b) => a + b, 0) / xs.length, n: xs.length })).sort((a, b) => a.avg - b.avg);
  const mins = Math.max(1, Math.round(s.items.reduce((a, b) => a + (b.timeMs ?? 0), 0) / 60000));
  const right = s.items.filter((it) => it.score >= 0.999 && it.calibration !== 'lucky').length;
  const lucky = s.items.filter((it) => it.calibration === 'lucky').length;
  const misses = s.items.filter((it) => it.calibration === 'misconception').length;
  const honesty = [
    lucky ? `${lucky} right answer${lucky === 1 ? ' was a guess' : 's were guesses'}, so ${lucky === 1 ? 'it does' : 'they do'} not count yet.` : '',
    misses ? `${misses} confident miss${misses === 1 ? '' : 'es'}: fix ${misses === 1 ? 'that' : 'those'} first.` : '',
  ].filter(Boolean).join(' ');
  const verdict = !n ? 'No rounds answered.' : avg >= 0.85 ? 'Solid session.' : avg >= 0.6 ? 'Good work, a few gaps to close.' : 'Plenty to rebuild. That is the point.';

  $app.innerHTML = `
    <section class="summary-head">
      <div>
        <p class="kicker">Session complete</p>
        <h1>${esc(verdict)}</h1>
        <p class="lede">${n} of ${s.question_ids.length} rounds answered, ${right} known cold, in about ${mins} min. ${esc(honesty)} Everything you missed is scheduled for tomorrow.</p>
      </div>
      <div class="big-score ${scoreClass(avg)}">${n ? Math.round(avg * 100) : '–'}<small>%</small></div>
    </section>
    <div class="round-strip">${s.items.map((it) => `<a class="cell r-${it.calibration === 'lucky' ? 'mid' : scoreClass(it.score)}" href="#/q/${it.id}" title="${esc(it.title)} · ${pct(it.score)}"></a>`).join('')}</div>
    <section class="summary-body">
      <div>
        <h2>Rounds</h2>
        <ol class="wlist">${s.items.map((it) => `<li><a href="#/q/${it.id}"><span class="wscore ${it.calibration === 'lucky' ? 'mid' : scoreClass(it.score)}">${pct(it.score)}</span><span class="wtitle">${esc(it.title)}${it.calibration === 'lucky' ? ' <span class="flag">guess</span>' : it.calibration === 'misconception' ? ' <span class="flag bad">sure, but wrong</span>' : ''}</span><span class="wtopic">${esc(META.topics[it.topic]?.label ?? '')}</span></a></li>`).join('') || '<li class="muted">No answers</li>'}</ol>
      </div>
      <div>
        <h2>By topic, weakest first</h2>
        <ul class="tbars">${topicRows.map((r) => `<li><span class="tname">${esc(META.topics[r.t].label)}</span><span class="track"><span class="fill ${scoreClass(r.avg)}" style="width:${Math.max(2, Math.round(r.avg * 100))}%"></span></span><span class="tval">${pct(r.avg)}</span></li>`).join('')}</ul>
        <div class="actions">
          ${topicRows[0] && topicRows[0].avg < 0.8 ? `<button class="btn primary" id="focus">Drill ${esc(META.topics[topicRows[0].t].label)}</button>` : ''}
          <a class="btn" href="#/">Back to training</a>
        </div>
      </div>
    </section>`;
  $app.querySelector('#focus')?.addEventListener('click', () => startSession('topic', topicRows[0].t));
}

// ───────────────────────── library ─────────────────────────
async function renderLibrary() {
  const all = await api('/questions');
  let topic = 'all';
  let type = 'all';

  const draw = () => {
    const rows = all.filter((q) => (topic === 'all' || q.topic === topic) && (type === 'all' || q.type === type));
    $app.innerHTML = `
      <section class="lib-head">
        <div><h1>Library</h1><p class="lede">All ${all.length} questions. Practicing one here still updates its review schedule.</p></div>
      </section>
      <div class="filters" role="group" aria-label="Topic">${['all', ...Object.keys(META.topics)].map((t) => `<button data-topic="${t}" class="${t === topic ? 'on' : ''}">${t === 'all' ? 'All topics' : esc(META.topics[t].label)}</button>`).join('')}</div>
      <div class="filters" role="group" aria-label="Type">${['all', ...Object.keys(META.types)].map((t) => `<button data-type="${t}" class="${t === type ? 'on' : ''}">${t === 'all' ? 'All types' : esc(META.types[t])}</button>`).join('')}</div>
      <p class="count">${rows.length} question${rows.length === 1 ? '' : 's'}</p>
      <div class="scroll"><table class="lib stack"><thead><tr><th></th><th>Question</th><th>Topic</th><th>Type</th><th>Last</th><th>Next review</th></tr></thead>
      <tbody>${rows.map((q) => {
        const st = cellState(q);
        return `<tr>
        <td data-l="State"><i class="cell s-${st}" title="${CELL_STATES[st]}"></i></td>
        <td data-l="Question"><a href="#/q/${q.id}">${esc(q.title)}</a></td>
        <td data-l="Topic" class="muted">${esc(META.topics[q.topic].label)}</td>
        <td data-l="Type" class="muted">${esc(META.types[q.type])}</td>
        <td data-l="Last" class="num">${q.lastScore == null ? '<span class="faint">new</span>' : `<span class="score ${scoreClass(q.lastScore)}">${pct(q.lastScore)}</span>`}</td>
        <td data-l="Next review" class="num">${q.isDue ? '<span class="due-tag">Due now</span>' : q.dueAt ? `<span class="muted">${new Date(q.dueAt.replace(' ', 'T') + 'Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>` : ''}</td>
      </tr>`;
      }).join('')}</tbody></table></div>
      <div class="actions danger-zone"><button class="btn ghost" id="reset">Reset all progress</button></div>`;
    $app.querySelectorAll('[data-topic]').forEach((b) => b.addEventListener('click', () => { topic = b.dataset.topic; draw(); }));
    $app.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => { type = b.dataset.type; draw(); }));
    $app.querySelector('#reset').addEventListener('click', async (e) => {
      if (e.currentTarget.dataset.armed) { await api('/reset', { method: 'POST' }); toast('Progress reset'); renderLibrary(); return; }
      e.currentTarget.dataset.armed = '1';
      e.currentTarget.classList.add('armed');
      e.currentTarget.textContent = 'Click again to delete every attempt and schedule';
    });
  };
  draw();
}
