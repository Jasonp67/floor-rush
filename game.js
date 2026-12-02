(() => {
  "use strict";

  const MOVES = [
    { id: "drift", label: "Drift" },
    { id: "jump", label: "Jump" },
    { id: "swerve", label: "Swerve" },
    { id: "boost", label: "Boost" },
    { id: "slide", label: "Slide" },
    { id: "hack", label: "Hack" },
  ];

  const PROMPTS = {
    drift: ["Corner incoming", "Wet asphalt", "Tight bend"],
    jump: ["Bridge jump", "Ramp ahead", "Roof gap"],
    swerve: ["Roadblock", "Oncoming lane", "Barricade"],
    boost: ["Open straight", "Nitro window", "Clear freeway"],
    slide: ["Alley shortcut", "Under truck", "Low clearance"],
    hack: ["Gate lock", "Radio jam", "Traffic lights"],
  };

  const STORAGE_KEY = "vice-rush-best-v1";
  const GAP_CATCH = 0.08;
  const GAP_SAFE = 0.92;

  const screens = {
    title: document.getElementById("screen-title"),
    how: document.getElementById("screen-how"),
    game: document.getElementById("screen-game"),
    over: document.getElementById("screen-over"),
  };

  const els = {
    start: document.getElementById("btn-start"),
    how: document.getElementById("btn-how"),
    howBack: document.getElementById("btn-how-back"),
    again: document.getElementById("btn-again"),
    home: document.getElementById("btn-home"),
    score: document.getElementById("hud-score"),
    combo: document.getElementById("hud-combo"),
    speed: document.getElementById("hud-speed"),
    gapFill: document.getElementById("gap-fill"),
    gapYou: document.getElementById("gap-you"),
    gapThem: document.getElementById("gap-them"),
    runway: document.getElementById("runway"),
    runner: document.getElementById("runner"),
    chase: document.getElementById("chase"),
    qte: document.getElementById("qte"),
    qtePrompt: document.getElementById("qte-prompt"),
    qteTarget: document.getElementById("qte-target"),
    qteTimer: document.getElementById("qte-timer-fill"),
    flash: document.getElementById("flash"),
    wall: document.querySelector(".wall"),
    overTitle: document.getElementById("over-title"),
    overScore: document.getElementById("over-score"),
    overMeta: document.getElementById("over-meta"),
    titleBest: document.getElementById("title-best"),
    toast: document.getElementById("toast"),
    products: [...document.querySelectorAll(".product")],
  };

  const state = {
    running: false,
    distance: 0,
    streak: 0,
    bestStreak: 0,
    solved: 0,
    gap: 0.62,
    playerSpeed: 1,
    chaseSpeed: 0.92,
    scroll: 0,
    nextQteAt: 0,
    qte: null,
    raf: 0,
    lastTs: 0,
    toastTimer: 0,
    boostUntil: 0,
  };

  let audioCtx = null;

  function showScreen(name) {
    Object.entries(screens).forEach(([key, el]) => {
      const active = key === name;
      el.hidden = !active;
      el.classList.toggle("is-active", active);
    });
  }

  function loadBest() {
    const n = Number(localStorage.getItem(STORAGE_KEY) || 0);
    return Number.isFinite(n) ? n : 0;
  }

  function saveBest(score) {
    const best = loadBest();
    if (score > best) {
      localStorage.setItem(STORAGE_KEY, String(score));
      return score;
    }
    return best;
  }

  function refreshTitleBest() {
    const best = loadBest();
    if (best > 0) {
      els.titleBest.hidden = false;
      els.titleBest.textContent = `Best getaway · ${best} mi`;
    } else {
      els.titleBest.hidden = true;
    }
  }

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }

  function beep(freq, dur = 0.08, type = "sine", gain = 0.04) {
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + dur);
  }

  function clearToast() {
    clearTimeout(state.toastTimer);
    els.toast.classList.remove("is-on", "is-good", "is-bad");
    els.toast.textContent = "";
  }

  function toast(message, kind = "") {
    els.toast.textContent = message;
    els.toast.className = `toast is-on${kind ? ` is-${kind}` : ""}`;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => els.toast.classList.remove("is-on"), 850);
  }

  function clamp(n, a, b) {
    return Math.max(a, Math.min(b, n));
  }

  function difficulty() {
    const t = state.distance / 100;
    return {
      unlock: Math.min(MOVES.length, 3 + Math.floor(t / 4)),
      qteWindow: Math.max(900, 2100 - t * 55),
      qteGap: Math.max(1100, 2600 - t * 70),
      chaseCreep: 0.09 + Math.min(0.13, t * 0.004),
    };
  }

  function updateHud() {
    els.score.textContent = String(Math.floor(state.distance));
    els.combo.textContent = `×${state.streak}`;
    els.speed.textContent = `${state.playerSpeed.toFixed(1)}×`;
    const gapPct = clamp(state.gap, 0, 1) * 100;
    els.gapFill.style.width = `${gapPct}%`;
    els.gapThem.style.left = "8%";
    els.gapYou.style.left = `${8 + gapPct * 0.84}%`;
  }

  function layoutActors() {
    const gap = clamp(state.gap, 0, 1);
    els.chase.style.left = `${8 + (1 - gap) * 18}%`;
    els.runner.style.left = `${42 + gap * 28}%`;
  }

  function setBoost(on) {
    els.runner.classList.toggle("is-boosting", on);
    els.runner.classList.toggle("is-sprinting", true);
    els.runway.classList.toggle("is-boost", on);
    document.documentElement.style.setProperty("--run-speed", String(state.playerSpeed));
  }

  function flash(kind = "good") {
    els.flash.className = `flash is-on${kind === "bad" ? " is-bad" : ""}`;
    setTimeout(() => {
      els.flash.className = "flash";
    }, 340);
  }

  function hideQte() {
    state.qte = null;
    els.qte.classList.remove("is-on", "is-success", "is-fail");
    els.qte.hidden = true;
    els.wall.classList.remove("is-armed");
  }

  function spawnQte(now) {
    if (state.qte) return;
    const { unlock, qteWindow } = difficulty();
    const want = MOVES[Math.floor(Math.random() * unlock)];
    state.qte = {
      id: want.id,
      label: want.label,
      born: now,
      window: qteWindow,
    };
    const lines = PROMPTS[want.id] || ["Street cue"];
    els.qtePrompt.textContent = lines[Math.floor(Math.random() * lines.length)];
    els.qteTarget.textContent = want.label;
    els.qteTimer.style.transform = "scaleX(1)";
    els.qte.hidden = false;
    requestAnimationFrame(() => els.qte.classList.add("is-on"));
    els.wall.classList.add("is-armed");
    beep(560, 0.05, "square", 0.03);
  }

  function resolveQte(ok, reason) {
    if (!state.qte) return;
    els.qte.classList.add(ok ? "is-success" : "is-fail");

    if (ok) {
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      state.solved += 1;
      const boost = 0.24 + Math.min(0.38, state.streak * 0.045);
      state.playerSpeed = clamp(state.playerSpeed + boost, 1, 3.4);
      state.gap = clamp(state.gap + 0.15 + state.streak * 0.01, 0.12, GAP_SAFE);
      state.boostUntil = performance.now() + 750;
      state.distance += 20 + state.streak * 5;
      setBoost(true);
      flash("good");
      toast(state.streak > 2 ? `Nitro ×${state.streak}` : "Clean hit", "good");
      beep(640 + Math.min(state.streak, 8) * 40, 0.09, "sawtooth", 0.04);
    } else {
      state.streak = 0;
      state.playerSpeed = clamp(state.playerSpeed - 0.3, 0.75, 3.4);
      state.gap = clamp(state.gap - 0.2, GAP_CATCH, GAP_SAFE);
      els.runway.classList.add("is-shake");
      setTimeout(() => els.runway.classList.remove("is-shake"), 280);
      flash("bad");
      toast(reason || "Missed cue", "bad");
      beep(150, 0.16, "triangle", 0.04);
      setBoost(false);
    }

    updateHud();
    layoutActors();

    setTimeout(() => {
      hideQte();
      if (state.running) {
        const { qteGap } = difficulty();
        state.nextQteAt = performance.now() + qteGap * (0.75 + Math.random() * 0.4);
      }
    }, 220);
  }

  function answer(moveId) {
    if (!state.running || !state.qte) return;
    const btn = els.products.find((b) => b.dataset.id === moveId);
    if (moveId === state.qte.id) {
      if (btn) {
        btn.classList.add("is-correct", "is-pressed");
        setTimeout(() => btn.classList.remove("is-correct", "is-pressed"), 180);
      }
      resolveQte(true);
      return;
    }
    if (btn) {
      btn.classList.add("is-wrong", "is-pressed");
      setTimeout(() => btn.classList.remove("is-wrong", "is-pressed"), 220);
    }
    resolveQte(false, "Wrong move");
  }

  function tick(ts) {
    if (!state.running) return;
    if (!state.lastTs) state.lastTs = ts;
    const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
    state.lastTs = ts;

    const { chaseCreep } = difficulty();
    const net = state.playerSpeed - (state.chaseSpeed + chaseCreep * (1.15 - state.gap));
    state.gap = clamp(state.gap + net * dt * 0.22, 0, 1);
    state.distance += state.playerSpeed * dt * 28;
    state.scroll -= 140 * state.playerSpeed * dt;
    document.documentElement.style.setProperty("--scroll-x", `${state.scroll}px`);
    document.documentElement.style.setProperty("--run-speed", String(state.playerSpeed));

    if (ts > state.boostUntil) {
      state.playerSpeed = clamp(state.playerSpeed - dt * 0.38, 1, 3.4);
      setBoost(false);
    } else {
      setBoost(true);
    }

    state.chaseSpeed = 0.9 + Math.min(0.6, state.distance / 850);

    if (!state.qte && ts >= state.nextQteAt) spawnQte(ts);

    if (state.qte) {
      const left = clamp(1 - (ts - state.qte.born) / state.qte.window, 0, 1);
      els.qteTimer.style.transform = `scaleX(${left})`;
      if (left <= 0) resolveQte(false, "Too slow");
    }

    updateHud();
    layoutActors();

    if (state.gap <= GAP_CATCH) {
      endRun();
      return;
    }

    state.raf = requestAnimationFrame(tick);
  }

  function startRun() {
    ensureAudio();
    hideQte();
    clearToast();
    state.running = true;
    state.distance = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.solved = 0;
    state.gap = 0.62;
    state.playerSpeed = 1.08;
    state.chaseSpeed = 0.92;
    state.scroll = 0;
    state.lastTs = 0;
    state.boostUntil = 0;
    state.nextQteAt = performance.now() + 850;
    els.runner.classList.add("is-sprinting");
    setBoost(false);
    updateHud();
    layoutActors();
    showScreen("game");
    cancelAnimationFrame(state.raf);
    state.raf = requestAnimationFrame(tick);
    beep(420, 0.1, "sawtooth", 0.035);
  }

  function endRun() {
    state.running = false;
    cancelAnimationFrame(state.raf);
    hideQte();
    clearToast();
    els.runner.classList.remove("is-sprinting", "is-boosting");
    const dist = Math.floor(state.distance);
    const best = saveBest(dist);
    const record = dist > 0 && dist >= best;
    els.overTitle.textContent = record ? "New getaway record." : "Busted.";
    els.overScore.textContent = String(dist);
    els.overMeta.textContent = `Streak ×${state.bestStreak} · ${state.solved} cues · best ${best} mi`;
    showScreen("over");
    refreshTitleBest();
    beep(record ? 700 : 180, 0.2, "triangle", 0.04);
  }

  els.start.addEventListener("click", startRun);
  els.again.addEventListener("click", startRun);
  els.how.addEventListener("click", () => showScreen("how"));
  els.howBack.addEventListener("click", () => showScreen("title"));
  els.home.addEventListener("click", () => {
    hideQte();
    showScreen("title");
  });

  els.products.forEach((btn) => {
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      answer(btn.dataset.id);
    });
  });

  window.addEventListener("keydown", (e) => {
    if (!state.running) {
      if ((e.key === "Enter" || e.key === " ") && !screens.game.classList.contains("is-active")) {
        startRun();
      }
      return;
    }
    const map = {
      "1": "drift",
      "2": "jump",
      "3": "swerve",
      "4": "boost",
      "5": "slide",
      "6": "hack",
    };
    if (map[e.key]) answer(map[e.key]);
  });

  refreshTitleBest();
  showScreen("title");
})();
