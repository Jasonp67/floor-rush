(function (global) {
  "use strict";

  const THREE = global.THREE;
  if (!THREE) return;

  let look = "pixar";

  function mat(color, roughness, metalness) {
    if (look === "cel") {
      return new THREE.MeshToonMaterial({ color: color });
    }
    return new THREE.MeshStandardMaterial({
      color: color,
      roughness: roughness == null ? 0.42 : roughness,
      metalness: metalness == null ? 0.04 : metalness,
    });
  }

  function addOutlines(root) {
    if (look !== "cel") return;
    const meshes = [];
    root.traverse(function (node) {
      if (node.isMesh && !node.userData.outline) meshes.push(node);
    });
    meshes.forEach(function (node) {
      const outline = new THREE.Mesh(
        node.geometry,
        new THREE.MeshBasicMaterial({ color: "#14110e", side: THREE.BackSide })
      );
      outline.scale.setScalar(1.08);
      outline.userData.outline = true;
      node.add(outline);
    });
  }

  function mesh(geometry, material, x, y, z) {
    const item = new THREE.Mesh(geometry, material);
    item.position.set(x || 0, y || 0, z || 0);
    item.castShadow = true;
    item.receiveShadow = true;
    return item;
  }

  function eye(parent, x, y, z, scale) {
    const s = scale || 1;
    const white = mesh(new THREE.SphereGeometry(0.11 * s, 16, 12), mat("#f7f4ef", 0.25), x, y, z);
    const pupil = mesh(new THREE.SphereGeometry(0.055 * s, 12, 10), mat("#1b1614", 0.3), x, y, z + 0.07 * s);
    const shine = mesh(new THREE.SphereGeometry(0.02 * s, 8, 8), mat("#ffffff", 0.1), x + 0.025 * s, y + 0.03 * s, z + 0.1 * s);
    parent.add(white, pupil, shine);
    return { white: white, pupil: pupil, shine: shine };
  }

  function addLimbs(group, color, hipY) {
    const limb = mat(color, 0.55);
    const leftArm = mesh(new THREE.CapsuleGeometry(0.07, 0.28, 4, 8), limb, -0.32, hipY + 0.28, 0);
    const rightArm = mesh(new THREE.CapsuleGeometry(0.07, 0.28, 4, 8), limb, 0.32, hipY + 0.28, 0);
    leftArm.rotation.z = 0.35;
    rightArm.rotation.z = -0.35;
    const leftLeg = mesh(new THREE.CapsuleGeometry(0.08, 0.28, 4, 8), limb, -0.12, 0.22, 0);
    const rightLeg = mesh(new THREE.CapsuleGeometry(0.08, 0.28, 4, 8), limb, 0.12, 0.22, 0);
    group.add(leftArm, rightArm, leftLeg, rightLeg);
    group.userData.arms = [leftArm, rightArm];
    group.userData.legs = [leftLeg, rightLeg];
  }

  function person(options) {
    const group = new THREE.Group();
    const skin = mat(options.skin || "#f0c2a0", 0.42);
    const cloth = mat(options.cloth || "#c4533a", 0.5);
    const body = mesh(new THREE.CapsuleGeometry(0.28, 0.42, 6, 12), cloth, 0, 0.62, 0);
    const head = mesh(new THREE.SphereGeometry(0.34, 24, 18), skin, 0, 1.22, 0);
    const hair = mesh(new THREE.SphereGeometry(0.35, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(options.hair || "#3a2a22", 0.6), 0, 1.28, 0);
    group.add(body, head, hair);
    eye(group, -0.12, 1.24, 0.26, 1);
    eye(group, 0.12, 1.24, 0.26, 1);
    const smile = mesh(new THREE.TorusGeometry(0.08, 0.015, 8, 16, Math.PI), mat("#8a4038", 0.4), 0, 1.1, 0.28);
    smile.rotation.x = Math.PI;
    group.add(smile);
    addLimbs(group, options.cloth || "#c4533a", 0.42);
    if (options.hat) {
      const hat = mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.16, 16), mat(options.hat, 0.55), 0, 1.52, 0);
      group.add(hat);
    }
    group.userData.head = head;
    group.userData.kind = "person";
    return group;
  }

  function animal(options) {
    const group = new THREE.Group();
    const fur = mat(options.fur, 0.55);
    const belly = mat(options.belly || "#f3e2c8", 0.5);
    const body = mesh(new THREE.SphereGeometry(0.38, 22, 16), fur, 0, 0.52, -0.05);
    body.scale.set(options.fox ? 0.95 : 1.15, 0.95, options.fox ? 1.45 : 1.25);
    const head = mesh(new THREE.SphereGeometry(options.fox ? 0.3 : 0.34, 22, 16), fur, 0, 0.98, 0.32);
    const muzzle = mesh(new THREE.SphereGeometry(options.fox ? 0.18 : 0.16, 14, 12), belly, 0, 0.86, options.fox ? 0.62 : 0.54);
    if (options.fox) muzzle.scale.set(0.85, 0.7, 1.35);
    const nose = mesh(new THREE.SphereGeometry(0.05, 10, 8), mat("#2a211c", 0.35), 0, 0.86, options.fox ? 0.82 : 0.68);
    group.add(body, head, muzzle, nose);
    const eyeZ = options.fox ? 0.56 : 0.52;
    eye(group, -0.11, 1.02, eyeZ, 0.9);
    eye(group, 0.11, 1.02, eyeZ, 0.9);
    if (options.ears === "point") {
      const earH = options.fox ? 0.46 : 0.32;
      const left = mesh(new THREE.ConeGeometry(options.fox ? 0.13 : 0.12, earH, 10), fur, -0.16, 1.28, 0.24);
      const right = mesh(new THREE.ConeGeometry(options.fox ? 0.13 : 0.12, earH, 10), fur, 0.16, 1.28, 0.24);
      const innerL = mesh(new THREE.ConeGeometry(0.06, earH * 0.55, 8), belly, -0.16, 1.24, 0.3);
      const innerR = mesh(new THREE.ConeGeometry(0.06, earH * 0.55, 8), belly, 0.16, 1.24, 0.3);
      group.add(left, right, innerL, innerR);
    } else if (options.ears === "long") {
      const left = mesh(new THREE.CapsuleGeometry(0.07, 0.42, 4, 8), fur, -0.12, 1.32, 0.18);
      const right = mesh(new THREE.CapsuleGeometry(0.07, 0.42, 4, 8), fur, 0.12, 1.32, 0.18);
      group.add(left, right);
    } else {
      const left = mesh(new THREE.SphereGeometry(0.12, 12, 10), fur, -0.22, 1.16, 0.2);
      const right = mesh(new THREE.SphereGeometry(0.12, 12, 10), fur, 0.22, 1.16, 0.2);
      group.add(left, right);
    }
    const tail = mesh(
      new THREE.CapsuleGeometry(options.fox ? 0.13 : 0.08, options.fox ? 0.55 : 0.42, 4, 8),
      fur,
      options.fox ? 0.42 : 0,
      0.62,
      -0.42
    );
    tail.rotation.z = options.fox ? -0.8 : 0;
    tail.rotation.x = options.fox ? 0.2 : 0.9;
    group.add(tail);
    if (options.fox) {
      const tip = mesh(new THREE.SphereGeometry(0.12, 12, 10), belly, 0.72, 0.42, -0.42);
      group.add(tip);
      group.userData.tailTip = tip;
    }
    const legMat = fur;
    [[-0.14, 0.22], [0.14, 0.22], [-0.16, -0.22], [0.16, -0.22]].forEach(function (pos) {
      group.add(mesh(new THREE.CapsuleGeometry(0.07, 0.16, 4, 8), legMat, pos[0], 0.16, pos[1]));
    });
    group.userData.tail = tail;
    group.userData.head = head;
    group.userData.kind = "animal";
    return group;
  }

  function robot() {
    const group = new THREE.Group();
    const shell = mat("#d5dee8", 0.28, 0.35);
    const body = mesh(new THREE.CapsuleGeometry(0.28, 0.4, 6, 12), shell, 0, 0.62, 0);
    const head = mesh(new THREE.SphereGeometry(0.3, 20, 16), shell, 0, 1.18, 0);
    const eyeL = mesh(new THREE.SphereGeometry(0.07, 12, 10), mat("#1f6f78", 0.2, 0.2), -0.1, 1.2, 0.24);
    const eyeR = mesh(new THREE.SphereGeometry(0.07, 12, 10), mat("#1f6f78", 0.2, 0.2), 0.1, 1.2, 0.24);
    const antenna = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), mat("#e2a14a", 0.3, 0.4), 0, 1.52, 0);
    const tip = mesh(new THREE.SphereGeometry(0.06, 10, 8), mat("#e2a14a", 0.25, 0.3), 0, 1.66, 0);
    group.add(body, head, eyeL, eyeR, antenna, tip);
    addLimbs(group, "#9aabbd", 0.42);
    group.userData.head = head;
    group.userData.kind = "robot";
    return group;
  }

  function bird() {
    const group = new THREE.Group();
    const body = mesh(new THREE.SphereGeometry(0.28, 18, 14), mat("#3f6f8c", 0.45), 0, 0.3, 0);
    body.scale.set(1.2, 0.9, 1.4);
    const head = mesh(new THREE.SphereGeometry(0.18, 16, 12), mat("#4d86a6", 0.42), 0, 0.48, 0.28);
    const beak = mesh(new THREE.ConeGeometry(0.06, 0.18, 8), mat("#e2a14a", 0.4), 0, 0.46, 0.48);
    beak.rotation.x = Math.PI / 2;
    const wingL = mesh(new THREE.SphereGeometry(0.18, 12, 10), mat("#2f5870", 0.5), -0.28, 0.32, 0);
    const wingR = mesh(new THREE.SphereGeometry(0.18, 12, 10), mat("#2f5870", 0.5), 0.28, 0.32, 0);
    wingL.scale.set(1.4, 0.25, 0.8);
    wingR.scale.set(1.4, 0.25, 0.8);
    group.add(body, head, beak, wingL, wingR);
    eye(group, -0.06, 0.52, 0.4, 0.55);
    eye(group, 0.06, 0.52, 0.4, 0.55);
    group.userData.wings = [wingL, wingR];
    group.userData.kind = "bird";
    return group;
  }

  function kite() {
    const group = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.7);
    shape.lineTo(0.48, 0);
    shape.lineTo(0, -0.55);
    shape.lineTo(-0.48, 0);
    shape.closePath();
    const sail = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false }), mat("#d6453d", 0.4), 0, 0, 0);
    const tail = mesh(new THREE.CapsuleGeometry(0.03, 0.7, 4, 6), mat("#f6efe3", 0.5), 0, -0.9, 0);
    group.add(sail, tail);
    group.userData.kind = "kite";
    return group;
  }

  function boat() {
    const group = new THREE.Group();
    const hull = mesh(new THREE.SphereGeometry(0.7, 18, 12), mat("#6b3f2a", 0.55), 0, 0.2, 0);
    hull.scale.set(1.6, 0.45, 0.7);
    const mast = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 8), mat("#efe6da", 0.5), 0, 0.85, 0);
    const sail = mesh(new THREE.ConeGeometry(0.42, 0.8, 3), mat("#f6efe3", 0.45), 0.18, 0.9, 0);
    sail.rotation.z = -0.2;
    group.add(hull, mast, sail);
    group.userData.kind = "boat";
    return group;
  }

  function whale() {
    const group = new THREE.Group();
    const body = mesh(new THREE.SphereGeometry(0.7, 22, 16), mat("#3d6d8c", 0.4), 0, 0.5, 0);
    body.scale.set(1.8, 0.8, 0.9);
    const tail = mesh(new THREE.ConeGeometry(0.28, 0.5, 8), mat("#345f7a", 0.42), -1.15, 0.55, 0);
    tail.rotation.z = Math.PI / 2;
    group.add(body, tail);
    eye(group, 0.85, 0.7, 0.62, 0.8);
    group.userData.kind = "whale";
    return group;
  }

  function lantern() {
    const group = new THREE.Group();
    const post = mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.4, 10), mat("#5c5348", 0.6), 0, 0.7, 0);
    const glow = mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({
      color: "#ffe7a8",
      emissive: "#ffcc66",
      emissiveIntensity: 1.4,
      roughness: 0.3,
    }), 0, 1.5, 0);
    group.add(post, glow);
    const light = new THREE.PointLight("#ffd27a", 2.2, 8);
    light.position.set(0, 1.5, 0);
    group.add(light);
    group.userData.glow = glow;
    group.userData.kind = "lantern";
    return group;
  }

  function tree(lit) {
    const group = new THREE.Group();
    const trunk = mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.9, 8), mat("#6b4a32", 0.7), 0, 0.45, 0);
    const crown = mesh(new THREE.SphereGeometry(0.7, 16, 12), mat("#3f8f62", 0.6), 0, 1.25, 0);
    group.add(trunk, crown);
    if (lit) {
      for (let i = 0; i < 5; i++) {
        const bulb = mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshStandardMaterial({
          color: "#ffe7a8",
          emissive: "#ffd27a",
          emissiveIntensity: 1.2,
        }), Math.cos(i) * 0.35, 1.15 + (i % 2) * 0.2, Math.sin(i * 1.7) * 0.3);
        group.add(bulb);
      }
    }
    group.userData.kind = "tree";
    return group;
  }

  function sprout() {
    const group = new THREE.Group();
    const stem = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.4, 8), mat("#6b4a32", 0.6), 0, 0.2, 0);
    const leaf = mesh(new THREE.SphereGeometry(0.12, 10, 8), mat("#5aa56a", 0.5), 0.08, 0.38, 0);
    leaf.scale.set(1.4, 0.4, 0.7);
    group.add(stem, leaf);
    return group;
  }

  function piano() {
    const group = new THREE.Group();
    const body = mesh(new THREE.BoxGeometry(1.3, 0.7, 0.5), mat("#2a211c", 0.4), 0, 0.55, 0);
    const keys = mesh(new THREE.BoxGeometry(1.15, 0.06, 0.28), mat("#f6efe3", 0.35), 0, 0.72, 0.18);
    group.add(body, keys);
    return group;
  }

  function makeActor(kind) {
    if (kind === "child") return person({ cloth: "#c4533a", skin: "#f0c2a0" });
    if (kind === "keeper") return person({ cloth: "#243044", skin: "#e2b892", hair: "#1a1f28", hat: "#1a1f28" });
    if (kind === "robot") return robot();
    if (kind === "fox") return animal({ fur: "#d06a32", belly: "#f6e6d2", ears: "point", fox: true });
    if (kind === "cat") return animal({ fur: "#6d6258", belly: "#efe6da", ears: "point" });
    if (kind === "rabbit") return animal({ fur: "#f4efe6", belly: "#ffffff", ears: "long" });
    if (kind === "bird") return bird();
    if (kind === "kite") return kite();
    if (kind === "boat") return boat();
    if (kind === "whale") return whale();
    if (kind === "lantern") return lantern();
    if (kind === "tree") return tree(true);
    if (kind === "sprout") return sprout();
    if (kind === "piano") return piano();
    return person({ cloth: "#c4533a" });
  }

  function hill(color, x, z, scale) {
    const mound = mesh(new THREE.SphereGeometry(1, 20, 14), mat(color, 0.7), x, -0.35, z);
    mound.scale.set(scale, scale * 0.38, scale * 0.8);
    mound.castShadow = false;
    return mound;
  }

  function buildWorld(setting) {
    const world = new THREE.Group();
    const moon = /moon/.test(setting);
    const night = moon || /night|storm|dusk/.test(setting);
    const sea = /sea|harbor/.test(setting);
    const forest = /forest/.test(setting);
    const town = /town/.test(setting);

    const groundColor = moon ? "#b7c0cb" : sea ? "#1d4d5c" : forest ? "#3d6a40" : "#6f9a4e";
    const ground = mesh(new THREE.CircleGeometry(18, 40), mat(groundColor, 0.85), 0, 0, 0);
    ground.rotation.x = -Math.PI / 2;
    ground.castShadow = false;
    world.add(ground);

    if (sea) {
      const water = mesh(new THREE.CircleGeometry(16, 40), mat(night ? "#3d8eaa" : "#2a86a0", 0.22, 0.08), 0, 0.08, -2);
      water.rotation.x = -Math.PI / 2;
      water.castShadow = false;
      world.add(water);
      world.userData.water = water;
    } else if (forest) {
      for (let i = 0; i < 9; i++) {
        const pine = tree(false);
        pine.position.set(-7 + i * 1.7, 0, -4 - (i % 3));
        pine.scale.setScalar(1.1 + (i % 3) * 0.15);
        world.add(pine);
      }
    } else if (town) {
      for (let i = 0; i < 6; i++) {
        const h = 1.2 + (i % 3) * 0.45;
        const building = mesh(new THREE.BoxGeometry(1.1, h, 1), mat(night ? "#2a3348" : "#c9846a", 0.6), -4.2 + i * 1.6, h / 2, -4.5);
        const roof = mesh(new THREE.ConeGeometry(0.85, 0.45, 4), mat(night ? "#1c2433" : "#8d4b3a", 0.55), -4.2 + i * 1.6, h + 0.18, -4.5);
        roof.rotation.y = Math.PI / 4;
        world.add(building, roof);
        world.add(mesh(new THREE.BoxGeometry(0.22, 0.28, 0.05), mat(night ? "#ffe7a8" : "#f6efe3", 0.35), -4.2 + i * 1.6, h * 0.55, -3.98));
        if (night) {
          const windowLight = mesh(new THREE.BoxGeometry(0.22, 0.28, 0.05), new THREE.MeshStandardMaterial({
            color: "#ffe7a8",
            emissive: "#ffcc66",
            emissiveIntensity: 1.1,
          }), -4.2 + i * 1.6, h * 0.55, -3.98);
          world.add(windowLight);
        }
      }
    } else if (moon) {
      world.add(hill("#9aa6b4", -4, -5, 3.2));
      world.add(hill("#8e9aab", 5, -6, 4));
    } else {
      world.add(hill(night ? "#3f5a38" : "#7eaa58", -5, -6, 4.5));
      world.add(hill(night ? "#2c4028" : "#5d8a42", 4.5, -7, 5.5));
      world.add(hill(night ? "#355032" : "#6f9a4e", 0, -8, 6));
    }

    const sun = mesh(
      new THREE.SphereGeometry(moon || night ? 0.45 : 0.7, 16, 12),
      new THREE.MeshStandardMaterial({
        color: night ? "#e7eef8" : "#ffe2a8",
        emissive: night ? "#d5e4f5" : "#ffcc66",
        emissiveIntensity: 1.3,
      }),
      4.6,
      3.8,
      -8
    );
    sun.castShadow = false;
    world.add(sun);
    return world;
  }

  function skyColor(setting) {
    if (/storm/.test(setting)) return "#3d4c63";
    if (/night|moon-night|harbor-night|town-night|forest-night|meadow-night/.test(setting)) return "#101826";
    if (/dusk/.test(setting)) return "#e39a78";
    if (/morning|dawn/.test(setting)) return "#f0c48a";
    if (/moon/.test(setting)) return "#1a2433";
    return "#8ec4e6";
  }

  function create(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    if ("outputColorSpace" in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
    camera.position.set(0, 2.35, 8.4);
    camera.lookAt(0, 1.35, 0);

    const hemi = new THREE.HemisphereLight("#fff1d6", "#3d4a38", 0.85);
    const key = new THREE.DirectionalLight("#ffe6c2", 1.55);
    key.position.set(4, 7, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 24;
    key.shadow.camera.left = -8;
    key.shadow.camera.right = 8;
    key.shadow.camera.top = 8;
    key.shadow.camera.bottom = -8;
    const fill = new THREE.DirectionalLight("#9ec4ff", 0.35);
    fill.position.set(-5, 3, 2);
    const rim = new THREE.DirectionalLight("#ffd0ea", 0.45);
    rim.position.set(-2, 4, -6);
    scene.add(hemi, key, fill, rim);

    let world = null;
    let actors = [];
    let setting = "";
    let lastCast = [];
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    function disposeTree(root) {
      const geometries = new Set();
      const materials = new Set();
      root.traverse(function (node) {
        if (node.geometry) geometries.add(node.geometry);
        if (!node.material) return;
        const list = Array.isArray(node.material) ? node.material : [node.material];
        list.forEach(function (material) {
          materials.add(material);
        });
      });
      geometries.forEach(function (geometry) {
        geometry.dispose();
      });
      materials.forEach(function (material) {
        material.dispose();
      });
    }

    function clearActors() {
      actors.forEach(function (actor) {
        scene.remove(actor);
        disposeTree(actor);
      });
      actors = [];
    }

    function showScene(nextSetting, cast) {
      lastCast = cast || [];
      if (nextSetting !== setting || !world) {
        if (world) {
          scene.remove(world);
          disposeTree(world);
        }
        world = buildWorld(nextSetting);
        addOutlines(world);
        scene.add(world);
        setting = nextSetting;
        const sky = skyColor(nextSetting);
        scene.background = new THREE.Color(sky);
        scene.fog = new THREE.Fog(sky, 10, 28);
        const night = /moon|night|storm|dusk/.test(nextSetting);
        hemi.intensity = night ? 0.55 : 0.85;
        key.intensity = night ? 0.9 : 1.55;
        key.color.set(night ? "#9eb6d8" : "#ffe6c2");
      }
      clearActors();
      (cast || []).forEach(function (member, index) {
        const actor = makeActor(member.kind);
        const flying =
          (member.kind === "kite" || member.kind === "bird") &&
          (member.motion === "fly" || member.motion === "drift");
        const x = (member.x / 100) * 8 - 4;
        const y = flying ? Math.min(2.35, 1.15 + (100 - member.y) * 0.012) : member.kind === "boat" || member.kind === "whale" ? 0.15 : 0;
        const z = flying ? -0.4 : (index % 2) * 0.35;
        actor.position.set(x, y, z);
        actor.userData.motion = member.motion || "bob";
        actor.userData.baseY = y;
        actor.userData.baseX = x;
        actor.rotation.y = member.kind === "fox" || member.kind === "rabbit" || member.kind === "cat" ? 0.7 : x > 0 ? -0.35 : 0.35;
        if (member.kind === "kite") actor.rotation.y = 0.2;
        addOutlines(actor);
        scene.add(actor);
        actors.push(actor);
      });
      resize();
    }

    function setLook(nextLook) {
      look = nextLook === "cel" ? "cel" : "pixar";
      renderer.toneMapping = look === "cel" ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
      key.castShadow = look !== "cel";
      if (setting) {
        const current = setting;
        setting = "";
        showScene(current, lastCast);
      }
    }

    function animateActor(actor, time, index) {
      if (reduceMotion) return;
      const motion = actor.userData.motion;
      const head = actor.userData.head;
      if (head) head.rotation.y = Math.sin(time * 0.0012 + index) * 0.12;
      if (actor.userData.arms) {
        actor.userData.arms[0].rotation.x = Math.sin(time * 0.003 + index) * 0.18;
        actor.userData.arms[1].rotation.x = Math.sin(time * 0.003 + index + 1) * 0.18;
      }
      if (actor.userData.tail) actor.userData.tail.rotation.y = Math.sin(time * 0.004) * 0.4;
      if (actor.userData.wings) {
        actor.userData.wings[0].rotation.z = Math.sin(time * 0.012) * 0.5;
        actor.userData.wings[1].rotation.z = -Math.sin(time * 0.012) * 0.5;
      }
      if (motion === "bob" || motion === "rest") {
        actor.position.y = actor.userData.baseY + Math.sin(time * 0.003 + index) * 0.04;
        actor.scale.y = 1 + Math.sin(time * 0.003 + index) * 0.015;
      }
      if (motion === "fly" || motion === "drift") {
        actor.position.x = actor.userData.baseX + Math.sin(time * 0.0014 + index) * 0.45;
        actor.position.y = actor.userData.baseY + Math.cos(time * 0.0018 + index) * 0.25;
        actor.rotation.z = Math.sin(time * 0.0016) * 0.18;
      }
      if (actor.userData.glow) {
        actor.userData.glow.material.emissiveIntensity = 1.1 + Math.sin(time * 0.006) * 0.4;
      }
    }

    function render(time) {
      const t = time || 0;
      if (!reduceMotion) {
        camera.position.x = Math.sin(t * 0.00025) * 0.35;
        camera.position.y = 2.35 + Math.sin(t * 0.0004) * 0.06;
        camera.lookAt(0, 1.35, 0);
      }
      if (world && world.userData.water) {
        world.userData.water.position.y = 0.08 + Math.sin(t * 0.002) * 0.015;
      }
      actors.forEach(function (actor, index) {
        animateActor(actor, t, index);
      });
      renderer.render(scene, camera);
    }

    resize();
    return { showScene: showScene, render: render, resize: resize, setLook: setLook };
  }

  global.LanternStage = { create: create };
})(window);
