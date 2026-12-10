/* Der Die Das Coach: app logic. Plain static site: no build step, no server. */
(function () {
  "use strict";

  const RULES = window.RULES, LEVELS = window.LEVELS;
  const PLURALS = window.PLURALS, PLURAL_RULES = window.PLURAL_RULES;
  const VERB_LEVELS = window.VERB_LEVELS, VERB_RULES = window.VERB_RULES, PERSONS = window.PERSONS;
  // The test copy (ragaire.pages.dev/grammatika-test/) keeps its own saved progress.
  const TEST = /\/grammatika-test\//.test(location.pathname) || /[?&]test\b/.test(location.search);
  const STORE_KEY = "derdiedas-coach-v1" + (TEST ? "-test" : "");
  const ARTICLES = ["der", "die", "das"];
  const RETRY_GAP = 3;   // a missed question comes back after this many others
  const TYPE_GAP = 6;    // a word picked right from options comes back to be typed after this many
  const MASTERED = 3;    // right this many times in a row = mastered

  // ---------- storage (wrapped: storage can be blocked) ----------
  function load() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }
  const store = Object.assign({ level: "A1.1", stats: {}, pstats: {}, vstats: {}, sstats: {}, nstats: {}, topic: "all", focus: "mixed", typing: {}, skipRight: false, autoSpeak: true }, load());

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

  // ---------- Weave: the interface turns German as you score ----------
  // Each correct answer (any trainer) counts. Words switch at the thresholds in weave.js.
  const WEAVE = window.WEAVE || [];
  const WEAVE_BY_EN = Object.fromEntries(WEAVE.map((x) => [x.en, x]));
  if (typeof store.totalRight !== "number") {   // existing users: start from the scores they already have
    store.totalRight = ["stats", "pstats", "vstats", "sstats"].reduce((n, b) => n + Object.values(store[b] || {}).reduce((m, st) => m + (st.c || 0), 0), 0);
  }
  if (!["auto", "en", "de"].includes(store.weave)) store.weave = "auto";
  let weaveNew = new Set(), weaveNewAt = 0;
  const isDe = (x) => store.weave === "de" || (store.weave === "auto" && store.totalRight >= x.at);
  // wv("Next") gives the German word once it's unlocked (tap to see the English), else the English.
  function wv(text) {
    const x = WEAVE_BY_EN[text];
    if (!x) return text;
    const de = isDe(x);
    const fresh = de && weaveNew.has(x.en) && Date.now() - weaveNewAt < 6000;
    return el("span", Object.assign({ class: "wv" + (de ? " is-de" : "") + (fresh ? " wv-new" : "") }, de ? { "data-en": x.en, title: x.en } : {}), de ? x.de : x.en);
  }
  function applyWeave() {
    document.querySelectorAll("[data-weave]").forEach((n) => n.replaceChildren(wv(n.dataset.weave)));
  }
  function countRight() {
    store.totalRight++;
    const unlocked = WEAVE.filter((x) => x.at === store.totalRight);
    if (store.weave === "auto" && unlocked.length) {
      unlocked.forEach((x) => weaveNew.add(x.en));
      weaveNewAt = Date.now();
      applyWeave();
    }
  }
  // Tap a German word (outside buttons and links) to see its English for a moment.
  document.addEventListener("click", (e) => {
    const w = e.target.closest && e.target.closest(".wv.is-de");
    if (!w || w.closest("button, a, label, select, summary")) return;
    w.classList.add("show");
    clearTimeout(w._t); w._t = setTimeout(() => w.classList.remove("show"), 2200);
  });

  // ---------- pronunciation ----------
  // 1st choice: the browser's own German voice (works on any host).
  // 2nd choice: Claude's voice, only when the app runs inside claude.ai.
  const Speech = (function () {
    const synth = window.speechSynthesis || null;
    const ua = navigator.userAgent || "";
    const platform = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "ios"
      : /Android/.test(ua) ? "android" : "desktop";
    let voice = null, tts = null, blocked = false, speaking = false, failed = false, worked = false;
    let current = null, watchdog = 0, endGuard = 0;
    const listeners = [];
    const changed = () => listeners.forEach((f) => f());
    const setSpeaking = (v) => { speaking = v; changed(); };

    function pick() {
      if (!synth) return;
      let vs = [];
      try { vs = synth.getVoices() || []; } catch (e) { /* ignore */ }
      const score = (v) => (/natural|online|neural|premium|enhanced/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/de[-_]DE/i.test(v.lang) ? 1 : 0);
      const de = vs.filter((v) => /^de([-_]|$)/i.test(v.lang)).sort((x, y) => score(y) - score(x));
      voice = de[0] || null;
      changed();
    }
    if (synth) {
      pick();
      // Phones often load their voice list a moment after the page.
      try { synth.addEventListener("voiceschanged", pick); } catch (e) { synth.onvoiceschanged = pick; }
      setTimeout(pick, 1000); setTimeout(pick, 3000);
    }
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

    function speakBrowser(text) {
      if (!voice) pick();
      // Only cancel when something is playing: cancel() immediately followed by
      // speak() makes Chrome on Android silently drop the new speech.
      if (synth.speaking || synth.pending) synth.cancel();
      try { synth.resume(); } catch (e) { /* ignore */ }
      const u = new SpeechSynthesisUtterance(text);
      u.lang = voice ? voice.lang : "de-DE";   // no German voice listed: ask for German anyway
      u.rate = 0.9;
      if (voice) { try { u.voice = voice; } catch (e) { /* keep the language, let the browser choose */ } }
      u.onstart = () => {
        clearTimeout(watchdog); failed = false; worked = true; setSpeaking(true);
        // some phone browsers never fire onend: don't leave the button stuck on "Stop"
        clearTimeout(endGuard); endGuard = setTimeout(() => { if (current === u) setSpeaking(false); }, 3000 + text.length * 120);
      };
      u.onend = () => { clearTimeout(watchdog); clearTimeout(endGuard); setSpeaking(false); };
      u.onerror = (e) => {
        clearTimeout(watchdog); setSpeaking(false);
        if (e && (e.error === "interrupted" || e.error === "canceled")) return;
        failed = true; changed();
      };
      current = u; // keep a reference: some browsers cut off speech whose utterance gets garbage-collected
      synth.speak(u);
      clearTimeout(watchdog);
      // If nothing has started after a few seconds, show the help text.
      watchdog = setTimeout(() => { if (!speaking && current === u) { failed = true; changed(); } }, 3000);
    }

    // iPhone: browser speech follows the silent switch. Declaring the page a media
    // player (Audio Session API, iOS 17+) and playing a tiny silent clip switches the
    // phone into media playback, which can let speech play in silent mode too.
    let silentUrl = null;
    function silentWav() {
      const n = 2000, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
      const w = (o, str) => { for (let i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
      w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt ");
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
      w(36, "data"); v.setUint32(40, n, true);
      for (let i = 0; i < n; i++) v.setUint8(44 + i, 128); // 128 = silence in 8-bit audio
      return new Blob([buf], { type: "audio/wav" });
    }
    function unlock() {
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* not supported */ }
      try {
        if (!silentUrl) silentUrl = URL.createObjectURL(silentWav());
        const a = new Audio(silentUrl);
        a.setAttribute("playsinline", "");
        const p = a.play(); if (p && p.catch) p.catch(() => {});
      } catch (e) { /* not supported */ }
    }

    const HELP = {
      ios: "No sound? Check Sound is on (top right) and the volume is up. If your iPhone is on silent and you still hear nothing, flip the silent switch off. Better German voice: Settings → Accessibility → Spoken Content → Voices → German.",
      android: "No sound? Turn the media volume up. Still nothing: open Settings, search for \"Text-to-speech\", choose Speech Services by Google, then Install voice data → Deutsch (Deutschland).",
      desktop: "No sound? Open the app in Chrome or Edge, or add German speech in Windows (Settings → Time & language → Speech → Add voices → Deutsch)."
    };

    return {
      // Show the Listen button whenever the browser can speak at all.
      ready: () => !blocked && (!!synth || !!tts),
      hasGerman: () => !!voice || !!tts || worked,  // worked = speech has actually played here
      failed: () => failed,
      help: () => HELP[platform],
      speaking: () => speaking,
      onChange: (f) => listeners.push(f),
      unlock,
      say(text) {
        if (blocked || !text) return;
        if (synth && (voice || !tts)) {
          unlock(); // runs inside the tap, which iPhone requires
          try { speakBrowser(text); } catch (e) { failed = true; setSpeaking(false); }
        } else if (tts) {
          tts.speak(text, { language: "de", rate: 0.9 }).catch((e) => {
            if (e && (e.code === "not_granted" || e.code === "unavailable")) { blocked = true; changed(); }
          });
        }
      },
      stop() {
        clearTimeout(watchdog);
        if (synth) { try { synth.cancel(); } catch (e) { /* ignore */ } }
        if (tts) tts.stop().catch(() => {});
        current = null;
        setSpeaking(false);
      }
    };
  })();
  let audioSettled = false;
  setTimeout(() => { audioSettled = true; trainers.forEach((t) => t.updateSpeak()); }, 2500);

  const MUTED_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/><path d="m22 9-6 6M16 9l6 6"/></svg>';
  const SPEAKER_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';

  // =====================================================================
  //  Quiz engine: shared by the article, plural and verb trainers
  // =====================================================================
  function Trainer(cfg) {
    const root = document.getElementById("tr-" + cfg.id);
    const bucket = () => store[cfg.bucket];
    const stat = (it) => bucket()[cfg.key(it)] || { c: 0, x: 0, s: 0 };
    const T = { cfg, stat };
    // The questions in play: the topic's items, narrowed by the Focus picker (one rule, exceptions…).
    const itemsNow = () => (cfg.focus ? applyFocus(cfg.items()) : cfg.items());
    let mode = "all", current = null, answered = false, focus = null;
    let inputMode = "choose", typeForm = null, typeInput = null;   // "type": the learner writes the answer
    // Multi-step cards (Nomen: article, then plural). Without cfg.steps a card has one step: cfg itself.
    const steps = cfg.steps || null;
    let step = 0, stepRes = [], stepPick = [];
    const S = () => (steps ? steps[step] : cfg);
    let session = { n: 0, right: 0, streak: 0, best: 0 }, recent = [], retry = [], newBest = false;

    // ----- DOM -----
    const tally = el("span");
    const modes = el("div", { class: "modes", role: "group", "aria-label": "Which questions" });
    const modeBtns = {};
    [["all", "All"], ["weak", "Weakest"], ["miss", "Mistakes"], ...(cfg.check ? [["type", "Type"]] : [])].forEach(([m, label]) => {
      const b = el("button", { type: "button", "aria-pressed": String(m === "all") }, wv(label));
      b.onclick = () => setMode(m);
      modeBtns[m] = b; modes.append(b);
    });
    const focusLine = el("p", { class: "focus" }); focusLine.hidden = true;
    const quiz = el("div");
    const choices = el("div", { class: "choices" });
    const result = el("div", { class: "feedback result" }); result.hidden = true;
    const next = el("button", { type: "button", class: "btn" }, wv("Next"), " →"); next.hidden = true;
    next.onclick = () => show();
    const skipCb = el("input", { type: "checkbox", id: cfg.id + "-skip" });
    const skipTxt = el("span");
    skipCb.onchange = () => { store.skipRight = skipCb.checked; save(); };
    const audioNote = el("p", { class: "hint audio-help" });
    audioNote.hidden = true;
    // Noun trainers: a chip with the current topic's picture; it opens the topic tree.
    const topicChip = cfg.topics ? el("a", { href: "#themen", class: "topic-chip" }) : null;
    if (topicChip) root.append(topicChip);
    const focusPick = cfg.focus ? FocusPicker(cfg) : null;
    if (focusPick) root.append(focusPick.node);
    root.append(
      el("div", { class: "strip" }, tally, modes),
      focusLine, quiz, audioNote, choices, result,
      el("div", { class: "next-row" },
        el("div", { class: "toggles" },
          el("label", { class: "toggle", for: skipCb.id }, skipCb, " ", skipTxt)),
        next),
      el("p", { class: "hint keys", text: cfg.keysHint }));

    // ----- choosing questions -----
    function weight(it) { return baseWeight(it) * (cfg.weightBoost ? cfg.weightBoost(it) : 1); }
    function baseWeight(it) {
      const s = stat(it);
      if (s.c + s.x === 0) return 3;
      if (s.s >= MASTERED) return 0.35;
      return 1.5 + (s.x > s.c ? 1 : 0) - Math.min(s.s, 2) * 0.4;
    }
    function badness(it) { const s = stat(it); return (s.x + 1) / (s.c + s.x + 2) + 0.1 * s.x - 0.25 * s.s; }

    // Weakest = the questions you miss most + more from your weakest rules.
    function computeWeak() {
      const items = itemsNow();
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
      const items = itemsNow();
      if (mode === "miss") return items.filter((it) => { const s = stat(it); return s.x > 0 && s.s < 2; });
      if (mode === "weak") return focus ? focus.items : [];   // "type" uses every item, like "all"
      return items;
    }

    let lastWasRetry = false;
    function pickNext() {
      // Due repeats (mistakes, words to type) come back mixed with new words, not in one block.
      const due = retry.findIndex((r) => r.due <= session.n);
      const all = pool();
      let list = all.filter((it) => !recent.includes(cfg.key(it)) && !retry.some((r) => r.it === it));
      if (due >= 0 && (!lastWasRetry || !list.length)) { lastWasRetry = true; return retry.splice(due, 1)[0].it; }
      lastWasRetry = false;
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
      focusLine.replaceChildren(el("strong", null, wv("Focus"), ": "), bits.join(" + "));
      focusLine.hidden = false;
    }

    // ----- showing a question -----
    const FADE_AT = 3; // right this many times in a row → the English hint is hidden
    function renderCard(ok) {
      const card = el("div", { class: "card" + (ok === true ? " is-ok" : ok === false ? " is-no" : "") }, cfg.card(current, answered, inputMode, step, stepRes));
      if (ok !== undefined) card.prepend(el("span", { class: "verdict-badge", "aria-hidden": "true", text: ok ? "✓" : "✗" }));
      // Fading English: once you know the word, hide the translation; you can still peek.
      if (!answered && stat(current).s >= FADE_AT) {
        const ens = card.querySelectorAll(".en-fade");
        if (ens.length) {
          ens.forEach((n) => n.classList.add("faded"));
          const peek = el("button", { type: "button", class: "peek" }, wv("Show English"));
          peek.onclick = () => { ens.forEach((n) => n.classList.remove("faded")); peek.remove(); };
          ens[ens.length - 1].after(peek);
        }
      }
      const icon = el("span", { "aria-hidden": "true" }); icon.innerHTML = SPEAKER_SVG;
      const sp = el("button", { type: "button", class: "speak", "aria-pressed": "false" }, icon, el("span", { class: "speak-label", text: "Listen" }));
      sp.onclick = sayCurrent;
      card.append(sp);
      quiz.replaceChildren(card);
      T.updateSpeak();
    }

    // Typing mode: an input, ä ö ü ß keys and a Check button.
    function buildTypeForm() {
      const input = el("input", { type: "text", id: cfg.id + "-type", class: "type-in", autocomplete: "off", autocorrect: "off",
        autocapitalize: "off", spellcheck: "false", enterkeyhint: "done", "aria-label": "Your answer" });
      const hint = el("p", { class: "type-hint", role: "status" });
      const keys = el("div", { class: "umlaut-keys" }, ["ä", "ö", "ü", "ß"].map((ch) => {
        const k = el("button", { type: "button", "aria-label": "Type " + ch, text: ch });
        k.onmousedown = (e) => e.preventDefault();   // keep the cursor in the input
        k.onclick = () => {
          const a = input.selectionStart ?? input.value.length, b = input.selectionEnd ?? a;
          input.value = input.value.slice(0, a) + ch + input.value.slice(b);
          input.focus(); input.setSelectionRange(a + 1, a + 1);
        };
        return k;
      }));
      const check = el("button", { type: "submit", class: "btn check-btn" }, wv("Check"));
      let almostUsed = false;
      const form = el("form", { class: "type-form", autocomplete: "off" },
        el("label", { class: "type-row", for: input.id }, S().typePrefix ? el("span", { class: "type-art", text: S().typePrefix(current) }) : null, input),
        keys, el("div", { class: "type-actions" }, hint, check));
      input.oninput = () => { hint.textContent = ""; };
      form.onsubmit = (e) => {
        e.preventDefault();
        if (answered) return;
        const v = input.value.trim();
        if (!v) { hint.textContent = "Type your answer first."; input.focus(); return; }
        const res = S().check(current, v);
        if (res === "almost" && !almostUsed) { almostUsed = true; hint.textContent = "Almost: one letter in the stem is off. Try again."; input.focus(); return; }
        answer(res === "right" ? S().correct(current) : v);
      };
      typeForm = form; typeInput = input;
      return form;
    }

    // The answer area for the current step: buttons, or the typing box.
    function renderChoices() {
      const st = S();
      inputMode = mode === "type" ? "type" : st.inputMode ? st.inputMode(current, stat(current)) : "choose";
      typeForm = typeInput = null;
      choices.classList.toggle("typing", inputMode === "type");
      if (inputMode === "type") choices.replaceChildren(buildTypeForm());
      else {
        const opts = st.choices(current);
        choices.style.setProperty("--cols", st.cols ? st.cols(opts.length) : opts.length);
        choices.replaceChildren(...opts.map((o, i) => {
          const b = el("button", { type: "button", class: "choice" + (o.a ? "" : " plain"), "data-v": o.v }, el("span", { class: "lab", text: o.label }), el("kbd", { text: String(i + 1) }));
          if (o.a) b.setAttribute("data-a", o.a);
          b.onclick = () => answer(o.v);
          return b;
        }));
      }
      choices.hidden = false;
    }
    function markChoices(v, right, ok) {
      if (typeForm) {
        typeForm.classList.add(ok ? "is-ok" : "is-no");
        typeForm.querySelectorAll("input, button").forEach((n) => { n.disabled = true; });
      } else for (const b of choices.children) {
        b.disabled = true;
        if (b.dataset.v === right) b.classList.add("is-right");
        else if (b.dataset.v === v) b.classList.add("is-wrong");
        else b.classList.add("is-dim");
      }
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
          all: ["Nothing to practise here yet", store.topic !== "all" ? "This topic has no questions for this trainer. Pick another topic, or All topics." : "Pick A1.1 for now. More levels are coming."]
        }[mode];
        quiz.replaceChildren(el("div", { class: "card empty" }, el("strong", { text: msg[0] }), msg[1]));
        choices.hidden = true;
        renderTally();
        return;
      }
      step = 0; stepRes = []; stepPick = [];
      renderChoices();
      renderCard();
      if (typeInput) typeInput.focus({ preventScroll: true });
      recent.push(cfg.key(current)); if (recent.length > 6) recent.shift();
      renderTally();
    }

    function answer(v) {
      if (answered || !current) return;
      // A step before the last: show that step's result on the card, then move on to the next step.
      if (steps && step < steps.length - 1) {
        const okStep = v === S().correct(current);
        stepRes.push(okStep); stepPick.push(v);
        if (cfg.onStep) cfg.onStep(current, step, okStep);
        markChoices(v, S().correct(current), okStep);
        if (store.autoSpeak && cfg.sayStep) Speech.say(cfg.sayStep(current, step));
        step++;
        renderCard();
        const here = current;
        setTimeout(() => { if (current === here && !answered) { renderChoices(); if (typeInput) typeInput.focus({ preventScroll: true }); } }, okStep ? 350 : 900);
        return;
      }
      answered = true;
      const it = current, right = S().correct(it), okLast = v === right;
      if (steps) { stepRes.push(okLast); stepPick.push(v); if (cfg.onStep) cfg.onStep(it, step, okLast); }
      const ok = steps ? stepRes.every(Boolean) : okLast;
      const s = Object.assign({ c: 0, x: 0, s: 0 }, bucket()[cfg.key(it)]);
      if (ok) { s.c++; s.s++; } else { s.x++; s.s = 0; retry.push({ it, due: session.n + 1 + RETRY_GAP }); }
      // Picked right from the options? Bring the word back soon as a typing card (choose → type).
      if (ok && inputMode === "choose" && S().inputMode && mode !== "type") retry.push({ it, due: session.n + 1 + TYPE_GAP });
      bucket()[cfg.key(it)] = s; save();
      session.n++; newBest = false;
      if (ok) { countRight(); session.right++; session.streak++; if (session.streak > session.best) { session.best = session.streak; newBest = session.best >= 3; } } else session.streak = 0;

      markChoices(v, right, okLast);
      renderCard(ok);
      renderTally();
      if (store.autoSpeak) Speech.say(cfg.sayAfter(it));

      if (ok && store.skipRight) { setTimeout(show, 650); return; }
      const verdict = el("p", { class: "verdict " + (ok ? "ok" : "no") },
        ok ? el("strong", { text: "✓ Richtig!" }) : el("strong", null, "✗ ", wv("Not quite")),
        ok || steps ? null : el("span", null, " · ", wv(typeForm ? "you typed" : "you picked"), " ", el("span", { class: "picked", text: cfg.choiceText(v) })));
      // Multi-step cards: say exactly which part was right and which was wrong.
      if (steps && !ok) verdict.append(el("span", { class: "step-results" }, steps.map((st, i) => el("span", { class: "step-res " + (stepRes[i] ? "ok" : "no") },
        stepRes[i] ? "✓ " : "✗ ", el("strong", null, wv(cfg.stepLabels ? cfg.stepLabels[i] : "Part " + (i + 1))),
        stepRes[i] ? null : [": ", wv(i === steps.length - 1 && typeForm ? "you typed" : "you picked"), " ", el("span", { class: "picked", text: stepPick[i] }),
          " → ", el("strong", { class: "right-ans", text: st.correct(it) })]))));
      const { why, more } = cfg.explain(it, v, ok, stepRes);
      const nodes = [verdict, why];
      if (more.length) nodes.push(el("details", { class: "more" }, el("summary", null, wv(cfg.moreLabel || "More: examples and the full rule")), ...more));
      result.replaceChildren(...nodes);
      result.hidden = false;
      next.hidden = false;
      next.focus({ preventScroll: true });
      if (window.matchMedia("(max-width: 640px)").matches) {
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        result.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
      }
    }

    function sayCurrent() {
      if (!current) return;
      if (Speech.speaking()) { Speech.stop(); return; }
      Speech.say(answered ? cfg.sayAfter(current) : cfg.sayBefore(current));
    }

    function renderTally() {
      if (topicChip) fillTopicChip(topicChip);
      if (focusPick) focusPick.update();
      const items = itemsNow();
      const misses = items.filter((it) => { const s = stat(it); return s.x > 0 && s.s < 2; }).length;
      modeBtns.all.replaceChildren(wv("All"));
      modeBtns.weak.replaceChildren(wv("Weakest"));
      modeBtns.miss.replaceChildren(wv("Mistakes"), " (" + misses + ")");
      if (modeBtns.type) modeBtns.type.replaceChildren(wv("Type"));
      next.replaceChildren(wv("Next"), " →");
      skipTxt.replaceChildren(wv("Go straight on when I'm right"));
      tally.replaceChildren(el("b", { text: session.n }), " ", wv("answered"), " · ", el("b", { text: session.right }), " ", wv("right"), " · ", wv("streak"), " ", el("b", { text: session.streak }),
        " · ", wv("best"), " ", el("b", Object.assign({ title: "Best streak this session", text: session.best }, newBest ? { class: "new-best" } : {})));
      newBest = false;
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
        b.hidden = !Speech.ready() || !store.autoSpeak;
        b.setAttribute("aria-pressed", String(Speech.speaking()));
        b.querySelector(".speak-label").replaceChildren(...(Speech.speaking() ? [wv("Stop")] : answered && current ? [wv("Listen"), ": " + cfg.sayAfter(current)] : [wv("Listen")]));
      }
      const showHelp = Speech.failed() || (audioSettled && !Speech.hasGerman());
      if (showHelp) audioNote.textContent = Speech.help();
      audioNote.hidden = !showHelp || !store.autoSpeak;
    };
    T.syncToggles = () => { skipCb.checked = !!store.skipRight; };
    T.refresh = () => { renderTally(); if (current) renderCard(answered ? undefined : undefined); };
    T.reset = () => { retry = []; recent = []; focus = mode === "weak" ? computeWeak() : null; show(); };
    T.key = function (e) {
      if (e.target.tagName === "INPUT" && e.target.type === "text") return;   // typing an answer: Enter submits the form
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= choices.children.length && !answered && !choices.hidden) { e.preventDefault(); choices.children[n - 1].click(); return; }
      if ((e.key === "s" || e.key === "S") && Speech.ready() && store.autoSpeak) { e.preventDefault(); sayCurrent(); return; }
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
  // Topics (Kapitel 1–4 etc., topics.js). The trainers practise the chosen topic; the Rules page always shows everything.
  const TOPICS = window.TOPICS || [];
  const topicSet = () => { const t = TOPICS.find((x) => x.id === store.topic); return t ? new Set(t.words) : null; };
  const topicWords = () => { const t = topicSet(); return t ? words().filter((w) => t.has(w.w)) : words(); };

  // ----- Focus: practise one rule, the exceptions, or the no-rule words, then mix -----
  // Exceptions: words that break a rule you'd expect (a trap note), or end in -e / -a / -o / -um
  // with the "wrong" article (der Name, das Sofa, der Euro).
  const SURFACE = { e: /[^e]e$/, a: /a$/, o: /o$/, um: /um$/ };
  function isException(w) {
    if (w.note && /trap|exception|but is|beats/i.test(w.note)) return true;
    const last = w.r === "compound" && w.p ? w.p.split("|").pop().split(":")[0] : w.w;
    return Object.keys(SURFACE).some((k) => SURFACE[k].test(last) && RULES[k].a !== w.a && w.r !== k);
  }
  const FOCUS_READY = 0.8;   // this share of a group's words right twice in a row → "ready to mix"
  function focusTest(f) {
    if (f === "exc") return isException;
    if (f === "none") return (w) => w.r === "none";
    if (f && f.startsWith("rule:")) { const r = f.slice(5); return (w) => w.r === r; }
    return null;
  }
  function applyFocus(list) {
    const t = focusTest(store.focus);
    if (!t) return list;
    const out = list.filter(t);
    return out.length ? out : list;   // nothing of that kind in this topic → everything
  }
  function knownShare(list) { return list.length ? list.filter((w) => (store.stats[w.w] || {}).s >= 2).length / list.length : 0; }
  function setFocus(f) {
    store.focus = f; save();
    trainers.forEach((t) => { if (t.cfg.focus) t.reset(); });
  }
  function FocusPicker(cfg) {
    const sel = el("select", { class: "focus-sel", "aria-label": "What to practise" });
    sel.onchange = () => setFocus(sel.value);
    const lbl = el("span", { class: "focus-lbl" });
    const status = el("p", { class: "focus-status" }); status.hidden = true;
    const node = el("div", { class: "focus-pick" }, el("label", { class: "focus-row" }, lbl, sel), status);
    function opt(v, text) { return el("option", { value: v, text }); }
    function update() {
      const all = cfg.items();
      lbl.replaceChildren(wv("Focus"), ":");
      const groups = {};
      for (const w of all) if (w.r !== "none") (groups[w.r] = groups[w.r] || []).push(w);
      const exc = all.filter(isException), none = all.filter((w) => w.r === "none");
      const tick = (list) => (list.length && knownShare(list) >= FOCUS_READY ? "  ✓" : "");
      const ruleIds = Object.keys(RULES).filter((r) => groups[r]);
      const opts = [opt("mixed", "Mixed: every rule (" + all.length + ")")];
      if (exc.length) opts.push(opt("exc", "Exceptions only (" + exc.length + ")" + tick(exc)));
      if (none.length) opts.push(opt("none", "No-rule words (" + none.length + ")" + tick(none)));
      opts.push(el("optgroup", { label: "One rule at a time" }, ruleIds.map((r) => opt("rule:" + r, RULES[r].title + " (" + groups[r].length + ")" + tick(groups[r])))));
      sel.replaceChildren(...opts);
      const t = focusTest(store.focus);
      const list = t ? all.filter(t) : [];
      sel.value = list.length ? store.focus : "mixed";
      if (!list.length) { status.hidden = true; return; }
      const share = knownShare(list), known = Math.round(share * list.length);
      const bits = [el("span", null, known + " / " + list.length + " known")];
      if (share >= FOCUS_READY) {
        const b = el("button", { type: "button", class: "linkish" }, "Mix it back in →");
        b.onclick = () => setFocus("mixed");
        bits.push(" · ", el("strong", { class: "ready", text: "✓ Ready to mix" }), " ", b);
      } else bits.push(" · ready to mix at " + Math.round(FOCUS_READY * 100) + "%");
      status.replaceChildren(...bits);
      status.hidden = false;
    }
    return { node, update };
  }
  const parseParts = (p) => !p ? [] : p.split("|").map((seg) => {
    const [text, rawType = "stem", meaning = ""] = seg.split(":");
    const key = rawType.endsWith("!");
    return { text, type: key ? rawType.slice(0, -1) : rawType, meaning, key };
  });
  const TYPE_LABEL = { stem: "stem", suffix: "ending", prefix: "prefix", mod: "first word", head: "last word", link: "glue" };

  // "ending → die": weave the label part, keep the article
  function weaveLabel(label) { const [a, b] = String(label).split(" → "); return b ? [wv(a), " → " + b] : [wv(a)]; }

  // "Bausteine" (building blocks): the word stays whole and readable; each part
  // gets a bar and a label underneath. The deciding part is in the article colour.
  function partsRow(parts, colorKey, keyLabel) {
    const segs = el("div", { class: "segs" });
    const gloss = [];
    parts.forEach((p, i) => {
      const cls = "seg" + (p.key ? " key" : "") + (p.type === "link" ? " link" : "");
      const label = p.label || (p.key && keyLabel ? TYPE_LABEL[p.type] + " → " + keyLabel : TYPE_LABEL[p.type] || p.type);
      let text = p.display || p.text;
      text = text.replace(/^-(?=.)/, "").replace(/-$/, "");   // no "-ung" / "Ge-": the word reads as one
      if (i === 0 && ARTICLES.includes(colorKey)) text = cap(text);   // nouns only; verbs stay lowercase
      const seg = el("div", { class: cls, "data-a": colorKey },
        el("span", { class: "seg-t", text }), el("span", { class: "seg-bar", "aria-hidden": "true" }), el("span", { class: "seg-k" }, ...weaveLabel(label)));
      if (p.meaning) gloss.push([text, p.meaning]);
      segs.append(seg);
    });
    // meanings on one line underneath, so short parts don't become tall narrow columns
    const box = el("div", { class: "bausteine" }, el("span", { class: "bausteine-cap" }, wv("Bausteine · word parts")), segs);
    if (gloss.length) box.append(el("p", { class: "seg-gloss" }, gloss.flatMap(([t, m], i) => [i ? " · " : "", el("strong", { text: t }), " = " + m])));
    return box;
  }

  const firstSentence = (t) => (t.match(/^.*?[.!?](?=\s|$)/) || [t])[0];
  // The compact "why" box shown under every answer.
  function whyBox(partsNode, rule, line, note) {
    const box = el("div", { class: "panel why" });
    if (partsNode) box.append(partsNode);
    const head = el("p", { class: "why-rule" }, el("strong", { text: rule.title }));
    if (rule.sure) head.append(el("span", { class: "pill" }, wv(rule.sure)));
    box.append(head);
    if (line) box.append(el("p", { class: "why-line" }, line));
    if (note) box.append(el("p", { class: "note" }, el("strong", null, wv("Watch out"), ": "), note));
    return box;
  }

  function articleParts(w) {
    const parts = parseParts(w.p);
    if (!parts.length) return partsRow([{ text: w.w, type: "stem", label: "one piece", meaning: "no clue in the word" }], w.a);
    return partsRow(parts, w.a, w.a);
  }

  function articleWhy(w) {
    const rule = RULES[w.r] || RULES.none;
    let line;
    const h = w.r === "compound" ? parseParts(w.p).find((p) => p.type === "head") : null;
    if (h) line = ["Last word: ", el("strong", null, art(w.a, w.a), " " + cap(h.text)), ", so ", el("strong", null, withArt(w)), "."];
    else if (w.r === "none") line = ["Learn it as one unit, out loud: ", el("strong", null, withArt(w)), "."];
    else line = firstSentence(rule.text);
    const more = [];
    if (w.r === "none") more.push(el("p", { class: "rule-text" }, "Tip: say it three times with the article and picture it in ", { der: "blue", die: "yellow", das: "orange" }[w.a], "."));
    else more.push(el("p", { class: "rule-text", text: rule.text }));
    const ex = words().filter((o) => o.r === w.r && o.w !== w.w && (RULES[w.r].a ? true : o.a === w.a)).slice(0, 5);
    if (ex.length && w.r !== "none") more.push(el("ul", { class: "examples" }, el("li", { class: "lbl" }, wv("Same rule"), ":"), ex.map((o) => el("li", null, withArt(o)))));
    return { why: whyBox(articleParts(w), rule, line, w.note), more };
  }

  const articles = Trainer({
    id: "articles", bucket: "stats", title: "Articles", unit: "words", topics: true, focus: true,
    keysHint: "Keys: 1 = der, 2 = die, 3 = das, S = listen, Enter = next.",
    items: topicWords,
    key: (w) => w.w,
    ruleId: (w) => w.r,
    ruleTitle: (r) => RULES[r].title,
    ruleColor: (r) => RULES[r].a ? "var(--" + RULES[r].a + ")" : "var(--none)",
    choices: () => ARTICLES.map((a) => ({ v: a, label: a, a })),
    correct: (w) => w.a,
    card: (w, done) => [
      el("span", { class: "prompt-label" }, wv("Which article?")),
      el("div", { class: "noun" + lenClass(w.w) }, el("span", { class: "blank" + (done ? " filled c-" + w.a : ""), text: done ? w.a : "der" }), el("span", { text: w.w })),
      el("span", { class: "en en-fade", text: w.en })],
    sayBefore: (w) => w.w,
    sayAfter: (w) => w.a + " " + w.w,
    answerNode: (w) => el("span", null, el("strong", null, withArt(w)), " (" + w.en + ")"),
    choiceText: (v) => v,
    explain: (w) => articleWhy(w),
    itemLabel: (w) => withArt(w)
  });

  // =====================================================================
  //  Plurals
  // =====================================================================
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

  // ---- answer options: the real plural plus typical learner mistakes ----
  // Other forms that are ALSO correct (or real words) must never appear as "wrong".
  const PL_ALSO_RIGHT = { Pizza: ["Pizzen"], Park: ["Parke"], Bank: ["Bänke"] };
  // Real German words (or other forms) that would only confuse as a "wrong" option.
  const PL_AVOID = new Set(["Ein", "Eis", "Busen", "Better", "Parker", "Küchen", "Hause", "Hausen", "Schranke", "Schranken", "Banker",
    "Kocher", "Köcher", "Zähler", "Fischer", "Stifter", "Hefter", "Städter", "Glaser", "Baden", "Bader", "Buche", "Buchen", "Weinen",
    "Montags", "Dienstags", "Mittwochs", "Donnerstags", "Freitags", "Samstags", "Sonntags", "Tags", "Abends", "Morgens", "Nachts",
    "Vormittags", "Nachmittags", "Spieler", "Kochen", "Landen"]);
  const PL_STRESSED_END = new Set(["Hotel"]);   // -el here is stressed, so it isn't an "Apfel" word
  const TO_UMLAUT = { a: "ä", o: "ö", u: "ü", A: "Ä", O: "Ö", U: "Ü" };
  // Umlaut the stem vowel (au → äu). Only one-syllable stems, which is where German umlauts plurals.
  function umlautOf(sg) {
    if (PL_STRESSED_END.has(sg)) return null;
    const stem = sg.replace(/(e|el|er|en)$/, "");
    const groups = stem.match(/[aeiouäöüy]+/gi) || [];
    // one syllable, and its vowel a plain a / o / u / au (not "ea" in Theater or "io" in Kiosk)
    if (groups.length !== 1 || !/^(a|o|u|au)$/i.test(groups[0])) return null;
    for (let i = stem.length - 1; i >= 0; i--) {
      const c = stem[i];
      if (!TO_UMLAUT[c]) continue;
      if ((c === "u" || c === "U") && /[eEäÄ]/.test(stem[i - 1] || "")) return null;   // eu, äu
      if (c === "u" && /[aA]/.test(stem[i - 1] || "")) return sg.slice(0, i - 1) + (stem[i - 1] === "A" ? "Äu" : "äu") + sg.slice(i + 1);
      return sg.slice(0, i) + TO_UMLAUT[c] + sg.slice(i + 1);
    }
    return null;
  }
  function pluralWrongForms(sg) {
    const u = umlautOf(sg);
    const plusS = /[sßzx]$/.test(sg) ? null : sg + "s";
    if (/[aiouyé]$/i.test(sg)) return [sg, sg + "n", sg + "en", sg + "s"];                        // Auto, Oma, Handy
    if (/in$/.test(sg)) return [sg + "en", sg + "e", sg + "s", sg];                               // Lehrerin
    if (/um$/.test(sg)) return [sg + "s", sg + "e", sg, sg + "en"];                               // Museum
    if (/e$/.test(sg)) return [sg, sg + "n", sg + "s", u];                                         // Lampe
    if (/[^aeiouäöü](el|er|en)$/.test(sg) && !PL_STRESSED_END.has(sg))
      return [sg, plusS, sg + "e", /en$/.test(sg) ? null : sg + "n", u];                           // Lehrer, Apfel, Kuchen
    return [sg + "e", sg + "en", plusS, sg + "er", sg, u && u + "e", u && u + "er"];              // Tisch, Stuhl, Buch, Hotel
  }
  // The umlaut trap: the right plural without its umlaut (Stühle → Stuhle),
  // or an umlaut it doesn't have (Hunde → Hünde). Only for words where German could umlaut.
  function toggleUmlautPlural(w) {
    if (/[aiouyé]$/i.test(w.w) || /e$/.test(w.w)) return null;
    const { stem, um, ending, replaced } = pluralParts(w.w, w.pl);
    if (replaced) return null;
    if (um >= 0) return stem.slice(0, um) + UML[stem[um]] + stem.slice(um + 1) + ending;
    if (w.a === "die") return null;   // feminine -el/-er plurals never add an umlaut (Ampeln, Gabeln)
    const u = umlautOf(w.w);
    return u && w.pl.startsWith(w.w) ? u + w.pl.slice(w.w.length) : null;
  }
  // Believable mistakes only, most likely first: the umlaut trap, "no change", then a typical wrong ending.
  function pluralBelievable(w) {
    const sg = w.w, forms = [toggleUmlautPlural(w), sg];
    if (/y$/i.test(sg)) forms.push(sg.slice(0, -1) + "ies");                             // Hobby → Hobbies (English spelling)
    else if (/a$/i.test(sg)) forms.push(sg.slice(0, -1) + "en", sg + "s");               // Cola → Colen, Firma → Firmas
    else if (/[iouyé]$/i.test(sg)) forms.push(sg + "en");                                // Auto → Autoen
    else if (/in$/.test(sg)) forms.push(sg + "en");                                     // Lehrerin → Lehrerinen
    else if (/um$/.test(sg)) forms.push(sg + "s");                                      // Museum → Museums
    else if (/e$/.test(sg)) forms.push(sg + "s");                                       // Lampe → Lampes
    forms.push(...pluralWrongForms(sg).filter((f) => f && f.startsWith(sg)));          // fallbacks: Tischs, Tischer
    return forms;
  }
  // 3 options: the real plural + the 2 most believable mistakes, shuffled.
  function pluralOptions(w) {
    // never offer another real plural form: the "-n" form after "mit den" (Tischen, Lehrern) is one
    const avoid = new Set([w.pl, w.pl + "n", ...(PL_ALSO_RIGHT[w.w] || [])]);
    const wrong = [...new Set(pluralBelievable(w))].filter((f) => f && !avoid.has(f) && !PL_AVOID.has(f));
    return shuffle([w.pl, ...wrong.slice(0, 2)]).map((f) => ({ v: f, label: f }));
  }

  // Typed answers: case doesn't matter; ae/oe/ue/ss count as ä/ö/ü/ß; "die" may be typed too.
  const normDe = (x) => x.trim().toLowerCase().replace(/^die\s+/, "")
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
  // "almost" only for a slip inside the stem (one wrong or two swapped letters). A wrong ending
  // or a missing umlaut is the grammar being learned, so those always count as wrong.
  function checkTyped(target, stem, typed) {
    const a = normDe(typed), b = normDe(target);
    if (a === b) return "right";
    const n = normDe(stem).length;
    if (a.length !== b.length) return "wrong";
    const diff = [...b].map((c, i) => (c !== a[i] ? i : -1)).filter((i) => i >= 0);
    if (diff.length === 1 && diff[0] < n - 1) return "almost";
    if (diff.length === 2 && diff[1] === diff[0] + 1 && a[diff[0]] === b[diff[1]] && a[diff[1]] === b[diff[0]] && diff[1] < n - 1) return "almost";
    return "wrong";
  }

  // How the plural is made, in words: "umlaut + -e", "-um → -en", "no change"
  function pluralPattern(w) {
    const { um, ending, replaced } = pluralParts(w.w, w.pl);
    if (w.w === w.pl) return "no change";
    if (replaced) return "-" + replaced + " → -" + ending;
    if (!ending) return "umlaut only";
    return (um >= 0 ? "umlaut + " : "") + "-" + ending;
  }

  let plCache = { key: null, items: [] };
  function pluralItems(all) {
    const key = store.level + "|" + (all ? "all" : store.topic);
    if (plCache.key !== key) {
      plCache = { key, items: (all ? words() : topicWords()).filter((w) => PLURALS[w.w]).map((w) => {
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

  function pluralPartsNode(w) {
    const { stem, um, ending, replaced } = pluralParts(w.w, w.pl);
    const parts = [];
    if (um >= 0) parts.push({ display: stem, type: "stem", label: "stem + umlaut", meaning: UML[stem[um]] + " → " + stem[um], key: true });
    else parts.push({ display: stem, type: "stem", label: "stem" });
    if (ending) parts.push({ display: "-" + ending, type: "suffix", label: "plural ending", meaning: replaced ? "replaces -" + replaced : (ending === "se" ? "s doubles, then -e" : ""), key: true });
    else if (um < 0) parts.push({ display: "–", type: "suffix", label: "no ending", meaning: "nothing added", key: true });
    return partsRow(parts, "acc");
  }

  function pluralWhy(w) {
    const rule = PLURAL_RULES[w.pr];
    const more = [
      el("div", { class: "sg-pl" }, el("span", null, withArt(w)), el("span", { class: "arrow", "aria-hidden": "true", text: "→" }), el("span", null, art("die", "die"), " ", pluralWordNode(w))),
      el("p", { class: "rule-text", text: rule.text })];
    if (w.r === "compound") {
      const h = parseParts(w.p).find((p) => p.type === "head");
      if (h) more.push(el("p", { class: "rule-text" }, "Compound word: the plural follows the last word, ", el("strong", { text: cap(h.text) }), "."));
    }
    more.push(el("p", { class: "solo", text: "In the plural the article is always die, whatever the singular was." }));
    const ex = pluralItems(true).filter((o) => o.pr === w.pr && o.w !== w.w && o.r !== "compound").slice(0, 4);
    if (ex.length) more.push(el("ul", { class: "examples" }, el("li", { class: "lbl" }, wv("Same rule"), ":"),
      ex.map((o) => el("li", null, art(o.a, o.a), " " + o.w + " → ", art("die", "die"), " " + o.pl))));
    return { why: whyBox(pluralPartsNode(w), rule, firstSentence(rule.text), w.pnote), more };
  }

  const plurals = Trainer({
    id: "plurals", bucket: "pstats", title: "Plurals", unit: "words", topics: true,
    keysHint: "Keys: 1–3 pick the plural (or type it and press Enter), S = listen, Enter = next.",
    // New words, and words you just got wrong: choose from 3. Once you've got one right: type it.
    inputMode: (w, st) => (st.s >= 1 ? "type" : "choose"),
    typePrefix: () => "die",
    check: (w, typed) => checkTyped(w.pl, pluralParts(w.w, w.pl).stem, typed),
    items: pluralItems,
    key: (w) => w.w,
    ruleId: (w) => w.pr,
    ruleTitle: (r) => PLURAL_RULES[r].title,
    ruleColor: () => "var(--accent)",
    choices: pluralOptions,
    cols: () => 2,
    correct: (w) => w.pl,
    card: (w, done, how) => [
      el("span", { class: "prompt-label" }, wv(how === "type" && !done ? "Type the plural" : "Which plural?")),
      el("div", { class: "given" }, withArt(w), el("span", { class: "en-inline en-fade", text: " · " + w.en })),
      how === "type" && !done ? null :   // when typing, the answer box below is the gap
        el("div", { class: "noun" + lenClass(w.pl) }, art("die", "die"), " ", done ? pluralWordNode(w) : el("span", { class: "blank", "aria-label": "gap", text: "Plural" }))],
    sayBefore: (w) => w.a + " " + w.w,
    sayAfter: (w) => "die " + w.pl,
    answerNode: (w) => el("span", null, el("strong", null, art("die", "die"), " " + w.pl), " (" + pluralPattern(w) + ")"),
    choiceText: (v) => v,
    explain: (w) => pluralWhy(w),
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

  function verbPartsNode(it) {
    const slot = PERSONS[it.p].slot;
    return partsRow(formParts(it.v, slot).map((p) => Object.assign({}, p, {
      display: p.type === "suffix" ? "-" + p.text : p.text,
      label: p.label || (p.type === "stem" ? "stem" : p.type === "suffix" ? "ending" : p.type),
      meaning: p.meaning || (p.type === "stem" && it.v.type !== "sein" ? it.v.inf + " minus -en" : "")
    })), "acc");
  }

  function verbWhy(it) {
    const slot = PERSONS[it.p].slot, rule = VERB_RULES[verbRule(it)];
    const table = el("table", { class: "vtable" }, el("caption", { text: it.v.inf + " (" + it.v.en + ")" }));
    for (const s of SLOTS) table.append(el("tr", s === slot ? { class: "cur" } : null, el("th", { text: SLOT_LABEL[s] }), el("td", null, formNode(it.v, s))));
    const more = [el("div", { class: "table-wrap" }, table), el("p", { class: "rule-text", text: rule.text })];
    return { why: whyBox(verbPartsNode(it), rule, firstSentence(rule.text), personTip(it)), more };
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
        el("span", { class: "prompt-label" }, wv("Which form?")),
        el("div", { class: "noun" }, per.p + " ", done ? formNode(it.v, slot) : el("span", { class: "blank", text: "spielst" })),
        // the pronoun's meaning always stays (sie = she / they); only the verb's English fades
        el("span", { class: "en" }, el("strong", { text: per.p }), " = " + per.en, el("span", { class: "en-fade" }, " · ", el("strong", { text: it.v.inf }), " = " + it.v.en))];
    },
    sayBefore: (it) => it.v.inf,
    sayAfter: (it) => PERSONS[it.p].p + " " + formOf(it.v, PERSONS[it.p].slot),
    answerNode: (it) => el("strong", { text: PERSONS[it.p].p + " " + formOf(it.v, PERSONS[it.p].slot) }),
    choiceText: (v) => v,
    explain: (it) => verbWhy(it),
    moreLabel: "More: the whole verb table",
    itemLabel: (it) => el("span", { text: PERSONS[it.p].p + " " + formOf(it.v, PERSONS[it.p].slot) + " (" + PERSONS[it.p].en + ")" })
  });

  // =====================================================================
  //  Sätze: articles inside sentences
  // =====================================================================
  const SATZ_TEMPLATES = window.SATZ_TEMPLATES || [], SATZ_GROUPS = window.SATZ_GROUPS || {}, SATZ_RULES = window.SATZ_RULES || {};
  const FORMS = {
    def:   { nom: { der: "der", die: "die", das: "das" }, akk: { der: "den", die: "die", das: "das" } },
    indef: { nom: { der: "ein", die: "eine", das: "ein" }, akk: { der: "einen", die: "eine", das: "ein" } }
  };
  const SATZ_CHOICES = { def: ["der", "die", "das", "den"], indef: ["ein", "eine", "einen"] };
  const CASE_NAME = { nom: "nominative", akk: "accusative" };
  const TRIGGER = { wo: "Wo ist …?", neu: "… ist neu", gut: "… ist gut", dasist: "Das ist …", esgibt: "es gibt", habe: "haben", moechte: "möchten", kaufe: "kaufen", suche: "suchen", sehe: "sehen" };
  const shortEn = (en) => en.split(",")[0].replace(/\s*\(.*?\)\s*/g, " ").trim();
  // "a"/"an" go by sound: a university, a euro, an hour
  const aAn = (word) => (/^(uni|use|eu|one)/i.test(word) ? "a" : /^(hour|honest)/i.test(word) ? "an" : /^[aeiou]/i.test(word) ? "an" : "a");

  let stCache = { key: null, items: [] };
  function satzItems() {
    const key = store.level + "|" + store.topic;
    if (stCache.key !== key) {
      const byWord = Object.fromEntries(topicWords().map((w) => [w.w, w]));
      const items = [];
      for (const t of SATZ_TEMPLATES) {
        const seen = new Set();
        for (const g of t.groups) for (const name of SATZ_GROUPS[g] || []) {
          const w = byWord[name];
          if (!w || seen.has(name)) continue;
          seen.add(name); items.push({ t, w });
        }
      }
      stCache = { key, items };
    }
    return stCache.items;
  }
  const satzAnswer = (it) => FORMS[it.t.kind][it.t.case][it.w.a];
  const satzRule = (it) => (it.t.case === "nom" ? "nom_" + it.t.kind : it.w.a === "der" ? "akk_m" : "akk_fn");
  // n-nouns add -(e)n in the accusative too: den Studenten, den Jungen, den Herrn, den Kollegen.
  const N_NOUN_AKK = { Junge: "Jungen", Student: "Studenten", Herr: "Herrn", Kollege: "Kollegen", Name: "Namen", Buchstabe: "Buchstaben" };
  const satzNoun = (it) => (it.t.case === "akk" && N_NOUN_AKK[it.w.w]) || it.w.w;
  const satzParts = (it) => { const [before, after] = it.t.de.split("___"); return { before, after: after.replace("{N}", satzNoun(it)) }; };
  const satzWord = (it) => (it.t.de.startsWith("___") ? cap(satzAnswer(it)) : satzAnswer(it));
  function satzSay(it, filled) { const { before, after } = satzParts(it); return (before + (filled ? satzWord(it) : "…") + after).trim(); }
  function satzEn(it) { const n = shortEn(it.w.en); return it.t.en.replace("{a}", aAn(n)).replace("{N}", n); }
  function satzSentence(it, done) {
    const { before, after } = satzParts(it);
    const gap = done ? el("span", { class: "satz-gap c-" + it.w.a, text: satzWord(it) }) : el("span", { class: "blank satz-blank", "aria-label": "gap", text: "einen" });
    // keep the gap and the noun on the same line
    const m = after.match(/^(\s*\S+)([\s\S]*)$/) || [after, after, ""];
    return el("p", { class: "satz" }, before, el("span", { class: "satz-unit" }, gap, m[1]), m[2]);
  }
  function satzTable(it) {
    const cur = it ? { row: it.t.case, col: it.w.a } : null;
    const t = el("table", { class: "vtable ctable" }, el("tr", null, el("th"), ["der", "die", "das"].map((a) => el("th", { class: "c-" + a, text: a + " words" }))));
    for (const c of ["nom", "akk"]) {
      t.append(el("tr", null, el("th", { text: CASE_NAME[c] }), ["der", "die", "das"].map((a) => {
        const changed = c === "akk" && a === "der";
        const cell = el("td", cur && cur.row === c && cur.col === a ? { class: "cur" } : null);
        cell.append(changed ? el("span", { class: "hl", text: FORMS.def[c][a] }) : FORMS.def[c][a], " / ", changed ? el("span", { class: "hl", text: FORMS.indef[c][a] }) : FORMS.indef[c][a]);
        return cell;
      })));
    }
    return el("div", { class: "table-wrap" }, t);
  }
  function satzWhy(it) {
    const rule = SATZ_RULES[satzRule(it)], ans = satzAnswer(it), w = it.w;
    // Compact two-line formula: what decides the case, then gender → answer.
    const formula = el("div", { class: "formula" },
      el("p", null, el("strong", { text: TRIGGER[it.t.id] }), el("span", { class: "arrow", text: " → " }), wv(CASE_NAME[it.t.case])),
      el("p", null, el("strong", null, art(w.a, w.a), " " + w.w), el("span", { class: "arrow", text: " → " }),
        el("strong", { class: "f-ans c-" + w.a, text: ans })));
    const note = satzNoun(it) !== w.w ? w.w + " is an n-noun: in the accusative the noun changes too, " + (it.t.kind === "def" ? "den " : "einen ") + satzNoun(it) + "."
      : it.t.case === "akk" && w.a !== "der" ? w.a + " words don't change in the accusative." : "";
    return { why: whyBox(formula, rule, it.t.why, note), more: [satzTable(it), el("p", { class: "rule-text", text: rule.text })] };
  }

  const saetze = Trainer({
    id: "saetze", bucket: "sstats", title: "Sätze", unit: "sentences", topics: true,
    // Prefer nouns whose article you already know: der Tisch comes back as den Tisch.
    weightBoost: (it) => { const a = store.stats[it.w.w]; if (!a) return 1; if (a.s >= 1) return 2.5; return a.x > a.c ? 0.6 : 1; },
    keysHint: "Keys: 1–4 pick the article, S = listen, Enter = next.",
    items: satzItems,
    key: (it) => it.t.id + "|" + it.w.w,
    ruleId: satzRule,
    ruleTitle: (r) => SATZ_RULES[r].title,
    ruleColor: (r) => (r === "akk_m" ? "var(--der)" : "var(--accent)"),
    choices: (it) => SATZ_CHOICES[it.t.kind].map((v) => ({ v, label: v })),
    correct: satzAnswer,
    card: (it, done) => [
      el("span", { class: "prompt-label" }, wv("Which article?")),
      satzSentence(it, done),
      el("span", { class: "en en-fade", text: satzEn(it) })],
    sayBefore: (it) => satzSay(it, false),
    sayAfter: (it) => satzSay(it, true),
    answerNode: (it) => el("strong", { text: satzSay(it, true) }),
    choiceText: (v) => v,
    explain: satzWhy,
    moreLabel: "More: the article table",
    itemLabel: (it) => el("span", { text: satzSay(it, true) })
  });


  // =====================================================================
  //  Nomen: the whole noun on one card — ① article, ② plural (der Tisch, die Tische)
  // =====================================================================
  const scoreOf = (bucketName, w) => store[bucketName][w.w] || { c: 0, x: 0, s: 0 };
  // Each part also counts in the Articles / Plurals scores, so Stats and Weakest stay meaningful.
  function bumpScore(bucketName, w, ok) {
    const st = Object.assign({ c: 0, x: 0, s: 0 }, store[bucketName][w.w]);
    if (ok) { st.c++; st.s++; } else { st.x++; st.s = 0; }
    store[bucketName][w.w] = st; save();
  }
  const nomen = Trainer({
    id: "nomen", bucket: "nstats", title: "Nomen", unit: "nouns", topics: true, focus: true,
    keysHint: "Keys: 1–3 pick (or type the plural and press Enter), S = listen, Enter = next.",
    items: pluralItems,
    key: (w) => w.w,
    ruleId: (w) => w.r,
    ruleTitle: (r) => RULES[r].title,
    ruleColor: (r) => (RULES[r].a ? "var(--" + RULES[r].a + ")" : "var(--none)"),
    steps: [
      { choices: () => ARTICLES.map((a) => ({ v: a, label: a, a })), correct: (w) => w.a },
      { choices: pluralOptions, cols: () => 2, correct: (w) => w.pl,
        // plural: options while it's new; typed once you've got that plural right
        inputMode: (w) => (scoreOf("pstats", w).s >= 1 ? "type" : "choose"),
        typePrefix: () => "die",
        check: (w, typed) => checkTyped(w.pl, pluralParts(w.w, w.pl).stem, typed) }
    ],
    onStep: (w, i, ok) => bumpScore(i === 0 ? "stats" : "pstats", w, ok),
    stepLabels: ["Article", "Plural"],
    card: (w, done, how, stepNow, res) => {
      const prompt = stepNow === 0 && !done ? "Which article?" : done ? "Nomen" : how === "type" ? "Type the plural" : "And the plural?";
      const known = done || stepNow > 0;
      const mark = known && res.length ? el("span", { class: "step-mark " + (res[0] ? "ok" : "no"), "aria-label": res[0] ? "article right" : "article wrong", text: res[0] ? "✓" : "✗" }) : null;
      const nodes = [
        el("span", { class: "prompt-label" }, wv(prompt)),
        el("div", { class: "noun" + lenClass(w.w) },
          known ? el("span", { class: "c-" + w.a, text: w.a }) : el("span", { class: "blank", text: "der" }), el("span", { text: w.w }), mark),
        el("span", { class: "en en-fade", text: w.en })];
      if (done) nodes.push(el("div", { class: "noun noun-pl" + lenClass(w.pl) }, art("die", "die"), " ", pluralWordNode(w)));
      else if (stepNow === 1 && how !== "type") nodes.push(el("div", { class: "noun noun-pl" }, art("die", "die"), " ", el("span", { class: "blank", "aria-label": "gap", text: "Plural" })));
      return nodes;
    },
    sayBefore: (w) => w.w,
    sayStep: (w) => w.a + " " + w.w,
    sayAfter: (w) => w.a + " " + w.w + ", die " + w.pl,
    answerNode: (w) => el("strong", null, withArt(w), ", ", art("die", "die"), " " + w.pl),
    choiceText: (v) => v,
    // Explain whatever went wrong; when both were right, a one-line reminder of both rules.
    explain: (w, v, ok, res) => {
      const a = articleWhy(w), p = pluralWhy(w);
      const boxes = [];
      if (!res[0]) boxes.push(a.why);
      if (!res[1]) boxes.push(p.why);
      if (ok) boxes.push(el("p", { class: "why-line nomen-sum" }, el("strong", null, withArt(w)), " · " + shortTitleOf(RULES[w.r] || RULES.none) + "   ",
        el("strong", null, art("die", "die"), " " + w.pl), " · " + pluralPattern(w)));
      return { why: el("div", { class: "why-stack" }, boxes), more: [...a.more, ...p.more] };
    },
    itemLabel: (w) => el("span", null, withArt(w), ", die " + w.pl)
  });
  function shortTitleOf(rule) { return rule.title.replace(/\s*→\s*(often\s+)?(der|die|das)$/, ""); }

  const trainers = [nomen, articles, plurals, verbs, saetze];

  // =====================================================================
  //  Touch typing (Tippen): type German nouns with their articles
  // =====================================================================
  // Keyboard layouts. Each row lists the keys left to right; FINGERS gives the finger per key.
  const LAYOUTS = {
    qwerty: { name: "QWERTY (UK / US)", rows: ["1234567890-=", "qwertyuiop[]", "asdfghjkl;'", "zxcvbnm,./"],
      shifted: ["!@#$%^&*()_+", "QWERTYUIOP{}", 'ASDFGHJKL:"', "ZXCVBNM<>?"] },
    qwertz: { name: "QWERTZ (German)", rows: ["1234567890ß", "qwertzuiopü", "asdfghjklöä", "<yxcvbnm,.-"],
      shifted: ['!"§$%&/()=?', "QWERTZUIOPÜ", "ASDFGHJKLÖÄ", ">YXCVBNM;:_"] }
  };
  // finger per key position: 0-3 = left pinky..index, 4-7 = right index..pinky
  const FINGERS = {
    qwerty: [[0, 1, 2, 3, 3, 4, 4, 5, 6, 7, 7, 7], [0, 1, 2, 3, 3, 4, 4, 5, 6, 7, 7, 7], [0, 1, 2, 3, 3, 4, 4, 5, 6, 7, 7], [0, 1, 2, 3, 3, 4, 4, 5, 6, 7]],
    qwertz: [[0, 1, 2, 3, 3, 4, 4, 5, 6, 7, 7], [0, 1, 2, 3, 3, 4, 4, 5, 6, 7, 7], [0, 1, 2, 3, 3, 4, 4, 5, 6, 7, 7], [0, 0, 1, 2, 3, 3, 4, 4, 5, 6, 7]]
  };
  const FINGER_NAME = ["left pinky", "left ring", "left middle", "left index", "right index", "right middle", "right ring", "right pinky"];
  const typing = Object.assign({ layout: null, best: 0, miss: {} }, store.typing);
  store.typing = typing;
  const UMLAUT_RE = /[äöüÄÖÜß]/;
  const layoutId = () => typing.layout || "qwerty";
  // Guess the layout: the browser can say what the Y key types (Chrome, Edge); else go by language.
  if (!typing.layout) {
    typing.layout = /^de/i.test(navigator.language || "") ? "qwertz" : "qwerty";
    try {
      if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => {
        const y = m.get("KeyY");
        if (y) { typing.layout = y.toLowerCase() === "z" ? "qwertz" : "qwerty"; save(); if (view === "tippen") renderTippen(); }
      }).catch(() => {});
    } catch (e) { /* not supported */ }
  }
  // Where a character is on the keyboard: row, column, finger, and whether Shift is needed.
  function keyFor(ch) {
    if (ch === " ") return { space: true, finger: 4, shift: false };
    const L = LAYOUTS[layoutId()], F = FINGERS[layoutId()];
    for (let r = 0; r < L.rows.length; r++) {
      let c = L.rows[r].indexOf(ch);
      if (c >= 0) return { r, c, finger: F[r][c], shift: false };
      c = L.shifted[r].indexOf(ch);
      if (c >= 0) return { r, c, finger: F[r][c], shift: true };
    }
    return null;
  }

  let tLine = null;   // { text, words: [{a, w, en, start, end}], pos, errs, hadErr: Set, start, typed }
  let tSession = { lines: 0, chars: 0, errors: 0, best: 0 }, tFlash = false;
  function newLine() {
    const pool = topicWords().filter((w) => layoutId() === "qwertz" || !UMLAUT_RE.test(w.w));
    const picks = shuffle(pool.slice()).slice(0, 5);
    let text = "", wordsOut = [];
    picks.forEach((w, i) => {
      if (i) text += ", ";
      const start = text.length; text += w.a + " " + w.w;
      wordsOut.push({ a: w.a, w: w.w, en: w.en, start, end: text.length });
    });
    tLine = { text, words: wordsOut, pos: 0, errs: 0, hadErr: new Set(), start: 0 };
  }
  const wpmOf = (chars, ms) => (ms > 0 ? Math.round((chars / 5) / (ms / 60000)) : 0);

  function renderTippen() {
    const v = $("#tippen-view");
    const touchOnly = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    if (!tLine) newLine();
    const L = LAYOUTS[layoutId()];
    const layoutSel = el("select", { id: "tippen-layout", class: "topic-select tippen-layout" },
      Object.entries(LAYOUTS).map(([id, l]) => el("option", { value: id, text: l.name })));
    layoutSel.value = layoutId();
    layoutSel.onchange = () => { typing.layout = layoutSel.value; save(); newLine(); renderTippen(); };

    const chip = el("a", { href: "#themen", class: "topic-chip" }); fillTopicChip(chip);
    if (!tLine.words.length) {
      v.replaceChildren(chip, el("div", { class: "card empty" }, el("strong", { text: "No words to type here" }),
        "This topic has no words for this keyboard (words with ä, ö, ü or ß need the German layout). Pick another topic or switch to QWERTZ."));
      return;
    }
    // the line: typed / current / still to type
    const line = el("p", { class: "tline", "aria-hidden": "true" });
    [...tLine.text].forEach((ch, i) => {
      const cls = i < tLine.pos ? (tLine.hadErr.has(i) ? "t-fixed" : "t-done") : i === tLine.pos ? "t-cur" : "t-todo";
      const w = tLine.words.find((x) => i >= x.start && i < x.start + x.a.length);
      line.append(el("span", { class: cls + (w ? " c-" + w.a : ""), text: ch === " " ? " " : ch }));
    });
    const hints = el("p", { class: "thints" }, tLine.words.flatMap((w, i) => [i ? " · " : "", el("span", { text: w.en.split(",")[0] })]));
    // the keyboard
    const next = tLine.text[tLine.pos], nk = next != null ? keyFor(next) : null;
    const kb = el("div", { class: "kb", "aria-hidden": "true" });
    L.rows.forEach((row, r) => {
      const rowEl = el("div", { class: "kb-row kb-r" + r });
      if (r === 3) rowEl.append(el("span", { class: "key wide f" + 0 + (nk && nk.shift && nk.finger >= 4 ? " next" : ""), text: "⇧" }));
      [...row].forEach((ch, c) => {
        const f = FINGERS[layoutId()][r][c];
        const isNext = nk && !nk.space && nk.r === r && nk.c === c;
        rowEl.append(el("span", { class: "key f" + f + (isNext ? " next" : "") + (r === 2 && (c === 3 || c === 6) ? " home" : ""), text: ch === "ß" ? "ß" : ch.toUpperCase() }));
      });
      if (r === 3) rowEl.append(el("span", { class: "key wide f" + 7 + (nk && nk.shift && nk.finger < 4 ? " next" : ""), text: "⇧" }));
      kb.append(rowEl);
    });
    kb.append(el("div", { class: "kb-row" }, el("span", { class: "key space f4" + (nk && nk.space ? " next" : ""), text: "space" })));
    const fingerTip = nk ? (nk.space ? "space: thumb" : (nk.shift ? "Shift with your " + (nk.finger < 4 ? "right" : "left") + " pinky + " : "") + FINGER_NAME[nk.finger]) : "";

    const done = tSession.chars, acc = done + tSession.errors ? Math.round((done / (done + tSession.errors)) * 100) : 100;
    const live = tLine.start && tLine.pos >= 5 ? wpmOf(tLine.pos, Date.now() - tLine.start) : 0;   // wait for a few keys before showing speed
    const misses = Object.entries(typing.miss).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const area = el("div", { class: "tbox" + (tFlash ? " t-shake" : ""), tabindex: "0", role: "textbox", "aria-label": "Type the line: " + tLine.text, id: "tippen-box" },
      line, hints, el("p", { class: "tfinger", text: fingerTip ? "Next: " + (next === " " ? "space" : "“" + next + "”") + " · " + fingerTip : "" }));
    tFlash = false;
    v.replaceChildren(...[
      chip,
      el("div", { class: "tbar" },
        el("span", null, el("b", { text: live || "–" }), " wpm · ", el("b", { text: acc + "%" }), " accuracy · best ", el("b", { text: typing.best || "–" }), " wpm"),
        el("label", { class: "tippen-lbl", for: "tippen-layout" }, "Keyboard ", layoutSel)),
      touchOnly ? el("p", { class: "audio-help", text: "Touch typing needs a real keyboard. Open this page on a computer, or connect a keyboard to your tablet." }) : null,
      area, kb,
      el("p", { class: "hint" }, "Click the line and type. Rest your fingers on the home row (the keys with bumps: F and J). Look at the screen, not your hands." +
        (layoutId() === "qwerty" ? " Words with ä, ö, ü or ß are skipped on this keyboard." : "")),
      misses.length ? el("p", { class: "hint" }, "Keys you miss most: ", misses.flatMap(([k, n], i) => [i ? " · " : "", el("b", { text: k === " " ? "space" : k }), " ×" + n])) : null
    ].filter(Boolean));
    if (view === "tippen" && !touchOnly) area.focus({ preventScroll: true });
  }

  // Strict typing: only the right key moves you on; a wrong key flashes and counts as a miss.
  function tippenKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !tLine) return;
    if (e.key === "Tab" || e.key === "Shift" || e.key === "Dead" || e.key.length !== 1) return;
    e.preventDefault();
    const expected = tLine.text[tLine.pos];
    if (expected == null) return;
    if (!tLine.start) tLine.start = Date.now();
    if (e.key === expected) {
      tLine.pos++; tSession.chars++;
      const w = tLine.words.find((x) => x.end === tLine.pos);
      if (w && store.autoSpeak) Speech.say(w.a + " " + w.w);
      if (tLine.pos >= tLine.text.length) {
        const wpm = wpmOf(tLine.text.length, Date.now() - tLine.start);
        if (wpm > (typing.best || 0) && wpm <= 220) typing.best = wpm;   // ignore impossible speeds (pasted or stuck keys)
        tSession.lines++; save();
        newLine();
      }
    } else {
      tSession.errors++; tLine.hadErr.add(tLine.pos);
      typing.miss[expected] = (typing.miss[expected] || 0) + 1; save();
      tFlash = true;   // the next render shakes the box
    }
    renderTippen();
  }

  // =====================================================================
  //  Topic tree (Themen): picture tiles on a zigzag path
  // =====================================================================
  const ART = window.TOPIC_ART || {};
  const ALL_TOPIC = { id: "all", name: "All topics", en: "every noun at this level" };
  const topicById = (id) => TOPICS.find((t) => t.id === id) || ALL_TOPIC;
  function topicMastery(t) {
    const set = t.id === "all" ? null : new Set(t.words);
    const list = words().filter((w) => !set || set.has(w.w));
    return [list.filter((w) => (store.stats[w.w] || {}).s >= MASTERED).length, list.length];
  }
  function artNode(id, cls) { const a = el("span", { class: cls, "aria-hidden": "true" }); a.innerHTML = ART[id] || ""; return a; }
  function fillTopicChip(chip) {
    const t = topicById(store.topic);
    chip.replaceChildren(artNode(t.id, "chip-art"),
      el("span", { class: "chip-text" }, el("span", { class: "chip-lbl" }, wv("Topic")), el("strong", { text: t.name })),
      el("span", { class: "chip-go" }, wv("Change"), " ›"));
  }
  function renderThemen() {
    const nodes = [ALL_TOPIC].concat(TOPICS);
    const path = el("ol", { class: "tree" }, nodes.map((t, i) => {
      const [m, n] = topicMastery(t);
      const cur = store.topic === t.id;
      const b = el("button", { type: "button", class: "tree-node" + (cur ? " is-current" : ""), "aria-pressed": String(cur) },
        artNode(t.id, "tree-art"),
        el("span", { class: "tree-text" }, el("strong", { class: "tree-name", text: t.name }), el("span", { class: "tree-en", text: t.en }),
          el("span", { class: "tree-bar" }, el("span", { style: "width:" + (n ? Math.round((m / n) * 100) : 0) + "%" })),
          el("span", { class: "tree-count" }, m + " / " + n + " ", wv("mastered"))));
      b.onclick = () => { setTopic(t.id); location.hash = "nomen"; };
      return el("li", { class: "tree-step " + (i % 2 ? "right" : "left") }, b);
    }));
    $("#themen-view").replaceChildren(
      el("h2", { class: "sec-title themen-title" }, wv("Topics")),
      el("p", { class: "intro", text: "Pick a topic to practise. Kapitel 1–4 follow Netzwerk neu A1.1. The bar shows how many of its nouns you've mastered (article right 3 times in a row)." }),
      path);
  }

  // =====================================================================
  //  Rules page
  // =====================================================================
  function renderRules() {
    const v = $("#rules-view");
    const list = words(), pitems = pluralItems(true);
    // One rule as a compact row: name + how reliable + examples; tap to read the explanation.
    const ruleRow = (title, sure, examples, text) => el("details", { class: "rrow" },
      el("summary", null, el("span", { class: "rrow-t", text: title }),
        sure || examples ? el("span", { class: "rrow-ex" }, sure ? el("span", { class: "pill" }, wv(sure)) : null, sure && examples ? " " : "", examples || "") : null),
      el("p", { class: "rrow-text", text: text }));
    const joinEx = (ws, fmt) => ws.flatMap((w, i) => [i ? " · " : "", fmt(w)]);
    const shortTitle = (t) => t.replace(/\s*→\s*(often\s+)?(der|die|das)$/, "");   // "-ung → die" under the die column is just "-ung"

    // ---- der | die | das: article rules, then that gender's plural rules beneath ----
    const cols = el("div", { class: "rcols" });
    for (const a of ARTICLES) {
      const col = el("section", { class: "rcol" }, el("h3", { class: "rcol-head c-" + a, text: a }));
      const arts = el("div", { class: "rlist" });
      Object.keys(RULES).filter((id) => RULES[id].a === a)
        .map((id) => [id, list.filter((w) => w.r === id)]).filter(([, ws]) => ws.length)
        .sort((x, y) => y[1].length - x[1].length)
        .forEach(([id, ws]) => arts.append(ruleRow(shortTitle(RULES[id].title), RULES[id].sure,
          joinEx(ws.slice(0, 3), (w) => w.w), RULES[id].text)));
      const groups = {};
      for (const w of pitems) if (w.a === a) (groups[w.pr] = groups[w.pr] || []).push(w);
      const plur = el("div", { class: "rlist" });
      Object.entries(groups).sort((x, y) => y[1].length - x[1].length).forEach(([id, ws]) => {
        const r = PLURAL_RULES[id];
        const sample = ws.filter((w) => w.r !== "compound").concat(ws.filter((w) => w.r === "compound")).slice(0, 2);
        plur.append(ruleRow(r.short || r.title, r.sure, joinEx(sample, (w) => el("span", null, w.w + " → ", el("strong", { text: w.pl }))), r.text));
      });
      col.append(el("p", { class: "rsub", text: "Article" }), arts,
        el("p", { class: "rsub" }, "Plural ", el("span", { class: "rsub-note", text: "· the plural article is always die" })), plur);
      cols.append(col);
    }

    // ---- rules for every noun ----
    const compounds = list.filter((w) => w.r === "compound");
    const noRule = list.filter((w) => w.r === "none");
    const traps = list.filter((w) => w.note && (w.r === "none" || w.r === "male" || w.r === "time"));
    const general = el("div", { class: "rcards" },
      el("div", { class: "rcard" }, el("h4", { text: "Compound words: the last word decides" }), el("p", { text: RULES.compound.text }),
        el("p", { class: "rrow-ex" }, joinEx(compounds.slice(0, 5), (w) => withArt(w)))),
      el("div", { class: "rcard" }, el("h4", { text: "No rule: learn the article with the word" }),
        el("p", { text: noRule.length + " of the " + list.length + " nouns at " + store.level + " follow no rule (der Tisch, das Buch, die Stadt). Say them out loud with the article and picture them in their colour." })));
    const trapBox = el("details", { class: "rcard traps" }, el("summary", null, el("h4", { text: "Traps at " + store.level + " (" + traps.length + ")" })),
      el("ul", { class: "trap-list" }, traps.map((w) => el("li", null, el("b", null, withArt(w)), ": " + w.note))));

    // ---- verbs ----
    const sample = [["spielen", "reg"], ["arbeiten", "td"], ["heißen", "s"], ["haben", "haben"], ["sein", "sein"]].map(([inf, type]) => ({ inf, type }));
    const vt = el("table", { class: "vtable wide-table" }, el("tr", null, el("th"), sample.map((x) => el("th", { text: x.inf }))));
    for (const sl of SLOTS) vt.append(el("tr", null, el("th", { text: SLOT_LABEL[sl] }), sample.map((x) => el("td", null, formNode(x, sl)))));
    const vlist = el("div", { class: "rlist rcard" }, ["td", "s", "end_ihr", "end_sie", "haben", "sein"].map((id) => ruleRow(VERB_RULES[id].title, "", null, VERB_RULES[id].text)));

    // ---- Sätze ----
    const slist = el("div", { class: "rlist rcard" }, Object.values(SATZ_RULES).map((r) => ruleRow(r.title, "", null, r.text)));

    // ---- jump links ----
    const sec = (id, title) => el("h2", { class: "sec-title", id: "rules-" + id }, title);
    const jump = el("div", { class: "rjump" }, [["nouns", "der · die · das + plurals"], ["verbs", "Verbs"], ["saetze", "Sätze"]].map(([id, label]) => {
      const b = el("button", { type: "button", text: label });
      b.onclick = () => document.getElementById("rules-" + id).scrollIntoView({ block: "start" });
      return b;
    }));

    v.replaceChildren(
      jump,
      sec("nouns", "der · die · das"),
      el("p", { class: "intro", text: "Each column shows the article rules, then the plural rules for that gender. Tap a rule to see why. Endings and the last word of a compound are your best clues." }),
      cols, general, trapBox,
      sec("verbs", "Verbs (present tense)"),
      el("p", { class: "intro", text: "Take the infinitive, remove -en to get the stem, then add the ending for the person. Highlighted letters are what changes." }),
      el("div", { class: "table-wrap" }, vt), vlist,
      sec("saetze", "Sätze: articles in sentences"),
      el("p", { class: "intro", text: "The subject uses the normal article (nominative). After es gibt, and for the object of haben, möchten, kaufen, suchen and sehen, use the accusative: only der words change." }),
      satzTable(null), slist);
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
      yes.onclick = () => { store.stats = {}; store.pstats = {}; store.vstats = {}; store.sstats = {}; store.nstats = {}; store.totalRight = 0; typing.best = 0; typing.miss = {}; save(); trainers.forEach((t) => t.reset()); confirmReset = false; renderProgress(); };
      no.onclick = () => { confirmReset = false; renderProgress(); };
      reset.append(el("span", { class: "hint", text: "This clears every score on this device." }), yes, no);
    }
    // Interface language: German grows as you score
    const total = WEAVE.length, done = WEAVE.filter(isDe).length;
    const nextAt = WEAVE.filter((x) => x.at > store.totalRight).map((x) => x.at).sort((a, b) => a - b)[0];
    const sel = el("select", { id: "weave-mode" },
      el("option", { value: "auto", text: "Learn as I go (German grows with correct answers)" }),
      el("option", { value: "en", text: "English" }),
      el("option", { value: "de", text: "Deutsch (all German)" }));
    sel.value = store.weave;
    sel.onchange = () => { store.weave = sel.value; save(); applyWeave(); renderSound(); trainers.forEach((t) => t.refresh()); renderProgress(); };
    const lang = el("div", { class: "panel" }, el("h3", { text: "Interface language" }),
      el("label", { class: "weave-row", for: "weave-mode" }, sel),
      el("p", { class: "solo" }, store.totalRight + " correct answers so far · " + done + " of " + total + " interface words in German" +
        (store.weave === "auto" && nextAt ? " · next German words at " + nextAt : "") + ". Tap a German word to see the English."));
    v.replaceChildren(...trainers.map((t) => t.progress()), lang, reset);
  }

  // =====================================================================
  //  Routing and wiring
  // =====================================================================
  const VIEWS = ["nomen", "articles", "plurals", "themen", "tippen", "verbs", "saetze", "rules", "progress"];
  let view = "nomen";
  function route() {
    let h = location.hash.slice(1);
    if (h === "practice") h = "nomen";
    view = VIEWS.includes(h) ? h : "nomen";
    const tab = ["articles", "plurals", "themen", "tippen"].includes(view) ? "nomen" : view;   // these pages live under Nomen
    document.querySelectorAll("[data-panel]").forEach((p) => { p.hidden = p.dataset.panel !== view; });
    document.body.dataset.view = view;
    document.querySelectorAll("nav a").forEach((a) => {
      if (a.dataset.view === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    trainers.forEach((t) => t.syncToggles());
    if (view === "rules") renderRules();
    if (view === "themen") renderThemen();
    if (view === "tippen") { newLine(); renderTippen(); }
    if (view === "progress") { confirmReset = false; renderProgress(); }
    if (Speech.speaking()) Speech.stop();
  }

  // Sound on/off (header). On: answers are read out and the Listen button shows.
  const soundBtn = $("#sound-toggle");
  function renderSound() {
    const on = !!store.autoSpeak;
    soundBtn.setAttribute("aria-pressed", String(on));
    soundBtn.setAttribute("aria-label", on ? "Sound is on. Tap to mute." : "Sound is off. Tap to turn it on.");
    soundBtn.querySelector(".ico").innerHTML = on ? SPEAKER_SVG : MUTED_SVG;
    soundBtn.querySelector(".lbl").replaceChildren(wv(on ? "Sound on" : "Sound off"));
    trainers.forEach((t) => t.updateSpeak());
  }
  soundBtn.onclick = () => {
    store.autoSpeak = !store.autoSpeak; save();
    if (store.autoSpeak) Speech.say("Ton an"); // "sound on": instant check that audio works
    else Speech.stop();
    renderSound();
  };
  renderSound();

  const levelSel = $("#level");
  for (const name in LEVELS) {
    const ready = LEVELS[name].length > 0;
    const o = el("option", { value: name, text: ready ? name : name + " (coming soon)" });
    if (!ready) o.disabled = true;
    levelSel.append(o);
  }
  if (!(LEVELS[store.level] || []).length) store.level = "A1.1";
  levelSel.value = store.level;
  // One topic for all noun trainers; every picker shows the same choice.
  function setTopic(id) {
    store.topic = id; save();
    trainers.forEach((t) => { if (t.cfg.topics) t.reset(); });
  }
  levelSel.onchange = () => { store.level = levelSel.value; save(); trainers.forEach((t) => t.reset()); route(); };

  document.addEventListener("keydown", (e) => {
    if (view === "tippen") { if (e.target.tagName !== "SELECT") tippenKey(e); return; }
    if (e.target.tagName === "SELECT" || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = { nomen, articles, plurals, verbs, saetze }[view];
    if (t) t.key(e);
  });

  if (TEST) {
    document.title = "Grammatika TEST";
    const wrap = document.querySelector(".wrap");
    if (wrap) wrap.prepend(el("p", { class: "test-strip" }, el("strong", { text: "TEST VERSION" }), " · progress here is separate from the real page"));
  }

  applyWeave();
  window.addEventListener("hashchange", route);
  route();
  trainers.forEach((t) => t.reset());
})();
