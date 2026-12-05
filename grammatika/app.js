/* Der Die Das Coach: app logic. Plain static site: no build step, no server. */
(function () {
  "use strict";

  const RULES = window.RULES, LEVELS = window.LEVELS;
  const PLURALS = window.PLURALS, PLURAL_RULES = window.PLURAL_RULES;
  const VERB_LEVELS = window.VERB_LEVELS, VERB_RULES = window.VERB_RULES, PERSONS = window.PERSONS;
  const STORE_KEY = "derdiedas-coach-v1";
  const ARTICLES = ["der", "die", "das"];
  const RETRY_GAP = 3;   // a missed question comes back after this many others
  const MASTERED = 3;    // right this many times in a row = mastered

  // ---------- storage (wrapped: storage can be blocked) ----------
  function load() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }
  const store = Object.assign({ level: "A1.1", stats: {}, pstats: {}, vstats: {}, skipRight: false, autoSpeak: true }, load());

  // ---------- helpers ----------
  const $ = (s) => document.querySelector(s);
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === "class") n.className = attrs[k];
      else if (k === "text") n.textContent = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : String(c));
    return n;
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const lenClass = (s) => (s.length >= 14 ? " xlong" : s.length >= 11 ? " long" : "");
  const art = (a, text) => el("span", { class: "c-" + (a || "none") }, text);
  const withArt = (w) => el("span", null, art(w.a, w.a), " " + w.w);
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pct = (c, x) => (c + x ? Math.round((c / (c + x)) * 100) : 0);

  // ---------- pronunciation ----------
  // 1st choice: the browser's own German voice (works on any host).
  // 2nd choice: Claude's voice, only when the app runs inside claude.ai.
  const Speech = (function () {
    const synth = window.speechSynthesis || null;
    let voice = null, tts = null, blocked = false, speaking = false;
    const listeners = [];
    const changed = () => listeners.forEach((f) => f());
    const setSpeaking = (v) => { speaking = v; changed(); };
    function pick() {
      if (!synth) return;
      const score = (v) => (/natural|online|neural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/de[-_]DE/i.test(v.lang) ? 1 : 0);
      const de = synth.getVoices().filter((v) => /^de([-_]|$)/i.test(v.lang)).sort((a, b) => score(b) - score(a));
      voice = de[0] || null;
      changed();
    }
    if (synth) { pick(); if (synth.addEventListener) synth.addEventListener("voiceschanged", pick); }
    if (window.claude && typeof window.claude.use === "function") {
      window.claude.use("tts").then((t) => {
        if (!t) return;
        tts = t;
        t.onState(({ state, reason }) => {
          if (reason === "not_granted" || reason === "unavailable") blocked = true;
          setSpeaking(state !== "idle");
        });
        changed();
      }).catch(() => {});
    }
    return {
      ready: () => !blocked && (!!voice || !!tts),
      speaking: () => speaking,
      onChange: (f) => listeners.push(f),
      say(text) {
        if (blocked || !text) return;
        if (voice) {
          try {
            synth.cancel();
            const u = new SpeechSynthesisUtterance(text);
            u.lang = voice.lang; u.rate = 0.9;
            try { u.voice = voice; } catch (e) { /* keep the language, let the browser choose */ }
            u.onstart = () => setSpeaking(true);
            u.onend = u.onerror = () => setSpeaking(false);
            synth.speak(u);
          } catch (e) { setSpeaking(false); }
        } else if (tts) {
          tts.speak(text, { language: "de", rate: 0.9 }).catch((e) => {
            if (e && (e.code === "not_granted" || e.code === "unavailable")) { blocked = true; changed(); }
          });
        }
      },
      stop() {
        if (voice && synth) { try { synth.cancel(); } catch (e) { /* ignore */ } }
        if (tts) tts.stop().catch(() => {});
        setSpeaking(false);
      }
    };
  })();
  let audioSettled = false;
  setTimeout(() => { audioSettled = true; trainers.forEach((t) => t.updateSpeak()); }, 2500);

  const SPEAKER_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';

  // =====================================================================
  //  Quiz engine: shared by the article, plural and verb trainers
  // =====================================================================
  function Trainer(cfg) {
    const root = document.getElementById("tr-" + cfg.id);
    const bucket = () => store[cfg.bucket];
    const stat = (it) => bucket()[cfg.key(it)] || { c: 0, x: 0, s: 0 };
    const T = { cfg, stat };
    let mode = "all", current = null, answered = false, focus = null;
    let session = { n: 0, right: 0, streak: 0 }, recent = [], retry = [];

    // ----- DOM -----
    const tally = el("span");
    const modes = el("div", { class: "modes", role: "group", "aria-label": "Which questions" });
    const modeBtns = {};
    [["all", "All"], ["weak", "Weakest"], ["miss", "Mistakes"]].forEach(([m, label]) => {
      const b = el("button", { type: "button", "aria-pressed": String(m === "all") }, label);
      b.onclick = () => setMode(m);
      modeBtns[m] = b; modes.append(b);
    });
    const focusLine = el("p", { class: "focus" }); focusLine.hidden = true;
    const quiz = el("div");
    const choices = el("div", { class: "choices" });
    const result = el("div", { class: "feedback" }); result.hidden = true;
    const next = el("button", { type: "button", class: "btn" }, "Next →"); next.hidden = true;
    next.onclick = () => show();
    const autoCb = el("input", { type: "checkbox", id: cfg.id + "-auto" });
    const skipCb = el("input", { type: "checkbox", id: cfg.id + "-skip" });
    autoCb.onchange = () => { store.autoSpeak = autoCb.checked; save(); };
    skipCb.onchange = () => { store.skipRight = skipCb.checked; save(); };
    const audioNote = el("p", { class: "hint" }, "Audio: no German voice found on this device. Open the app in Chrome or Edge, or add German speech in Windows (Settings → Time & language → Speech → Add voices → Deutsch).");
    audioNote.hidden = true;
    root.append(
      el("div", { class: "strip" }, tally, modes),
      focusLine, quiz, choices, result,
      el("div", { class: "next-row" },
        el("div", { class: "toggles" },
          el("label", { class: "toggle", for: autoCb.id }, autoCb, " Read the answer out loud"),
          el("label", { class: "toggle", for: skipCb.id }, skipCb, " Go straight on when I'm right")),
        next),
      el("p", { class: "hint keys", text: cfg.keysHint }),
      audioNote);

    // ----- choosing questions -----
    function weight(it) {
      const s = stat(it);
      if (s.c + s.x === 0) return 3;
      if (s.s >= MASTERED) return 0.35;
      return 1.5 + (s.x > s.c ? 1 : 0) - Math.min(s.s, 2) * 0.4;
    }
    function badness(it) { const s = stat(it); return (s.x + 1) / (s.c + s.x + 2) + 0.1 * s.x - 0.25 * s.s; }

    // Weakest = the questions you miss most + more from your weakest rules.
    function computeWeak() {
      const items = cfg.items();
      const missed = items.filter((it) => { const s = stat(it); return s.x > 0 && s.s < MASTERED; })
        .sort((a, b) => badness(b) - badness(a)).slice(0, 10);
      const agg = {};
      for (const it of items) {
        const s = stat(it), r = cfg.ruleId(it);
        agg[r] = agg[r] || { c: 0, x: 0 };
        agg[r].c += s.c; agg[r].x += s.x;
      }
      const weakRules = Object.keys(agg)
        .filter((r) => agg[r].c + agg[r].x >= 4 && agg[r].c / (agg[r].c + agg[r].x) < 0.85)
        .sort((a, b) => agg[a].c / (agg[a].c + agg[a].x) - agg[b].c / (agg[b].c + agg[b].x))
        .slice(0, 2);
      const extra = [];
      for (const r of weakRules) {
        const more = shuffle(items.filter((it) => cfg.ruleId(it) === r && !missed.includes(it) && stat(it).s < MASTERED))
          .sort((a, b) => weight(b) - weight(a)).slice(0, 6);
        extra.push(...more);
      }
      return { items: missed.concat(extra), missed: missed.length, rules: weakRules };
    }

    function pool() {
      const items = cfg.items();
      if (mode === "miss") return items.filter((it) => { const s = stat(it); return s.x > 0 && s.s < 2; });
      if (mode === "weak") return focus ? focus.items : [];
      return items;
    }

    function pickNext() {
      const due = retry.findIndex((r) => r.due <= session.n);
      if (due >= 0) return retry.splice(due, 1)[0].it;
      const all = pool();
      let list = all.filter((it) => !recent.includes(cfg.key(it)) && !retry.some((r) => r.it === it));
      if (!list.length) list = all;
      if (!list.length) return null;
      const total = list.reduce((t, it) => t + weight(it), 0);
      let r = Math.random() * total;
      for (const it of list) { r -= weight(it); if (r <= 0) return it; }
      return list[list.length - 1];
    }

    function renderFocus() {
      if (mode !== "weak" || !focus || !focus.items.length) { focusLine.hidden = true; return; }
      const bits = [];
      if (focus.missed) bits.push(focus.missed + " you miss most");
      if (focus.rules.length) bits.push("more from: " + focus.rules.map((r) => cfg.ruleTitle(r)).join(", "));
      focusLine.replaceChildren(el("strong", { text: "Focus: " }), bits.join(" + "));
      focusLine.hidden = false;
    }

    // ----- showing a question -----
    function renderCard() {
      const card = el("div", { class: "card" }, cfg.card(current, answered));
      const icon = el("span", { "aria-hidden": "true" }); icon.innerHTML = SPEAKER_SVG;
      const sp = el("button", { type: "button", class: "speak", "aria-pressed": "false" }, icon, el("span", { class: "speak-label", text: "Listen" }));
      sp.onclick = sayCurrent;
      card.append(sp);
      quiz.replaceChildren(card);
      T.updateSpeak();
    }

    function show() {
      answered = false;
      const top = root.getBoundingClientRect().top;
      if (top < 0) window.scrollTo({ top: window.scrollY + top - 8 });
      if (mode === "weak" && (!focus || session.n % 8 === 0)) focus = computeWeak();
      current = pickNext();
      result.hidden = true; next.hidden = true;
      if (Speech.speaking()) Speech.stop();
      renderFocus();
      if (!current) {
        const msg = {
          miss: ["No mistakes to practise", "Questions you get wrong show up here until you get them right twice in a row."],
          weak: ["Not enough answers yet", "Answer about 20 questions in All mode first. Then this mode picks the ones you miss most, plus more from your weakest rules."],
          all: ["Nothing at this level yet", "Pick A1.1 for now. More levels are coming."]
        }[mode];
        quiz.replaceChildren(el("div", { class: "card empty" }, el("strong", { text: msg[0] }), msg[1]));
        choices.hidden = true;
        renderTally();
        return;
      }
      const opts = cfg.choices(current);
      choices.style.setProperty("--cols", cfg.cols ? cfg.cols(opts.length) : opts.length);
      choices.replaceChildren(...opts.map((o, i) => {
        const b = el("button", { type: "button", class: "choice" + (o.a ? "" : " plain"), "data-v": o.v }, el("span", { class: "lab", text: o.label }), el("kbd", { text: String(i + 1) }));
        if (o.a) b.setAttribute("data-a", o.a);
        b.onclick = () => answer(o.v);
        return b;
      }));
      choices.hidden = false;
      renderCard();
      recent.push(cfg.key(current)); if (recent.length > 6) recent.shift();
      renderTally();
    }

    function answer(v) {
      if (answered || !current) return;
      answered = true;
      const it = current, right = cfg.correct(it), ok = v === right;
      const s = Object.assign({ c: 0, x: 0, s: 0 }, bucket()[cfg.key(it)]);
      if (ok) { s.c++; s.s++; } else { s.x++; s.s = 0; retry.push({ it, due: session.n + 1 + RETRY_GAP }); }
      bucket()[cfg.key(it)] = s; save();
      session.n++; if (ok) { session.right++; session.streak++; } else session.streak = 0;

      for (const b of choices.children) {
        b.disabled = true;
        if (b.dataset.v === right) b.classList.add("is-right");
        else if (b.dataset.v === v) b.classList.add("is-wrong");
        else b.classList.add("is-dim");
      }
      renderCard();
      renderTally();
      if (store.autoSpeak) Speech.say(cfg.sayAfter(it));

      if (ok && store.skipRight) { setTimeout(show, 650); return; }
      const verdict = el("div", { class: "verdict " + (ok ? "ok" : "no") },
        el("h2", { text: ok ? "Richtig!" : "Not quite" }),
        ok ? el("p", null, cfg.answerNode(it))
           : el("p", null, "You picked ", el("span", { class: "picked", text: cfg.choiceText(v) }), ". It's ", cfg.answerNode(it), "."));
      result.replaceChildren(verdict, ...cfg.explain(it, v, ok));
      result.hidden = false;
      next.hidden = false;
      next.focus({ preventScroll: true });
      if (window.matchMedia("(max-width: 640px)").matches) {
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        verdict.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
      }
    }

    function sayCurrent() {
      if (!current) return;
      if (Speech.speaking()) { Speech.stop(); return; }
      Speech.say(answered ? cfg.sayAfter(current) : cfg.sayBefore(current));
    }

    function renderTally() {
      const items = cfg.items();
      const misses = items.filter((it) => { const s = stat(it); return s.x > 0 && s.s < 2; }).length;
      modeBtns.miss.textContent = "Mistakes (" + misses + ")";
      tally.replaceChildren(el("b", { text: session.n }), " answered · ", el("b", { text: session.right }), " right · streak ", el("b", { text: session.streak }));
    }

    function setMode(m) {
      mode = m;
      for (const k in modeBtns) modeBtns[k].setAttribute("aria-pressed", String(k === m));
      retry = []; recent = []; focus = m === "weak" ? computeWeak() : null;
      show();
    }

    // ----- public -----
    T.updateSpeak = function () {
      const b = quiz.querySelector(".speak");
      if (b) {
        b.hidden = !Speech.ready();
        b.setAttribute("aria-pressed", String(Speech.speaking()));
        b.querySelector(".speak-label").textContent = Speech.speaking() ? "Stop" : (answered && current ? "Listen to " + cfg.sayAfter(current) : "Listen");
      }
      audioNote.hidden = Speech.ready() || !audioSettled;
    };
    T.syncToggles = () => { autoCb.checked = !!store.autoSpeak; skipCb.checked = !!store.skipRight; };
    T.reset = () => { retry = []; recent = []; focus = mode === "weak" ? computeWeak() : null; show(); };
    T.key = function (e) {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= choices.children.length && !answered && !choices.hidden) { e.preventDefault(); choices.children[n - 1].click(); return; }
      if ((e.key === "s" || e.key === "S") && Speech.ready()) { e.preventDefault(); sayCurrent(); return; }
      if ((e.key === "Enter" || e.key === " ") && answered && !next.hidden && e.target.tagName !== "BUTTON" && e.target.tagName !== "INPUT") { e.preventDefault(); show(); }
    };
    T.progress = function () {
      const items = cfg.items();
      let seen = 0, mastered = 0, c = 0, x = 0;
      const byRule = {};
      for (const it of items) {
        const s = stat(it);
        if (s.c + s.x) seen++;
        if (s.s >= MASTERED) mastered++;
        c += s.c; x += s.x;
        const r = cfg.ruleId(it);
        byRule[r] = byRule[r] || { c: 0, x: 0 };
        byRule[r].c += s.c; byRule[r].x += s.x;
      }
      const sec = el("section", { class: "prog-section" }, el("h2", { class: "sec-title", text: cfg.title }));
      sec.append(el("div", { class: "tiles" },
        el("div", { class: "tile" }, el("div", { class: "n", text: seen + "/" + items.length }), el("div", { class: "l", text: cfg.unit + " seen" })),
        el("div", { class: "tile" }, el("div", { class: "n", text: mastered }), el("div", { class: "l", text: "mastered (3 right in a row)" })),
        el("div", { class: "tile" }, el("div", { class: "n", text: pct(c, x) + "%" }), el("div", { class: "l", text: "accuracy" }))));
      const rows = Object.entries(byRule).filter(([, s]) => s.c + s.x > 0).sort((a, b) => pct(a[1].c, a[1].x) - pct(b[1].c, b[1].x));
      const bars = el("div", { class: "panel" }, el("h3", { text: "Accuracy by rule (weakest first)" }));
      if (!rows.length) bars.append(el("p", { class: "solo", text: "Answer a few questions to see which rules you know and which need work." }));
      else bars.append(el("div", { class: "bars" }, rows.map(([r, s]) => {
        const p = pct(s.c, s.x);
        return el("div", { class: "bar-row" },
          el("span", { class: "name", text: cfg.ruleTitle(r) }),
          el("div", { class: "bar" }, el("span", { style: "width:" + Math.max(p, 3) + "%;background:" + cfg.ruleColor(r) })),
          el("span", { class: "pct", text: p + "%" }));
      })));
      sec.append(bars);
      const tricky = items.filter((it) => stat(it).x > 0).sort((a, b) => stat(b).x - stat(a).x).slice(0, 10);
      const tr = el("div", { class: "panel" }, el("h3", { text: "Trickiest" }));
      if (!tricky.length) tr.append(el("p", { class: "solo", text: "No mistakes yet." }));
      else tr.append(el("ul", { class: "tricky" }, tricky.map((it) => el("li", null, cfg.itemLabel(it), el("small", { text: " ×" + stat(it).x })))));
      sec.append(tr);
      return sec;
    };
    T.syncToggles();
    Speech.onChange(T.updateSpeak);
    return T;
  }

  // =====================================================================
  //  Articles
  // =====================================================================
  const words = () => LEVELS[store.level] || [];
  const parseParts = (p) => !p ? [] : p.split("|").map((seg) => {
    const [text, rawType = "stem", meaning = ""] = seg.split(":");
    const key = rawType.endsWith("!");
    return { text, type: key ? rawType.slice(0, -1) : rawType, meaning, key };
  });
  const TYPE_LABEL = { stem: "stem", suffix: "ending", prefix: "prefix", mod: "first word", head: "last word", link: "link letter" };

  function partsRow(parts, colorKey, keyLabel) {
    const row = el("div", { class: "parts" });
    parts.forEach((p, i) => {
      if (i > 0) row.append(el("span", { class: "plus", "aria-hidden": "true", text: "+" }));
      const cls = "part" + (p.key ? " key" : "") + (p.type === "link" ? " link" : "");
      const label = p.label || (p.key && keyLabel ? TYPE_LABEL[p.type] + " → " + keyLabel : TYPE_LABEL[p.type] || p.type);
      const display = p.display || (p.type === "suffix" ? "-" + p.text : p.type === "prefix" ? p.text + "-" : (p.type === "head" || p.type === "mod" || i === 0) ? cap(p.text) : p.text);
      const node = el("div", { class: cls, "data-a": colorKey }, el("span", { class: "t", text: display }), el("span", { class: "k", text: label }));
      if (p.meaning) node.append(el("span", { class: "m", text: p.meaning }));
      row.append(node);
    });
    return row;
  }

  function articleBreakdown(w) {
    const parts = parseParts(w.p);
    const box = el("div", { class: "panel" }, el("h3", { text: "Word parts" }));
    if (!parts.length) {
      box.append(el("div", { class: "parts" }, el("div", { class: "part" }, el("span", { class: "t", text: w.w }), el("span", { class: "k", text: "one piece" }))),
        el("p", { class: "solo", text: "This word has no ending, prefix or compound to give a clue. It's one root word." }));
      return box;
    }
    parts.forEach((p) => { if (p.type === "link") p.meaning = "just glue"; });
    box.append(partsRow(parts, w.a, w.a));
    return box;
  }

  function articleRulePanel(w) {
    const rule = RULES[w.r] || RULES.none;
    const box = el("div", { class: "panel" }, el("h3", { text: "Which rule?" }));
    const head = el("div", { class: "rule-head" }, el("p", { class: "rule-name" }, rule.title));
    if (rule.sure) head.append(el("span", { class: "pill", text: rule.sure }));
    box.append(head);
    if (w.r === "compound") {
      const h = parseParts(w.p).find((p) => p.type === "head");
      if (h) box.append(el("p", { class: "rule-text" }, "The last word is ", el("strong", null, art(w.a, w.a), " " + cap(h.text)), ", so it's ", el("strong", null, withArt(w)), ". The words in front don't matter."));
      box.append(el("p", { class: "rule-text hint", text: rule.text }));
    } else box.append(el("p", { class: "rule-text", text: rule.text }));
    if (w.note) box.append(el("p", { class: "note" }, el("strong", { text: "Watch out: " }), w.note));
    if (w.r === "none") box.append(el("p", { class: "rule-text hint" }, "Tip: say it out loud with the article three times (", el("strong", null, withArt(w)), ") and picture it in ", { der: "blue", die: "red", das: "green" }[w.a], "."));
    const ex = words().filter((o) => o.r === w.r && o.w !== w.w && (RULES[w.r].a ? true : o.a === w.a)).slice(0, 5);
    if (ex.length && w.r !== "none") box.append(el("ul", { class: "examples" }, el("li", { class: "lbl", text: "Same rule:" }), ex.map((o) => el("li", null, withArt(o)))));
    return box;
  }

  const articles = Trainer({
    id: "articles", bucket: "stats", title: "Articles", unit: "words",
    keysHint: "Keys: 1 = der, 2 = die, 3 = das, S = listen, Enter = next.",
    items: words,
    key: (w) => w.w,
    ruleId: (w) => w.r,
    ruleTitle: (r) => RULES[r].title,
    ruleColor: (r) => RULES[r].a ? "var(--" + RULES[r].a + ")" : "var(--none)",
    choices: () => ARTICLES.map((a) => ({ v: a, label: a, a })),
    correct: (w) => w.a,
    card: (w, done) => [
      el("span", { class: "prompt-label", text: "Which article?" }),
      el("div", { class: "noun" + lenClass(w.w) }, el("span", { class: "blank" + (done ? " filled c-" + w.a : ""), text: done ? w.a : "der" }), el("span", { text: w.w })),
      el("span", { class: "en", text: w.en })],
    sayBefore: (w) => w.w,
    sayAfter: (w) => w.a + " " + w.w,
    answerNode: (w) => el("span", null, el("strong", null, withArt(w)), " (" + w.en + ")"),
    choiceText: (v) => v,
    explain: (w) => [articleBreakdown(w), articleRulePanel(w)],
    itemLabel: (w) => withArt(w)
  });

  // =====================================================================
  //  Plurals
  // =====================================================================
  const PL_CHOICES = [
    { v: "e", label: "-e" }, { v: "uml_e", label: "¨-e" }, { v: "en", label: "-(e)n" }, { v: "er", label: "-er" },
    { v: "uml_er", label: "¨-er" }, { v: "s", label: "-s" }, { v: "uml", label: "¨ only" }, { v: "none", label: "no change" }];
  const PL_LABEL = Object.fromEntries(PL_CHOICES.map((c) => [c.v, c.label]));
  const UML = { "ä": "a", "ö": "o", "ü": "u", "Ä": "A", "Ö": "O", "Ü": "U" };

  // Split a plural into: stem (with the umlaut position, if any) + added ending.
  function pluralParts(sg, pl) {
    let um = -1;
    for (let i = 0; i < Math.min(sg.length, pl.length); i++) {
      if (pl[i] !== sg[i]) { if (UML[pl[i]] === sg[i]) um = i; break; }
    }
    const base = um >= 0 ? pl.slice(0, um) + UML[pl[um]] + pl.slice(um + 1) : pl;
    if (base.startsWith(sg)) return { stem: pl.slice(0, sg.length), um, ending: pl.slice(sg.length), replaced: "" };
    let k = 0; while (k < sg.length && k < pl.length && sg[k] === pl[k]) k++;
    return { stem: pl.slice(0, k), um: -1, ending: pl.slice(k), replaced: sg.slice(k) };
  }
  function pluralClass(sg, pl) {
    if (sg === pl) return "none";
    const { um, ending } = pluralParts(sg, pl);
    if (ending === "") return um >= 0 ? "uml" : "none";
    if (ending === "e" || ending === "se") return um >= 0 ? "uml_e" : "e";
    if (ending === "er") return um >= 0 ? "uml_er" : "er";
    if (ending === "s") return "s";
    return "en";
  }

  let plCache = { level: null, items: [] };
  function pluralItems() {
    if (plCache.level !== store.level) {
      plCache = { level: store.level, items: words().filter((w) => PLURALS[w.w]).map((w) => {
        const [pl, pr, pnote] = PLURALS[w.w];
        return Object.assign({}, w, { pl, pr, pnote: pnote || "", cls: pluralClass(w.w, pl) });
      }) };
    }
    return plCache.items;
  }

  function pluralWordNode(w) {
    const { stem, um, ending } = pluralParts(w.w, w.pl);
    const n = el("span", { class: "pl" });
    if (um >= 0) n.append(stem.slice(0, um), el("span", { class: "hl", text: stem[um] }), stem.slice(um + 1));
    else n.append(stem);
    if (ending) n.append(el("span", { class: "hl", text: ending }));
    return n;
  }

  function pluralBreakdown(w) {
    const box = el("div", { class: "panel" }, el("h3", { text: "Singular → plural" }));
    const { stem, um, ending, replaced } = pluralParts(w.w, w.pl);
    const parts = [];
    if (um >= 0) parts.push({ display: stem, type: "stem", label: "stem + umlaut", meaning: UML[stem[um]] + " → " + stem[um], key: true });
    else parts.push({ display: stem, type: "stem", label: "stem" });
    if (ending) parts.push({ display: "-" + ending, type: "suffix", label: "plural ending", meaning: replaced ? "replaces -" + replaced : (ending === "se" ? "s doubles, then -e" : ""), key: true });
    else if (um < 0) parts.push({ display: "–", type: "suffix", label: "no ending", meaning: "nothing added", key: true });
    box.append(el("div", { class: "sg-pl" },
      el("span", { class: "sg" }, withArt(w)), el("span", { class: "arrow", "aria-hidden": "true", text: "→" }),
      el("span", { class: "sg" }, art("die", "die"), " ", pluralWordNode(w))));
    box.append(partsRow(parts, "acc"));
    box.append(el("p", { class: "solo", text: "In the plural the article is always die, whatever the singular was." }));
    return box;
  }

  function pluralRulePanel(w) {
    const rule = PLURAL_RULES[w.pr];
    const box = el("div", { class: "panel" }, el("h3", { text: "Which rule?" }));
    box.append(el("div", { class: "rule-head" }, el("p", { class: "rule-name", text: rule.title }), rule.sure ? el("span", { class: "pill", text: rule.sure }) : null));
    box.append(el("p", { class: "rule-text", text: rule.text }));
    if (w.r === "compound") {
      const h = parseParts(w.p).find((p) => p.type === "head");
      if (h) box.append(el("p", { class: "rule-text" }, "Compound word: the plural follows the last word, ", el("strong", { text: cap(h.text) }), "."));
    }
    if (w.pnote) box.append(el("p", { class: "note" }, el("strong", { text: "Watch out: " }), w.pnote));
    const ex = pluralItems().filter((o) => o.pr === w.pr && o.w !== w.w && o.r !== "compound").slice(0, 4);
    if (ex.length) box.append(el("ul", { class: "examples" }, el("li", { class: "lbl", text: "Same rule:" }),
      ex.map((o) => el("li", null, art(o.a, o.a), " " + o.w + " → ", art("die", "die"), " " + o.pl))));
    return box;
  }

  const plurals = Trainer({
    id: "plurals", bucket: "pstats", title: "Plurals", unit: "words",
    keysHint: "Keys: 1–8 pick an ending, S = listen, Enter = next.",
    items: pluralItems,
    key: (w) => w.w,
    ruleId: (w) => w.pr,
    ruleTitle: (r) => PLURAL_RULES[r].title,
    ruleColor: () => "var(--accent)",
    choices: () => PL_CHOICES,
    cols: () => 4,
    correct: (w) => w.cls,
    card: (w, done) => [
      el("span", { class: "prompt-label", text: "Which plural?" }),
      el("div", { class: "given" }, withArt(w), el("span", { class: "en-inline", text: " · " + w.en })),
      el("div", { class: "noun" + lenClass(w.pl.length > w.w.length + 1 ? w.pl : w.w + "en") }, art("die", "die"), " ", done ? pluralWordNode(w) : el("span", null, w.w, el("span", { class: "blank short", text: "en" })))],
    sayBefore: (w) => w.a + " " + w.w,
    sayAfter: (w) => "die " + w.pl,
    answerNode: (w) => el("strong", null, art("die", "die"), " " + w.pl + " (" + PL_LABEL[w.cls] + ")"),
    choiceText: (v) => PL_LABEL[v],
    explain: (w) => [pluralBreakdown(w), pluralRulePanel(w)],
    itemLabel: (w) => el("span", null, art(w.a, w.a), " " + w.w + " → die " + w.pl)
  });

  // =====================================================================
  //  Verbs
  // =====================================================================
  const SLOTS = ["ich", "du", "3", "wir", "ihr", "sie"];
  const SLOT_LABEL = { ich: "ich", du: "du", "3": "er / sie / es", wir: "wir", ihr: "ihr", sie: "sie / Sie" };
  const END = { ich: "e", du: "st", "3": "t", wir: "en", ihr: "t", sie: "en" };
  const SEIN = { ich: "bin", du: "bist", "3": "ist", wir: "sind", ihr: "seid", sie: "sind" };

  // The pieces of one verb form: stem + (extra e) + ending.
  function formParts(v, slot) {
    const stem = v.inf.slice(0, -2);
    if (v.type === "sein") return [{ text: SEIN[slot], type: "whole", label: "irregular", meaning: "learn it", key: true }];
    if (v.type === "haben" && (slot === "du" || slot === "3")) return [{ text: "ha", type: "stem", label: "stem", meaning: "b dropped" }, { text: END[slot], type: "suffix", key: true }];
    if (v.type === "td" && (slot === "du" || slot === "3" || slot === "ihr")) return [{ text: stem, type: "stem" }, { text: "e", type: "link", label: "extra e", meaning: "to help say it" }, { text: END[slot], type: "suffix", key: true }];
    if (v.type === "s" && slot === "du") return [{ text: stem, type: "stem" }, { text: "t", type: "suffix", key: true, meaning: "only -t: the s-sound is already there" }];
    return [{ text: stem, type: "stem" }, { text: END[slot], type: "suffix", key: true }];
  }
  const formOf = (v, slot) => formParts(v, slot).map((p) => p.text).join("");
  function formNode(v, slot) {
    const n = el("span");
    for (const p of formParts(v, slot)) n.append(p.key || p.type === "link" ? el("span", { class: "hl", text: p.text }) : p.text);
    return n;
  }
  function verbRule(it) {
    const { v } = it, slot = PERSONS[it.p].slot;
    if (v.type === "sein" || v.type === "haben") return v.type;
    if (v.type === "td" && (slot === "du" || slot === "3" || slot === "ihr")) return "td";
    if (v.type === "s" && slot === "du") return "s";
    return "end_" + slot;
  }

  let vbCache = { level: null, items: [] };
  function verbItems() {
    if (vbCache.level !== store.level) {
      const items = [];
      for (const v of VERB_LEVELS[store.level] || []) PERSONS.forEach((_, p) => items.push({ v, p }));
      vbCache = { level: store.level, items };
    }
    return vbCache.items;
  }

  function verbChoices(it) {
    const v = it.v, seen = new Set(), out = [];
    for (const slot of SLOTS) { const f = formOf(v, slot); if (!seen.has(f)) { seen.add(f); out.push({ v: f, label: f }); } }
    const stem = v.inf.slice(0, -2);
    if (v.type === "td" || v.type === "s") { const wrong = stem + "st"; if (!seen.has(wrong)) out.splice(2, 0, { v: wrong, label: wrong }); }
    return out;
  }

  function personTip(it) {
    const per = PERSONS[it.p];
    if (per.p === "sie" && per.slot === "3") return "sie here means 'she', so it takes the er form.";
    if (per.p === "sie" && per.slot === "sie") return "sie here means 'they', so it takes the wir form.";
    if (per.p === "Sie") return "Capital Sie is the polite 'you'. It always takes the same form as sie (they).";
    if (per.p === "ihr") return "ihr is 'you all'. Don't mix it up with -en: ihr takes -t.";
    if (per.p === "es") return "es (it) takes the same form as er and sie (she).";
    return "";
  }

  function verbBreakdown(it) {
    const slot = PERSONS[it.p].slot;
    const box = el("div", { class: "panel" }, el("h3", { text: "Word parts" }));
    const parts = formParts(it.v, slot).map((p) => Object.assign({}, p, {
      display: p.type === "suffix" ? "-" + p.text : p.text,
      label: p.label || (p.type === "stem" ? "stem" : p.type === "suffix" ? "ending" : p.type),
      meaning: p.meaning || (p.type === "stem" && it.v.type !== "sein" ? it.v.inf + " minus -en" : "")
    }));
    box.append(partsRow(parts, "acc"));
    return box;
  }

  function verbRulePanel(it) {
    const slot = PERSONS[it.p].slot, r = verbRule(it), rule = VERB_RULES[r];
    const box = el("div", { class: "panel" }, el("h3", { text: "Which rule?" }));
    box.append(el("p", { class: "rule-name", text: rule.title }), el("p", { class: "rule-text", text: rule.text }));
    const tip = personTip(it);
    if (tip) box.append(el("p", { class: "note" }, el("strong", { text: "Watch out: " }), tip));
    const table = el("table", { class: "vtable" }, el("caption", { text: it.v.inf + " (" + it.v.en + ")" }));
    for (const s of SLOTS) {
      const tr = el("tr", s === slot ? { class: "cur" } : null, el("th", { text: SLOT_LABEL[s] }), el("td", null, formNode(it.v, s)));
      table.append(tr);
    }
    box.append(el("div", { class: "table-wrap" }, table));
    return box;
  }

  const verbs = Trainer({
    id: "verbs", bucket: "vstats", title: "Verbs", unit: "forms",
    keysHint: "Keys: 1–6 pick a form, S = listen, Enter = next.",
    items: verbItems,
    key: (it) => it.v.inf + "|" + it.p,
    ruleId: verbRule,
    ruleTitle: (r) => VERB_RULES[r].title,
    ruleColor: () => "var(--accent)",
    choices: verbChoices,
    cols: (n) => (n <= 4 ? n : 3),
    correct: (it) => formOf(it.v, PERSONS[it.p].slot),
    card: (it, done) => {
      const per = PERSONS[it.p], slot = per.slot;
      return [
        el("span", { class: "prompt-label", text: "Which form?" }),
        el("div", { class: "noun" }, per.p + " ", done ? formNode(it.v, slot) : el("span", { class: "blank", text: "spielst" })),
        el("span", { class: "en" }, el("strong", { text: per.p }), " = " + per.en + " · ", el("strong", { text: it.v.inf }), " = " + it.v.en)];
    },
    sayBefore: (it) => it.v.inf,
    sayAfter: (it) => PERSONS[it.p].p + " " + formOf(it.v, PERSONS[it.p].slot),
    answerNode: (it) => el("strong", { text: PERSONS[it.p].p + " " + formOf(it.v, PERSONS[it.p].slot) }),
    choiceText: (v) => v,
    explain: (it) => [verbBreakdown(it), verbRulePanel(it)],
    itemLabel: (it) => el("span", { text: PERSONS[it.p].p + " " + formOf(it.v, PERSONS[it.p].slot) + " (" + PERSONS[it.p].en + ")" })
  });

  const trainers = [articles, plurals, verbs];

  // =====================================================================
  //  Rules page
  // =====================================================================
  function renderRules() {
    const v = $("#rules-view");
    const list = words();
    const exFor = (id) => list.filter((w) => w.r === id).slice(0, 4);

    // Articles
    const cols = el("div", { class: "cols" });
    for (const a of ARTICLES) {
      const col = el("div", { class: "col" }, el("div", { class: "col-head c-" + a, text: a }));
      for (const id in RULES) {
        const r = RULES[id];
        if (r.a !== a) continue;
        const card = el("div", { class: "rule-card" }, el("h4", { text: r.title }), el("span", { class: "pill", text: r.sure }), el("p", { text: r.text }));
        const ex = exFor(id);
        if (ex.length) card.append(el("ul", { class: "examples" }, ex.map((w) => el("li", null, withArt(w)))));
        col.append(card);
      }
      cols.append(col);
    }
    const comp = el("div", { class: "wide" }, el("h4", { text: "Compound words: the last word decides" }), el("p", { text: RULES.compound.text }),
      el("ul", { class: "examples" }, list.filter((w) => w.r === "compound").slice(0, 8).map((w) => el("li", null, withArt(w)))));
    const traps = list.filter((w) => w.note && (w.r === "none" || w.r === "male" || w.r === "time"));
    const trapBox = el("div", { class: "wide" }, el("h4", { text: "Traps at " + store.level }),
      el("ul", { class: "trap-list" }, traps.map((w) => el("li", null, el("b", null, withArt(w)), ": " + w.note))));

    // Plurals
    const pitems = pluralItems();
    const pgrid = el("div", { class: "grid2" });
    for (const id in PLURAL_RULES) {
      const r = PLURAL_RULES[id];
      const ex = pitems.filter((w) => w.pr === id && w.r !== "compound").slice(0, 3);
      if (!ex.length) continue;
      pgrid.append(el("div", { class: "rule-card" }, el("h4", { text: r.title }), el("span", { class: "pill", text: r.sure }), el("p", { text: r.text }),
        el("ul", { class: "examples" }, ex.map((w) => el("li", null, art(w.a, w.a), " " + w.w + " → ", art("die", "die"), " " + w.pl)))));
    }

    // Verbs
    const sample = [["spielen", "reg"], ["arbeiten", "td"], ["heißen", "s"], ["haben", "haben"], ["sein", "sein"]].map(([inf, type]) => ({ inf, type }));
    const vt = el("table", { class: "vtable wide-table" }, el("tr", null, el("th"), sample.map((s) => el("th", { text: s.inf }))));
    for (const s of SLOTS) vt.append(el("tr", null, el("th", { text: SLOT_LABEL[s] }), sample.map((v) => el("td", null, formNode(v, s)))));
    const vgrid = el("div", { class: "grid2" });
    for (const id of ["td", "s", "end_ihr", "end_sie", "haben", "sein"]) {
      const r = VERB_RULES[id];
      vgrid.append(el("div", { class: "rule-card" }, el("h4", { text: r.title }), el("p", { text: r.text })));
    }

    v.replaceChildren(
      el("h2", { class: "sec-title", text: "Articles" }),
      el("p", { class: "intro", text: "Rules that cover the nouns at " + store.level + ". The pill shows how reliable each rule is. Check the word parts first: endings and the last word of a compound are your best clues." }),
      cols, comp, trapBox,
      el("h2", { class: "sec-title", text: "Plurals" }),
      el("p", { class: "intro", text: "In the plural the article is always die. The ending mostly depends on the singular's gender and how the word ends." }),
      pgrid,
      el("h2", { class: "sec-title", text: "Verbs (present tense)" }),
      el("p", { class: "intro", text: "Take the infinitive, remove -en to get the stem, then add the ending for the person. The highlighted letters are what changes." }),
      el("div", { class: "table-wrap" }, vt), vgrid);
  }

  // =====================================================================
  //  Progress page
  // =====================================================================
  let confirmReset = false;
  function renderProgress() {
    const v = $("#progress-view");
    const reset = el("div", { class: "confirm" });
    if (!confirmReset) {
      const b = el("button", { type: "button", class: "btn ghost", text: "Reset all progress" });
      b.onclick = () => { confirmReset = true; renderProgress(); };
      reset.append(b);
    } else {
      const yes = el("button", { type: "button", class: "btn danger", text: "Yes, delete my progress" });
      const no = el("button", { type: "button", class: "btn ghost", text: "Cancel" });
      yes.onclick = () => { store.stats = {}; store.pstats = {}; store.vstats = {}; save(); trainers.forEach((t) => t.reset()); confirmReset = false; renderProgress(); };
      no.onclick = () => { confirmReset = false; renderProgress(); };
      reset.append(el("span", { class: "hint", text: "This clears every score on this device." }), yes, no);
    }
    v.replaceChildren(...trainers.map((t) => t.progress()), reset);
  }

  // =====================================================================
  //  Routing and wiring
  // =====================================================================
  const VIEWS = ["articles", "plurals", "verbs", "rules", "progress"];
  let view = "articles";
  function route() {
    let h = location.hash.slice(1);
    if (h === "practice") h = "articles";
    view = VIEWS.includes(h) ? h : "articles";
    document.querySelectorAll("[data-panel]").forEach((p) => { p.hidden = p.dataset.panel !== view; });
    document.querySelectorAll("nav a").forEach((a) => {
      if (a.dataset.view === view) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    trainers.forEach((t) => t.syncToggles());
    if (view === "rules") renderRules();
    if (view === "progress") { confirmReset = false; renderProgress(); }
    if (Speech.speaking()) Speech.stop();
  }

  const levelSel = $("#level");
  for (const name in LEVELS) {
    const ready = LEVELS[name].length > 0;
    const o = el("option", { value: name, text: ready ? name : name + " (coming soon)" });
    if (!ready) o.disabled = true;
    levelSel.append(o);
  }
  if (!(LEVELS[store.level] || []).length) store.level = "A1.1";
  levelSel.value = store.level;
  levelSel.onchange = () => { store.level = levelSel.value; save(); trainers.forEach((t) => t.reset()); route(); };

  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "SELECT" || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = { articles, plurals, verbs }[view];
    if (t) t.key(e);
  });

  window.addEventListener("hashchange", route);
  route();
  trainers.forEach((t) => t.reset());
})();
