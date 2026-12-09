// Tonika app: lesson flow, drum grid, quizzes, grading, glossary and progress.
// Lessons live in lessons.js, sounds in audio.js, terms in glossary.js.
(() => {
  const $ = id => document.getElementById(id);
  const STORE = 'tonika-progress-v1';
  const DEV_ALL = new URLSearchParams(location.search).has('all'); // ?all unlocks every chapter

  // ---------- progress ----------
  function blank() { return { stars: {}, passes: {}, misses: {}, streak: 0, best: 0 }; }
  function load() {
    try { return Object.assign(blank(), JSON.parse(localStorage.getItem(STORE)) || {}); }
    catch { return blank(); }
  }
  let P = load();
  function save() { localStorage.setItem(STORE, JSON.stringify(P)); renderStreak(); renderList(); }

  const flat = [];
  TONIKA_CHAPTERS.forEach((ch, ci) => ch.lessons.forEach((l, li) => flat.push({ ch, ci, l, li })));
  const chapterDone = ci => TONIKA_CHAPTERS[ci].lessons.every(l => P.stars[l.id]);
  const chapterOpen = ci => DEV_ALL || ci === 0 || chapterDone(ci - 1);

  // ---------- state ----------
  let cur = 0;            // index into flat
  let grid = {};          // lane -> Set of steps (build lessons)
  let history = [];
  let attempts = 0;
  let checked = false;
  let quiz = null;        // {qi, mistakes, answered}
  let demoRunning = false;

  const lesson = () => flat[cur].l;

  // ---------- helpers ----------
  const SUB = ['', ' e', ' &', ' a'];
  const stepName = s => `step ${s + 1} (${Math.floor(s / 4) + 1}${SUB[s % 4]})`;
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function linkify(text) {
    return esc(text).replace(/\[\[([^\]]+)\]\]/g, (_, k) => {
      const g = TONIKA_GLOSSARY[k];
      return `<span class="term" data-term="${k}">${g ? esc(g.term) : esc(k)}</span>`;
    });
  }
  const setOf = a => new Set(a || []);
  const cloneGrid = g => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, new Set(v)]));

  function hear(sound) {
    if (!sound) return;
    TonikaAudio.play({
      getPattern: () => sound.pattern,
      bpm: sound.bpm || 90,
      swing: sound.swing || 0,
      wet: sound.wet ?? 0,
      loops: sound.loops || (Object.values(sound.pattern).flat().length > 1 ? 2 : 1),
      onEnd: () => setPlayBtn(false),
    });
    setPlayBtn(true);
  }

  function setPlayBtn(on) { $('playBtn').classList.toggle('on', on); $('playBtn').textContent = on ? '■' : '▶'; }

  // ---------- browser (lesson list + glossary search) ----------
  function renderList() {
    $('lessonList').innerHTML = TONIKA_CHAPTERS.map((ch, ci) => {
      const open = chapterOpen(ci);
      return `<div class="chapter ${open ? '' : 'locked'}"><h3>${esc(ch.title)}</h3>` +
        ch.lessons.map(l => {
          const i = flat.findIndex(f => f.l === l);
          const s = P.stars[l.id] || 0;
          return `<button class="lesson-link ${i === cur ? 'current' : ''}" data-i="${i}" ${open ? '' : 'disabled'}>
            <span>${esc(l.title)}</span><span class="stars">${'★'.repeat(s)}${'☆'.repeat(s ? 3 - s : 0)}</span></button>`;
        }).join('') + '</div>';
    }).join('');
  }
  $('lessonList').addEventListener('click', e => {
    const b = e.target.closest('.lesson-link');
    if (b && !b.disabled) { go(+b.dataset.i); $('browser').classList.remove('open'); }
  });

  $('search').addEventListener('input', () => {
    const q = $('search').value.trim().toLowerCase();
    if (!q) { $('searchResults').innerHTML = ''; return; }
    const hits = Object.entries(TONIKA_GLOSSARY).filter(([k, g]) => (k + g.term + g.text).toLowerCase().includes(q));
    $('searchResults').innerHTML = hits.map(([k, g]) =>
      `<div class="result" data-term="${k}"><b>${esc(g.term)}</b> ${g.sound ? '♪' : ''}<br>${esc(g.text)}</div>`).join('') ||
      '<div class="result">no match</div>';
  });
  $('searchResults').addEventListener('click', e => { const r = e.target.closest('[data-term]'); if (r) openTerm(r.dataset.term); });

  function openTerm(k) {
    const g = TONIKA_GLOSSARY[k];
    if (!g) return;
    const taught = flat.find(f => (f.l.intro || '').includes(`[[${k}]]`));
    $('sheetBody').innerHTML = `<h2>${esc(g.term)}</h2><p>${esc(g.text)}</p>` +
      (g.sound ? `<button class="btn primary" id="termPlay">▶ hear it</button> ` : '') +
      (taught ? `<button class="btn" id="termGo" data-i="${flat.indexOf(taught)}">lesson: ${esc(taught.l.title)}</button>` : '');
    $('sheet').hidden = false;
    if (g.sound) { $('termPlay').onclick = () => hear(g.sound); hear(g.sound); }
    if (taught) $('termGo').onclick = () => { $('sheet').hidden = true; if (chapterOpen(taught.ci)) go(flat.indexOf(taught)); };
  }
  document.addEventListener('click', e => { const t = e.target.closest('.term'); if (t) openTerm(t.dataset.term); });
  $('sheetClose').onclick = () => { $('sheet').hidden = true; };
  $('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').hidden = true; });

  // ---------- lesson loading ----------
  function go(i) {
    TonikaAudio.stop(); setPlayBtn(false);
    cur = Math.max(0, Math.min(flat.length - 1, i));
    const { ch, l } = flat[cur];
    history = []; attempts = 0; checked = false; quiz = null;
    location.hash = l.id;
    $('crumbs').textContent = `${ch.title} · ${ch.lessons.indexOf(l) + 1}/${ch.lessons.length}`;
    $('title').textContent = l.title;
    $('intro').innerHTML = linkify(l.intro || '');
    $('infoBody').innerHTML = '';
    renderInLive(false);
    if (l.bpm) $('bpm').value = l.bpm;
    $('swing').value = Math.round((l.swing || 0) * 100);
    const passes = P.passes[l.id] || 0;
    $('hints').value = String(Math.min(3, passes + 1));
    $('hints').disabled = l.type !== 'build';
    if (l.type === 'build') startBuild(); else startQuiz();
    renderList();
  }

  function renderInLive(withMission) {
    const l = lesson();
    let h = l.principle ? `<div class="principle">${linkify(l.principle)}</div>` : '';
    if (l.inLive) h += `<div><b>In Live:</b><ol>${l.inLive.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>`;
    if (withMission && l.mission) h += `<div class="mission">${esc(l.mission)} <i>Do this at your PC.</i></div>`;
    $('inLive').innerHTML = h;
  }

  // ---------- build lessons (drum grid) ----------
  function startBuild() {
    const l = lesson();
    grid = {};
    l.lanes.forEach(n => { grid[n] = setOf(l.given && l.given[n]); });
    $('showBtn').hidden = false; $('clearBtn').hidden = false; $('checkBtn').hidden = false;
    $('checkBtn').textContent = 'check';
    renderGrid();
  }

  function ghostLanes() {
    const l = lesson();
    const level = +$('hints').value;
    if (level >= 3) return [];
    const open = l.lanes.filter(n => !(l.given && l.given[n]));
    return level === 1 ? open : open.slice(-1);
  }

  function renderGrid(marks) {
    const l = lesson();
    const ghosts = ghostLanes();
    const ruler = Array.from({ length: 16 }, (_, s) =>
      `<span class="${s % 4 ? '' : 'beat'}">${s % 4 ? SUB[s % 4].trim() : Math.floor(s / 4) + 1}</span>`).join('');
    const names = l.lanes.map(n => `<div class="lane-name" data-lane="${n}" title="hear">${TONIKA_LANES[n] || n}</div>`).join('');
    let cells = '';
    l.lanes.forEach(n => {
      const given = setOf(l.given && l.given[n]);
      const tgt = setOf(l.target[n]);
      for (let s = 0; s < 16; s++) {
        const cls = ['cell'];
        if (s % 4 === 0) cls.push('beat');
        if (grid[n].has(s)) cls.push('on');
        if (given.has(s)) cls.push('locked');
        if (!marks && ghosts.includes(n) && tgt.has(s) && !grid[n].has(s)) cls.push('ghost');
        if (marks && marks[n]) {
          if (marks[n].right.has(s)) cls.push('right');
          if (marks[n].wrong.has(s)) cls.push('wrong');
          if (marks[n].missing.has(s)) cls.push('missing');
        }
        cells += `<button class="${cls.join(' ')}" data-lane="${n}" data-step="${s}" aria-label="${TONIKA_LANES[n] || n} ${stepName(s)}"></button>`;
      }
    });
    $('work').innerHTML = `<div class="rack"><div class="lane-names"><div class="ruler-pad" style="height:17px"></div>${names}</div>
      <div class="grid-scroll" id="gridScroll"><div class="ruler">${ruler}</div><div class="grid" id="grid">${cells}</div></div></div>
      <div class="caption" id="caption"></div>`;
  }

  $('work').addEventListener('click', e => {
    const name = e.target.closest('.lane-name');
    if (name) { TonikaAudio.hit(name.dataset.lane); return; }
    const c = e.target.closest('.cell');
    if (!c || demoRunning) return;
    const l = lesson();
    const n = c.dataset.lane, s = +c.dataset.step;
    if (l.given && l.given[n] && l.given[n].includes(s)) {
      $('caption').textContent = 'That note is given: build around it.';
      return;
    }
    history.push(cloneGrid(grid));
    if (grid[n].has(s)) grid[n].delete(s); else { grid[n].add(s); TonikaAudio.hit(n); if (navigator.vibrate) navigator.vibrate(8); }
    if (checked) { checked = false; $('infoBody').innerHTML = ''; }
    renderGrid();
  });

  function checkBuild() {
    const l = lesson();
    attempts++;
    const marks = {};
    const missingTxt = [], extraTxt = [];
    l.lanes.forEach(n => {
      const tgt = setOf(l.target[n]);
      const have = grid[n];
      const right = new Set([...have].filter(s => tgt.has(s)));
      const wrong = new Set([...have].filter(s => !tgt.has(s)));
      const missing = new Set([...tgt].filter(s => !have.has(s)));
      marks[n] = { right, wrong, missing };
      const name = TONIKA_LANES[n] || n;
      if (missing.size) missingTxt.push(`${name}: ${[...missing].sort((a, b) => a - b).map(stepName).join(', ')}`);
      if (wrong.size) extraTxt.push(`${name}: ${[...wrong].sort((a, b) => a - b).map(stepName).join(', ')}`);
    });
    checked = true;
    renderGrid(marks);
    const pass = !missingTxt.length && !extraTxt.length;
    let h;
    if (pass) {
      const level = +$('hints').value;
      let stars = Math.max(1, 4 - attempts);
      if (level === 1) stars = Math.min(stars, 2);
      h = `<div class="good">Right. ${'★'.repeat(stars)}</div>`;
      if (level === 1) h += `<div>Full hints cap you at 2 stars: next time try "part" or "none".</div>`;
      complete(stars, attempts === 1);
    } else {
      h = '<div class="bad">Not yet.</div>';
      if (missingTxt.length) h += `<div><b>Missing</b> (red outline): ${missingTxt.join('; ')}</div>`;
      if (extraTxt.length) h += `<div><b>Extra</b> (red): ${extraTxt.join('; ')}</div>`;
      miss();
    }
    h += `<div class="principle">Rule: ${linkify(l.rule || '')}</div>`;
    $('infoBody').innerHTML = h;
    renderInLive(pass);
  }

  // "show me": a ghost cursor places the target notes one by one.
  async function demo() {
    if (demoRunning) return;
    const l = lesson();
    demoRunning = true;
    TonikaAudio.stop(); setPlayBtn(false);
    l.lanes.forEach(n => { grid[n] = setOf(l.given && l.given[n]); });
    renderGrid();
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const scroll = $('gridScroll');
    const cursor = document.createElement('div');
    cursor.className = 'ghost-cursor';
    scroll.appendChild(cursor);
    const todo = [];
    l.lanes.forEach(n => (l.target[n] || []).forEach(s => { if (!grid[n].has(s)) todo.push([n, s]); }));
    for (const [n, s] of todo) {
      const cell = scroll.querySelector(`.cell[data-lane="${n}"][data-step="${s}"]`);
      if (!cell) continue;
      const left = cell.offsetLeft + cell.offsetWidth / 2;
      const top = cell.offsetTop + cell.offsetHeight / 2 + scroll.querySelector('.ruler').offsetHeight;
      if (left < scroll.scrollLeft || left > scroll.scrollLeft + scroll.clientWidth) scroll.scrollLeft = left - scroll.clientWidth / 2;
      cursor.style.left = left + 'px';
      cursor.style.top = top + 'px';
      $('caption').textContent = `Click ${stepName(s)} on the ${TONIKA_LANES[n] || n} lane`;
      await wait(420);
      cursor.classList.remove('click'); void cursor.offsetWidth; cursor.classList.add('click');
      grid[n].add(s);
      cell.classList.add('on'); cell.classList.remove('ghost');
      TonikaAudio.hit(n);
      await wait(260);
    }
    $('caption').textContent = 'Listen…';
    await new Promise(res => TonikaAudio.play({
      getPattern: () => grid, bpm: +$('bpm').value, swing: +$('swing').value / 100, loops: 2, wet: 0,
      onStep: s => highlight(s), onEnd: res,
    }));
    highlight(-1);
    l.lanes.forEach(n => { grid[n] = setOf(l.given && l.given[n]); });
    demoRunning = false;
    renderGrid();
    $('caption').textContent = 'Your turn.';
  }

  function highlight(step) {
    document.querySelectorAll('.cell.playhead').forEach(c => c.classList.remove('playhead', 'flash'));
    if (step < 0) return;
    document.querySelectorAll(`.cell[data-step="${step}"]`).forEach(c => {
      c.classList.add('playhead');
      if (c.classList.contains('on')) c.classList.add('flash');
    });
  }

  // ---------- quiz lessons ----------
  function startQuiz() {
    quiz = { qi: 0, mistakes: 0, answered: false };
    $('showBtn').hidden = true; $('clearBtn').hidden = true; $('checkBtn').hidden = true;
    renderQuestion();
  }

  function renderQuestion() {
    const l = lesson();
    const q = l.questions[quiz.qi];
    quiz.answered = false;
    $('work').innerHTML = `<div class="quiz">
      <div class="q-count">question ${quiz.qi + 1} of ${l.questions.length}</div>
      <div class="q-text">${linkify(q.q)}</div>
      ${q.play ? '<button class="btn primary playq" id="playQ">▶ play</button>' : ''}
      <div class="options">${q.options.map((o, i) => `<div class="opt" data-i="${i}">
        ${o.play ? `<button class="hear" data-hear="${i}" aria-label="hear ${esc(o.label)}">▶</button>` : ''}
        <button class="pick" data-pick="${i}">${esc(o.label)}</button></div>`).join('')}</div></div>`;
    if (q.play) $('playQ').onclick = () => hear(q.play);
    $('nextBtn').textContent = 'next →';
  }

  $('work').addEventListener('click', e => {
    if (!quiz) return;
    const q = lesson().questions[quiz.qi];
    const h = e.target.closest('[data-hear]');
    if (h) { hear(q.options[+h.dataset.hear].play); return; }
    const p = e.target.closest('[data-pick]');
    if (!p || quiz.answered) return;
    const i = +p.dataset.pick;
    quiz.answered = true;
    const opts = document.querySelectorAll('.opt');
    opts[q.answer].classList.add('right');
    if (i === q.answer) {
      $('infoBody').innerHTML = `<div class="good">Right.</div><div>${linkify(q.why || '')}</div>`;
    } else {
      opts[i].classList.add('wrong');
      quiz.mistakes++;
      miss();
      $('infoBody').innerHTML = `<div class="bad">You picked "${esc(q.options[i].label)}". The answer is "${esc(q.options[q.answer].label)}".</div><div>${linkify(q.why || '')}</div>`;
    }
    const last = quiz.qi === lesson().questions.length - 1;
    if (last) {
      const stars = quiz.mistakes === 0 ? 3 : quiz.mistakes === 1 ? 2 : 1;
      $('infoBody').innerHTML += `<div class="good" style="margin-top:6px">Lesson done ${'★'.repeat(stars)}</div>`;
      complete(stars, quiz.mistakes === 0);
      renderInLive(true);
      $('nextBtn').textContent = 'next lesson →';
    } else {
      $('nextBtn').textContent = 'next question →';
    }
  });

  // ---------- grading bookkeeping ----------
  function complete(stars, clean) {
    const id = lesson().id;
    P.stars[id] = Math.max(P.stars[id] || 0, stars);
    P.passes[id] = (P.passes[id] || 0) + 1;
    if (clean) { P.streak++; P.best = Math.max(P.best, P.streak); }
    save();
  }
  function miss() {
    const id = lesson().id;
    P.misses[id] = (P.misses[id] || 0) + 1;
    P.streak = 0;
    save();
  }
  function renderStreak() { $('streak').textContent = `streak ${P.streak} · best ${P.best}`; }

  // ---------- buttons ----------
  $('checkBtn').onclick = () => { if (lesson().type === 'build' && !demoRunning) checkBuild(); };
  $('clearBtn').onclick = () => { if (demoRunning) return; history.push(cloneGrid(grid)); startBuild(); $('infoBody').innerHTML = ''; checked = false; };
  $('showBtn').onclick = demo;
  $('nextBtn').onclick = () => {
    if (quiz && quiz.answered && quiz.qi < lesson().questions.length - 1) {
      quiz.qi++; $('infoBody').innerHTML = ''; renderQuestion(); return;
    }
    const n = cur + 1;
    if (n < flat.length && chapterOpen(flat[n].ci)) go(n);
    else if (n < flat.length) $('infoBody').innerHTML = `<div class="bad">Finish every lesson in ${esc(flat[cur].ch.title)} to unlock ${esc(flat[n].ch.title)}.</div>`;
    else $('infoBody').innerHTML = '<div class="good">That is every lesson so far. More chapters are coming.</div>';
  };
  $('hints').onchange = () => { if (lesson().type === 'build' && !checked) renderGrid(); };

  function undo() {
    if (!history.length || lesson().type !== 'build' || demoRunning) return;
    grid = history.pop(); checked = false; renderGrid();
  }
  $('undoBtn').onclick = undo;

  function togglePlay() {
    if (TonikaAudio.isPlaying()) { TonikaAudio.stop(); setPlayBtn(false); highlight(-1); return; }
    const l = lesson();
    if (l.type === 'build') {
      TonikaAudio.play({
        getPattern: () => grid, bpm: () => +$('bpm').value, swing: () => +$('swing').value / 100, wet: 0,
        onStep: s => highlight(s),
      });
      setPlayBtn(true);
    } else if (quiz) {
      const q = l.questions[quiz.qi];
      if (q.play) hear(q.play);
    }
  }
  $('playBtn').onclick = togglePlay;

  document.addEventListener('keydown', e => {
    if (e.target.matches('input, select, textarea')) return;
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
    else if (e.key === 'Enter' && lesson().type === 'build') { e.preventDefault(); checkBuild(); }
    else if (e.key === 'Escape') { $('sheet').hidden = true; $('browser').classList.remove('open'); }
  });

  $('menuBtn').onclick = () => $('browser').classList.toggle('open');
  document.addEventListener('click', e => {
    const b = $('browser');
    if (b.classList.contains('open') && !b.contains(e.target) && e.target !== $('menuBtn')) b.classList.remove('open');
  });

  // theme
  if (localStorage.getItem('tonika-theme') === 'light') document.documentElement.classList.add('light');
  $('themeBtn').onclick = () => {
    const light = document.documentElement.classList.toggle('light');
    localStorage.setItem('tonika-theme', light ? 'light' : 'dark');
  };

  // export / import progress
  $('exportBtn').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(P, null, 2)], { type: 'application/json' }));
    a.download = 'tonika-progress.json';
    a.click();
  };
  $('importFile').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      // merge: best result per item wins
      const m = (a = {}, b = {}) => { const o = { ...a }; for (const k in b) o[k] = Math.max(o[k] || 0, b[k]); return o; };
      P = { stars: m(P.stars, data.stars), passes: m(P.passes, data.passes), misses: m(P.misses, data.misses), streak: P.streak, best: Math.max(P.best, data.best || 0) };
      save(); go(cur);
    } catch { alert('That file is not a Tonika progress file.'); }
  };

  // refresh mode: open the open lesson you miss most, with hints off
  $('refreshBtn').onclick = () => {
    const pool = flat.map((f, i) => ({ i, m: P.misses[f.l.id] || 0, f })).filter(x => chapterOpen(x.f.ci) && x.m > 0);
    if (!pool.length) { $('infoBody').innerHTML = '<div>Nothing to refresh yet: miss something first.</div>'; return; }
    pool.sort((a, b) => b.m - a.m);
    go(pool[0].i);
    if (lesson().type === 'build') { $('hints').value = '3'; renderGrid(); }
    $('infoBody').innerHTML = '<div>Refresh mode: this is the lesson you miss most. Hints are off.</div>';
    $('browser').classList.remove('open');
  };

  // ---------- start ----------
  TonikaAudio.unlockOnFirstTap();
  renderStreak();
  const fromHash = flat.findIndex(f => f.l.id === location.hash.slice(1));
  const firstUndone = flat.findIndex(f => !P.stars[f.l.id] && chapterOpen(f.ci));
  go(fromHash >= 0 && chapterOpen(flat[fromHash].ci) ? fromHash : (firstUndone >= 0 ? firstUndone : 0));
})();
