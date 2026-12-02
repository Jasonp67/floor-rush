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

  // Soft hyper-casual shading (Sled Surfers style: smooth, bright, no outlines)
  function mat(color, opts = {}) {
    return new THREE.MeshLambertMaterial({
      color: hex(color),
      emissive: hex(opts.emissive || "#000000"),
      emissiveIntensity: opts.emissiveIntensity || 0,
      ...opts.extra,
    });
  }

  function makeHuman(accent, torso, opts = {}) {
    const g = new THREE.Group();
    g.userData.kind = "human";
    g.userData.accent = accent;
    g.userData.torso = torso;

    // Bright round disc board (Sled Surfers sled vibe)
    const board = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.78, 0.16, 24),
      mat(accent, { emissive: accent, emissiveIntensity: 0.7 })
    );
    board.position.y = 0.1;
    board.userData.part = "board";
    g.add(board);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.74, 0.05, 8, 24),
      mat("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.15 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.16;
    g.add(rim);

    // Boost flames — big orange/gold App Store thrusters
    const flameGroup = new THREE.Group();
    flameGroup.name = "flames";
    flameGroup.visible = true;
    [ -0.28, 0, 0.28 ].forEach((x, i) => {
      const outer = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 1.35, 10),
        mat(i === 1 ? "#ffd36a" : "#ff7a45", {
          emissive: i === 1 ? "#ffe678" : "#ff5a1f",
          emissiveIntensity: 1.4,
        })
      );
      outer.rotation.x = Math.PI / 2;
      outer.position.set(x, 0.12, -1.05);
      flameGroup.add(outer);
      const mid = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.95, 8),
        mat("#ffe678", { emissive: "#ffd36a", emissiveIntensity: 1.5 })
      );
      mid.rotation.x = Math.PI / 2;
      mid.position.set(x, 0.12, -0.85);
      flameGroup.add(mid);
      const core = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.55, 6),
        mat("#ffffff", { emissive: "#ffffff", emissiveIntensity: 1.2 })
      );
      core.rotation.x = Math.PI / 2;
      core.position.set(x, 0.12, -0.62);
      flameGroup.add(core);
    });
    // trailing glow discs
    for (let k = 0; k < 4; k++) {
      const blob = new THREE.Mesh(
        new THREE.SphereGeometry(0.18 - k * 0.03, 10, 10),
        mat(k % 2 ? "#ff7a45" : "#ffe678", {
          emissive: k % 2 ? "#ff5a1f" : "#ffd36a",
          emissiveIntensity: 1.1,
        })
      );
      blob.position.set((k % 2 ? -0.12 : 0.12), 0.1, -(1.35 + k * 0.28));
      flameGroup.add(blob);
    }
    g.add(flameGroup);

    // Cute rounded body (from behind readable like SS penguin)
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 18, 18),
      mat(torso, { emissive: torso, emissiveIntensity: 0.12 })
    );
    body.position.y = 0.78;
    body.scale.set(0.95, 1.05, 0.85);
    body.userData.part = "torso";
    g.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 18, 18),
      mat("#ffd7b5")
    );
    head.position.y = 1.28;
    head.userData.part = "head";
    g.add(head);

    // Hair / hat accent (visible from behind)
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 14, 14),
      mat(accent, { emissive: accent, emissiveIntensity: 0.25 })
    );
    hair.position.set(0, 1.42, -0.02);
    hair.scale.set(1.05, 0.72, 1.05);
    hair.userData.part = "hair";
    g.add(hair);

    // Tiny ears / side puffs for silhouette pop
    [-0.28, 0.28].forEach((x) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), mat(accent));
      puff.position.set(x, 1.34, 0);
      puff.userData.part = "hair";
      g.add(puff);
    });

    if (!opts.hat) {
      // simple shades from behind (vice flair)
      const shades = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.08, 0.06),
        mat("#1a0820", { emissive: "#2de2e6", emissiveIntensity: 0.2 })
      );
      shades.position.set(0, 1.3, 0.22);
      g.add(shades);
    } else {
      const hat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.34, 0.2, 12),
        mat("#1a1224", { emissive: "#ff2d95", emissiveIntensity: 0.2 })
      );
      hat.position.y = 1.52;
      g.add(hat);
    }

    const limbMat = mat(torso);
    [-0.2, 0.2].forEach((x, i) => {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.18, 4, 8), limbMat);
      leg.position.set(x, 0.36, 0.05);
      leg.name = i === 0 ? "legL" : "legR";
      leg.userData.part = "limb";
      g.add(leg);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.16, 4, 8), limbMat);
      arm.position.set(x * 1.35, 0.82, 0.05);
      arm.name = i === 0 ? "armL" : "armR";
      arm.userData.part = "limb";
      g.add(arm);
    });

    g.scale.setScalar(opts.scale || 1);
    return g;
  }

  function makeBuilding(x, z, w, h, d, color, neon) {
    const g = new THREE.Group();
    // Smooth pastel block like SS city, but Vice colors
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      mat(color)
    );
    body.position.y = h / 2;
    g.add(body);

    // soft window strip (not busy grid)
    const winMat = mat("#fff4c8", { emissive: "#ffd36a", emissiveIntensity: 0.55 });
    const rows = Math.max(3, Math.floor(h / 1.6));
    for (let r = 0; r < rows; r++) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.72, 0.22), winMat);
      strip.position.set(0, 1.1 + r * (h / (rows + 0.5)), d / 2 + 0.02);
      if (x > 0) {
        strip.position.z = -d / 2 - 0.02;
        strip.rotation.y = Math.PI;
      }
      g.add(strip);
    }

    const neonBar = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.55, 0.28, 0.1),
      mat(neon, { emissive: neon, emissiveIntensity: 0.85 })
    );
    neonBar.position.set(0, h * 0.72, x < 0 ? d / 2 + 0.08 : -d / 2 - 0.08);
    if (x > 0) neonBar.rotation.y = Math.PI;
    g.add(neonBar);

    g.position.set(x, 0, z);
    return g;
  }

  function makePalm(x, z) {
    // Clean lollipop-adjacent palm (SS tree clarity + vice green)
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.18, 2.3, 8),
      mat("#e89a4a")
    );
    trunk.position.y = 1.15;
    g.add(trunk);
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 12, 12),
      mat("#3ddc84")
    );
    canopy.position.y = 2.45;
    canopy.scale.set(1.25, 0.7, 1.25);
    g.add(canopy);
    g.position.set(x, 0, z);
    return g;
  }

  function makeCoin() {
    const g = new THREE.Group();
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.1, 20),
      mat("#ffd36a", { emissive: "#ffb347", emissiveIntensity: 0.7 })
    );
    coin.rotation.x = Math.PI / 2;
    g.add(coin);
    g.position.y = 1.05;
    return g;
  }

  function makeBarrier() {
    // Toy-like hydrant / cone combo — readable obstacle
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.42, 0.35, 12),
      mat("#ff4d6d", { emissive: "#ff2d55", emissiveIntensity: 0.25 })
    );
    base.position.y = 0.2;
    g.add(base);
    const mid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, 0.55, 12),
      mat("#ff7a45")
    );
    mid.position.y = 0.6;
    g.add(mid);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), mat("#ffd36a"));
    top.position.y = 0.95;
    g.add(top);
    return g;
  }

  function makeSign() {
    const g = new THREE.Group();
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.3, 8), mat("#8b6914"));
    postL.position.set(-1.1, 1.15, 0);
    const postR = postL.clone();
    postR.position.x = 1.1;
    g.add(postL, postR);
    // rope / banner like SS street rope — jump over
    const rope = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.1, 0.1),
      mat("#ffe678", { emissive: "#ffd36a", emissiveIntensity: 0.4 })
    );
    rope.position.y = 1.55;
    g.add(rope);
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.35, 0.08),
      mat("#2de2e6", { emissive: "#2de2e6", emissiveIntensity: 0.55 })
    );
    banner.position.y = 1.9;
    g.add(banner);
    return g;
  }

  function makeCar(color) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 2.0), mat(color));
    body.position.y = 0.4;
    g.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 1.0), mat("#dcecff"));
    cabin.position.set(0, 0.72, -0.1);
    g.add(cabin);
    return g;
  }

  function makeSkyDome() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const c = canvas.getContext("2d");
    // High-key cheerful sky (SS brightness) with Vice sunset blush
    const grd = c.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0, "#7ec8ff");
    grd.addColorStop(0.35, "#b8e0ff");
    grd.addColorStop(0.55, "#ffc2e8");
    grd.addColorStop(0.72, "#ffb07a");
    grd.addColorStop(1, "#ffe6c2");
    c.fillStyle = grd;
    c.fillRect(0, 0, 512, 512);
    const sun = c.createRadialGradient(380, 300, 8, 380, 300, 100);
    sun.addColorStop(0, "#fff7c2");
    sun.addColorStop(0.45, "#ffb070");
    sun.addColorStop(1, "rgba(255,160,100,0)");
    c.fillStyle = sun;
    c.beginPath();
    c.arc(380, 300, 100, 0, Math.PI * 2);
    c.fill();
    const tex = new THREE.CanvasTexture(canvas);
    return new THREE.Mesh(
      new THREE.SphereGeometry(95, 24, 16),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })
    );
  }

  function createWorld(container, preview) {
    const scene = new THREE.Scene();
    // Softer, brighter fog like SS
    scene.fog = new THREE.Fog(0xb8e0ff, preview ? 20 : 28, preview ? 55 : 85);
    scene.background = new THREE.Color(0xb8e0ff);

    // Higher chase camera like Sled Surfers
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 140);
    camera.position.set(0, preview ? 4.2 : 5.4, preview ? 9.5 : 12.5);
    camera.lookAt(0, 1.1, preview ? -5 : -8);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    scene.add(makeSkyDome());

    // Bright ambient — hyper-casual even lighting
    scene.add(new THREE.HemisphereLight(0xfff0ff, 0x88b0ff, 1.35));
    const sun = new THREE.DirectionalLight(0xfff2d6, 1.15);
    sun.position.set(-5, 16, 8);
    scene.add(sun);
    const neonA = new THREE.PointLight(0xff2d95, 1.6, 40);
    neonA.position.set(-6, 3, -8);
    scene.add(neonA);
    const neonB = new THREE.PointLight(0x2de2e6, 1.4, 40);
    neonB.position.set(6, 3, -12);
    scene.add(neonB);

    // Light, readable track (SS ice-path clarity → vice asphalt candy)
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(10.5, 240),
      mat("#b5a0e8", { emissive: "#9a82d8", emissiveIntensity: 0.28 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.z = -80;
    scene.add(road);

    // Center bright lane wash
    const laneWash = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 240),
      mat("#cbb8f5", { emissive: "#b29ae8", emissiveIntensity: 0.2 })
    );
    laneWash.rotation.x = -Math.PI / 2;
    laneWash.position.set(0, 0.01, -80);
    scene.add(laneWash);

    // Thick candy rails — App Store readable
    const railGeo = new THREE.BoxGeometry(0.55, 1.05, 240);
    const railMat = mat("#ffffff", { emissive: "#ff9ad5", emissiveIntensity: 0.55 });
    const railL = new THREE.Mesh(railGeo, railMat);
    railL.position.set(-5.2, 0.52, -80);
    scene.add(railL);
    const railR = railL.clone();
    railR.position.x = 5.2;
    scene.add(railR);
    const glowL = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.28, 240),
      mat("#ff2d95", { emissive: "#ff2d95", emissiveIntensity: 1.25 })
    );
    glowL.position.set(-5.2, 1.1, -80);
    scene.add(glowL);
    const glowR = glowL.clone();
    glowR.position.x = 5.2;
    scene.add(glowR);
    const cyanL = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.18, 240),
      mat("#2de2e6", { emissive: "#2de2e6", emissiveIntensity: 1.15 })
    );
    cyanL.position.set(-5.2, 0.1, -80);
    scene.add(cyanL);
    const cyanR = cyanL.clone();
    cyanR.position.x = 5.2;
    scene.add(cyanR);

    const sand = new THREE.Mesh(
      new THREE.PlaneGeometry(28, 240),
      mat("#f0c89a")
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(0, -0.04, -80);
    scene.add(sand);
    // punch road over sand: already separate; move sand sides
    sand.position.y = -0.05;

    const laneGroup = new THREE.Group();
    scene.add(laneGroup);
    for (let i = 0; i < 48; i++) {
      [-1.2, 1.2].forEach((x) => {
        const mark = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.04, 1.6),
          mat("#ffe678", { emissive: "#ffd36a", emissiveIntensity: 0.55 })
        );
        mark.position.set(x, 0.03, -i * 4);
        laneGroup.add(mark);
      });
    }

    const props = new THREE.Group();
    scene.add(props);
    // Pastel vice buildings — bright like SS greys but neon candy
    const palette = [
      ["#c9a0ff", "#ff2d95"],
      ["#9ad7ff", "#2de2e6"],
      ["#ffb3d9", "#ff7a45"],
      ["#b8f2e6", "#5ef0d0"],
      ["#ffd6a5", "#ff9f1c"],
    ];
    for (let i = 0; i < 28; i++) {
      const z = -i * 8 - 2;
      const h = 6 + (i % 5) * 2.6;
      const p1 = palette[i % palette.length];
      const p2 = palette[(i + 2) % palette.length];
      props.add(makeBuilding(-8.2 - (i % 2) * 0.3, z, 3.0, h, 3.4, p1[0], p1[1]));
      props.add(makeBuilding(8.2 + (i % 2) * 0.3, z - 2, 3.2, h + 1.4, 3.5, p2[0], p2[1]));
      if (i % 2 === 0) {
        props.add(makePalm(-5.5, z - 1));
        props.add(makePalm(5.5, z - 3));
      }
      // side traffic for App Store depth (like SS ambulance/cars)
      if (i % 3 === 0) {
        const car = makeCar(["#ff5a7a", "#ffd36a", "#2de2e6", "#ffffff"][i % 4]);
        car.position.set(i % 2 ? 6.6 : -6.6, 0, z - 1.5);
        car.rotation.y = i % 2 ? 0 : Math.PI;
        props.add(car);
      }
    }

    const player = makeHuman(skin().accent, skin().torso);
    player.position.set(0, 0, 0);
    player.rotation.y = Math.PI;
    scene.add(player);

    const entityRoot = new THREE.Group();
    scene.add(entityRoot);

    // Soft sparkles (lighter than before)
    const sparkRoot = new THREE.Group();
    scene.add(sparkRoot);
    for (let i = 0; i < 28; i++) {
      const s = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 6, 6),
        mat(Math.random() > 0.5 ? "#ffffff" : "#ffd6f0", {
          emissive: "#ffffff",
          emissiveIntensity: 0.5,
        })
      );
      s.position.set((Math.random() - 0.5) * 8, 0.8 + Math.random() * 3, -Math.random() * 70);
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
    titleWorld.player.position.y = 0.2 + Math.abs(Math.sin(t * 2.2)) * 0.28;
    titleWorld.player.rotation.y = Math.PI + Math.sin(t) * 0.12;
    const flames = titleWorld.player.getObjectByName("flames");
    if (flames) {
      flames.visible = true;
      const pulse = 1.05 + Math.sin(t * 12) * 0.14;
      // Keep thrusters hot but don't swallow the rider
      flames.scale.set(pulse, 1.25 + Math.sin(t * 16) * 0.2, pulse);
    }
    titleWorld.laneGroup.children.forEach((m) => {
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
    const flames = world.player.getObjectByName("flames");
    if (flames) {
      flames.visible = true;
      const hot = state.boost > 0.05 || state.flipping || !state.grounded;
      const pulse = 1 + Math.sin(now / 55) * 0.12;
      const power = hot ? 1.2 + state.boost * 0.85 : 1.05 + Math.sin(now / 160) * 0.1;
      flames.scale.set(pulse * power, power * 1.2, pulse * power);
    }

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
    world.camera.position.y += (5.2 + state.y * 0.2 - world.camera.position.y) * 0.06;
    world.camera.lookAt(state.x * 0.35, 1.0 + state.y * 0.25, -8);

    world.neonA.intensity = 1.5 + Math.sin(now / 200) * 0.35;
    world.neonB.intensity = 1.3 + Math.cos(now / 180) * 0.3;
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
