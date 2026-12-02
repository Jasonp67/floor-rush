(() => {
  "use strict";

  if (!window.THREE) {
    console.error("Three.js failed to load");
    return;
  }

  const THREE = window.THREE;
  const SAVE_KEY = "vice-rush-3d-v1";
  const LANES = [-1, 0, 1];
  const LANE_X = 2.2;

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
    gameStage: document.getElementById("game-stage"),
    titleStage: document.getElementById("title-stage"),
  };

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
    speed: 18,
    boost: 0,
    lane: 0,
    x: 0,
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
    raf: 0,
    lastTs: 0,
    pendingIap: null,
    toastTimer: 0,
    clock: new THREE.Clock(),
  };

  let audioCtx = null;
  let world = null;
  let titleWorld = null;

  function skin() {
    return SKINS.find((s) => s.id === save.equippedSkin) || SKINS[0];
  }

  function hex(c) {
    return new THREE.Color(c);
  }

  function makeHuman(accent, torso, opts = {}) {
    const g = new THREE.Group();
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.12, 0.45),
      new THREE.MeshStandardMaterial({
        color: hex(accent),
        emissive: hex(accent),
        emissiveIntensity: 0.55,
        metalness: 0.4,
        roughness: 0.35,
      })
    );
    board.position.y = 0.08;
    g.add(board);

    const legMat = new THREE.MeshStandardMaterial({ color: hex(torso), roughness: 0.6 });
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.28), legMat);
    torsoMesh.position.y = 0.55;
    g.add(torsoMesh);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xf0c2a0, roughness: 0.7 })
    );
    head.position.y = 0.95;
    g.add(head);

    const hair = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.1, 0.3),
      new THREE.MeshStandardMaterial({
        color: hex(accent),
        emissive: hex(accent),
        emissiveIntensity: 0.4,
      })
    );
    hair.position.y = 1.08;
    g.add(hair);

    [-0.14, 0.14].forEach((x, i) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 0.14), legMat);
      leg.position.set(x, 0.28, 0);
      leg.name = i === 0 ? "legL" : "legR";
      g.add(leg);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.1), legMat);
      arm.position.set(x * 1.5, 0.62, 0);
      arm.name = i === 0 ? "armL" : "armR";
      g.add(arm);
    });

    if (opts.hat) {
      const hat = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.1, 0.34),
        new THREE.MeshStandardMaterial({ color: 0x1a1224 })
      );
      hat.position.y = 1.14;
      g.add(hat);
    }

    g.scale.setScalar(opts.scale || 1);
    return g;
  }

  function makeBuilding(x, z, w, h, d, color, emissive) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({
        color: hex(color),
        emissive: hex(emissive),
        emissiveIntensity: 0.25,
        roughness: 0.85,
        metalness: 0.1,
      })
    );
    mesh.position.set(x, h / 2, z);
    return mesh;
  }

  function makePalm(x, z) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.14, 2.4, 6),
      new THREE.MeshStandardMaterial({ color: 0x3a2a1a })
    );
    trunk.position.y = 1.2;
    g.add(trunk);
    const leaves = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x1a4028, flatShading: true })
    );
    leaves.position.y = 2.5;
    leaves.scale.set(1.3, 0.55, 1.3);
    g.add(leaves);
    g.position.set(x, 0, z);
    return g;
  }

  function makeCoin() {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16),
      new THREE.MeshStandardMaterial({
        color: 0xffd36a,
        emissive: 0xffb347,
        emissiveIntensity: 0.6,
        metalness: 0.8,
        roughness: 0.25,
      })
    );
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  }

  function makeBarrier() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.55, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xff7a45, emissive: 0xff3b00, emissiveIntensity: 0.2 })
    );
    body.position.y = 0.3;
    g.add(body);
    return g;
  }

  function makeSign() {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 2.2, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x222033 })
    );
    pole.position.y = 1.1;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.45, 0.12),
      new THREE.MeshStandardMaterial({
        color: 0x2de2e6,
        emissive: 0x2de2e6,
        emissiveIntensity: 0.55,
      })
    );
    board.position.y = 2.1;
    g.add(pole, board);
    return g;
  }

  function createWorld(container, preview) {
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x1a0a28, preview ? 12 : 18, preview ? 40 : 70);
    scene.background = new THREE.Color(0x1a0a28);

    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);
    camera.position.set(0, preview ? 3.2 : 4.2, preview ? 8 : 10);
    camera.lookAt(0, 1.2, preview ? -4 : -6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xff9ad5, 0x1a1224, 0.85);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xff7a45, 1.1);
    sun.position.set(-6, 10, 4);
    scene.add(sun);
    const neonA = new THREE.PointLight(0xff2d95, 2.2, 40);
    neonA.position.set(-6, 3, -8);
    scene.add(neonA);
    const neonB = new THREE.PointLight(0x2de2e6, 2.0, 40);
    neonB.position.set(6, 3, -12);
    scene.add(neonB);

    // ground / road
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x161022,
      roughness: 0.92,
      metalness: 0.05,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(8, 200), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.z = -70;
    scene.add(road);

    const shoulderL = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 200),
      new THREE.MeshStandardMaterial({ color: 0x2a1838, roughness: 1 })
    );
    shoulderL.rotation.x = -Math.PI / 2;
    shoulderL.position.set(-10, -0.02, -70);
    scene.add(shoulderL);
    const shoulderR = shoulderL.clone();
    shoulderR.position.x = 10;
    scene.add(shoulderR);

    // lane markers as thin boxes recycled
    const laneGroup = new THREE.Group();
    scene.add(laneGroup);
    for (let i = 0; i < 40; i++) {
      [-1.1, 1.1].forEach((x) => {
        const mark = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.02, 1.2),
          new THREE.MeshStandardMaterial({
            color: 0xffe678,
            emissive: 0xaa8800,
            emissiveIntensity: 0.35,
          })
        );
        mark.position.set(x, 0.02, -i * 4);
        laneGroup.add(mark);
      });
    }

    // city + palms
    const props = new THREE.Group();
    scene.add(props);
    for (let i = 0; i < 24; i++) {
      const z = -i * 8 - 4;
      const h = 4 + (i % 5) * 2.2;
      props.add(makeBuilding(-7.5 - (i % 3), z, 2.5 + (i % 2), h, 3, i % 2 ? "#3a1548" : "#241033", i % 2 ? "#ff2d95" : "#2de2e6"));
      props.add(makeBuilding(7.5 + (i % 3), z - 2, 2.8, h + 1, 3.2, i % 2 ? "#241033" : "#3a1548", i % 2 ? "#2de2e6" : "#ff2d95"));
      if (i % 2 === 0) {
        props.add(makePalm(-4.6, z - 1));
        props.add(makePalm(4.6, z - 3));
      }
    }

    // sunset backdrop plane
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 28),
      new THREE.MeshBasicMaterial({ color: 0x5a1748 })
    );
    sky.position.set(0, 10, -95);
    scene.add(sky);

    const player = makeHuman(skin().accent, skin().torso);
    player.position.set(0, 0, 0);
    scene.add(player);

    const entityRoot = new THREE.Group();
    scene.add(entityRoot);

    function resize() {
      const w = container.clientWidth || 360;
      const h = container.clientHeight || (preview ? 220 : 640);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
    resize();

    return {
      scene,
      camera,
      renderer,
      player,
      laneGroup,
      props,
      entityRoot,
      neonA,
      neonB,
      resize,
      preview,
      render() {
        renderer.render(scene, camera);
      },
      dispose() {
        renderer.dispose();
        container.innerHTML = "";
      },
    };
  }

  function showScreen(name) {
    Object.entries(screens).forEach(([key, el]) => {
      const on = key === name;
      el.hidden = !on;
      el.classList.toggle("is-active", on);
    });
    refreshAds();
    if (name === "title") ensureTitleWorld();
    if (name === "game") {
      // game world created on start
    }
  }

  function ensureTitleWorld() {
    if (!titleWorld) {
      titleWorld = createWorld(els.titleStage, true);
      // heat figures behind
      const cop1 = makeHuman("#ff3b6b", "#8a1f38", { scale: 0.85, hat: true });
      cop1.position.set(-2.2, 0, -3);
      titleWorld.scene.add(cop1);
      const cop2 = makeHuman("#ff3b6b", "#8a1f38", { scale: 0.75, hat: true });
      cop2.position.set(-3.2, 0, -4.5);
      titleWorld.scene.add(cop2);
      titleLoop();
    } else {
      titleWorld.resize();
      applyPlayerSkin(titleWorld.player);
    }
  }

  let titleRaf = 0;
  function titleLoop() {
    if (!titleWorld || !screens.title.classList.contains("is-active")) return;
    const t = performance.now() / 1000;
    titleWorld.player.position.x = Math.sin(t * 1.5) * 0.8;
    titleWorld.player.rotation.y = Math.sin(t) * 0.15;
    titleWorld.laneGroup.children.forEach((m, i) => {
      m.position.z += 0.08;
      if (m.position.z > 6) m.position.z -= 160;
    });
    titleWorld.neonA.intensity = 1.8 + Math.sin(t * 3) * 0.4;
    titleWorld.render();
    titleRaf = requestAnimationFrame(titleLoop);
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
    const onMenu =
      screens.title.classList.contains("is-active") ||
      screens.over.classList.contains("is-active");
    const show = !save.adsRemoved && onMenu;
    els.adBanner.hidden = !show;
    if (show) els.adCopy.textContent = AD_LINES[Math.floor(Math.random() * AD_LINES.length)];
  }

  function applyPlayerSkin(player) {
    const s = skin();
    player.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      // board / hair emissive accents roughly by geometry size
      if (obj.geometry?.type === "BoxGeometry") {
        const p = obj.geometry.parameters;
        if (p && p.width > 0.9) {
          obj.material.color = hex(s.accent);
          if ("emissive" in obj.material) {
            obj.material.emissive = hex(s.accent);
            obj.material.emissiveIntensity = 0.55;
          }
        } else if (p && p.height > 0.4 && p.width < 0.5) {
          obj.material.color = hex(s.torso);
        } else if (p && p.height < 0.15 && p.width > 0.25) {
          obj.material.color = hex(s.accent);
          if ("emissive" in obj.material) {
            obj.material.emissive = hex(s.accent);
            obj.material.emissiveIntensity = 0.4;
          }
        } else if (obj.material.color && obj.material.color.getHex() !== 0xf0c2a0) {
          // limbs
          if (p && p.width < 0.2) obj.material.color = hex(s.torso);
        }
      }
    });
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
          if (world) applyPlayerSkin(world.player);
          if (titleWorld) applyPlayerSkin(titleWorld.player);
          renderShop();
          toast("Skin equipped", "good");
          return;
        }
        if (save.coins < s.price) return toast("Need more coins", "bad");
        save.coins -= s.price;
        save.ownedSkins.push(s.id);
        save.equippedSkin = s.id;
        writeSave();
        refreshCoins();
        if (world) applyPlayerSkin(world.player);
        if (titleWorld) applyPlayerSkin(titleWorld.player);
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

  function clearEntities() {
    if (!world) return;
    state.entities.forEach((e) => {
      world.entityRoot.remove(e.mesh);
    });
    state.entities = [];
  }

  function spawnEntity() {
    const roll = Math.random();
    const lane = LANES[Math.floor(Math.random() * 3)];
    const z = -55 - Math.random() * 10;
    let type = "coin";
    let mesh;
    if (roll < 0.42) {
      type = "coin";
      mesh = makeCoin();
      mesh.position.y = 1.1;
    } else if (roll < 0.68) {
      type = "barrier";
      mesh = makeBarrier();
    } else if (roll < 0.86) {
      type = "sign";
      mesh = makeSign();
    } else {
      type = "cop";
      mesh = makeHuman("#ff3b6b", "#8a1f38", { scale: 0.95, hat: true });
    }
    mesh.position.x = lane * LANE_X;
    mesh.position.z = z;
    world.entityRoot.add(mesh);
    state.entities.push({ type, lane, mesh, tall: type === "sign" || type === "cop" });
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
    state.vy = 9;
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

  function update(dt, now) {
    const boostMul = 1 + state.boost * 0.85;
    state.speed = 16 + Math.min(18, state.distance * 0.01);
    const vel = state.speed * boostMul;
    state.distance += vel * dt * 2.2;
    state.boost = Math.max(0, state.boost - dt * 0.2);

    // scroll world toward camera by moving entities & lane marks
    world.laneGroup.children.forEach((m) => {
      m.position.z += vel * dt;
      if (m.position.z > 8) m.position.z -= 160;
    });
    world.props.children.forEach((m) => {
      m.position.z += vel * dt * 0.95;
      if (m.position.z > 12) m.position.z -= 200;
    });

    const targetX = state.lane * LANE_X;
    state.x += (targetX - state.x) * Math.min(1, dt * 12);
    world.player.position.x = state.x;

    if (!state.grounded) {
      state.vy -= 22 * dt;
      state.y += state.vy * dt;
      if (state.flipping) {
        state.flipRot += 10 * dt;
        world.player.rotation.x = -state.flipRot;
      }
      if (state.y <= 0) {
        state.y = 0;
        state.vy = 0;
        state.grounded = true;
        world.player.rotation.x = 0;
        if (state.flipping && Math.abs(state.flipRot) > 4.2) {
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
    world.player.position.y = state.y;

    if (state.sliding) {
      world.player.scale.y = 0.55;
      world.player.position.y = state.y - 0.15;
      if (now > state.slideUntil) {
        state.sliding = false;
        world.player.scale.y = 1;
      }
    } else if (state.grounded) {
      world.player.scale.y = 1;
    }

    // animate limbs lightly
    const swing = Math.sin(now / 90) * 0.35;
    const legL = world.player.getObjectByName("legL");
    const legR = world.player.getObjectByName("legR");
    if (legL && legR && state.grounded && !state.sliding) {
      legL.rotation.x = swing;
      legR.rotation.x = -swing;
    }

    state.entities.forEach((e) => {
      e.mesh.position.z += vel * dt;
      if (e.type === "coin") e.mesh.rotation.z += dt * 4;
    });
    state.entities = state.entities.filter((e) => {
      if (e.mesh.position.z > 6) {
        world.entityRoot.remove(e.mesh);
        return false;
      }
      return true;
    });

    if (now > state.spawnAt) {
      spawnEntity();
      if (Math.random() < 0.4) spawnEntity();
      state.spawnAt = now + Math.max(320, 820 - state.distance * 0.4);
    }

    // collisions
    for (const e of state.entities) {
      const z = e.mesh.position.z;
      if (z < -1.2 || z > 1.6) continue;
      if (e.lane !== state.lane) continue;
      if (e.type === "coin") {
        state.coinsRun += 1;
        world.entityRoot.remove(e.mesh);
        e.mesh.position.z = 99;
        beep(880, 0.04, "sine", 0.03);
        continue;
      }
      if (now < state.invulnUntil) continue;
      if (e.type === "barrier" && !state.grounded) continue;
      if (e.type === "sign" && state.sliding) continue;
      state.hits += 1;
      state.boost = 0;
      state.invulnUntil = now + 900;
      toast(e.type === "cop" ? "Heat hit" : "Crash", "bad");
      beep(140, 0.12, "sawtooth");
      world.entityRoot.remove(e.mesh);
      e.mesh.position.z = 99;
      if (state.hits >= 3) {
        endRun();
        return;
      }
    }

    // camera follow
    world.camera.position.x += (state.x * 0.35 - world.camera.position.x) * 0.08;
    world.camera.lookAt(state.x * 0.4, 1.3 + state.y * 0.3, -6);

    world.neonA.intensity = 2 + Math.sin(now / 200) * 0.35;
    world.neonB.intensity = 1.8 + Math.cos(now / 180) * 0.35;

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
    world.render();
    state.raf = requestAnimationFrame(frame);
  }

  function startRun() {
    ensureAudio();
    cancelAnimationFrame(titleRaf);
    if (world) {
      clearEntities();
      world.dispose();
    }
    world = createWorld(els.gameStage, false);
    applyPlayerSkin(world.player);

    state.running = true;
    state.distance = 0;
    state.coinsRun = 0;
    state.flips = 0;
    state.hits = 0;
    state.speed = 16;
    state.boost = 0;
    state.lane = 0;
    state.x = 0;
    state.y = 0;
    state.vy = 0;
    state.grounded = true;
    state.sliding = false;
    state.flipping = false;
    state.flipRot = 0;
    state.invulnUntil = 0;
    state.entities = [];
    state.spawnAt = performance.now() + 600;
    state.lastTs = 0;
    els.touchHint.classList.remove("is-gone");
    showScreen("game");
    // layout after visible
    requestAnimationFrame(() => {
      world.resize();
      cancelAnimationFrame(state.raf);
      state.raf = requestAnimationFrame(frame);
    });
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

  // Input
  let touchStart = null;
  els.gameStage.addEventListener("pointerdown", (e) => {
    touchStart = { x: e.clientX, y: e.clientY };
  });
  els.gameStage.addEventListener("pointerup", (e) => {
    if (!touchStart || !state.running) return;
    const dx = e.clientX - touchStart.x;
    const dy = e.clientY - touchStart.y;
    const adx = Math.abs(dx);
    const ady = Math.abs(dy);
    if (Math.max(adx, ady) < 24) doJump();
    else if (adx > ady) moveLane(dx > 0 ? 1 : -1);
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
    if (world && state.running) world.resize();
    if (titleWorld) titleWorld.resize();
  });

  els.start.onclick = startRun;
  els.again.onclick = startRun;
  els.how.onclick = () => showScreen("how");
  els.howBack.onclick = () => showScreen("title");
  els.shop.onclick = () => {
    renderShop();
    showScreen("shop");
  };
  els.wallet.onclick = () => {
    renderShop();
    showScreen("shop");
  };
  els.shopBack.onclick = () => showScreen("title");
  els.overShop.onclick = () => {
    renderShop();
    showScreen("shop");
  };
  els.home.onclick = () => showScreen("title");
  els.btnRemoveAds.onclick = () => openIap(REMOVE_ADS);
  els.iapConfirm.onclick = confirmIap;
  els.iapCancel.onclick = closeIap;

  refreshCoins();
  refreshBest();
  showScreen("title");
})();
