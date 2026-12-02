(() => {
  "use strict";

  const SAVE_KEY = "vice-rush-surfer-v1";
  const LANES = [-1, 0, 1];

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
    { id: "pack_m", name: "Neon Bundle", coins: 500, price: "$2.99", blurb: "Best value for regular riders." },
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
    "Vice Radio 103.9 — no commercials… wait.",
  ];

  const screens = {
    title: document.getElementById("screen-title"),
    how: document.getElementById("screen-how"),
    shop: document.getElementById("screen-shop"),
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
    left: document.getElementById("btn-left"),
    right: document.getElementById("btn-right"),
    jump: document.getElementById("btn-jump"),
    slide: document.getElementById("btn-slide"),
    titleCoins: document.getElementById("title-coins"),
    shopCoins: document.getElementById("shop-coins"),
    hudCoins: document.getElementById("hud-coins"),
    hudScore: document.getElementById("hud-score"),
    hudBoost: document.getElementById("hud-boost"),
    titleBest: document.getElementById("title-best"),
    touchHint: document.getElementById("touch-hint"),
    skinGrid: document.getElementById("skin-grid"),
    iapGrid: document.getElementById("iap-grid"),
    premiumGrid: document.getElementById("premium-grid"),
    overTitle: document.getElementById("over-title"),
    overScore: document.getElementById("over-score"),
    overMeta: document.getElementById("over-meta"),
    overCoins: document.getElementById("over-coins"),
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
    canvas: document.getElementById("game"),
    titleCanvas: document.getElementById("title-canvas"),
  };

  const ctx = els.canvas.getContext("2d");
  const tctx = els.titleCanvas.getContext("2d");

  const defaultSave = () => ({
    coins: 100,
    best: 0,
    ownedSkins: ["cyan"],
    equippedSkin: "cyan",
    adsRemoved: false,
  });

  function loadSave() {
    try {
      return { ...defaultSave(), ...JSON.parse(localStorage.getItem(SAVE_KEY) || "{}") };
    } catch {
      return defaultSave();
    }
  }

  let save = loadSave();
  const writeSave = () => localStorage.setItem(SAVE_KEY, JSON.stringify(save));

  const state = {
    running: false,
    distance: 0,
    coinsRun: 0,
    flips: 0,
    hits: 0,
    speed: 280,
    boost: 0,
    lane: 0,
    laneX: 0,
    y: 0,
    vy: 0,
    grounded: true,
    sliding: false,
    slideUntil: 0,
    flipRot: 0,
    flipping: false,
    invulnUntil: 0,
    entities: [],
    spawnAt: 0,
    scroll: 0,
    raf: 0,
    lastTs: 0,
    pendingIap: null,
    toastTimer: 0,
    titleRaf: 0,
  };

  let audioCtx = null;

  function showScreen(name) {
    Object.entries(screens).forEach(([key, el]) => {
      const on = key === name;
      el.hidden = !on;
      el.classList.toggle("is-active", on);
    });
    refreshAds();
    if (name === "title") startTitleLoop();
    else stopTitleLoop();
  }

  function clamp(n, a, b) {
    return Math.max(a, Math.min(b, n));
  }

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx?.state === "suspended") audioCtx.resume();
  }

  function beep(freq, dur = 0.07, type = "sine", gain = 0.035) {
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start(t0);
    o.stop(t0 + dur);
  }

  function toast(msg, kind = "") {
    els.toast.textContent = msg;
    els.toast.className = `toast is-on${kind ? ` is-${kind}` : ""}`;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => els.toast.classList.remove("is-on"), 900);
  }

  function skin() {
    return SKINS.find((s) => s.id === save.equippedSkin) || SKINS[0];
  }

  function refreshCoins() {
    els.titleCoins.textContent = String(save.coins);
    els.shopCoins.textContent = String(save.coins);
    els.hudCoins.textContent = String(save.coins + (state.running ? Math.floor(state.coinsRun) : 0));
  }

  function refreshBest() {
    if (save.best > 0) {
      els.titleBest.hidden = false;
      els.titleBest.textContent = `Best ride · ${save.best}m`;
    } else els.titleBest.hidden = true;
  }

  function refreshAds() {
    const onMenu = screens.title.classList.contains("is-active") || screens.over.classList.contains("is-active");
    const show = !save.adsRemoved && onMenu;
    els.adBanner.hidden = !show;
    if (show) els.adCopy.textContent = AD_LINES[Math.floor(Math.random() * AD_LINES.length)];
  }

  function applySkinVars() {
    const s = skin();
    document.documentElement.style.setProperty("--skin-accent", s.accent);
    document.documentElement.style.setProperty("--skin-torso", s.torso);
  }

  function renderShop() {
    els.skinGrid.innerHTML = "";
    SKINS.forEach((s) => {
      const owned = save.ownedSkins.includes(s.id);
      const equipped = save.equippedSkin === s.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `skin-card${equipped ? " is-equipped" : ""}`;
      btn.innerHTML = `<span class="skin-swatch" style="background:linear-gradient(180deg,${s.accent},${s.torso})"></span>
        <span class="skin-name">${s.name}</span>
        <span class="skin-meta">${equipped ? "Equipped" : owned ? "Owned" : `${s.price} coins`}</span>`;
      btn.onclick = () => {
        if (owned) {
          save.equippedSkin = s.id;
          writeSave();
          applySkinVars();
          renderShop();
          toast("Skin equipped", "good");
          return;
        }
        if (save.coins < s.price) return toast("Need more coins", "bad");
        save.coins -= s.price;
        save.ownedSkins.push(s.id);
        save.equippedSkin = s.id;
        writeSave();
        applySkinVars();
        refreshCoins();
        renderShop();
        toast("Skin unlocked", "good");
        beep(680, 0.1);
      };
      els.skinGrid.appendChild(btn);
    });

    els.iapGrid.innerHTML = "";
    COIN_PACKS.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "iap-card-btn";
      btn.innerHTML = `<span class="iap-name">${p.name}</span><span class="iap-meta">+${p.coins} coins</span><span class="iap-tag">${p.price}</span>`;
      btn.onclick = () => openIap(p);
      els.iapGrid.appendChild(btn);
    });

    els.premiumGrid.innerHTML = "";
    const prem = document.createElement("button");
    prem.type = "button";
    prem.className = "iap-card-btn";
    prem.disabled = save.adsRemoved;
    prem.innerHTML = `<span class="iap-name">${REMOVE_ADS.name}</span>
      <span class="iap-meta">${save.adsRemoved ? "Owned" : "No more banners"}</span>
      <span class="iap-tag">${save.adsRemoved ? "✓" : REMOVE_ADS.price}</span>`;
    if (!save.adsRemoved) prem.onclick = () => openIap(REMOVE_ADS);
    els.premiumGrid.appendChild(prem);
    refreshCoins();
  }

  function openIap(item) {
    state.pendingIap = item;
    els.iapTitle.textContent = item.name;
    els.iapDesc.textContent = item.blurb || "";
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
      toast("Ads removed", "good");
    } else if (item.coins) {
      save.coins += item.coins;
      toast(`+${item.coins} coins`, "good");
    }
    writeSave();
    refreshCoins();
    renderShop();
    refreshAds();
    beep(720, 0.12, "triangle");
    closeIap();
  }

  function resizeCanvas() {
    const parent = els.canvas.parentElement;
    const w = parent.clientWidth || 360;
    const h = parent.clientHeight || 640;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    els.canvas.width = Math.floor(w * dpr);
    els.canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    state.viewW = w;
    state.viewH = h;
  }

  function laneToX(lane) {
    const mid = state.viewW / 2;
    return mid + lane * state.viewW * 0.22;
  }

  function project(z, x) {
    const horizon = state.viewH * 0.34;
    const ground = state.viewH * 0.9;
    const cam = 220;
    const scale = cam / (cam + Math.max(0, z));
    // Near (z≈0) sits on the ground; far shrinks toward the horizon.
    const y = horizon + (ground - horizon) * scale;
    const px = state.viewW / 2 + (x - state.viewW / 2) * scale;
    return { x: px, y, scale };
  }

  function spawnEntity() {
    const roll = Math.random();
    const lane = LANES[Math.floor(Math.random() * 3)];
    const z = 1200 + Math.random() * 200;
    if (roll < 0.45) {
      state.entities.push({ type: "coin", lane, z, taken: false });
    } else if (roll < 0.7) {
      state.entities.push({ type: "barrier", lane, z, tall: false });
    } else if (roll < 0.88) {
      state.entities.push({ type: "sign", lane, z, tall: true });
    } else {
      state.entities.push({ type: "cop", lane, z, tall: true });
    }
  }

  function moveLane(dir) {
    if (!state.running) return;
    state.lane = clamp(state.lane + dir, -1, 1);
    els.touchHint.classList.add("is-gone");
    beep(360, 0.04);
  }

  function doJump() {
    if (!state.running || !state.grounded || state.sliding) return;
    state.grounded = false;
    state.vy = -520;
    state.flipping = true;
    state.flipRot = 0;
    els.touchHint.classList.add("is-gone");
    beep(520, 0.06, "square");
  }

  function doSlide() {
    if (!state.running || !state.grounded) return;
    state.sliding = true;
    state.slideUntil = performance.now() + 520;
    els.touchHint.classList.add("is-gone");
    beep(240, 0.05, "triangle");
  }

  function drawBackground(w, h, scroll) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#2a0a3d");
    g.addColorStop(0.35, "#7a2458");
    g.addColorStop(0.55, "#ff7a45");
    g.addColorStop(0.551, "#1a1224");
    g.addColorStop(1, "#0a0412");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // neon buildings left/right
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = ((i * 180 + scroll * 0.4) % 1400);
      const p = project(z, w / 2 + side * w * 0.55);
      const bw = 70 * p.scale;
      const bh = 180 * p.scale;
      ctx.fillStyle = side < 0 ? "rgba(255,45,149,0.28)" : "rgba(45,226,230,0.22)";
      ctx.fillRect(p.x - bw / 2, p.y - bh, bw, bh);
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      for (let wy = 0; wy < 5; wy++) {
        ctx.fillRect(p.x - bw * 0.3, p.y - bh + 12 + wy * (bh / 6), bw * 0.15, bh * 0.06);
      }
    }

    // palm silhouettes
    for (let i = 0; i < 5; i++) {
      const z = ((i * 260 + scroll * 0.55) % 1300);
      const side = i % 2 ? 1 : -1;
      const p = project(z, w / 2 + side * w * 0.38);
      ctx.fillStyle = "rgba(8,2,16,0.7)";
      ctx.fillRect(p.x - 2 * p.scale, p.y - 90 * p.scale, 4 * p.scale, 90 * p.scale);
      ctx.beginPath();
      ctx.arc(p.x, p.y - 90 * p.scale, 22 * p.scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // road
    const nearL = project(0, w / 2 - w * 0.42);
    const nearR = project(0, w / 2 + w * 0.42);
    const farL = project(1400, w / 2 - w * 0.08);
    const farR = project(1400, w / 2 + w * 0.08);
    ctx.beginPath();
    ctx.moveTo(nearL.x, nearL.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.lineTo(farR.x, farR.y);
    ctx.lineTo(farL.x, farL.y);
    ctx.closePath();
    const road = ctx.createLinearGradient(0, farL.y, 0, nearL.y);
    road.addColorStop(0, "#241433");
    road.addColorStop(1, "#12081c");
    ctx.fillStyle = road;
    ctx.fill();

    // lane lines
    ctx.strokeStyle = "rgba(255,230,120,0.55)";
    ctx.lineWidth = 3;
    for (const lane of [-0.5, 0.5]) {
      ctx.beginPath();
      for (let z = (scroll % 80); z < 1400; z += 80) {
        const a = project(z, w / 2 + lane * w * 0.22);
        const b = project(z + 35, w / 2 + lane * w * 0.22);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
    }
  }

  function drawHuman(x, y, scale, opts) {
    const s = scale;
    const accent = opts.accent;
    const torso = opts.torso;
    const slide = opts.slide;
    const rot = opts.rot || 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    if (slide) ctx.scale(1, 0.55);
    // board
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12 * s;
    ctx.beginPath();
    ctx.ellipse(0, 10 * s, 28 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // legs
    ctx.strokeStyle = torso;
    ctx.lineWidth = 5 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-6 * s, 4 * s);
    ctx.lineTo(-10 * s, 18 * s);
    ctx.moveTo(6 * s, 4 * s);
    ctx.lineTo(10 * s, 18 * s);
    ctx.stroke();
    // torso
    ctx.fillStyle = torso;
    ctx.fillRect(-9 * s, -18 * s, 18 * s, 22 * s);
    // arms
    ctx.beginPath();
    ctx.moveTo(-9 * s, -12 * s);
    ctx.lineTo(-18 * s, 2 * s);
    ctx.moveTo(9 * s, -12 * s);
    ctx.lineTo(18 * s, 2 * s);
    ctx.stroke();
    // head
    ctx.fillStyle = "#f0c2a0";
    ctx.beginPath();
    ctx.arc(0, -26 * s, 9 * s, 0, Math.PI * 2);
    ctx.fill();
    // hair / accent
    ctx.fillStyle = accent;
    ctx.fillRect(-8 * s, -34 * s, 16 * s, 5 * s);
    ctx.restore();
  }

  function drawEntity(ent) {
    const x = laneToX(ent.lane);
    const p = project(ent.z, x);
    if (p.scale < 0.05) return;
    if (ent.type === "coin" && !ent.taken) {
      ctx.save();
      ctx.translate(p.x, p.y - 30 * p.scale);
      ctx.fillStyle = "#ffd36a";
      ctx.shadowColor = "#ffd36a";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, 12 * p.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    if (ent.type === "barrier") {
      ctx.fillStyle = "#ff7a45";
      ctx.fillRect(p.x - 28 * p.scale, p.y - 22 * p.scale, 56 * p.scale, 22 * p.scale);
      ctx.fillStyle = "#fff";
      ctx.fillRect(p.x - 20 * p.scale, p.y - 16 * p.scale, 12 * p.scale, 10 * p.scale);
      return;
    }
    if (ent.type === "sign") {
      ctx.fillStyle = "rgba(45,226,230,0.85)";
      ctx.fillRect(p.x - 36 * p.scale, p.y - 70 * p.scale, 72 * p.scale, 18 * p.scale);
      ctx.fillStyle = "#1a1224";
      ctx.fillRect(p.x - 3 * p.scale, p.y - 55 * p.scale, 6 * p.scale, 55 * p.scale);
      return;
    }
    if (ent.type === "cop") {
      drawHuman(p.x, p.y, p.scale * 0.9, {
        accent: "#ff3b6b",
        torso: "#8a1f38",
        slide: false,
        rot: 0,
      });
    }
  }

  function drawPlayer() {
    const targetX = laneToX(state.lane);
    state.laneX += (targetX - state.laneX) * 0.22;
    const base = project(40, state.laneX);
    const y = base.y + state.y;
    const s = skin();
    drawHuman(state.laneX, y, base.scale * 1.15, {
      accent: s.accent,
      torso: s.torso,
      slide: state.sliding,
      rot: state.flipping ? state.flipRot : 0,
    });
  }

  function update(dt, now) {
    const boostMul = 1 + state.boost * 0.9;
    state.speed = 260 + Math.min(220, state.distance * 0.12);
    const vel = state.speed * boostMul;
    state.distance += (vel * dt) / 8;
    state.scroll += vel * dt;
    state.boost = Math.max(0, state.boost - dt * 0.22);

    if (!state.grounded) {
      state.vy += 1400 * dt;
      state.y += state.vy * dt;
      if (state.flipping) state.flipRot += 10 * dt;
      if (state.y >= 0) {
        state.y = 0;
        state.vy = 0;
        state.grounded = true;
        if (state.flipping && Math.abs(state.flipRot) > 4.5) {
          state.flips += 1;
          state.boost = clamp(state.boost + 0.45, 0, 1);
          state.coinsRun += 6;
          toast("Flip boost", "good");
          beep(700, 0.09, "sawtooth");
        }
        state.flipping = false;
        state.flipRot = 0;
      }
    }

    if (state.sliding && now > state.slideUntil) state.sliding = false;

    // move entities toward camera
    for (const ent of state.entities) {
      ent.z -= vel * dt;
    }
    state.entities = state.entities.filter((e) => e.z > -40 && !e.taken);

    if (now > state.spawnAt) {
      spawnEntity();
      // sometimes a second coin lane
      if (Math.random() < 0.35) spawnEntity();
      state.spawnAt = now + Math.max(280, 700 - state.distance * 0.15);
    }

    // collisions near player depth
    for (const ent of state.entities) {
      if (ent.z < 20 || ent.z > 95) continue;
      if (ent.lane !== state.lane) continue;
      if (ent.type === "coin" && !ent.taken) {
        ent.taken = true;
        state.coinsRun += 1;
        beep(880, 0.04, "sine", 0.03);
        continue;
      }
      if (now < state.invulnUntil) continue;
      const hitLow = ent.type === "barrier" && !state.grounded;
      const hitHigh = ent.type === "sign" && state.sliding;
      if (hitLow || hitHigh) continue;
      if (ent.type === "barrier" || ent.type === "sign" || ent.type === "cop") {
        state.hits += 1;
        state.boost = 0;
        state.invulnUntil = now + 900;
        state.speed *= 0.85;
        toast(ent.type === "cop" ? "Heat hit" : "Crash", "bad");
        beep(140, 0.12, "sawtooth");
        if (state.hits >= 3) endRun();
      }
    }

    els.hudScore.textContent = String(Math.floor(state.distance));
    els.hudBoost.style.width = `${Math.floor(state.boost * 100)}%`;
    refreshCoins();
  }

  function frame(ts) {
    if (!state.running) return;
    if (!state.lastTs) state.lastTs = ts;
    const dt = Math.min(0.033, (ts - state.lastTs) / 1000);
    state.lastTs = ts;
    update(dt, ts);
    if (!state.running) return;
    const w = state.viewW;
    const h = state.viewH;
    drawBackground(w, h, state.scroll);
    const sorted = [...state.entities].sort((a, b) => b.z - a.z);
    for (const ent of sorted) drawEntity(ent);
    drawPlayer();
    state.raf = requestAnimationFrame(frame);
  }

  function startRun() {
    ensureAudio();
    resizeCanvas();
    state.running = true;
    state.distance = 0;
    state.coinsRun = 0;
    state.flips = 0;
    state.hits = 0;
    state.speed = 280;
    state.boost = 0;
    state.lane = 0;
    state.laneX = laneToX(0);
    state.y = 0;
    state.vy = 0;
    state.grounded = true;
    state.sliding = false;
    state.flipping = false;
    state.flipRot = 0;
    state.invulnUntil = 0;
    state.entities = [];
    state.spawnAt = performance.now() + 500;
    state.scroll = 0;
    state.lastTs = 0;
    els.touchHint.classList.remove("is-gone");
    showScreen("game");
    cancelAnimationFrame(state.raf);
    state.raf = requestAnimationFrame(frame);
    beep(440, 0.08);
  }

  function endRun() {
    if (!state.running) return;
    state.running = false;
    cancelAnimationFrame(state.raf);
    const dist = Math.floor(state.distance);
    const earned = Math.max(8, Math.floor(state.coinsRun) + state.flips * 4 + Math.floor(dist / 40));
    const record = dist > save.best;
    save.coins += earned;
    if (record) save.best = dist;
    writeSave();
    els.overTitle.textContent = record ? "New strip record." : "Busted.";
    els.overScore.textContent = String(dist);
    els.overMeta.textContent = `${state.flips} flips · ${state.hits} hits · best ${save.best}m`;
    els.overCoins.textContent = `+${earned} Vice Coins`;
    refreshCoins();
    refreshBest();
    showScreen("over");
    beep(record ? 720 : 180, 0.18, "triangle");
  }

  // Title preview loop
  let titleScroll = 0;
  function drawTitlePreview() {
    const w = els.titleCanvas.width;
    const h = els.titleCanvas.height;
    tctx.clearRect(0, 0, w, h);
    const g = tctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#3b1250");
    g.addColorStop(0.5, "#ff7a45");
    g.addColorStop(0.51, "#1a1224");
    g.addColorStop(1, "#0a0412");
    tctx.fillStyle = g;
    tctx.fillRect(0, 0, w, h);
    titleScroll += 2;
    tctx.fillStyle = "#1a1224";
    tctx.beginPath();
    tctx.moveTo(40, h);
    tctx.lineTo(w - 40, h);
    tctx.lineTo(w * 0.62, h * 0.48);
    tctx.lineTo(w * 0.38, h * 0.48);
    tctx.fill();
    const s = skin();
    // fake draw on title using same proportions
    const x = w * 0.5 + Math.sin(titleScroll / 20) * 18;
    const y = h * 0.72;
    tctx.save();
    tctx.translate(x, y);
    tctx.fillStyle = s.accent;
    tctx.beginPath();
    tctx.ellipse(0, 8, 34, 10, 0, 0, Math.PI * 2);
    tctx.fill();
    tctx.fillStyle = s.torso;
    tctx.fillRect(-10, -22, 20, 26);
    tctx.fillStyle = "#f0c2a0";
    tctx.beginPath();
    tctx.arc(0, -30, 10, 0, Math.PI * 2);
    tctx.fill();
    tctx.restore();
    // heat behind
    tctx.globalAlpha = 0.7;
    tctx.fillStyle = "#ff3b6b";
    tctx.fillRect(w * 0.28, h * 0.62, 14, 28);
    tctx.fillRect(w * 0.22, h * 0.64, 12, 24);
    tctx.globalAlpha = 1;
  }

  function titleLoop() {
    drawTitlePreview();
    state.titleRaf = requestAnimationFrame(titleLoop);
  }
  function startTitleLoop() {
    cancelAnimationFrame(state.titleRaf);
    state.titleRaf = requestAnimationFrame(titleLoop);
  }
  function stopTitleLoop() {
    cancelAnimationFrame(state.titleRaf);
  }

  // Input
  let touchStart = null;
  els.canvas.addEventListener("pointerdown", (e) => {
    touchStart = { x: e.clientX, y: e.clientY, t: performance.now() };
    els.canvas.setPointerCapture(e.pointerId);
  });
  els.canvas.addEventListener("pointerup", (e) => {
    if (!touchStart || !state.running) return;
    const dx = e.clientX - touchStart.x;
    const dy = e.clientY - touchStart.y;
    const adx = Math.abs(dx);
    const ady = Math.abs(dy);
    if (Math.max(adx, ady) < 24) {
      // tap = jump
      doJump();
    } else if (adx > ady) moveLane(dx > 0 ? 1 : -1);
    else if (dy < 0) doJump();
    else doSlide();
    touchStart = null;
  });

  els.left.onclick = () => moveLane(-1);
  els.right.onclick = () => moveLane(1);
  els.jump.onclick = () => doJump();
  els.slide.onclick = () => doSlide();

  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a") moveLane(-1);
    if (e.key === "ArrowRight" || e.key === "d") moveLane(1);
    if (e.key === "ArrowUp" || e.key === "w" || e.key === " ") doJump();
    if (e.key === "ArrowDown" || e.key === "s") doSlide();
  });

  window.addEventListener("resize", () => {
    if (state.running) resizeCanvas();
  });

  els.start.onclick = startRun;
  els.again.onclick = startRun;
  els.how.onclick = () => showScreen("how");
  els.howBack.onclick = () => showScreen("title");
  els.shop.onclick = () => { renderShop(); showScreen("shop"); };
  els.wallet.onclick = () => { renderShop(); showScreen("shop"); };
  els.shopBack.onclick = () => showScreen("title");
  els.overShop.onclick = () => { renderShop(); showScreen("shop"); };
  els.home.onclick = () => showScreen("title");
  els.btnRemoveAds.onclick = () => openIap(REMOVE_ADS);
  els.iapConfirm.onclick = confirmIap;
  els.iapCancel.onclick = closeIap;

  applySkinVars();
  refreshCoins();
  refreshBest();
  showScreen("title");
})();
