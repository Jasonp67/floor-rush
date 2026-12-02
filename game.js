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
    { id: "cyan", name: "Neon Runner", price: 0, accent: "#2de2e6", torso: "#1ec8d0" },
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

  const NEON_WORDS = ["VICE", "PALM", "24", "NEON", "RUSH", "HOT", "WAVE", "CLUB"];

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
    shake: 0,
    fovPunch: 0,
    bursts: [],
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

  function mat(color, opts = {}) {
    const m = new THREE.MeshStandardMaterial({
      color: hex(color),
      emissive: hex(opts.emissive || "#000000"),
      emissiveIntensity: opts.emissiveIntensity || 0,
      roughness: opts.roughness != null ? opts.roughness : 0.42,
      metalness: opts.metalness != null ? opts.metalness : 0.08,
      flatShading: false,
      ...opts.extra,
    });
    return m;
  }

  function glow(color, intensity = 1) {
    return new THREE.MeshBasicMaterial({
      color: hex(color),
      transparent: true,
      opacity: Math.min(1, 0.35 + intensity * 0.35),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
  }

  // Lightweight selective bloom (bright-pass + dual blur + composite)
  function createBloom(renderer) {
    const maxDpr = Math.min(window.devicePixelRatio || 1, 2);
    let rtType = THREE.UnsignedByteType;
    try {
      const gl = renderer.getContext();
      if (gl.getExtension("EXT_color_buffer_half_float") || gl.getExtension("EXT_color_buffer_float")) {
        rtType = THREE.HalfFloatType;
      }
    } catch (_) {}
    const rtScene = new THREE.WebGLRenderTarget(1, 1, {
      type: rtType,
      samples: 0,
    });
    const rtBright = rtScene.clone();
    const rtBlurA = rtScene.clone();
    const rtBlurB = rtScene.clone();

    const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial());
    const quadScene = new THREE.Scene();
    quadScene.add(quad);

    const brightMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        threshold: { value: 0.72 },
        knee: { value: 0.35 },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform float threshold; uniform float knee; varying vec2 vUv;
        void main(){
          vec4 c = texture2D(tDiffuse, vUv);
          float b = max(max(c.r, c.g), c.b);
          float soft = clamp(b - threshold + knee, 0.0, 2.0 * knee);
          soft = (soft * soft) / (4.0 * knee + 1e-4);
          float contrib = max(b - threshold, soft);
          gl_FragColor = vec4(c.rgb * contrib / max(b, 1e-4), 1.0);
        }`,
    });

    const blurMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        direction: { value: new THREE.Vector2(1, 0) },
        resolution: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform vec2 direction; uniform vec2 resolution; varying vec2 vUv;
        void main(){
          vec2 off = direction / resolution;
          vec4 c = texture2D(tDiffuse, vUv) * 0.227027;
          c += texture2D(tDiffuse, vUv + off * 1.384615) * 0.316216;
          c += texture2D(tDiffuse, vUv - off * 1.384615) * 0.316216;
          c += texture2D(tDiffuse, vUv + off * 3.230769) * 0.070270;
          c += texture2D(tDiffuse, vUv - off * 3.230769) * 0.070270;
          gl_FragColor = c;
        }`,
    });

    const combineMat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: null },
        tBloom: { value: null },
        strength: { value: 0.72 },
        vignette: { value: 0.18 },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
      fragmentShader: `
        uniform sampler2D tScene; uniform sampler2D tBloom; uniform float strength; uniform float vignette; varying vec2 vUv;
        void main(){
          vec3 base = texture2D(tScene, vUv).rgb;
          vec3 bloom = texture2D(tBloom, vUv).rgb * strength;
          vec3 col = base + bloom;
          float d = distance(vUv, vec2(0.5));
          col *= 1.0 - smoothstep(0.35, 0.95, d) * vignette;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });

    function setSize(w, h) {
      const rw = Math.max(2, Math.floor(w * maxDpr));
      const rh = Math.max(2, Math.floor(h * maxDpr));
      const bw = Math.max(2, Math.floor(rw * 0.5));
      const bh = Math.max(2, Math.floor(rh * 0.5));
      rtScene.setSize(rw, rh);
      rtBright.setSize(bw, bh);
      rtBlurA.setSize(bw, bh);
      rtBlurB.setSize(bw, bh);
      blurMat.uniforms.resolution.value.set(bw, bh);
    }

    function render(scene, camera) {
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(rtScene);
      renderer.clear();
      renderer.render(scene, camera);

      quad.material = brightMat;
      brightMat.uniforms.tDiffuse.value = rtScene.texture;
      renderer.setRenderTarget(rtBright);
      renderer.clear();
      renderer.render(quadScene, quadCam);

      // 2-pass blur twice for soft neon halo
      for (let i = 0; i < 2; i++) {
        quad.material = blurMat;
        blurMat.uniforms.tDiffuse.value = i === 0 ? rtBright.texture : rtBlurB.texture;
        blurMat.uniforms.direction.value.set(1, 0);
        renderer.setRenderTarget(rtBlurA);
        renderer.clear();
        renderer.render(quadScene, quadCam);

        blurMat.uniforms.tDiffuse.value = rtBlurA.texture;
        blurMat.uniforms.direction.value.set(0, 1);
        renderer.setRenderTarget(rtBlurB);
        renderer.clear();
        renderer.render(quadScene, quadCam);
      }

      quad.material = combineMat;
      combineMat.uniforms.tScene.value = rtScene.texture;
      combineMat.uniforms.tBloom.value = rtBlurB.texture;
      renderer.setRenderTarget(prev);
      renderer.render(quadScene, quadCam);
    }

    function dispose() {
      [rtScene, rtBright, rtBlurA, rtBlurB].forEach((r) => r.dispose());
      [brightMat, blurMat, combineMat].forEach((m) => m.dispose());
      quad.geometry.dispose();
    }

    return { setSize, render, dispose, combineMat };
  }

  function makeNeonSign(text, color) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 256, 96);
    ctx.fillStyle = "rgba(8,2,16,0.55)";
    ctx.fillRect(8, 16, 240, 64);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 20, 232, 56);
    ctx.font = "700 42px Teko, Impact, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = color;
    ctx.fillText(text, 128, 50);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 0.9),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })
    );
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.05),
      glow(color, 0.9)
    );
    halo.position.z = -0.02;
    const g = new THREE.Group();
    g.add(halo, board);
    g.userData.neonPulse = true;
    return g;
  }

  function makeThrusterParticles() {
    const count = 64;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const ages = new Float32Array(count);
    const cOrange = hex("#ff7a45");
    const cGold = hex("#ffe678");
    for (let i = 0; i < count; i++) {
      ages[i] = Math.random();
      positions[i * 3 + 2] = -1 - Math.random() * 2;
      const c = i % 2 ? cOrange : cGold;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const matP = new THREE.PointsMaterial({
      size: 0.28,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      toneMapped: false,
    });
    const points = new THREE.Points(geo, matP);
    points.name = "thrusterParticles";
    points.userData.ages = ages;
    points.frustumCulled = false;
    return points;
  }

  function updateThrusterParticles(points, power, dt) {
    if (!points) return;
    const pos = points.geometry.attributes.position.array;
    const ages = points.userData.ages;
    const count = ages.length;
    for (let i = 0; i < count; i++) {
      ages[i] += dt * (1.8 + power * 3.5);
      if (ages[i] > 1) {
        ages[i] = Math.random() * 0.2;
        pos[i * 3] = (Math.random() - 0.5) * 0.55;
        pos[i * 3 + 1] = 0.05 + Math.random() * 0.2;
        pos[i * 3 + 2] = -0.55;
      } else {
        pos[i * 3 + 2] -= (2.8 + power * 6) * dt;
        pos[i * 3 + 1] += Math.sin(ages[i] * 12 + i) * 0.01;
        pos[i * 3] *= 1 + dt * 0.4;
      }
    }
    points.geometry.attributes.position.needsUpdate = true;
    points.material.size = 0.14 + power * 0.22;
    points.material.opacity = 0.55 + power * 0.4;
  }

  function spawnBurst(root, x, y, z, color, n = 18) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const bits = [];
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.08 + Math.random() * 0.08, 6, 6),
        glow(color, 1.2)
      );
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 4,
        2 + Math.random() * 3,
        (Math.random() - 0.5) * 4
      );
      m.userData.vel = vel;
      group.add(m);
      bits.push(m);
    }
    root.add(group);
    state.bursts.push({ group, bits, life: 0.55 });
  }

  function updateBursts(dt) {
    state.bursts = state.bursts.filter((b) => {
      b.life -= dt;
      b.bits.forEach((m) => {
        m.userData.vel.y -= 8 * dt;
        m.position.addScaledVector(m.userData.vel, dt);
        m.scale.multiplyScalar(0.96);
      });
      if (b.life <= 0) {
        b.group.parent?.remove(b.group);
        return false;
      }
      return true;
    });
  }

  function makeHuman(accent, torso, opts = {}) {
    const g = new THREE.Group();
    g.userData.kind = "human";
    g.userData.accent = accent;
    g.userData.torso = torso;

    const board = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.78, 0.16, 28),
      mat(accent, { emissive: accent, emissiveIntensity: 0.85, roughness: 0.35, metalness: 0.35 })
    );
    board.position.y = 0.1;
    board.userData.part = "board";
    g.add(board);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.74, 0.055, 10, 28),
      mat("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.35, roughness: 0.25 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.16;
    g.add(rim);

    const underGlow = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 28),
      glow(accent, 1.1)
    );
    underGlow.rotation.x = -Math.PI / 2;
    underGlow.position.y = 0.02;
    underGlow.name = "underGlow";
    g.add(underGlow);

    // Thruster cones + particles
    const flameGroup = new THREE.Group();
    flameGroup.name = "flames";
    [-0.3, 0, 0.3].forEach((x, i) => {
      const outer = new THREE.Mesh(
        new THREE.ConeGeometry(0.26, 1.25, 12),
        mat(i === 1 ? "#ffd36a" : "#ff7a45", {
          emissive: i === 1 ? "#ffe678" : "#ff5a1f",
          emissiveIntensity: 1.15,
          roughness: 0.4,
        })
      );
      outer.rotation.x = Math.PI / 2;
      outer.position.set(x, 0.1, -1.0);
      flameGroup.add(outer);
      const core = new THREE.Mesh(
        new THREE.ConeGeometry(0.1, 0.7, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })
      );
      core.rotation.x = Math.PI / 2;
      core.position.set(x, 0.1, -0.7);
      flameGroup.add(core);
      const aura = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 10),
        glow(i === 1 ? "#ffe678" : "#ff7a45", 1.3)
      );
      aura.position.set(x, 0.1, -0.55);
      flameGroup.add(aura);
    });
    const particles = makeThrusterParticles();
    flameGroup.add(particles);
    g.add(flameGroup);

    // Articulated body
    const bodyRoot = new THREE.Group();
    bodyRoot.name = "bodyRoot";
    bodyRoot.position.y = 0.22;
    g.add(bodyRoot);

    const hips = new THREE.Group();
    hips.name = "hips";
    bodyRoot.add(hips);

    const torsoM = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 20, 20),
      mat(torso, { emissive: torso, emissiveIntensity: 0.55, roughness: 0.45, metalness: 0.12 })
    );
    torsoM.position.y = 0.56;
    torsoM.scale.set(0.95, 1.08, 0.85);
    torsoM.userData.part = "torso";
    hips.add(torsoM);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.05, 8, 18),
      mat(accent, { emissive: accent, emissiveIntensity: 0.45 })
    );
    collar.position.y = 0.9;
    collar.rotation.x = Math.PI / 2;
    collar.userData.part = "hair";
    hips.add(collar);

    const head = new THREE.Group();
    head.name = "head";
    head.position.y = 1.08;
    hips.add(head);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 20), mat("#ffe0c2", { emissive: "#ffb089", emissiveIntensity: 0.22, roughness: 0.55 }));
    skull.userData.part = "head";
    head.add(skull);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 16),
      mat(accent, { emissive: accent, emissiveIntensity: 0.35 })
    );
    hair.position.set(0, 0.14, -0.04);
    hair.scale.set(1.08, 0.72, 1.08);
    hair.userData.part = "hair";
    head.add(hair);

    [-0.26, 0.26].forEach((x) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), mat(accent, { emissive: accent, emissiveIntensity: 0.25 }));
      puff.position.set(x, 0.06, 0.02);
      puff.userData.part = "hair";
      head.add(puff);
    });

    if (!opts.hat) {
      const shades = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.09, 0.07),
        mat("#12051c", { emissive: "#2de2e6", emissiveIntensity: 0.45, metalness: 0.6, roughness: 0.25 })
      );
      shades.position.set(0, 0.02, 0.24);
      head.add(shades);
      // smile
      const smile = new THREE.Mesh(
        new THREE.TorusGeometry(0.08, 0.018, 6, 12, Math.PI),
        mat("#c45a6a", { emissive: "#ff7a9a", emissiveIntensity: 0.15 })
      );
      smile.position.set(0, -0.1, 0.26);
      smile.rotation.x = Math.PI;
      head.add(smile);
    } else {
      const hat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.34, 0.2, 14),
        mat("#1a1224", { emissive: "#ff2d95", emissiveIntensity: 0.35 })
      );
      hat.position.y = 0.24;
      head.add(hat);
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.4, 0.04, 16),
        mat("#1a1224", { emissive: "#ff2d95", emissiveIntensity: 0.2 })
      );
      brim.position.y = 0.14;
      head.add(brim);
    }

    const limbMat = mat(torso, { roughness: 0.65 });
    [-0.2, 0.2].forEach((x, i) => {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.28, 4, 10), limbMat.clone());
      leg.position.set(x * 1.15, 0.12, 0.08);
      leg.name = i === 0 ? "legL" : "legR";
      leg.userData.part = "limb";
      hips.add(leg);

      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.26, 4, 10), limbMat.clone());
      arm.position.set(x * 1.65, 0.62, 0.1);
      arm.name = i === 0 ? "armL" : "armR";
      arm.userData.part = "limb";
      hips.add(arm);
    });

    g.scale.setScalar(opts.scale || 1);
    return g;
  }

  function animateRider(player, now, opts) {
    const { grounded, sliding, flipping, boost, speed } = opts;
    const t = now / 1000;
    const hips = player.getObjectByName("hips");
    const head = player.getObjectByName("head");
    const legL = player.getObjectByName("legL");
    const legR = player.getObjectByName("legR");
    const armL = player.getObjectByName("armL");
    const armR = player.getObjectByName("armR");
    const under = player.getObjectByName("underGlow");
    const run = 8 + speed * 0.15 + boost * 4;
    const swing = Math.sin(t * run) * (grounded && !sliding ? 0.85 : 0.18);

    if (hips) {
      hips.rotation.z = grounded && !sliding ? Math.sin(t * run) * 0.12 : 0;
      hips.position.y = grounded && !sliding ? Math.abs(Math.sin(t * run)) * 0.08 : 0;
    }
    if (head) head.rotation.y = Math.sin(t * 2.2) * 0.08;
    if (legL && legR) {
      legL.rotation.x = sliding ? 1.1 : swing;
      legR.rotation.x = sliding ? 1.1 : -swing;
    }
    if (armL && armR) {
      armL.rotation.x = flipping ? -0.8 : -swing * 0.85;
      armR.rotation.x = flipping ? -0.8 : swing * 0.85;
      armL.rotation.z = 0.35;
      armR.rotation.z = -0.35;
    }
    if (under) {
      const s = 1 + Math.sin(t * 10) * 0.08 + boost * 0.35;
      under.scale.set(s, s, s);
      under.material.opacity = 0.35 + boost * 0.4;
    }
  }

  function makeBuilding(x, z, w, h, d, color, neon) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      mat(color, { roughness: 0.55, metalness: 0.02, emissive: color, emissiveIntensity: 0.35 })
    );
    body.position.y = h / 2;
    g.add(body);

    // Window grid with emissive panes
    const cols = 3;
    const rows = Math.max(4, Math.floor(h / 1.35));
    const winW = (w * 0.7) / cols;
    const winH = 0.35;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (Math.random() < 0.18) continue;
        const lit = Math.random() > 0.35;
        const win = new THREE.Mesh(
          new THREE.PlaneGeometry(winW * 0.72, winH),
          lit
            ? mat("#fff0c2", { emissive: Math.random() > 0.5 ? "#ffd36a" : "#2de2e6", emissiveIntensity: 0.7 + Math.random() * 0.5, roughness: 0.4 })
            : mat("#2a1838", { roughness: 0.9 })
        );
        const face = x < 0 ? 1 : -1;
        win.position.set(
          (c - (cols - 1) / 2) * winW,
          1.0 + r * (h / (rows + 0.4)),
          face * (d / 2 + 0.03)
        );
        if (x > 0) win.rotation.y = Math.PI;
        if (lit) win.userData.flicker = 0.5 + Math.random();
        g.add(win);
      }
    }

    const neonBar = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.6, 0.32, 0.12),
      mat(neon, { emissive: neon, emissiveIntensity: 1.2, roughness: 0.3, metalness: 0.2 })
    );
    neonBar.position.set(0, h * 0.78, x < 0 ? d / 2 + 0.1 : -d / 2 - 0.1);
    if (x > 0) neonBar.rotation.y = Math.PI;
    neonBar.userData.neonPulse = true;
    g.add(neonBar);

    const neonHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.75, 0.55),
      glow(neon, 1)
    );
    neonHalo.position.copy(neonBar.position);
    neonHalo.position.z += x < 0 ? 0.05 : -0.05;
    if (x > 0) neonHalo.rotation.y = Math.PI;
    g.add(neonHalo);

    if (Math.random() > 0.45) {
      const sign = makeNeonSign(NEON_WORDS[(Math.abs(Math.floor(z)) + Math.floor(w * 10)) % NEON_WORDS.length], neon);
      sign.position.set(0, h * 0.45, x < 0 ? d / 2 + 0.2 : -d / 2 - 0.2);
      if (x > 0) sign.rotation.y = Math.PI;
      g.add(sign);
    }

    g.position.set(x, 0, z);
    g.userData.city = true;
    return g;
  }

  function makePalm(x, z) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.18, 2.5, 8),
      mat("#e89a4a", { roughness: 0.85 })
    );
    trunk.position.y = 1.25;
    g.add(trunk);
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 10, 10),
        mat(i % 2 ? "#3ddc84" : "#2bb673", { roughness: 0.7 })
      );
      const a = (i / 5) * Math.PI * 2;
      leaf.position.set(Math.cos(a) * 0.45, 2.55 + Math.sin(i) * 0.08, Math.sin(a) * 0.45);
      leaf.scale.set(1.1, 0.35, 0.7);
      leaf.userData.sway = 0.8 + i * 0.1;
      g.add(leaf);
    }
    g.position.set(x, 0, z);
    g.userData.palm = true;
    return g;
  }

  function makeCoin() {
    const g = new THREE.Group();
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.1, 24),
      mat("#ffd36a", { emissive: "#ffb347", emissiveIntensity: 0.95, metalness: 0.55, roughness: 0.3 })
    );
    coin.rotation.x = Math.PI / 2;
    g.add(coin);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 20), glow("#ffe678", 1));
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    g.position.y = 1.05;
    return g;
  }

  function makeBarrier() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.42, 0.35, 14),
      mat("#ff4d6d", { emissive: "#ff2d55", emissiveIntensity: 0.4 })
    );
    base.position.y = 0.2;
    g.add(base);
    const mid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, 0.55, 14),
      mat("#ff7a45", { emissive: "#ff7a45", emissiveIntensity: 0.25 })
    );
    mid.position.y = 0.6;
    g.add(mid);
    const top = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 14, 14),
      mat("#ffd36a", { emissive: "#ffd36a", emissiveIntensity: 0.55 })
    );
    top.position.y = 0.95;
    g.add(top);
    const halo = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), glow("#ff4d6d", 0.8));
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.03;
    g.add(halo);
    return g;
  }

  function makeSign() {
    const g = new THREE.Group();
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.3, 8), mat("#8b6914"));
    postL.position.set(-1.1, 1.15, 0);
    const postR = postL.clone();
    postR.position.x = 1.1;
    g.add(postL, postR);
    const rope = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.1, 0.1),
      mat("#ffe678", { emissive: "#ffd36a", emissiveIntensity: 0.55 })
    );
    rope.position.y = 1.55;
    g.add(rope);
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.4, 0.08),
      mat("#2de2e6", { emissive: "#2de2e6", emissiveIntensity: 0.9 })
    );
    banner.position.y = 1.95;
    g.add(banner);
    const bannerGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.55), glow("#2de2e6", 0.9));
    bannerGlow.position.y = 1.95;
    bannerGlow.position.z = 0.06;
    g.add(bannerGlow);
    return g;
  }

  function makeCar(color) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.45, 2.0),
      mat(color, { metalness: 0.35, roughness: 0.4, emissive: color, emissiveIntensity: 0.15 })
    );
    body.position.y = 0.4;
    g.add(body);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.35, 1.0),
      mat("#dcecff", { metalness: 0.2, roughness: 0.25, emissive: "#9ad7ff", emissiveIntensity: 0.2 })
    );
    cabin.position.set(0, 0.72, -0.1);
    g.add(cabin);
    // headlights
    [-0.3, 0.3].forEach((x) => {
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), glow("#fff4c8", 1.2));
      light.position.set(x, 0.35, 1.0);
      g.add(light);
    });
    return g;
  }

  function makeSpeedLines() {
    const root = new THREE.Group();
    root.name = "speedLines";
    for (let i = 0; i < 18; i++) {
      const line = new THREE.Mesh(
        new THREE.PlaneGeometry(0.05, 2.2 + Math.random()),
        glow(Math.random() > 0.5 ? "#ffffff" : "#2de2e6", 0.7)
      );
      line.rotation.x = Math.PI / 2;
      line.position.set((Math.random() - 0.5) * 7, 0.6 + Math.random() * 2.5, -Math.random() * 20);
      line.userData.baseOpacity = 0.15 + Math.random() * 0.25;
      root.add(line);
    }
    root.visible = false;
    return root;
  }

  function makeSkyDome() {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;
    const c = canvas.getContext("2d");
    const grd = c.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0, "#5eb8ff");
    grd.addColorStop(0.28, "#9ad7ff");
    grd.addColorStop(0.48, "#ffc2e8");
    grd.addColorStop(0.68, "#ff9a6a");
    grd.addColorStop(1, "#ffd9a8");
    c.fillStyle = grd;
    c.fillRect(0, 0, 1024, 512);
    // sun
    const sun = c.createRadialGradient(760, 280, 10, 760, 280, 140);
    sun.addColorStop(0, "#fff7d0");
    sun.addColorStop(0.35, "#ffb070");
    sun.addColorStop(1, "rgba(255,140,90,0)");
    c.fillStyle = sun;
    c.beginPath();
    c.arc(760, 280, 140, 0, Math.PI * 2);
    c.fill();
    // soft clouds
    c.fillStyle = "rgba(255,255,255,0.22)";
    for (let i = 0; i < 8; i++) {
      const x = 80 + i * 110;
      const y = 90 + (i % 3) * 30;
      c.beginPath();
      c.ellipse(x, y, 70, 22, 0, 0, Math.PI * 2);
      c.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(
      new THREE.SphereGeometry(95, 32, 20),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })
    );
  }

  function createWorld(container, preview) {
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xc8e8ff, preview ? 24 : 34, preview ? 62 : 95);
    scene.background = new THREE.Color(0xb8e0ff);

    const baseFov = preview ? 58 : 56;
    const camera = new THREE.PerspectiveCamera(baseFov, 1, 0.1, 160);
    camera.position.set(0, preview ? 4.0 : 5.2, preview ? 9.2 : 12.2);
    camera.lookAt(0, 1.15, preview ? -5 : -8);
    camera.userData.baseFov = baseFov;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.38;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const bloom = createBloom(renderer);

    scene.add(makeSkyDome());

    scene.add(new THREE.HemisphereLight(0xffffff, 0xb8d4ff, 1.65));
    const sun = new THREE.DirectionalLight(0xfff2d6, 1.85);
    sun.position.set(-6, 18, 10);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x9ad7ff, 0.35);
    fill.position.set(8, 6, -4);
    scene.add(fill);
    const neonA = new THREE.PointLight(0xff2d95, 2.2, 48);
    neonA.position.set(-6, 3.5, -8);
    scene.add(neonA);
    const neonB = new THREE.PointLight(0x2de2e6, 2.0, 48);
    neonB.position.set(6, 3.5, -12);
    scene.add(neonB);
    const neonC = new THREE.PointLight(0xffd36a, 1.2, 36);
    neonC.position.set(0, 4, -4);
    scene.add(neonC);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(10.5, 240),
      mat("#b5a0e8", { emissive: "#9a82d8", emissiveIntensity: 0.32, roughness: 0.65 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.z = -80;
    scene.add(road);

    const laneWash = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 240),
      mat("#d0bef8", { emissive: "#b9a3ec", emissiveIntensity: 0.22, roughness: 0.55 })
    );
    laneWash.rotation.x = -Math.PI / 2;
    laneWash.position.set(0, 0.01, -80);
    scene.add(laneWash);

    // Reflective fake wet sheen strip
    const sheen = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 240),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sheen.rotation.x = -Math.PI / 2;
    sheen.position.set(0, 0.02, -80);
    scene.add(sheen);

    const railGeo = new THREE.BoxGeometry(0.55, 1.05, 240);
    const railMat = mat("#ffffff", { emissive: "#ff9ad5", emissiveIntensity: 0.7, roughness: 0.35, metalness: 0.2 });
    const railL = new THREE.Mesh(railGeo, railMat);
    railL.position.set(-5.2, 0.52, -80);
    scene.add(railL);
    const railR = railL.clone();
    railR.position.x = 5.2;
    scene.add(railR);
    const glowL = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.32, 240),
      mat("#ff2d95", { emissive: "#ff2d95", emissiveIntensity: 1.45 })
    );
    glowL.position.set(-5.2, 1.12, -80);
    scene.add(glowL);
    const glowR = glowL.clone();
    glowR.position.x = 5.2;
    scene.add(glowR);
    // additive rail halos
    [-5.2, 5.2].forEach((x) => {
      const halo = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 240), glow("#ff2d95", 0.85));
      halo.position.set(x, 0.9, -80);
      scene.add(halo);
      const cyan = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.2, 240),
        mat("#2de2e6", { emissive: "#2de2e6", emissiveIntensity: 1.3 })
      );
      cyan.position.set(x, 0.1, -80);
      scene.add(cyan);
    });

    const sand = new THREE.Mesh(new THREE.PlaneGeometry(30, 240), mat("#f0c89a", { roughness: 0.9 }));
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(0, -0.05, -80);
    scene.add(sand);

    const laneGroup = new THREE.Group();
    scene.add(laneGroup);
    for (let i = 0; i < 48; i++) {
      [-1.2, 1.2].forEach((x) => {
        const mark = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.05, 1.7),
          mat("#ffe678", { emissive: "#ffd36a", emissiveIntensity: 0.75 })
        );
        mark.position.set(x, 0.035, -i * 4);
        laneGroup.add(mark);
      });
    }

    const props = new THREE.Group();
    scene.add(props);
    const palette = [
      ["#e0c4ff", "#ff2d95"],
      ["#b8e7ff", "#2de2e6"],
      ["#ffc8e4", "#ff7a45"],
      ["#c8f7ec", "#5ef0d0"],
      ["#ffe0b8", "#ff9f1c"],
      ["#e6d0ff", "#ff4fd8"],
    ];
    for (let i = 0; i < 30; i++) {
      const z = -i * 8 - 2;
      const h = 6.5 + (i % 5) * 2.8;
      const p1 = palette[i % palette.length];
      const p2 = palette[(i + 2) % palette.length];
      props.add(makeBuilding(-8.3 - (i % 2) * 0.35, z, 3.1, h, 3.5, p1[0], p1[1]));
      props.add(makeBuilding(8.3 + (i % 2) * 0.35, z - 2, 3.3, h + 1.5, 3.6, p2[0], p2[1]));
      if (i % 2 === 0) {
        props.add(makePalm(-5.55, z - 1));
        props.add(makePalm(5.55, z - 3));
      }
      if (i % 3 === 0) {
        const car = makeCar(["#ff5a7a", "#ffd36a", "#2de2e6", "#ffffff"][i % 4]);
        car.position.set(i % 2 ? 6.65 : -6.65, 0, z - 1.5);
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
    const fxRoot = new THREE.Group();
    scene.add(fxRoot);

    const sparkRoot = new THREE.Group();
    scene.add(sparkRoot);
    for (let i = 0; i < 40; i++) {
      const s = new THREE.Mesh(
        new THREE.SphereGeometry(0.05 + Math.random() * 0.04, 6, 6),
        glow(Math.random() > 0.5 ? "#ffffff" : "#ffd6f0", 0.8)
      );
      s.position.set((Math.random() - 0.5) * 9, 0.6 + Math.random() * 3.5, -Math.random() * 70);
      sparkRoot.add(s);
    }

    const speedLines = makeSpeedLines();
    scene.add(speedLines);

    function resize() {
      const w = container.clientWidth || 360;
      const h = container.clientHeight || (preview ? 220 : 640);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      bloom.setSize(w, h);
    }
    resize();

    return {
      scene,
      camera,
      renderer,
      bloom,
      player,
      laneGroup,
      props,
      entityRoot,
      fxRoot,
      sparkRoot,
      speedLines,
      neonA,
      neonB,
      neonC,
      resize,
      preview,
      render() {
        bloom.render(scene, camera);
      },
      dispose() {
        bloom.dispose();
        renderer.dispose();
        container.innerHTML = "";
      },
    };
  }

  function pulseCity(root, t) {
    root.traverse((obj) => {
      if (obj.userData.flicker && obj.material && obj.material.emissiveIntensity != null) {
        obj.material.emissiveIntensity = 0.45 + Math.sin(t * 3 * obj.userData.flicker) * 0.25;
      }
      if (obj.userData.neonPulse && obj.material && obj.material.emissiveIntensity != null) {
        obj.material.emissiveIntensity = 1.0 + Math.sin(t * 4) * 0.35;
      }
      if (obj.userData.sway) {
        obj.rotation.z = Math.sin(t * obj.userData.sway) * 0.12;
      }
    });
  }

  function showScreen(name) {
    Object.entries(screens).forEach(([key, el]) => {
      const on = key === name;
      el.hidden = !on;
      el.classList.toggle("is-active", on);
    });
    refreshAds();
    if (name === "title") ensureTitleWorld();
  }

  function ensureTitleWorld() {
    if (!titleWorld) {
      titleWorld = createWorld(els.titleStage, true);
      const cop1 = makeHuman("#ff3b6b", "#8a1f38", { scale: 0.85, hat: true });
      cop1.position.set(-2.2, 0, -3);
      cop1.rotation.y = Math.PI;
      titleWorld.scene.add(cop1);
      const cop2 = makeHuman("#ff3b6b", "#8a1f38", { scale: 0.75, hat: true });
      cop2.position.set(-3.2, 0, -4.5);
      cop2.rotation.y = Math.PI;
      titleWorld.scene.add(cop2);
      titleWorld._cops = [cop1, cop2];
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
    const dt = 1 / 60;
    titleWorld.player.position.x = Math.sin(t * 1.5) * 0.8;
    titleWorld.player.position.y = 0.18 + Math.abs(Math.sin(t * 2.2)) * 0.3;
    titleWorld.player.rotation.y = Math.PI + Math.sin(t) * 0.12;
    const flames = titleWorld.player.getObjectByName("flames");
    const parts = titleWorld.player.getObjectByName("thrusterParticles");
    if (flames) {
      flames.visible = true;
      const pulse = 1.05 + Math.sin(t * 12) * 0.12;
      flames.scale.set(pulse, 1.3 + Math.sin(t * 16) * 0.18, pulse);
    }
    updateThrusterParticles(parts, 1.1, dt);
    animateRider(titleWorld.player, performance.now(), {
      grounded: true,
      sliding: false,
      flipping: false,
      boost: 0.7,
      speed: 20,
    });
    if (titleWorld._cops) {
      titleWorld._cops.forEach((c, i) => {
        c.position.x = -2.2 - i + Math.sin(t * 1.2 + i) * 0.15;
        const pf = c.getObjectByName("thrusterParticles");
        updateThrusterParticles(pf, 0.7, dt);
        animateRider(c, performance.now(), { grounded: true, sliding: false, flipping: false, boost: 0.4, speed: 16 });
      });
    }
    titleWorld.laneGroup.children.forEach((m) => {
      m.position.z += 0.1;
      if (m.position.z > 6) m.position.z -= 160;
    });
    titleWorld.neonA.intensity = 2.8 + Math.sin(t * 3) * 0.6;
    titleWorld.neonB.intensity = 2.4 + Math.cos(t * 2.5) * 0.5;
    pulseCity(titleWorld.props, t);
    if (titleWorld.sparkRoot) {
      titleWorld.sparkRoot.children.forEach((s) => {
        s.position.z += 0.12;
        if (s.position.z > 6) s.position.z -= 60;
      });
    }
    if (titleWorld.speedLines) {
      titleWorld.speedLines.visible = true;
      titleWorld.speedLines.children.forEach((line) => {
        line.material.opacity = 0.25;
        line.position.z += 0.5;
        if (line.position.z > 4) line.position.z -= 24;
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
      if (!obj.isMesh || !obj.material) return;
      const part = obj.userData.part;
      if (part === "board" || part === "hair") {
        if (obj.material.color) obj.material.color = hex(s.accent);
        if ("emissive" in obj.material) {
          obj.material.emissive = hex(s.accent);
          obj.material.emissiveIntensity = part === "board" ? 0.85 : 0.35;
        }
      } else if (part === "torso" || part === "limb") {
        if (obj.material.color) obj.material.color = hex(s.torso);
        if ("emissive" in obj.material) {
          obj.material.emissive = hex(s.torso);
          obj.material.emissiveIntensity = 0.55;
        }
      }
      if (obj.name === "underGlow" && obj.material.color) {
        obj.material.color = hex(s.accent);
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
    state.entities.forEach((e) => world.entityRoot.remove(e.mesh));
    state.entities = [];
    state.bursts.forEach((b) => b.group.parent?.remove(b.group));
    state.bursts = [];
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
      mesh.rotation.y = Math.PI;
    }
    mesh.position.x = lane * LANE_X;
    mesh.position.z = z;
    world.entityRoot.add(mesh);
    state.entities.push({ type, lane, mesh, tall: type === "sign" || type === "cop" });
  }

  function moveLane(dir) {
    if (!state.running) return;
    state.lane = clamp(state.lane + dir, -1, 1);
    state.fovPunch = Math.max(state.fovPunch, 0.25);
    els.touchHint.classList.add("is-gone");
    beep(360, 0.04);
  }

  function doJump() {
    if (!state.running || !state.grounded || state.sliding) return;
    state.grounded = false;
    state.vy = 9.4;
    state.flipping = true;
    state.flipRot = 0;
    state.fovPunch = 0.45;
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
    state.shake = Math.max(0, state.shake - dt * 2.5);
    state.fovPunch = Math.max(0, state.fovPunch - dt * 1.6);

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
          state.fovPunch = 0.7;
          spawnBurst(world.fxRoot, state.x, 0.6, 0.2, "#ffe678", 22);
          toast("Flip boost", "good");
          beep(700, 0.09, "sawtooth");
        }
        state.flipping = false;
        state.flipRot = 0;
      }
    }
    world.player.position.y = state.y;

    const flames = world.player.getObjectByName("flames");
    const parts = world.player.getObjectByName("thrusterParticles");
    const hot = state.boost > 0.05 || state.flipping || !state.grounded;
    const power = hot ? 1.15 + state.boost * 0.95 : 1.0 + Math.sin(now / 160) * 0.08;
    if (flames) {
      flames.visible = true;
      const pulse = 1 + Math.sin(now / 50) * 0.1;
      flames.scale.set(pulse * power, power * 1.25, pulse * power);
    }
    updateThrusterParticles(parts, power, dt);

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

    animateRider(world.player, now, {
      grounded: state.grounded,
      sliding: state.sliding,
      flipping: state.flipping,
      boost: state.boost,
      speed: state.speed * boostMul,
    });

    state.entities.forEach((e) => {
      e.mesh.position.z += vel * dt;
      if (e.type === "coin") {
        e.mesh.rotation.z += dt * 5;
        e.mesh.position.y = 1.1 + Math.sin(now / 180 + e.mesh.position.x) * 0.12;
      }
      if (e.type === "cop") {
        const pf = e.mesh.getObjectByName("thrusterParticles");
        updateThrusterParticles(pf, 0.8, dt);
        animateRider(e.mesh, now, { grounded: true, sliding: false, flipping: false, boost: 0.5, speed: state.speed });
      }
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

    for (const e of state.entities) {
      const z = e.mesh.position.z;
      if (z < -1.2 || z > 1.6) continue;
      if (e.lane !== state.lane) continue;
      if (e.type === "coin") {
        state.coinsRun += 1;
        spawnBurst(world.fxRoot, e.mesh.position.x, e.mesh.position.y, e.mesh.position.z, "#ffd36a", 14);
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
      state.shake = 0.7;
      spawnBurst(world.fxRoot, state.x, 1.0, 0.4, "#ff3b6b", 20);
      toast(e.type === "cop" ? "Heat hit" : "Crash", "bad");
      beep(140, 0.12, "sawtooth");
      world.entityRoot.remove(e.mesh);
      e.mesh.position.z = 99;
      if (state.hits >= 3) {
        endRun();
        return;
      }
    }

    updateBursts(dt);
    pulseCity(world.props, now / 1000);

    // camera: follow + FOV punch + shake
    const shakeX = (Math.random() - 0.5) * state.shake * 0.35;
    const shakeY = (Math.random() - 0.5) * state.shake * 0.25;
    world.camera.position.x += (state.x * 0.38 + shakeX - world.camera.position.x) * 0.1;
    world.camera.position.y += (5.1 + state.y * 0.22 + shakeY - world.camera.position.y) * 0.08;
    const targetFov = world.camera.userData.baseFov + state.boost * 8 + state.fovPunch * 10;
    world.camera.fov += (targetFov - world.camera.fov) * 0.12;
    world.camera.updateProjectionMatrix();
    world.camera.lookAt(state.x * 0.35, 1.05 + state.y * 0.28, -8);

    world.neonA.intensity = 2.0 + Math.sin(now / 200) * 0.5 + state.boost;
    world.neonB.intensity = 1.8 + Math.cos(now / 180) * 0.45 + state.boost * 0.6;
    if (world.neonC) world.neonC.intensity = 1.1 + state.boost * 0.8;

    if (world.sparkRoot) {
      world.sparkRoot.children.forEach((s, i) => {
        s.position.z += state.speed * dt * 0.75;
        s.position.y += Math.sin(now / 280 + i) * 0.012;
        if (s.position.z > 8) s.position.z -= 70;
      });
    }

    if (world.speedLines) {
      const show = state.boost > 0.12 || !state.grounded;
      world.speedLines.visible = show;
      if (show) {
        world.speedLines.children.forEach((line, i) => {
          line.material.opacity = (line.userData.baseOpacity || 0.25) * (0.9 + state.boost);
          line.position.z += (18 + state.boost * 30) * dt;
          line.position.x = ((i * 97) % 70) / 10 - 3.5 + state.x * 0.2;
          if (line.position.z > 6) line.position.z -= 26;
        });
      }
    }

    // bloom strength responds to boost
    if (world.bloom?.combineMat) {
      world.bloom.combineMat.uniforms.strength.value = 0.7 + state.boost * 0.35;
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
    state.shake = 0;
    state.fovPunch = 0.3;
    state.bursts = [];
    state.spawnAt = performance.now() + 600;
    state.lastTs = 0;
    els.touchHint.classList.remove("is-gone");
    showScreen("game");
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
    els.toast.classList.remove("is-on");
    els.toast.textContent = "";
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
