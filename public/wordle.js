/**
 * Wordle ES (@koorzha)
 * - Motor desacoplado (window.WordleEngine) listo para conectar a eventos de chat/TikFinity
 * - 4 y 5 letras en español (diccionarios estáticos enormes en /data/es_4.json y /data/es_5.json)
 * - Sonidos sintetizados Web Audio API (sin depender de MP3 externos)
 * - Animaciones suaves + confeti + vibración + racha y estadísticas locales
 */
(() => {
  "use strict";

  const MAX_ROWS = 6;
  const KB_ROWS = [
    ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
    ["A", "S", "D", "F", "G", "H", "J", "K", "L", "Ñ"],
    ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "BACK"],
  ];

  const WIN_MSGS = [
    "¡GENIO ABSOLUTO! 🤯",
    "¡BRUTAL! 🔥",
    "¡IMPARABLE! ⚡",
    "¡CLAVADA! 🎯",
    "¡NIVEL DIOS! 👑",
    "¡POR LOS PELOS! 😅",
  ];

  const STORE_KEY = "koorzha_wordle_v1";

  // ---------------------------------------------------------------------------
  // Normalización (quita tildes pero conserva la Ñ)
  // ---------------------------------------------------------------------------
  function normalizeWord(raw) {
    let w = String(raw || "").trim().toLowerCase();
    w = w.replace(/ñ/g, "\u0001");
    w = w.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    w = w.replace(/\u0001/g, "ñ").toUpperCase();
    return w.replace(/[^A-ZÑ]/g, "");
  }

  // ---------------------------------------------------------------------------
  // Motor de sonido Web Audio API (cero latencia, cero MP3 externos)
  // ---------------------------------------------------------------------------
  const SoundFX = (() => {
    let ctx = null;
    let enabled = true;

    function ensureCtx() {
      if (!enabled) return null;
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    }

    function tone(freq, dur = 0.08, type = "sine", vol = 0.09, delay = 0, slideTo = null) {
      const c = ensureCtx();
      if (!c) return;
      const t = c.currentTime + delay;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    return {
      setEnabled(v) { enabled = Boolean(v); },
      isEnabled() { return enabled; },
      tap() { tone(520, 0.045, "triangle", 0.06, 0, 390); },
      del() { tone(260, 0.055, "triangle", 0.05, 0, 170); },
      error() {
        tone(175, 0.14, "sawtooth", 0.055, 0, 125);
        tone(150, 0.16, "sawtooth", 0.055, 0.09, 105);
      },
      reveal(status, idx) {
        const base = 300 + idx * 38;
        if (status === "correct") tone(base * 1.45, 0.14, "triangle", 0.095, 0, base * 1.6);
        else if (status === "present") tone(base * 1.15, 0.11, "sine", 0.075);
        else tone(185, 0.08, "sine", 0.04);
      },
      hint() {
        tone(660, 0.1, "sine", 0.08, 0);
        tone(990, 0.18, "triangle", 0.08, 0.08);
      },
      win() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          tone(f, 0.28, "triangle", 0.095, i * 0.085);
        });
      },
      lose() {
        [330, 293.66, 261.63, 196].forEach((f, i) => {
          tone(f, 0.24, "sawtooth", 0.045, i * 0.11, f * 0.92);
        });
      },
    };
  })();

  function vibrate(pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch {}
  }

  // ---------------------------------------------------------------------------
  // Confeti ligero en canvas
  // ---------------------------------------------------------------------------
  const Confetti = (() => {
    const canvas = document.getElementById("confetti-canvas");
    const ctx = canvas.getContext("2d");
    let parts = [];
    let raf = 0;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    window.addEventListener("resize", resize);
    resize();

    function burst(count = 95) {
      const colors = ["#22c55e", "#eab308", "#6366f1", "#22d3ee", "#f43f5e", "#fff"];
      const cx = canvas.width / 2;
      const cy = canvas.height * 0.36;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 3 + Math.random() * 8.5;
        parts.push({
          x: cx + (Math.random() - 0.5) * 80,
          y: cy + (Math.random() - 0.5) * 40,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 4.5,
          size: 5 + Math.random() * 6,
          rot: Math.random() * 360,
          vr: (Math.random() - 0.5) * 14,
          color: colors[i % colors.length],
          life: 1,
        });
      }
      if (!raf) loop();
    }

    function loop() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      parts = parts.filter((p) => p.life > 0.02);
      for (const p of parts) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22;
        p.vx *= 0.99;
        p.rot += p.vr;
        p.life -= 0.011;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        ctx.restore();
      }
      if (parts.length) raf = requestAnimationFrame(loop);
      else { raf = 0; ctx.clearRect(0, 0, canvas.width, canvas.height); }
    }

    return { burst };
  })();

  // ---------------------------------------------------------------------------
  // Estado global + persistencia localStorage
  // ---------------------------------------------------------------------------
  const dicts = {}; // { 4: { validSet, answers }, 5: { validSet, answers } }
  const listeners = new Map();

  function emit(event, data) {
    const arr = listeners.get(event);
    if (!arr) return;
    for (const fn of arr) {
      try { fn(data); } catch {}
    }
  }

  function defaultStats() {
    return { played: 0, wins: 0, streak: 0, best: 0 };
  }

  const THEMES = [
    { id: "color", icon: "🌈", label: "Colorido" },
    { id: "dark", icon: "🌙", label: "Oscuro" },
    { id: "light", icon: "☀️", label: "Claro" },
  ];

  function loadStore() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      const validTheme = THEMES.some((t) => t.id === raw.theme) ? raw.theme : "color";
      return {
        length: raw.length === 4 ? 4 : 5,
        sound: raw.sound !== false,
        theme: validTheme,
        stats: { ...defaultStats(), ...(raw.stats || {}) },
        games: raw.games || {},
      };
    } catch {
      return { length: 5, sound: true, theme: "color", stats: defaultStats(), games: {} };
    }
  }

  const store = loadStore();
  SoundFX.setEnabled(store.sound);

  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch {}
  }

  let state = {
    length: store.length,
    answer: "",
    guesses: [], // [{ word, eval: [], author }]
    current: "",
    status: "playing", // "playing" | "won" | "lost"
    hintsLeft: 1,
    hintIndices: [],
    keyStates: {},
    isAnimating: false,
  };

  // DOM refs
  const boardEl = document.getElementById("board");
  const kbEl = document.getElementById("keyboard");
  const toastLayer = document.getElementById("toast-layer");
  const dictBadge = document.getElementById("dict-badge");
  const streakPill = document.getElementById("streak-pill");
  const streakCount = document.getElementById("streak-count");
  const btnTheme = document.getElementById("btn-theme");
  const btnSound = document.getElementById("btn-sound");
  const btnHint = document.getElementById("btn-hint");
  const hintLeftEl = document.getElementById("hint-left");
  const btnReveal = document.getElementById("btn-reveal");
  const btnStats = document.getElementById("btn-stats");
  const btnNew = document.getElementById("btn-new");
  const btnLen4 = document.getElementById("btn-len-4");
  const btnLen5 = document.getElementById("btn-len-5");
  const modalEl = document.getElementById("modal");
  const modalClose = document.getElementById("modal-close");
  const modalEmoji = document.getElementById("modal-emoji");
  const modalTitle = document.getElementById("modal-title");
  const modalSubtitle = document.getElementById("modal-subtitle");
  const revealWordBox = document.getElementById("reveal-word-box");
  const revealWordEl = document.getElementById("reveal-word");
  const stPlayed = document.getElementById("st-played");
  const stWinPct = document.getElementById("st-winpct");
  const stStreak = document.getElementById("st-streak");
  const stBest = document.getElementById("st-best");
  const sharePreview = document.getElementById("share-preview");
  const btnShare = document.getElementById("btn-share");
  const btnPlayAgain = document.getElementById("btn-play-again");

  function applyTheme(themeId) {
    const t = THEMES.find((x) => x.id === themeId) || THEMES[0];
    document.body.dataset.theme = t.id;
    store.theme = t.id;
    if (btnTheme) {
      btnTheme.textContent = t.icon;
      btnTheme.title = `Tema: ${t.label}`;
      btnTheme.setAttribute("aria-label", `Tema: ${t.label}`);
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", t.id === "light" ? "#f8fafc" : t.id === "dark" ? "#121213" : "#0b0f1a");
    }
  }

  applyTheme(store.theme);
  if (new URLSearchParams(window.location.search).get("overlay") === "1") {
    document.body.classList.add("overlay-mode");
  }

  function showToast(msg, kind = "") {
    const el = document.createElement("div");
    el.className = `toast ${kind}`;
    el.textContent = msg;
    toastLayer.appendChild(el);
    setTimeout(() => el.remove(), 1800);
  }

  // Evaluación exacta de Wordle en 2 pasadas (letras repetidas correctas)
  function evaluateGuess(guess, answer) {
    const n = answer.length;
    const res = new Array(n).fill("absent");
    const counts = {};
    for (let i = 0; i < n; i++) {
      const a = answer[i];
      if (guess[i] === a) {
        res[i] = "correct";
      } else {
        counts[a] = (counts[a] || 0) + 1;
      }
    }
    for (let i = 0; i < n; i++) {
      if (res[i] === "correct") continue;
      const g = guess[i];
      if (counts[g] > 0) {
        res[i] = "present";
        counts[g]--;
      }
    }
    return res;
  }

  function updateKeyState(letter, status) {
    const rank = { correct: 3, present: 2, absent: 1 };
    const prev = state.keyStates[letter];
    if (!prev || rank[status] > rank[prev]) {
      state.keyStates[letter] = status;
    }
  }

  function syncKeyboardUI() {
    kbEl.querySelectorAll(".key[data-key]").forEach((btn) => {
      const k = btn.dataset.key;
      btn.classList.remove("correct", "present", "absent");
      if (state.keyStates[k]) btn.classList.add(state.keyStates[k]);
    });
  }

  function buildKeyboard() {
    kbEl.innerHTML = "";
    for (const row of KB_ROWS) {
      const rowEl = document.createElement("div");
      rowEl.className = "kb-row";
      for (const k of row) {
        const btn = document.createElement("button");
        btn.className = "key";
        btn.type = "button";
        btn.dataset.key = k;
        if (k === "ENTER") {
          btn.classList.add("wide", "enter-key");
          btn.textContent = "ENVIAR";
        } else if (k === "BACK") {
          btn.classList.add("wide");
          btn.textContent = "⌫";
        } else {
          btn.textContent = k;
        }
        btn.addEventListener("click", () => {
          btn.classList.add("pressed");
          setTimeout(() => btn.classList.remove("pressed"), 110);
          handleKey(k);
        });
        rowEl.appendChild(btn);
      }
      kbEl.appendChild(rowEl);
    }
  }

  function buildBoard() {
    boardEl.innerHTML = "";
    boardEl.classList.toggle("len-4", state.length === 4);
    boardEl.style.setProperty("--cols", String(state.length));

    for (let r = 0; r < MAX_ROWS; r++) {
      const rowEl = document.createElement("div");
      rowEl.className = "row";
      rowEl.dataset.row = String(r);
      for (let c = 0; c < state.length; c++) {
        const tile = document.createElement("div");
        tile.className = "tile";
        tile.dataset.col = String(c);
        rowEl.appendChild(tile);
      }
      boardEl.appendChild(rowEl);
    }
    renderBoardStatic();
  }

  function renderBoardStatic() {
    const rows = boardEl.querySelectorAll(".row");
    for (let r = 0; r < MAX_ROWS; r++) {
      const rowEl = rows[r];
      const tiles = rowEl.querySelectorAll(".tile");
      const oldAuthor = rowEl.querySelector(".row-author");
      if (oldAuthor) oldAuthor.remove();

      if (r < state.guesses.length) {
        const g = state.guesses[r];
        for (let c = 0; c < state.length; c++) {
          const t = tiles[c];
          t.textContent = g.word[c] || "";
          t.className = `tile ${g.eval[c] || ""}`;
        }
        if (g.author) {
          const tag = document.createElement("span");
          tag.className = "row-author";
          tag.textContent = g.author;
          rowEl.appendChild(tag);
        }
      } else if (r === state.guesses.length && state.status === "playing") {
        for (let c = 0; c < state.length; c++) {
          const t = tiles[c];
          const ch = state.current[c] || "";
          t.textContent = ch;
          t.className = ch ? "tile filled" : "tile";
        }
      } else {
        for (let c = 0; c < state.length; c++) {
          tiles[c].textContent = "";
          tiles[c].className = "tile";
        }
      }
    }
    syncKeyboardUI();
    updateHeaderUI();
  }

  function updateHeaderUI() {
    streakCount.textContent = String(store.stats.streak);
    btnSound.textContent = SoundFX.isEnabled() ? "🔊" : "🔇";
    btnLen4.classList.toggle("active", state.length === 4);
    btnLen5.classList.toggle("active", state.length === 5);
    hintLeftEl.textContent = String(state.hintsLeft);
    btnHint.disabled = state.status !== "playing" || state.hintsLeft <= 0;
    btnReveal.disabled = state.status !== "playing";
  }

  function persistCurrentGame() {
    store.length = state.length;
    store.sound = SoundFX.isEnabled();
    store.games[String(state.length)] = {
      answer: state.answer,
      guesses: state.guesses,
      status: state.status,
      hintsLeft: state.hintsLeft,
      hintIndices: state.hintIndices,
      keyStates: state.keyStates,
    };
    saveStore();
  }

  async function ensureDict(len) {
    if (dicts[len]) return dicts[len];
    dictBadge.textContent = `Cargando diccionario (${len} letras)…`;
    const res = await fetch(`/data/es_${len}.json?v=2`, { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const validSet = new Set(data.words || []);
    const answers = (data.answers && data.answers.length ? data.answers : data.words) || [];
    dicts[len] = { validSet, answers, count: data.count || validSet.size, answerCount: answers.length };
    return dicts[len];
  }

  function pickAnswer(len) {
    const d = dicts[len];
    if (!d || !d.answers.length) return len === 4 ? "GATO" : "PERRO";
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return d.answers[buf[0] % d.answers.length];
  }

  async function loadMode(len, forceNew = false) {
    const targetLen = len === 4 ? 4 : 5;
    state.isAnimating = false;
    closeModal();
    const d = await ensureDict(targetLen);
    dictBadge.textContent = `${d.answerCount.toLocaleString("es")} comunes · ${d.count.toLocaleString("es")} válidas`;

    const saved = !forceNew && store.games[String(targetLen)];
    if (saved && saved.answer && saved.answer.length === targetLen && saved.status === "playing" && d.answers.includes(saved.answer)) {
      state = {
        length: targetLen,
        answer: saved.answer,
        guesses: Array.isArray(saved.guesses) ? saved.guesses : [],
        current: "",
        status: "playing",
        hintsLeft: typeof saved.hintsLeft === "number" ? saved.hintsLeft : 1,
        hintIndices: Array.isArray(saved.hintIndices) ? saved.hintIndices : [],
        keyStates: saved.keyStates || {},
        isAnimating: false,
      };
    } else {
      state = {
        length: targetLen,
        answer: pickAnswer(targetLen),
        guesses: [],
        current: "",
        status: "playing",
        hintsLeft: 1,
        hintIndices: [],
        keyStates: {},
        isAnimating: false,
      };
      persistCurrentGame();
    }

    buildBoard();
    emit("roundStart", getPublicState());
  }

  function buildShareText() {
    const map = { correct: "🟩", present: "🟨", absent: "⬛" };
    const head = `Wordle ES (${state.length}L) · ${state.status === "won" ? state.guesses.length : "X"}/${MAX_ROWS} 🔥${store.stats.streak}`;
    const lines = state.guesses.map((g) => g.eval.map((s) => map[s] || "⬛").join(""));
    return `${head}\n\n${lines.join("\n")}\n\nhttps://minibio.koorzha.workers.dev/wordle`;
  }

  function openStatsModal(mode = "stats") {
    const pct = store.stats.played ? Math.round((store.stats.wins / store.stats.played) * 100) : 0;
    stPlayed.textContent = String(store.stats.played);
    stWinPct.textContent = `${pct}%`;
    stStreak.textContent = String(store.stats.streak);
    stBest.textContent = String(store.stats.best);

    if (mode === "won") {
      modalEmoji.textContent = "🏆";
      modalTitle.textContent = WIN_MSGS[Math.min(state.guesses.length - 1, WIN_MSGS.length - 1)] || "¡Ganaste!";
      modalSubtitle.textContent = `Acertaste en ${state.guesses.length} de ${MAX_ROWS} intentos`;
      revealWordBox.classList.add("hidden");
      sharePreview.textContent = buildShareText().split("\n\n")[1] || "";
      sharePreview.classList.remove("hidden");
      btnShare.classList.remove("hidden");
    } else if (mode === "lost") {
      modalEmoji.textContent = "💀";
      modalTitle.textContent = "¡Casi!";
      modalSubtitle.textContent = "La próxima es tuya";
      revealWordEl.textContent = state.answer;
      revealWordBox.classList.remove("hidden");
      sharePreview.textContent = buildShareText().split("\n\n")[1] || "";
      sharePreview.classList.remove("hidden");
      btnShare.classList.remove("hidden");
    } else {
      modalEmoji.textContent = "📊";
      modalTitle.textContent = "Tus estadísticas";
      modalSubtitle.textContent = `Modo ${state.length} letras · @koorzha`;
      revealWordBox.classList.add("hidden");
      sharePreview.classList.add("hidden");
      btnShare.classList.add("hidden");
    }
    modalEl.classList.remove("hidden");
  }

  function closeModal() {
    modalEl.classList.add("hidden");
  }

  function shakeCurrentRow() {
    const rowEl = boardEl.querySelector(`.row[data-row="${state.guesses.length}"]`);
    if (!rowEl) return;
    rowEl.classList.remove("shake");
    void rowEl.offsetWidth;
    rowEl.classList.add("shake");
  }

  function pulseKeyUI(key) {
    const btn = kbEl.querySelector(`.key[data-key="${key}"]`);
    if (!btn) return;
    btn.classList.add("pressed");
    setTimeout(() => btn.classList.remove("pressed"), 110);
  }

  function addLetter(ch) {
    if (state.status !== "playing" || state.isAnimating) return;
    if (state.current.length >= state.length) return;
    state.current += ch;
    const rowEl = boardEl.querySelector(`.row[data-row="${state.guesses.length}"]`);
    const tile = rowEl?.querySelector(`.tile[data-col="${state.current.length - 1}"]`);
    if (tile) {
      tile.textContent = ch;
      tile.className = "tile filled";
    }
    SoundFX.tap();
    vibrate(12);
  }

  function removeLetter() {
    if (state.status !== "playing" || state.isAnimating || !state.current.length) return;
    const idx = state.current.length - 1;
    state.current = state.current.slice(0, -1);
    const rowEl = boardEl.querySelector(`.row[data-row="${state.guesses.length}"]`);
    const tile = rowEl?.querySelector(`.tile[data-col="${idx}"]`);
    if (tile) {
      tile.textContent = "";
      tile.className = "tile";
    }
    SoundFX.del();
  }

  async function submitGuess(rawWord, author = "") {
    if (state.status !== "playing" || state.isAnimating) return { ok: false, reason: "busy" };
    const word = normalizeWord(rawWord !== undefined ? rawWord : state.current);
    if (word.length !== state.length) {
      shakeCurrentRow();
      SoundFX.error();
      vibrate([30, 30, 30]);
      showToast(`Escribe ${state.length} letras`, "warn");
      return { ok: false, reason: "length" };
    }
    const d = dicts[state.length];
    if (d && !d.validSet.has(word)) {
      shakeCurrentRow();
      SoundFX.error();
      vibrate([40, 25, 40]);
      showToast("No está en el diccionario", "bad");
      return { ok: false, reason: "invalid" };
    }

    state.isAnimating = true;
    const rowIdx = state.guesses.length;
    const evalRes = evaluateGuess(word, state.answer);
    state.guesses.push({ word, eval: evalRes, author: String(author || "").slice(0, 20) });
    state.current = "";

    const rowEl = boardEl.querySelector(`.row[data-row="${rowIdx}"]`);
    const tiles = rowEl ? Array.from(rowEl.querySelectorAll(".tile")) : [];

    if (author && rowEl) {
      const tag = document.createElement("span");
      tag.className = "row-author";
      tag.textContent = author;
      rowEl.appendChild(tag);
    }

    // Revelado escalonado 3D
    const stepMs = 175;
    tiles.forEach((tile, i) => {
      tile.textContent = word[i];
      setTimeout(() => {
        tile.classList.add("flip-in");
        setTimeout(() => {
          tile.classList.remove("flip-in", "filled");
          tile.classList.add(evalRes[i], "flip-out");
          updateKeyState(word[i], evalRes[i]);
          SoundFX.reveal(evalRes[i], i);
          setTimeout(() => tile.classList.remove("flip-out"), 240);
        }, 190);
      }, i * stepMs);
    });

    const totalWait = (state.length - 1) * stepMs + 420;
    await new Promise((r) => setTimeout(r, totalWait));
    syncKeyboardUI();

    const won = evalRes.every((s) => s === "correct");
    if (won) {
      state.status = "won";
      store.stats.played++;
      store.stats.wins++;
      store.stats.streak++;
      if (store.stats.streak > store.stats.best) store.stats.best = store.stats.streak;
      persistCurrentGame();
      updateHeaderUI();

      // Ola de victoria + confeti + fanfarria
      tiles.forEach((t, i) => {
        setTimeout(() => t.classList.add("win-bounce"), i * 75);
      });
      streakPill.classList.remove("pop");
      void streakPill.offsetWidth;
      streakPill.classList.add("pop");

      SoundFX.win();
      vibrate([40, 30, 60, 30, 100]);
      Confetti.burst(110);
      showToast(WIN_MSGS[Math.min(state.guesses.length - 1, WIN_MSGS.length - 1)], "good");
      emit("win", { word, attempts: state.guesses.length, author });
      state.isAnimating = false;
      setTimeout(() => openStatsModal("won"), 820);
      return { ok: true, won: true, eval: evalRes };
    }

    if (state.guesses.length >= MAX_ROWS) {
      state.status = "lost";
      store.stats.played++;
      store.stats.streak = 0;
      persistCurrentGame();
      updateHeaderUI();
      if (rowEl) rowEl.classList.add("loss-pulse");
      SoundFX.lose();
      vibrate([80, 40, 80]);
      showToast(`Era: ${state.answer}`, "bad");
      emit("lose", { answer: state.answer });
      state.isAnimating = false;
      setTimeout(() => openStatsModal("lost"), 720);
      return { ok: true, won: false, lost: true, eval: evalRes };
    }

    persistCurrentGame();
    emit("guess", { word, eval: evalRes, author });
    state.isAnimating = false;
    return { ok: true, won: false, eval: evalRes };
  }

  function giveHint() {
    if (state.status !== "playing" || state.isAnimating || state.hintsLeft <= 0) return;
    // Buscar posición que todavía no se haya acertado en verde
    const solved = new Set();
    for (const g of state.guesses) {
      g.eval.forEach((s, i) => { if (s === "correct") solved.add(i); });
    }
    const candidates = [];
    for (let i = 0; i < state.length; i++) {
      if (!solved.has(i) && !state.hintIndices.includes(i)) candidates.push(i);
    }
    if (!candidates.length) {
      showToast("Ya tienes todas las pistas", "warn");
      return;
    }
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    state.hintIndices.push(pick);
    state.hintsLeft--;

    // Pintar la pista suavemente en la fila actual sin bloquear
    const rowEl = boardEl.querySelector(`.row[data-row="${state.guesses.length}"]`);
    const tile = rowEl?.querySelector(`.tile[data-col="${pick}"]`);
    if (tile) {
      tile.textContent = state.answer[pick];
      tile.classList.add("hint-flash");
      setTimeout(() => tile.classList.remove("hint-flash"), 900);
    }
    SoundFX.hint();
    vibrate(25);
    showToast(`💡 Letra ${pick + 1}: "${state.answer[pick]}"`, "good");
    persistCurrentGame();
    updateHeaderUI();
    emit("hint", { index: pick, letter: state.answer[pick] });
  }

  function revealAndEnd() {
    if (state.status !== "playing" || state.isAnimating) return;
    state.status = "lost";
    store.stats.played++;
    store.stats.streak = 0;
    persistCurrentGame();
    updateHeaderUI();
    SoundFX.lose();
    emit("lose", { answer: state.answer, surrendered: true });
    openStatsModal("lost");
  }

  function handleKey(raw) {
    if (raw === "ENTER") submitGuess();
    else if (raw === "BACK" || raw === "BACKSPACE") removeLetter();
    else {
      const n = normalizeWord(raw);
      if (n.length === 1) addLetter(n);
    }
  }

  // Teclado físico
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!modalEl.classList.contains("hidden")) {
      if (e.key === "Enter") { e.preventDefault(); loadMode(state.length, true); }
      if (e.key === "Escape") closeModal();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      pulseKeyUI("ENTER");
      handleKey("ENTER");
    } else if (e.key === "Backspace") {
      pulseKeyUI("BACK");
      handleKey("BACK");
    } else if (e.key.length === 1) {
      const n = normalizeWord(e.key);
      if (n.length === 1) {
        pulseKeyUI(n);
        addLetter(n);
      }
    }
  });

  // Botones UI
  btnLen4.addEventListener("click", () => { if (state.length !== 4) loadMode(4, false); });
  btnLen5.addEventListener("click", () => { if (state.length !== 5) loadMode(5, false); });
  btnHint.addEventListener("click", giveHint);
  btnReveal.addEventListener("click", revealAndEnd);
  btnStats.addEventListener("click", () => openStatsModal("stats"));
  btnNew.addEventListener("click", () => loadMode(state.length, true));
  btnPlayAgain.addEventListener("click", () => loadMode(state.length, true));
  modalClose.addEventListener("click", closeModal);
  modalEl.addEventListener("click", (e) => { if (e.target === modalEl) closeModal(); });

  btnTheme.addEventListener("click", () => {
    const idx = THEMES.findIndex((t) => t.id === store.theme);
    const next = THEMES[(idx + 1) % THEMES.length];
    applyTheme(next.id);
    saveStore();
    SoundFX.tap();
    showToast(`${next.icon} Tema ${next.label}`);
  });

  btnSound.addEventListener("click", () => {
    SoundFX.setEnabled(!SoundFX.isEnabled());
    persistCurrentGame();
    updateHeaderUI();
    if (SoundFX.isEnabled()) SoundFX.hint();
  });

  btnShare.addEventListener("click", async () => {
    const text = buildShareText();
    try {
      await navigator.clipboard.writeText(text);
      showToast("📋 ¡Copiado para el chat!", "good");
      SoundFX.hint();
    } catch {
      showToast("No se pudo copiar", "warn");
    }
  });

  function getPublicState() {
    return {
      length: state.length,
      status: state.status,
      attempts: state.guesses.length,
      maxRows: MAX_ROWS,
      streak: store.stats.streak,
      hintsLeft: state.hintsLeft,
    };
  }

  // API pública desacoplada para futura conexión con eventos/chat en vivo
  window.WordleEngine = {
    startRound: (len) => loadMode(len || state.length, true),
    submitGuess: (word, author) => submitGuess(word, author),
    getHint: () => giveHint(),
    reveal: () => revealAndEnd(),
    getState: getPublicState,
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, []);
      listeners.get(event).push(fn);
    },
  };

  // Inicialización
  buildKeyboard();
  loadMode(store.length, false).catch((err) => {
    console.error(err);
    dictBadge.textContent = "Error al cargar diccionario";
    showToast("Error cargando palabras", "bad");
  });
})();
