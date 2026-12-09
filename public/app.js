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

async function renderHome() {
  const s = await api('/stats');
  const maxDay = Math.max(1, ...s.days.map((d) => d.n));
  const last14 = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    last14.push({ key, label: d.toLocaleDateString(undefined, { weekday: 'narrow' }), n: s.days.find((x) => x.d === key)?.n ?? 0 });
  }
  const fresh = s.attempts === 0;

  $app.innerHTML = `
    <h1>${fresh ? 'Rebuild the foundations.' : s.dueNow ? `${s.dueNow} card${s.dueNow > 1 ? 's' : ''} ready for review.` : 'Nothing due. Keep the streak going.'}</h1>
    <p class="muted">${fresh
      ? `${s.total} rounds across your stack: predict output, write real code that runs against tests, write SQL against a live DB, review diffs, and explain the <em>why</em>. Anything you miss comes back on a spaced-repetition schedule until it sticks.`
      : 'Questions you miss come back tomorrow; ones you nail come back in 3, 7, 18… days. Short daily drills beat long binges.'}</p>

    <div class="stats">
      <div class="stat"><div class="v">${s.streak}<span class="faint small"> day${s.streak === 1 ? '' : 's'}</span></div><div class="l">Streak</div></div>
      <div class="stat"><div class="v">${s.dueNow}</div><div class="l">Due for review</div></div>
      <div class="stat"><div class="v">${s.seen}<span class="faint small"> / ${s.total}</span></div><div class="l">Questions seen</div></div>
      <div class="stat"><div class="v">${s.accuracy ?? '–'}${s.accuracy == null ? '' : '<span class="faint small">%</span>'}</div><div class="l">Average score</div></div>
      <div class="stat"><div class="v">${s.mastered}</div><div class="l">Mastered (≥7-day interval)</div></div>
    </div>

    <h2>Train</h2>
    <div class="modes">
      <button class="mode primary" data-mode="daily"><div class="t">Daily drill</div><div class="d">12 rounds: due reviews first, then new material, mixed across topics.</div><div class="k">~15 min · Start →</div></button>
      <button class="mode" data-mode="gauntlet"><div class="t">Phase 1 gauntlet</div><div class="d">60 rounds across the whole stack, interleaved. Your baseline exam.</div><div class="k">~75 min · 60 rounds</div></button>
      <button class="mode" data-mode="weak" ${fresh ? 'disabled style="opacity:.5"' : ''}><div class="t">Weak spots</div><div class="d">Only questions you scored under 80% on.</div><div class="k">10 rounds</div></button>
    </div>

    <h2>Focus a topic</h2>
    <div class="topics">
      ${s.topics.map((t) => `
        <button class="topic" data-topic="${t.key}">
          <div class="name"><span>${esc(t.label)}</span>${t.due ? `<span class="pill due">${t.due} due</span>` : ''}</div>
          <div class="meta">${t.seen}/${t.total} seen · ${t.mastery}% mastery</div>
          <div class="bar"><span style="width:${t.mastery}%"></span></div>
        </button>`).join('')}
    </div>

    <div class="two-col" style="margin-top:28px">
      <div class="panel">
        <h3>Last 14 days</h3>
        <div class="activity">${last14.map((d) => `<div class="col" title="${d.key}: ${d.n} answers"><div class="b ${d.n ? '' : 'empty'}" style="height:${d.n ? Math.max(6, (d.n / maxDay) * 70) : 2}px"></div><div class="x">${d.label}</div></div>`).join('')}</div>
      </div>
      <div class="panel">
        <h3>Weakest right now</h3>
        ${s.weakest.length ? `<ul class="list">${s.weakest.map((w) => `<li><span class="pill bad">${pct(w.score)}</span><a href="#/q/${w.id}">${esc(w.title)}</a><span class="spacer"></span><span class="faint small">${esc(META.topics[w.topic].label)}</span></li>`).join('')}</ul>`
          : '<p class="muted small">Nothing yet. Questions you miss will show up here.</p>'}
      </div>
    </div>`;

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

  $app.innerHTML = `
    <div class="row"><span class="muted small">Round ${s.index + 1} of ${s.questions.length} · ${esc(s.mode === 'topic' ? META.topics[s.topic]?.label : { daily: 'Daily drill', gauntlet: 'Phase 1 gauntlet', weak: 'Weak spots' }[s.mode])}</span>
      <span class="spacer"></span><button class="btn ghost small" id="quit">End session</button></div>
    <div class="progress">${progress}</div>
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
  $app.innerHTML = `<div class="row"><a href="#/library" class="muted small">← Library</a></div><div id="qslot" style="margin-top:12px"></div>`;
  mountQuestion($app.querySelector('#qslot'), q, { sessionId: null, nextLabel: 'Back to library', onNext() { location.hash = '#/library'; } });
}

/** Render a question, its answer UI, and (after submission) the result. */
function mountQuestion(slot, q, { sessionId, onGraded = () => {}, onNext, nextLabel }) {
  const started = performance.now();
  const diff = '●'.repeat(q.difficulty) + '○'.repeat(3 - q.difficulty);
  let answered = false;
  let lastAnswerText = '';

  slot.innerHTML = `
    <article class="qcard">
      <div class="qhead">
        <span class="pill">${esc(q.topicLabel)}</span>
        <span class="pill">${esc(q.typeLabel)}</span>
        <span class="dots" title="difficulty">${diff}</span>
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
      onGraded(r.score);
      showResult(r, answer);
    } catch (e) {
      answered = false;
      slot.querySelectorAll('#answer button, #answer textarea, #answer input').forEach((el) => { el.disabled = false; });
      $result.innerHTML = `<div class="errbox" style="margin-top:16px">${esc(e.message)}</div>`;
    }
  }

  // ── answer UIs by type ──
  if (q.type === 'mcq' || q.type === 'diff') {
    let selected = null;
    const order = q.choiceOrder ?? q.choices.map((_, i) => i);
    $answer.innerHTML = `<div class="choices">${order.map((i, pos) =>
      `<button class="choice" data-i="${i}"><span class="key">${pos + 1}</span><span>${md(q.choices[i]).replace(/^<p>|<\/p>$/g, '')}</span></button>`).join('')}</div>
      <div class="actions"><button class="btn primary" id="go" disabled>Submit</button><span class="faint small"><kbd>1</kbd>–<kbd>${q.choices.length}</kbd> select · <kbd>Enter</kbd> submit</span></div>`;
    const select = (i) => {
      if (answered) return;
      selected = i;
      $answer.querySelectorAll('.choice').forEach((b) => b.classList.toggle('selected', Number(b.dataset.i) === i));
      $answer.querySelector('#go').disabled = false;
    };
    $answer.querySelectorAll('.choice').forEach((b) => b.addEventListener('click', () => select(Number(b.dataset.i))));
    const go = () => selected != null && submit({ choice: selected }, q.choices[selected]);
    $answer.querySelector('#go').addEventListener('click', go);
    const onKey = (e) => {
      if (e.target.closest('textarea, input')) return;
      if (!answered && /^[1-9]$/.test(e.key) && Number(e.key) <= q.choices.length) select(order[Number(e.key) - 1]);
      else if (!answered && e.key === 'Enter') go();
    };
    document.addEventListener('keydown', onKey);
    cleanup = chain(cleanup, () => document.removeEventListener('keydown', onKey));
  }

  if (q.type === 'output') {
    $answer.innerHTML = `
      <label class="muted small" for="out">Your answer</label>
      <input class="text" id="out" autocomplete="off" spellcheck="false" style="font-family:var(--mono);margin-top:6px" placeholder="e.g. A B C" />
      <div class="actions"><button class="btn primary" id="go">Submit</button><span class="faint small">Spacing & punctuation are ignored when checking.</span></div>`;
    const input = $answer.querySelector('#out');
    const go = () => input.value.trim() && submit({ text: input.value }, input.value);
    $answer.querySelector('#go').addEventListener('click', go);
    input.addEventListener('keydown', (e) => e.key === 'Enter' && go());
    input.focus();
  }

  if (q.type === 'code' || q.type === 'sql') {
    $answer.innerHTML = `
      <div class="row" style="margin-top:14px"><span class="muted small">${q.type === 'sql' ? 'SQLite' : q.lang === 'ts' ? 'TypeScript' : 'JavaScript'} · runs in a sandbox</span><span class="spacer"></span>
      ${q.testLabels ? `<span class="faint small">${q.testLabels.length} tests</span>` : ''}</div>
      <textarea class="editor" id="ed" spellcheck="false" style="margin-top:6px">${esc(q.starter ?? '')}</textarea>
      ${q.testLabels ? `<details style="margin-top:8px"><summary class="small">What the tests check</summary><ul class="small muted">${q.testLabels.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></details>` : ''}
      <div class="actions"><button class="btn primary" id="go">Run tests & submit</button><span class="faint small"><kbd>Ctrl</kbd>+<kbd>Enter</kbd> · first run counts, then practice freely</span></div>`;
    const ta = $answer.querySelector('#ed');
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
      <div class="actions"><button class="btn primary" id="go">Check against rubric</button><span class="faint small">Then tick what you actually covered.</span></div>
      <div id="rubric"></div>`;
    const ta = $answer.querySelector('#ex');
    ta.focus();
    $answer.querySelector('#go').addEventListener('click', async () => {
      if (!ta.value.trim()) { toast('Write something first. Even a rough attempt helps recall.'); return; }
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
    const cls = scoreClass(r.score);
    const verdict = r.correct ? (r.score === 1 ? 'Correct' : 'Good') : r.score > 0 ? 'Partially right' : 'Not quite';
    const icon = cls === 'good' ? '✓' : cls === 'mid' ? '◐' : '✗';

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
    if (r.details.table) details += `<section><h3>Your result</h3>${table(r.details.table)}${r.details.expectedTable ? `<h3 style="margin-top:12px">Expected</h3>${table(r.details.expectedTable)}` : ''}</section>`;
    if (r.details.logs?.length) details += `<section><h3>console output</h3><pre class="code"><code>${esc(r.details.logs.join('\n'))}</code></pre></section>`;

    const rv = r.reveal;
    const canAskClaude = ['code', 'sql', 'explain', 'output'].includes(q.type);

    $result.innerHTML = `
      <div class="result ${cls}">
        <div class="verdict"><span class="${cls === 'good' ? 'ok' : cls === 'bad' ? 'no' : ''}">${icon}</span> ${verdict}
          <span class="pill">${pct(r.score)}</span>
          <span class="spacer"></span><span class="faint small">next review in ${r.nextReviewDays} day${r.nextReviewDays === 1 ? '' : 's'}</span></div>
        ${details}
        <section><h3>Why</h3>${md(rv.explanation)}</section>
        ${rv.modelAnswer ? `<section><h3>Model answer</h3>${md(rv.modelAnswer)}</section>` : ''}
        ${rv.solution ? `<section><details ${r.correct ? '' : 'open'}><summary>Reference solution</summary><pre class="code"><code>${highlight(rv.solution, q.type === 'sql' ? 'sql' : q.lang)}</code></pre></details></section>` : ''}
        <section class="better"><h3>Better way / what pros do</h3>${md(rv.better)}</section>
        ${canAskClaude ? `<section><div class="row"><button class="btn" id="ask">✦ Ask Claude to review my answer</button><span class="faint small">Specific feedback on your code/explanation + a better approach.</span></div><div id="claude" style="margin-top:10px"></div></section>` : ''}
        ${(q.type === 'code' || q.type === 'sql') ? `<section><details><summary>Keep practicing this one (not recorded)</summary>
          <textarea class="editor" id="ed2" spellcheck="false" style="margin-top:8px">${esc(answer.code)}</textarea>
          <div class="actions"><button class="btn" id="rerun">Run tests</button></div><div id="rerun-out"></div></details></section>` : ''}
        <section><h3>Note to future me</h3><textarea class="text" id="note" style="min-height:60px" placeholder="What tripped you up? This shows next time you see this question."></textarea></section>
        <div class="actions"><button class="btn primary" id="next">${esc(nextLabel)} →</button><span class="faint small"><kbd>Enter</kbd></span></div>
      </div>`;

    // note (prefilled)
    const noteEl = $result.querySelector('#note');
    api(`/questions/${q.id}`).then((full) => { noteEl.value = full.note ?? ''; }).catch(() => {});
    noteEl.addEventListener('change', () => api(`/questions/${q.id}/note`, { method: 'PUT', body: { body: noteEl.value } }).then(() => toast('Note saved')));

    $result.querySelector('#ask')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const out = $result.querySelector('#claude');
      btn.disabled = true;
      out.innerHTML = '<p class="muted small">Claude is reading your answer…</p>';
      try {
        const rv2 = await api(`/questions/${q.id}/review`, { method: 'POST', body: { answer: lastAnswerText, gradeResult: { score: r.score, details: r.details } } });
        out.innerHTML = `<div class="claude">
          <div class="row"><span class="score-badge">${rv2.score}/100</span><strong>${esc(rv2.verdict)}</strong></div>
          ${rv2.strengths?.length ? `<p class="small muted" style="margin-top:10px">Strengths</p><ul>${rv2.strengths.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
          ${rv2.gaps?.length ? `<p class="small muted">Gaps</p><ul>${rv2.gaps.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
          <p class="small muted">Better approach</p>${md(rv2.betterApproach)}
          <p class="small muted">Remember</p><p><strong>${esc(rv2.rememberThis)}</strong></p></div>`;
      } catch (err) {
        out.innerHTML = `<div class="errbox">${esc(err.message)}</div>`;
        btn.disabled = false;
      }
    });

    const ed2 = $result.querySelector('#ed2');
    if (ed2) {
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

    const next = $result.querySelector('#next');
    next.addEventListener('click', onNext);
    const onKey = (e) => { if (e.key === 'Enter' && !e.target.closest('textarea, input, button, summary')) onNext(); };
    setTimeout(() => document.addEventListener('keydown', onKey), 0);
    cleanup = chain(cleanup, () => document.removeEventListener('keydown', onKey));
    $result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

const chain = (a, b) => () => { a(); b(); };

function table({ columns, rows }) {
  if (!columns.length) return '<p class="muted small">(no rows)</p>';
  return `<table class="grid"><thead><tr>${columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((v) => `<td>${esc(v ?? 'NULL')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

// ───────────────────────── summary ─────────────────────────
async function renderSummary(id) {
  const s = await api(`/sessions/${id}`);
  sessionStorage.removeItem(`session:${id}`);
  const n = s.items.length;
  const avg = n ? s.items.reduce((a, b) => a + b.score, 0) / n : 0;
  const byTopic = {};
  for (const it of s.items) (byTopic[it.topic] ??= []).push(it.score);
  const topicRows = Object.entries(byTopic).map(([t, xs]) => ({ t, avg: xs.reduce((a, b) => a + b, 0) / xs.length, n: xs.length })).sort((a, b) => a.avg - b.avg);
  const secs = s.items.reduce((a, b) => a + (b.timeMs ?? 0), 0) / 1000;

  $app.innerHTML = `
    <p class="muted small">Session complete</p>
    <div class="row" style="align-items:flex-end;gap:24px">
      <div class="summary-score">${n ? pct(avg) : '–'}</div>
      <div class="muted" style="padding-bottom:12px">${n} of ${s.question_ids.length} rounds answered · ${Math.round(secs / 60)} min</div>
    </div>
    <div class="two-col" style="margin-top:20px">
      <div class="panel"><h3>Rounds</h3>
        <ul class="list">${s.items.map((it) => `<li><span class="pill ${scoreClass(it.score)}">${pct(it.score)}</span><a href="#/q/${it.id}">${esc(it.title)}</a><span class="spacer"></span><span class="faint small">${esc(META.topics[it.topic]?.label ?? '')}</span></li>`).join('') || '<li class="muted">No answers</li>'}</ul>
      </div>
      <div class="panel"><h3>By topic (weakest first)</h3>
        <ul class="list">${topicRows.map((r) => `<li><span style="width:150px">${esc(META.topics[r.t].label)}</span><div class="bar" style="flex:1;margin:0"><span style="width:${Math.round(r.avg * 100)}%;background:var(--${scoreClass(r.avg) === 'good' ? 'good' : scoreClass(r.avg) === 'mid' ? 'warn' : 'bad'})"></span></div><span class="small faint">${pct(r.avg)}</span></li>`).join('')}</ul>
        ${topicRows[0] && topicRows[0].avg < 0.8 ? `<div class="actions"><button class="btn" id="focus">Drill ${esc(META.topics[topicRows[0].t].label)} →</button></div>` : ''}
      </div>
    </div>
    <div class="actions" style="margin-top:22px"><a class="btn primary" href="#/">Back to training</a></div>`;
  $app.querySelector('#focus')?.addEventListener('click', () => startSession('topic', topicRows[0].t));
}

// ───────────────────────── library ─────────────────────────
async function renderLibrary() {
  const all = await api('/questions');
  let topic = new URLSearchParams(location.hash.split('?')[1]).get('topic') ?? 'all';
  let type = 'all';

  const draw = () => {
    const rows = all.filter((q) => (topic === 'all' || q.topic === topic) && (type === 'all' || q.type === type));
    $app.innerHTML = `
      <h1>Library</h1>
      <p class="muted">All ${all.length} questions. Open any one to practice it on its own; it still updates your review schedule.</p>
      <div class="filters">${['all', ...Object.keys(META.topics)].map((t) => `<button data-topic="${t}" class="${t === topic ? 'on' : ''}">${t === 'all' ? 'All topics' : esc(META.topics[t].label)}</button>`).join('')}</div>
      <div class="filters">${['all', ...Object.keys(META.types)].map((t) => `<button data-type="${t}" class="${t === type ? 'on' : ''}">${t === 'all' ? 'All types' : esc(META.types[t])}</button>`).join('')}</div>
      <table class="lib"><thead><tr><th>Question</th><th>Topic</th><th>Type</th><th>Last</th><th>Next review</th></tr></thead>
      <tbody>${rows.map((q) => `<tr>
        <td><a href="#/q/${q.id}">${esc(q.title)}</a> <span class="dots">${'●'.repeat(q.difficulty)}</span></td>
        <td class="muted small">${esc(META.topics[q.topic].label)}</td>
        <td class="muted small">${esc(META.types[q.type])}</td>
        <td>${q.lastScore == null ? '<span class="faint small">new</span>' : `<span class="pill ${scoreClass(q.lastScore)}">${pct(q.lastScore)}</span>`}</td>
        <td class="small">${q.isDue ? '<span class="pill due">due now</span>' : q.dueAt ? `<span class="faint">${new Date(q.dueAt.replace(' ', 'T') + 'Z').toLocaleDateString()}</span>` : ''}</td>
      </tr>`).join('')}</tbody></table>
      <div class="actions" style="margin-top:30px"><button class="btn ghost small" id="reset">Reset all progress…</button></div>`;
    $app.querySelectorAll('[data-topic]').forEach((b) => b.addEventListener('click', () => { topic = b.dataset.topic; draw(); }));
    $app.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => { type = b.dataset.type; draw(); }));
    $app.querySelector('#reset').addEventListener('click', async (e) => {
      if (e.currentTarget.dataset.armed) { await api('/reset', { method: 'POST' }); toast('Progress reset'); renderLibrary(); return; }
      e.currentTarget.dataset.armed = '1';
      e.currentTarget.textContent = 'Click again to permanently delete all attempts & schedules';
    });
  };
  draw();
}
