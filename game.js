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

  // Cartoon gradient for MeshToonMaterial
  const _toonTex = (() => {
    const data = new Uint8Array([
      90, 90, 110, 255,
      140, 140, 165, 255,
      210, 210, 230, 255,
      255, 255, 255, 255,
    ]);
    const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  })();

  function toon(color, opts = {}) {
    const mat = new THREE.MeshToonMaterial({
      color: hex(color),
      gradientMap: _toonTex,
      ...opts,
    });
    if (opts.emissive) {
      mat.emissive = hex(opts.emissive);
      mat.emissiveIntensity = opts.emissiveIntensity ?? 0.45;
    }
    return mat;
  }

  function outline(mesh, scale = 1.08, color = 0x1a0820) {
    const geo = mesh.geometry;
    if (!geo) return null;
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.BackSide,
    });
    const o = new THREE.Mesh(geo, mat);
    o.scale.setScalar(scale);
    o.userData.isOutline = true;
    return o;
  }

  function addOutlined(parent, mesh, outlineScale = 1.07) {
    parent.add(mesh);
    const o = outline(mesh, outlineScale);
    if (o) {
      o.position.copy(mesh.position);
      o.rotation.copy(mesh.rotation);
      parent.add(o);
      mesh.userData.outline = o;
    }
    return mesh;
  }

  function makeHuman(accent, torso, opts = {}) {
    const g = new THREE.Group();
    g.userData.kind = "human";
    g.userData.accent = accent;
    g.userData.torso = torso;

    // chunky cartoon board
    const board = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.22, 0.7, 4, 10),
      toon(accent, { emissive: accent, emissiveIntensity: 0.65 })
    );
    board.rotation.z = Math.PI / 2;
    board.position.y = 0.16;
    board.scale.set(1, 0.55, 1.1);
    board.userData.part = "board";
    addOutlined(g, board, 1.05);

    const wheelGeo = new THREE.TorusGeometry(0.12, 0.045, 8, 12);
    [-0.32, 0.32].forEach((z, i) => {
      const w = new THREE.Mesh(wheelGeo, toon("#2a2038"));
      w.position.set(0, 0.08, z * 0.15);
      w.rotation.y = Math.PI / 2;
      g.add(w);
    });

    // chibi proportions: big head, round body
    const bodyMat = toon(torso, { emissive: torso, emissiveIntensity: 0.2 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 16), bodyMat);
    body.position.y = 0.72;
    body.scale.set(0.95, 1.05, 0.75);
    body.userData.part = "torso";
    addOutlined(g, body, 1.06);

    const hips = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), bodyMat);
    hips.position.y = 0.42;
    hips.scale.set(1.05, 0.7, 0.8);
    hips.userData.part = "torso";
    addOutlined(g, hips, 1.06);

    const skinMat = toon("#ffd2b0");
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), skinMat);
    head.position.y = 1.22;
    head.userData.part = "head";
    addOutlined(g, head, 1.06);

    // face
    const eyeW = toon("#1a0820");
    const eyeWhite = toon("#ffffff");
    [-0.1, 0.1].forEach((x) => {
      const white = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), eyeWhite);
      white.position.set(x, 1.26, 0.26);
      g.add(white);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), eyeW);
      pupil.position.set(x, 1.26, 0.32);
      g.add(pupil);
    });
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.07, 0.015, 6, 10, Math.PI),
      toon("#e35d7a")
    );
    smile.position.set(0, 1.12, 0.28);
    smile.rotation.x = Math.PI;
    g.add(smile);

    // hair puff
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 12, 12),
      toon(accent, { emissive: accent, emissiveIntensity: 0.5 })
    );
    hair.position.set(0, 1.42, -0.05);
    hair.scale.set(1.05, 0.7, 1);
    hair.userData.part = "hair";
    addOutlined(g, hair, 1.05);

    const limbMat = toon(torso);
    [-0.18, 0.18].forEach((x, i) => {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.22, 4, 8), limbMat);
      leg.position.set(x, 0.28, 0.02);
      leg.name = i === 0 ? "legL" : "legR";
      leg.userData.part = "limb";
      addOutlined(g, leg, 1.08);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.2, 4, 8), limbMat);
      arm.position.set(x * 1.55, 0.78, 0);
      arm.name = i === 0 ? "armL" : "armR";
      arm.userData.part = "limb";
      addOutlined(g, arm, 1.08);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), skinMat);
      hand.position.set(x * 1.55, 0.58, 0.05);
      g.add(hand);
    });

    if (opts.hat) {
      const hat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.38, 0.18, 12),
        toon("#1a1224", { emissive: "#ff2d95", emissiveIntensity: 0.15 })
      );
      hat.position.y = 1.5;
      addOutlined(g, hat, 1.05);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.05, 12), toon("#2a2038"));
      brim.position.y = 1.42;
      g.add(brim);
    }

    g.scale.setScalar(opts.scale || 1);
    return g;
  }

  function makeBuilding(x, z, w, h, d, color, neon) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      toon(color, { emissive: color, emissiveIntensity: 0.08 })
    );
    body.position.y = h / 2;
    addOutlined(g, body, 1.02);

    // windows grid
    const cols = Math.max(2, Math.floor(w * 1.4));
    const rows = Math.max(3, Math.floor(h * 1.1));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (Math.random() < 0.25) continue;
        const lit = Math.random() > 0.35;
        const win = new THREE.Mesh(
          new THREE.PlaneGeometry(0.28, 0.38),
          lit
            ? toon("#ffe9a0", { emissive: "#ffd36a", emissiveIntensity: 0.9 })
            : toon("#3a2a55")
        );
        const side = x < 0 ? 1 : -1;
        win.position.set(
          ((c + 0.5) / cols - 0.5) * (w - 0.5),
          0.7 + r * ((h - 1.2) / rows),
          (d / 2 + 0.02) * (x < 0 ? 1 : -1) * 0 + d / 2 + 0.03
        );
        // face inward toward road
        if (x > 0) {
          win.position.z = -d / 2 - 0.03;
          win.rotation.y = Math.PI;
        }
        g.add(win);
      }
    }

    // neon sign strip
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.7, 0.35, 0.12),
      toon(neon, { emissive: neon, emissiveIntensity: 0.95 })
    );
    sign.position.set(0, h * 0.65, x < 0 ? d / 2 + 0.08 : -d / 2 - 0.08);
    if (x > 0) sign.rotation.y = Math.PI;
    g.add(sign);

    g.position.set(x, 0, z);
    return g;
  }

  function makePalm(x, z) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.18, 2.6, 8),
      toon("#8b5a2b")
    );
    trunk.position.y = 1.3;
    trunk.rotation.z = 0.08;
    addOutlined(g, trunk, 1.05);
    const leafMat = toon("#3dcf7a", { emissive: "#1f8f4d", emissiveIntensity: 0.15 });
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.3, 5), leafMat);
      leaf.position.set(0, 2.55, 0);
      leaf.rotation.z = 0.9;
      leaf.rotation.y = (i / 6) * Math.PI * 2;
      leaf.translateY(0.4);
      g.add(leaf);
    }
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 10), leafMat);
    crown.position.y = 2.6;
    g.add(crown);
    g.position.set(x, 0, z);
    return g;
  }

  function makeCoin() {
    const g = new THREE.Group();
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.1, 20),
      toon("#ffd36a", { emissive: "#ffb347", emissiveIntensity: 0.85 })
    );
    coin.rotation.x = Math.PI / 2;
    addOutlined(g, coin, 1.12);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.12),
      toon("#fff1b0", { emissive: "#ffe678", emissiveIntensity: 1 })
    );
    gem.position.z = 0.02;
    g.add(gem);
    g.position.y = 1.15;
    return g;
  }

  function makeBarrier() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.7, 0.5),
      toon("#ff8a4c", { emissive: "#ff5a1a", emissiveIntensity: 0.35 })
    );
    body.position.y = 0.38;
    addOutlined(g, body, 1.05);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.18, 0.52),
      toon("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.2 })
    );
    stripe.position.y = 0.45;
    g.add(stripe);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.55, 8),
      toon("#ff3b6b", { emissive: "#ff2d95", emissiveIntensity: 0.4 })
    );
    cone.position.set(0, 0.95, 0);
    addOutlined(g, cone, 1.06);
    return g;
  }

  function makeSign() {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.4, 8), toon("#2a2038"));
    pole.position.y = 1.2;
    addOutlined(g, pole, 1.08);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.55, 0.16),
      toon("#2de2e6", { emissive: "#2de2e6", emissiveIntensity: 0.9 })
    );
    board.position.y = 2.25;
    addOutlined(g, board, 1.04);
    const textBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.12, 0.05),
      toon("#14061f")
    );
    textBar.position.set(0, 2.25, 0.1);
    g.add(textBar);
    return g;
  }

  function makeSkyDome() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const c = canvas.getContext("2d");
    const grd = c.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0, "#2b0b4a");
    grd.addColorStop(0.35, "#c43b7a");
    grd.addColorStop(0.55, "#ff8a4c");
    grd.addColorStop(0.7, "#ffd1a1");
    grd.addColorStop(1, "#87e8ff");
    c.fillStyle = grd;
    c.fillRect(0, 0, 512, 512);
    // sun
    const sun = c.createRadialGradient(360, 280, 10, 360, 280, 90);
    sun.addColorStop(0, "#fff4c2");
    sun.addColorStop(0.4, "#ff9a4a");
    sun.addColorStop(1, "rgba(255,120,80,0)");
    c.fillStyle = sun;
    c.fillRect(0, 0, 512, 512);
    const tex = new THREE.CanvasTexture(canvas);
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(90, 24, 16),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })
    );
    return sky;
  }

  function createWorld(container, preview) {
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xc43b7a, preview ? 16 : 22, preview ? 48 : 78);
    scene.background = new THREE.Color(0xc43b7a);

    const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 140);
    camera.position.set(0, preview ? 3.4 : 4.6, preview ? 8.5 : 11);
    camera.lookAt(0, 1.4, preview ? -4 : -7);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    scene.add(makeSkyDome());

    const hemi = new THREE.HemisphereLight(0xffc1e8, 0x4a2060, 1.25);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffe0b0, 1.35);
    sun.position.set(-8, 14, 6);
    scene.add(sun);
    const neonA = new THREE.PointLight(0xff2d95, 3.2, 48);
    neonA.position.set(-5, 3.5, -6);
    scene.add(neonA);
    const neonB = new THREE.PointLight(0x2de2e6, 2.8, 48);
    neonB.position.set(5, 3.2, -10);
    scene.add(neonB);
    const fill = new THREE.PointLight(0xffd36a, 1.4, 35);
    fill.position.set(0, 5, 2);
    scene.add(fill);

    // brighter cartoon road
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 220),
      toon("#3a2a55", { emissive: "#241840", emissiveIntensity: 0.15 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.z = -70;
    scene.add(road);

    const curbL = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.25, 220),
      toon("#ff7ab8", { emissive: "#ff2d95", emissiveIntensity: 0.35 })
    );
    curbL.position.set(-4.5, 0.1, -70);
    scene.add(curbL);
    const curbR = curbL.clone();
    curbR.position.x = 4.5;
    scene.add(curbR);

    const sandL = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 220),
      toon("#5a3a78")
    );
    sandL.rotation.x = -Math.PI / 2;
    sandL.position.set(-12, -0.03, -70);
    scene.add(sandL);
    const sandR = sandL.clone();
    sandR.position.x = 12;
    scene.add(sandR);

    const laneGroup = new THREE.Group();
    scene.add(laneGroup);
    for (let i = 0; i < 44; i++) {
      [-1.15, 1.15].forEach((x) => {
        const mark = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.04, 1.5),
          toon("#ffe678", { emissive: "#ffd36a", emissiveIntensity: 0.7 })
        );
        mark.position.set(x, 0.03, -i * 4);
        laneGroup.add(mark);
      });
      // center dashes
      const mid = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.035, 1.1),
        toon("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.25 })
      );
      mid.position.set(0, 0.03, -i * 4 - 1.5);
      laneGroup.add(mid);
    }

    const props = new THREE.Group();
    scene.add(props);
    const palette = [
      ["#6b2b8a", "#ff2d95"],
      ["#2b4d8a", "#2de2e6"],
      ["#8a2b5a", "#ff7a45"],
      ["#3a2b8a", "#b388ff"],
      ["#2b6b6b", "#5ef0d0"],
    ];
    for (let i = 0; i < 26; i++) {
      const z = -i * 8 - 3;
      const h = 5 + (i % 5) * 2.4;
      const p1 = palette[i % palette.length];
      const p2 = palette[(i + 2) % palette.length];
      props.add(makeBuilding(-7.2 - (i % 3) * 0.4, z, 2.6 + (i % 2) * 0.5, h, 3.1, p1[0], p1[1]));
      props.add(makeBuilding(7.2 + (i % 3) * 0.4, z - 2, 2.9, h + 1.2, 3.3, p2[0], p2[1]));
      if (i % 2 === 0) {
        props.add(makePalm(-4.7, z - 1));
        props.add(makePalm(4.7, z - 3));
      }
    }

    const player = makeHuman(skin().accent, skin().torso);
    player.position.set(0, 0, 0);
    player.rotation.y = Math.PI; // face down the strip, away from camera
    scene.add(player);

    const entityRoot = new THREE.Group();
    scene.add(entityRoot);

    // floating particles for life
    const sparkRoot = new THREE.Group();
    scene.add(sparkRoot);
    for (let i = 0; i < 40; i++) {
      const s = new THREE.Mesh(
        new THREE.SphereGeometry(0.05 + Math.random() * 0.05, 6, 6),
        toon(Math.random() > 0.5 ? "#ff2d95" : "#2de2e6", {
          emissive: Math.random() > 0.5 ? "#ff2d95" : "#2de2e6",
          emissiveIntensity: 0.9,
        })
      );
      s.position.set((Math.random() - 0.5) * 10, 0.5 + Math.random() * 4, -Math.random() * 60);
      sparkRoot.add(s);
    }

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
      sparkRoot,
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
    titleWorld.neonA.intensity = 2.6 + Math.sin(t * 3) * 0.5;
    if (titleWorld.sparkRoot) {
      titleWorld.sparkRoot.children.forEach((s) => {
        s.position.z += 0.1;
        if (s.position.z > 6) s.position.z -= 60;
      });
    }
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
    player.userData.accent = s.accent;
    player.userData.torso = s.torso;
    player.traverse((obj) => {
      if (!obj.isMesh || !obj.material || obj.userData.isOutline) return;
      const part = obj.userData.part;
      if (part === "board" || part === "hair") {
        obj.material.color = hex(s.accent);
        if ("emissive" in obj.material) {
          obj.material.emissive = hex(s.accent);
          obj.material.emissiveIntensity = 0.6;
        }
      } else if (part === "torso" || part === "limb") {
        obj.material.color = hex(s.torso);
        if ("emissive" in obj.material) {
          obj.material.emissive = hex(s.torso);
          obj.material.emissiveIntensity = 0.18;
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

    world.neonA.intensity = 2.6 + Math.sin(now / 200) * 0.5;
    world.neonB.intensity = 2.4 + Math.cos(now / 180) * 0.45;
    if (world.sparkRoot) {
      world.sparkRoot.children.forEach((s, i) => {
        s.position.z += state.speed * dt * 0.7;
        s.position.y += Math.sin(now / 300 + i) * 0.01;
        if (s.position.z > 8) s.position.z -= 70;
      });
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
