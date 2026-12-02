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

  const SKINS = [
    { id: "cyan", name: "Neon Runner", price: 0, accent: "#2de2e6", torso: "#149aa0" },
    { id: "sunset", name: "Sunset Fade", price: 120, accent: "#ff7a45", torso: "#d45520" },
    { id: "vice", name: "Vice Magenta", price: 200, accent: "#ff2d95", torso: "#c2186a" },
    { id: "gold", name: "Gold Rush", price: 350, accent: "#ffd36a", torso: "#c9a227" },
    { id: "ghost", name: "Ghost White", price: 500, accent: "#e8fbff", torso: "#9bb0b8" },
    { id: "heat", name: "Heatwave", price: 750, accent: "#ff3b6b", torso: "#8a1f38" },
  ];

  const COIN_PACKS = [
    { id: "pack_s", name: "Street Stash", coins: 150, price: "$0.99", blurb: "A quick top-up for a new skin." },
    { id: "pack_m", name: "Neon Bundle", coins: 500, price: "$2.99", blurb: "Best value for regular runners." },
    { id: "pack_l", name: "Vice Vault", coins: 1200, price: "$5.99", blurb: "Stack coins for the whole shop." },
  ];

  const REMOVE_ADS = {
    id: "remove_ads",
    name: "Remove Ads",
    price: "$3.99",
    blurb: "Hide banner ads forever on this device.",
  };

  const AD_LINES = [
    "Neon Motors — drive hotter.",
    "Palm Fuel — fill up, peel out.",
    "Leonida Loans — cash before sunrise.",
    "Vice Radio — no commercials… wait.",
  ];

  const SAVE_KEY = "vice-rush-save-v1";
  const GAP_CATCH = 0.06;
  const GAP_SAFE = 0.94;
  const LANES = [0, 1, 2];

  const screens = {
    title: document.getElementById("screen-title"),
    shop: document.getElementById("screen-shop"),
    how: document.getElementById("screen-how"),
    game: document.getElementById("screen-game"),
    over: document.getElementById("screen-over"),
  };

  const els = {
    start: document.getElementById("btn-start"),
    how: document.getElementById("btn-how"),
    howBack: document.getElementById("btn-how-back"),
    shop: document.getElementById("btn-shop"),
    wallet: document.getElementById("btn-wallet"),
    shopBack: document.getElementById("btn-shop-back"),
    overShop: document.getElementById("btn-over-shop"),
    again: document.getElementById("btn-again"),
    home: document.getElementById("btn-home"),
    sprint: document.getElementById("btn-sprint"),
    score: document.getElementById("hud-score"),
    combo: document.getElementById("hud-combo"),
    hudCoins: document.getElementById("hud-coins"),
    titleCoins: document.getElementById("title-coins"),
    shopCoins: document.getElementById("shop-coins"),
    gapFill: document.getElementById("gap-fill"),
    gapYou: document.getElementById("gap-you"),
    gapThem: document.getElementById("gap-them"),
    runway: document.getElementById("runway"),
    runner: document.getElementById("runner"),
    chase: document.getElementById("chase"),
    hazard: document.getElementById("hazard"),
    laneHint: document.getElementById("lane-hint"),
    qte: document.getElementById("qte"),
    qtePrompt: document.getElementById("qte-prompt"),
    qteTarget: document.getElementById("qte-target"),
    qteTimer: document.getElementById("qte-timer-fill"),
    flash: document.getElementById("flash"),
    wall: document.querySelector(".wall"),
    skinGrid: document.getElementById("skin-grid"),
    iapGrid: document.getElementById("iap-grid"),
    premiumGrid: document.getElementById("premium-grid"),
    overTitle: document.getElementById("over-title"),
    overScore: document.getElementById("over-score"),
    overMeta: document.getElementById("over-meta"),
    overCoins: document.getElementById("over-coins"),
    titleBest: document.getElementById("title-best"),
    toast: document.getElementById("toast"),
    adBanner: document.getElementById("ad-banner"),
    adCopy: document.getElementById("ad-copy"),
    btnRemoveAds: document.getElementById("btn-remove-ads"),
    iapModal: document.getElementById("iap-modal"),
    iapTitle: document.getElementById("iap-title"),
    iapDesc: document.getElementById("iap-desc"),
    iapPrice: document.getElementById("iap-price"),
    iapConfirm: document.getElementById("iap-confirm"),
    iapCancel: document.getElementById("iap-cancel"),
    products: [...document.querySelectorAll(".product")],
  };

  const defaultSave = () => ({
    coins: 80,
    best: 0,
    ownedSkins: ["cyan"],
    equippedSkin: "cyan",
    adsRemoved: false,
    boughtPacks: [],
  });

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      return { ...defaultSave(), ...JSON.parse(raw) };
    } catch {
      return defaultSave();
    }
  }

  function writeSave() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  }

  let save = loadSave();

  const state = {
    running: false,
    distance: 0,
    streak: 0,
    bestStreak: 0,
    solved: 0,
    runCoins: 0,
    gap: 0.72,
    playerSpeed: 1,
    chaseSpeed: 0.78,
    scroll: 0,
    lane: 1,
    sprinting: false,
    nextQteAt: 0,
    nextHazardAt: 0,
    qte: null,
    hazard: null,
    raf: 0,
    lastTs: 0,
    toastTimer: 0,
    boostUntil: 0,
    pendingIap: null,
  };

  let audioCtx = null;

  function showScreen(name) {
    Object.entries(screens).forEach(([key, el]) => {
      if (!el) return;
      const active = key === name;
      el.hidden = !active;
      el.classList.toggle("is-active", active);
    });
    refreshAds();
  }

  function clamp(n, a, b) {
    return Math.max(a, Math.min(b, n));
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
    state.toastTimer = setTimeout(() => els.toast.classList.remove("is-on"), 900);
  }

  function refreshCoinsUI() {
    els.titleCoins.textContent = String(save.coins);
    els.shopCoins.textContent = String(save.coins);
    if (els.hudCoins) els.hudCoins.textContent = String(save.coins + (state.running ? state.runCoins : 0));
  }

  function refreshTitleBest() {
    if (save.best > 0) {
      els.titleBest.hidden = false;
      els.titleBest.textContent = `Best getaway · ${save.best} mi`;
    } else {
      els.titleBest.hidden = true;
    }
  }

  function applySkin() {
    const skin = SKINS.find((s) => s.id === save.equippedSkin) || SKINS[0];
    document.documentElement.style.setProperty("--skin-accent", skin.accent);
    document.documentElement.style.setProperty("--skin-torso", skin.torso);
    const hero = document.querySelector(".human.hero");
    if (hero) {
      hero.style.setProperty("--skin-accent", skin.accent);
      hero.style.setProperty("--skin-torso", skin.torso);
    }
  }

  function refreshAds() {
    const show = !save.adsRemoved && screens.game.classList.contains("is-active");
    els.adBanner.hidden = !show;
    if (show) {
      els.adCopy.textContent = AD_LINES[Math.floor(Math.random() * AD_LINES.length)];
    }
  }

  function renderShop() {
    els.skinGrid.innerHTML = "";
    SKINS.forEach((skin) => {
      const owned = save.ownedSkins.includes(skin.id);
      const equipped = save.equippedSkin === skin.id;
      const card = document.createElement("button");
      card.type = "button";
      card.className = `skin-card${equipped ? " is-equipped" : ""}`;
      card.innerHTML = `
        <span class="skin-swatch" style="background:linear-gradient(180deg,${skin.accent},${skin.torso})"></span>
        <span class="skin-name">${skin.name}</span>
        <span class="skin-meta">${equipped ? "Equipped" : owned ? "Owned" : `${skin.price} coins`}</span>
      `;
      card.addEventListener("click", () => {
        if (owned) {
          save.equippedSkin = skin.id;
          writeSave();
          applySkin();
          renderShop();
          toast("Skin equipped", "good");
          return;
        }
        if (save.coins < skin.price) {
          toast("Need more coins", "bad");
          return;
        }
        save.coins -= skin.price;
        save.ownedSkins.push(skin.id);
        save.equippedSkin = skin.id;
        writeSave();
        applySkin();
        refreshCoinsUI();
        renderShop();
        toast("Skin unlocked", "good");
        beep(680, 0.1, "sine", 0.04);
      });
      els.skinGrid.appendChild(card);
    });

    els.iapGrid.innerHTML = "";
    COIN_PACKS.forEach((pack) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "iap-card-btn";
      card.innerHTML = `
        <span class="iap-name">${pack.name}</span>
        <span class="iap-meta">+${pack.coins} coins</span>
        <span class="iap-tag">${pack.price}</span>
      `;
      card.addEventListener("click", () => openIap(pack));
      els.iapGrid.appendChild(card);
    });

    els.premiumGrid.innerHTML = "";
    const prem = document.createElement("button");
    prem.type = "button";
    prem.className = "iap-card-btn";
    prem.disabled = save.adsRemoved;
    prem.innerHTML = `
      <span class="iap-name">${REMOVE_ADS.name}</span>
      <span class="iap-meta">${save.adsRemoved ? "Owned" : "No more banners"}</span>
      <span class="iap-tag">${save.adsRemoved ? "✓" : REMOVE_ADS.price}</span>
    `;
    if (!save.adsRemoved) prem.addEventListener("click", () => openIap(REMOVE_ADS));
    els.premiumGrid.appendChild(prem);
    refreshCoinsUI();
  }

  function openIap(item) {
    state.pendingIap = item;
    els.iapTitle.textContent = item.name;
    els.iapDesc.textContent = item.blurb || (item.coins ? `Adds ${item.coins} Vice Coins.` : "");
    els.iapPrice.textContent = item.price;
    els.iapModal.hidden = false;
  }

  function closeIap() {
    state.pendingIap = null;
    els.iapModal.hidden = true;
  }

  function confirmIap() {
    const item = state.pendingIap;
    if (!item) return;
    if (item.id === "remove_ads") {
      save.adsRemoved = true;
      writeSave();
      refreshAds();
      renderShop();
      toast("Ads removed", "good");
    } else if (item.coins) {
      save.coins += item.coins;
      if (!save.boughtPacks.includes(item.id)) save.boughtPacks.push(item.id);
      writeSave();
      refreshCoinsUI();
      renderShop();
      toast(`+${item.coins} coins`, "good");
    }
    beep(720, 0.12, "triangle", 0.04);
    closeIap();
  }

  function difficulty() {
    const t = state.distance / 140;
    return {
      unlock: Math.min(MOVES.length, 3 + Math.floor(t / 5)),
      qteWindow: Math.max(1300, 2800 - t * 40),
      qteGap: Math.max(1600, 3200 - t * 50),
      chaseCreep: 0.035 + Math.min(0.06, t * 0.002),
      hazardGap: Math.max(2200, 4200 - t * 40),
    };
  }

  function updateHud() {
    els.score.textContent = String(Math.floor(state.distance));
    els.combo.textContent = `×${state.streak}`;
    refreshCoinsUI();
    const gapPct = clamp(state.gap, 0, 1) * 100;
    els.gapFill.style.width = `${gapPct}%`;
    els.gapThem.style.left = "8%";
    els.gapYou.style.left = `${8 + gapPct * 0.84}%`;
  }

  function layoutActors() {
    const gap = clamp(state.gap, 0, 1);
    els.chase.style.left = `${6 + (1 - gap) * 16}%`;
    const laneX = 46 + state.lane * 10;
    els.runner.style.left = `${laneX + gap * 10}%`;
  }

  function setBoost(on) {
    els.runner.classList.toggle("is-boosting", on || state.sprinting);
    els.runner.classList.toggle("is-sprinting", true);
    els.runway.classList.toggle("is-boost", on || state.sprinting);
    document.documentElement.style.setProperty(
      "--run-speed",
      String(state.playerSpeed * (state.sprinting ? 1.15 : 1))
    );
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
    state.qte = { id: want.id, label: want.label, born: now, window: qteWindow };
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
      const boost = 0.28 + Math.min(0.4, state.streak * 0.05);
      state.playerSpeed = clamp(state.playerSpeed + boost, 1, 3.2);
      state.gap = clamp(state.gap + 0.18 + state.streak * 0.012, 0.15, GAP_SAFE);
      state.boostUntil = performance.now() + 1100;
      state.distance += 24 + state.streak * 6;
      state.runCoins += 4 + Math.min(8, state.streak);
      setBoost(true);
      flash("good");
      if (state.qte.id === "jump") {
        els.runner.classList.add("is-jumping");
        setTimeout(() => els.runner.classList.remove("is-jumping"), 380);
      }
      if (state.qte.id === "slide") {
        els.runner.classList.add("is-sliding");
        setTimeout(() => els.runner.classList.remove("is-sliding"), 420);
      }
      toast(state.streak > 2 ? `Nitro ×${state.streak}` : "Clean hit", "good");
      beep(640 + Math.min(state.streak, 8) * 40, 0.09, "sawtooth", 0.04);
    } else {
      state.streak = 0;
      state.playerSpeed = clamp(state.playerSpeed - 0.12, 0.9, 3.2);
      state.gap = clamp(state.gap - 0.08, GAP_CATCH, GAP_SAFE);
      els.runway.classList.add("is-shake");
      setTimeout(() => els.runway.classList.remove("is-shake"), 280);
      flash("bad");
      toast(reason || "Missed cue", "bad");
      beep(150, 0.14, "triangle", 0.035);
      setBoost(false);
    }

    updateHud();
    layoutActors();
    setTimeout(() => {
      hideQte();
      if (state.running) {
        const { qteGap } = difficulty();
        state.nextQteAt = performance.now() + qteGap * (0.85 + Math.random() * 0.35);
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
    // Wrong tap: soft penalty but keep cue alive for another try
    state.gap = clamp(state.gap - 0.04, GAP_CATCH, GAP_SAFE);
    toast("Wrong move — try again", "bad");
    beep(200, 0.08, "triangle", 0.03);
    updateHud();
    layoutActors();
  }

  function spawnHazard(now) {
    if (state.hazard) return;
    const lane = LANES[Math.floor(Math.random() * LANES.length)];
    state.hazard = { lane, born: now, life: 2200 };
    els.hazard.hidden = false;
    els.hazard.className = "hazard is-cone";
    els.hazard.style.left = `${48 + lane * 12}%`;
  }

  function clearHazard() {
    state.hazard = null;
    els.hazard.hidden = true;
  }

  function setLane(lane) {
    state.lane = clamp(lane, 0, 2);
    layoutActors();
    els.laneHint.classList.add("is-gone");
    beep(380, 0.04, "sine", 0.025);
  }

  function tick(ts) {
    if (!state.running) return;
    if (!state.lastTs) state.lastTs = ts;
    const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
    state.lastTs = ts;

    const { chaseCreep, hazardGap } = difficulty();
    const sprintMul = state.sprinting ? 1.2 : 1;
    const effectiveSpeed = state.playerSpeed * sprintMul;
    const net = effectiveSpeed - (state.chaseSpeed + chaseCreep * (1.05 - state.gap));
    state.gap = clamp(state.gap + net * dt * 0.16, 0, 1);
    state.distance += effectiveSpeed * dt * 26;
    state.scroll -= 130 * effectiveSpeed * dt;
    document.documentElement.style.setProperty("--scroll-x", `${state.scroll}px`);

    if (ts > state.boostUntil && !state.sprinting) {
      state.playerSpeed = clamp(state.playerSpeed - dt * 0.22, 1, 3.2);
      setBoost(false);
    } else {
      setBoost(true);
    }

    // Gentle chase ramp
    state.chaseSpeed = 0.72 + Math.min(0.35, state.distance / 1400);

    if (!state.qte && ts >= state.nextQteAt) spawnQte(ts);
    if (!state.hazard && ts >= state.nextHazardAt) spawnHazard(ts);

    if (state.qte) {
      const left = clamp(1 - (ts - state.qte.born) / state.qte.window, 0, 1);
      els.qteTimer.style.transform = `scaleX(${left})`;
      if (left <= 0) resolveQte(false, "Too slow");
    }

    if (state.hazard) {
      const age = ts - state.hazard.born;
      if (age > state.hazard.life) {
        clearHazard();
        state.nextHazardAt = ts + hazardGap;
      } else if (Math.abs(state.hazard.lane - state.lane) < 0.1 && age > 400 && age < 1600) {
        // Hit hazard
        state.gap = clamp(state.gap - 0.07, GAP_CATCH, GAP_SAFE);
        state.playerSpeed = clamp(state.playerSpeed - 0.1, 0.9, 3.2);
        flash("bad");
        toast("Hit debris", "bad");
        els.runway.classList.add("is-shake");
        setTimeout(() => els.runway.classList.remove("is-shake"), 250);
        clearHazard();
        state.nextHazardAt = ts + hazardGap;
        beep(140, 0.1, "sawtooth", 0.03);
      }
    }

    // Passive coin drip while surviving
    state.runCoins += dt * 0.55 * (1 + state.streak * 0.08);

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
    clearHazard();
    clearToast();
    state.running = true;
    state.distance = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.solved = 0;
    state.runCoins = 0;
    state.gap = 0.74;
    state.playerSpeed = 1.12;
    state.chaseSpeed = 0.76;
    state.scroll = 0;
    state.lane = 1;
    state.sprinting = false;
    state.lastTs = 0;
    state.boostUntil = 0;
    state.nextQteAt = performance.now() + 1400;
    state.nextHazardAt = performance.now() + 2500;
    els.runner.classList.add("is-sprinting");
    els.laneHint.classList.remove("is-gone");
    els.sprint.classList.remove("is-held");
    setBoost(false);
    applySkin();
    updateHud();
    layoutActors();
    showScreen("game");
    cancelAnimationFrame(state.raf);
    state.raf = requestAnimationFrame(tick);
    beep(420, 0.1, "sawtooth", 0.035);
  }

  function endRun() {
    state.running = false;
    state.sprinting = false;
    cancelAnimationFrame(state.raf);
    hideQte();
    clearHazard();
    clearToast();
    els.runner.classList.remove("is-sprinting", "is-boosting", "is-jumping", "is-sliding");
    const dist = Math.floor(state.distance);
    const earned = Math.max(5, Math.floor(state.runCoins) + state.solved * 3);
    const record = dist > save.best;
    save.coins += earned;
    if (record) save.best = dist;
    writeSave();
    els.overTitle.textContent = record ? "New getaway record." : "Busted.";
    els.overScore.textContent = String(dist);
    els.overMeta.textContent = `Streak ×${state.bestStreak} · ${state.solved} cues · best ${save.best} mi`;
    els.overCoins.textContent = `+${earned} Vice Coins`;
    refreshCoinsUI();
    refreshTitleBest();
    showScreen("over");
    // Interstitial-style ad tease on title return if ads enabled
    beep(record ? 700 : 180, 0.2, "triangle", 0.04);
  }

  function openShop() {
    renderShop();
    showScreen("shop");
  }

  // Title / nav
  els.start.addEventListener("click", startRun);
  els.again.addEventListener("click", startRun);
  els.how.addEventListener("click", () => showScreen("how"));
  els.howBack.addEventListener("click", () => showScreen("title"));
  els.shop.addEventListener("click", openShop);
  els.wallet.addEventListener("click", openShop);
  els.shopBack.addEventListener("click", () => showScreen("title"));
  els.overShop.addEventListener("click", openShop);
  els.home.addEventListener("click", () => {
    hideQte();
    clearHazard();
    showScreen("title");
  });
  els.btnRemoveAds.addEventListener("click", () => openIap(REMOVE_ADS));
  els.iapConfirm.addEventListener("click", confirmIap);
  els.iapCancel.addEventListener("click", closeIap);

  els.products.forEach((btn) => {
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      answer(btn.dataset.id);
    });
  });

  // Lane dodge: tap left/right half of runway
  els.runway.addEventListener("pointerdown", (e) => {
    if (!state.running) return;
    if (e.target.closest(".product") || e.target.closest(".qte")) return;
    const rect = els.runway.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    if (x < 0.38) setLane(state.lane - 1);
    else if (x > 0.62) setLane(state.lane + 1);
  });

  const setSprint = (on) => {
    if (!state.running) return;
    state.sprinting = on;
    els.sprint.classList.toggle("is-held", on);
    setBoost(on || performance.now() < state.boostUntil);
  };
  els.sprint.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    setSprint(true);
  });
  els.sprint.addEventListener("pointerup", () => setSprint(false));
  els.sprint.addEventListener("pointerleave", () => setSprint(false));
  els.sprint.addEventListener("pointercancel", () => setSprint(false));

  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") setLane(state.lane - 1);
    if (e.key === "ArrowRight") setLane(state.lane + 1);
    if (e.key === "Shift") setSprint(true);
    if (!state.running) {
      if ((e.key === "Enter" || e.key === " ") && !screens.game.classList.contains("is-active")) {
        startRun();
      }
      return;
    }
    const map = { "1": "drift", "2": "jump", "3": "swerve", "4": "boost", "5": "slide", "6": "hack" };
    if (map[e.key]) answer(map[e.key]);
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "Shift") setSprint(false);
  });

  applySkin();
  refreshCoinsUI();
  refreshTitleBest();
  refreshAds();
  showScreen("title");
})();
