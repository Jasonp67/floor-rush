(() => {
  "use strict";

  const PRODUCTS = [
    { id: "phone", label: "Phone" },
    { id: "tablet", label: "Tablet" },
    { id: "laptop", label: "Laptop" },
    { id: "watch", label: "Watch" },
    { id: "buds", label: "Buds" },
    { id: "display", label: "Display" },
  ];

  const STORAGE_KEY = "floor-rush-best";
  const MAX_LIVES = 3;
  const MAX_GUESTS = 3;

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
    floor: document.getElementById("floor"),
    hint: document.getElementById("floor-hint"),
    score: document.getElementById("hud-score"),
    combo: document.getElementById("hud-combo"),
    wave: document.getElementById("hud-wave"),
    hearts: document.getElementById("hud-hearts"),
    overTitle: document.getElementById("over-title"),
    overScore: document.getElementById("over-score"),
    overMeta: document.getElementById("over-meta"),
    titleBest: document.getElementById("title-best"),
    toast: document.getElementById("toast"),
    products: [...document.querySelectorAll(".product")],
  };

  const state = {
    running: false,
    score: 0,
    combo: 0,
    bestCombo: 0,
    wave: 1,
    lives: MAX_LIVES,
    guests: [],
    nextGuestAt: 0,
    served: 0,
    raf: 0,
    lastTs: 0,
    toastTimer: 0,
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
      els.titleBest.textContent = `Best shift · ${best.toLocaleString()}`;
    } else {
      els.titleBest.hidden = true;
    }
  }

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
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
    state.toastTimer = setTimeout(() => {
      els.toast.classList.remove("is-on");
    }, 900);
  }

  function waveSettings(wave) {
    const patience = Math.max(2800, 6200 - wave * 280);
    const spawnGap = Math.max(700, 2100 - wave * 120);
    const unlock = Math.min(PRODUCTS.length, 3 + Math.floor((wave - 1) / 2));
    return { patience, spawnGap, unlock };
  }

  function pickProduct(unlock) {
    const pool = PRODUCTS.slice(0, unlock);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function updateHud() {
    els.score.textContent = state.score.toLocaleString();
    els.combo.textContent = `×${Math.max(1, state.combo)}`;
    els.wave.textContent = String(state.wave);
    const hearts = els.hearts.querySelectorAll(".heart");
    hearts.forEach((h, i) => {
      h.classList.toggle("is-full", i < state.lives);
      h.classList.toggle("is-lost", i >= state.lives);
    });
  }

  function clearGuests() {
    state.guests.forEach((g) => g.el.remove());
    state.guests = [];
  }

  function layoutGuests() {
    const count = state.guests.length;
    state.guests.forEach((g, i) => {
      const left = count === 1 ? 29 : count === 2 ? 12 + i * 44 : 4 + i * 32;
      g.el.style.left = `${left}%`;
      g.el.style.top = `${18 + (i % 2) * 8}%`;
      g.el.style.zIndex = String(10 + i);
    });
  }

  function spawnGuest(now) {
    if (state.guests.length >= MAX_GUESTS) return;
    const { patience, unlock } = waveSettings(state.wave);
    const want = pickProduct(unlock);
    const el = document.createElement("article");
    el.className = "guest";
    el.innerHTML = `
      <div class="guest-top">
        <span class="guest-face" aria-hidden="true"></span>
        <span class="guest-want">
          <span class="mini-glyph ${want.id}" aria-hidden="true"></span>
          ${want.label}
        </span>
      </div>
      <div class="patience"><span></span></div>
    `;
    els.floor.appendChild(el);
    const guest = {
      id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
      want: want.id,
      label: want.label,
      born: now,
      patience,
      el,
      bar: el.querySelector(".patience"),
      fill: el.querySelector(".patience > span"),
      resolved: false,
    };
    state.guests.push(guest);
    layoutGuests();
    els.hint.classList.add("is-gone");
    beep(420, 0.05, "triangle", 0.03);
  }

  function loseLife(reason) {
    state.lives -= 1;
    state.combo = 0;
    updateHud();
    toast(reason, "bad");
    beep(160, 0.16, "sawtooth", 0.035);
    if (state.lives <= 0) endShift();
  }

  function resolveGuest(guest, ok) {
    if (guest.resolved) return;
    guest.resolved = true;
    guest.el.classList.add(ok ? "is-served" : "is-left");
    setTimeout(() => guest.el.remove(), 240);
    state.guests = state.guests.filter((g) => g !== guest);
    layoutGuests();
  }

  function serve(productId) {
    if (!state.running) return;
    const match = state.guests.find((g) => !g.resolved && g.want === productId);
    const btn = els.products.find((b) => b.dataset.id === productId);

    if (match) {
      state.combo += 1;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      const mult = Math.min(8, state.combo);
      const gained = 100 * mult + state.wave * 10;
      state.score += gained;
      state.served += 1;
      if (state.served > 0 && state.served % 8 === 0) {
        state.wave += 1;
        toast(`Wave ${state.wave}`, "good");
        beep(660, 0.1, "square", 0.03);
      } else {
        toast(`+${gained}`, "good");
        beep(520 + Math.min(state.combo, 8) * 40, 0.07, "sine", 0.045);
      }
      if (btn) {
        btn.classList.add("is-correct", "is-pressed");
        setTimeout(() => btn.classList.remove("is-correct", "is-pressed"), 180);
      }
      resolveGuest(match, true);
      updateHud();
      return;
    }

    if (btn) {
      btn.classList.add("is-wrong", "is-pressed");
      setTimeout(() => btn.classList.remove("is-wrong", "is-pressed"), 220);
    }
    state.combo = 0;
    updateHud();
    beep(200, 0.1, "triangle", 0.04);
    const oldest = state.guests.find((g) => !g.resolved);
    if (oldest) {
      oldest.patience *= 0.7;
      toast("Wrong device", "bad");
    }
  }

  function tick(ts) {
    if (!state.running) return;
    if (!state.lastTs) state.lastTs = ts;
    const now = ts;

    const { spawnGap } = waveSettings(state.wave);
    if (now >= state.nextGuestAt) {
      spawnGuest(now);
      state.nextGuestAt = now + spawnGap * (0.75 + Math.random() * 0.5);
    }

    for (const guest of [...state.guests]) {
      if (guest.resolved) continue;
      const age = now - guest.born;
      const left = Math.max(0, 1 - age / guest.patience);
      guest.fill.style.transform = `scaleX(${left})`;
      guest.bar.classList.toggle("is-low", left < 0.35);
      if (left <= 0) {
        resolveGuest(guest, false);
        loseLife(`${guest.label} walkout`);
        if (!state.running) return;
      }
    }

    state.raf = requestAnimationFrame(tick);
  }

  function startShift() {
    ensureAudio();
    clearGuests();
    state.running = true;
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.wave = 1;
    state.lives = MAX_LIVES;
    state.served = 0;
    state.lastTs = 0;
    state.nextGuestAt = performance.now() + 650;
    els.hint.textContent = "Doors open…";
    els.hint.classList.remove("is-gone");
    updateHud();
    showScreen("game");
    cancelAnimationFrame(state.raf);
    state.raf = requestAnimationFrame(tick);
    beep(480, 0.08, "sine", 0.04);
  }

  function endShift() {
    state.running = false;
    cancelAnimationFrame(state.raf);
    clearToast();
    const best = saveBest(state.score);
    const isRecord = state.score > 0 && state.score >= best;
    els.overTitle.textContent = isRecord ? "New floor record." : "Doors closed.";
    els.overScore.textContent = String(state.score);
    els.overMeta.textContent = `Wave ${state.wave} · best combo ×${Math.max(1, state.bestCombo)} · personal best ${best}`;
    showScreen("over");
    refreshTitleBest();
    beep(isRecord ? 740 : 280, 0.18, "triangle", 0.04);
  }

  els.start.addEventListener("click", startShift);
  els.again.addEventListener("click", startShift);
  els.how.addEventListener("click", () => showScreen("how"));
  els.howBack.addEventListener("click", () => showScreen("title"));
  els.home.addEventListener("click", () => {
    clearGuests();
    showScreen("title");
  });

  els.products.forEach((btn) => {
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      serve(btn.dataset.id);
    });
  });

  window.addEventListener("keydown", (e) => {
    if (!state.running) {
      if (e.key === "Enter" || e.key === " ") {
        if (!screens.game.classList.contains("is-active")) startShift();
      }
      return;
    }
    const map = {
      "1": "phone",
      "2": "tablet",
      "3": "laptop",
      "4": "watch",
      "5": "buds",
      "6": "display",
    };
    if (map[e.key]) serve(map[e.key]);
  });

  refreshTitleBest();
  showScreen("title");
})();
