(() => {
  "use strict";

  const lib = window.LanternStories;
  if (!lib) return;

  const home = document.getElementById("view-home");
  const player = document.getElementById("view-player");
  const storyList = document.getElementById("story-list");
  const weaver = document.getElementById("weaver");
  const ideaInput = document.getElementById("idea");
  const weaverError = document.getElementById("weaver-error");
  const stage = document.getElementById("stage");
  const canvas = document.getElementById("scene-canvas");
  const castEl = document.getElementById("cast");
  const captionEl = document.getElementById("caption");
  const speakerEl = document.getElementById("speaker");
  const spokenLineEl = document.getElementById("spoken-line");
  const changeForm = document.getElementById("change-form");
  const changeIdea = document.getElementById("change-idea");
  const changeError = document.getElementById("change-error");
  const progressFill = document.getElementById("progress-fill");
  const sceneCount = document.getElementById("scene-count");
  const playerTitle = document.getElementById("player-title");
  const endCard = document.getElementById("end-card");
  const endTitle = document.getElementById("end-title");
  const playBlock = document.getElementById("play-block");
  const btnPlay = document.getElementById("btn-play");
  const btnVoice = document.getElementById("btn-voice");
  const ctx = canvas.getContext("2d");

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const state = {
    story: null,
    index: 0,
    playing: false,
    voice: true,
    sceneStarted: 0,
    sceneDuration: 7000,
    raf: 0,
    spoken: false,
    speakToken: 0,
    lineTimer: 0,
  };

  const VOICE_STYLE = {
    narrator: { pitch: 1, rate: 0.94 },
    child: { pitch: 1.38, rate: 1.02 },
    keeper: { pitch: 0.7, rate: 0.88 },
    robot: { pitch: 1.18, rate: 1.08 },
    fox: { pitch: 1.28, rate: 1.06 },
    cat: { pitch: 1.34, rate: 1.0 },
    rabbit: { pitch: 1.46, rate: 1.08 },
    bird: { pitch: 1.58, rate: 1.14 },
    kite: { pitch: 1.5, rate: 0.9 },
    whale: { pitch: 0.58, rate: 0.82 },
    boat: { pitch: 0.92, rate: 0.96 },
    sailor: { pitch: 0.84, rate: 0.96 },
  };

  const sound = {
    ctx: null,
    master: null,
    nodes: [],
    ensure: function () {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      if (!this.ctx) {
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.07;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
      return true;
    },
    stop: function () {
      this.nodes.forEach(function (node) {
        try {
          node.stop();
        } catch (err) {
          /* already stopped */
        }
        try {
          node.disconnect();
        } catch (err) {
          /* already disconnected */
        }
      });
      this.nodes = [];
    },
    play: function (setting) {
      this.stop();
      if (!state.voice || !this.ensure()) return;
      const storm = /storm|sea/.test(setting);
      const night = /night|moon|harbor/.test(setting);
      if (storm || /hill|forest|meadow|town/.test(setting)) this.noise(storm ? 900 : 420, storm ? 0.9 : 0.45);
      if (night) this.tone(storm ? 92 : 146, 0.035);
      if (/town/.test(setting) && state.story && /piano|music/.test(state.story.idea || "")) {
        this.tone(392, 0.02);
      }
    },
    noise: function (cutoff, level) {
      const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = cutoff;
      const gain = this.ctx.createGain();
      gain.gain.value = level;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();
      this.nodes.push(src);
    },
    tone: function (freq, level) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.value = level;
      osc.connect(gain);
      gain.connect(this.master);
      osc.start();
      this.nodes.push(osc);
    },
  };

  const ACTORS = {
    child: childSvg("#c4533a", "#f0c7a0"),
    keeper: keeperSvg(),
    robot: robotSvg(),
    fox: foxSvg(),
    cat: catSvg(),
    rabbit: rabbitSvg(),
    bird: birdSvg(),
    kite: kiteSvg(),
    boat: boatSvg(),
    whale: whaleSvg(),
    lantern: lanternSvg(),
    tree: treeSvg(),
    sprout: sproutSvg(),
    piano: pianoSvg(),
  };

  function childSvg(coat, skin) {
    return (
      '<svg viewBox="0 0 80 140" aria-hidden="true">' +
      '<ellipse cx="40" cy="128" rx="18" ry="5" fill="rgba(0,0,0,.25)"/>' +
      '<circle cx="40" cy="24" r="16" fill="' +
      skin +
      '"/>' +
      '<path d="M24 18c4-14 28-14 32 0" fill="#3a2a22"/>' +
      '<path d="M26 44h28l10 46H48l-4-22H36l-4 22H16z" fill="' +
      coat +
      '"/>' +
      '<path d="M28 90h8v32h-8zm16 0h8v32h-8z" fill="#2c3340"/>' +
      '<circle cx="34" cy="24" r="2" fill="#2a211c"/>' +
      '<circle cx="46" cy="24" r="2" fill="#2a211c"/>' +
      "</svg>"
    );
  }

  function keeperSvg() {
    return (
      '<svg viewBox="0 0 80 140" aria-hidden="true">' +
      '<ellipse cx="40" cy="128" rx="18" ry="5" fill="rgba(0,0,0,.25)"/>' +
      '<circle cx="40" cy="26" r="15" fill="#e2b892"/>' +
      '<path d="M22 78c0-28 36-28 36 0v28H22z" fill="#243044"/>' +
      '<path d="M24 20c6-12 26-12 32 2H24z" fill="#1a1f28"/>' +
      '<rect x="30" y="104" width="8" height="22" fill="#1b1f27"/>' +
      '<rect x="44" y="104" width="8" height="22" fill="#1b1f27"/>' +
      "</svg>"
    );
  }

  function robotSvg() {
    return (
      '<svg viewBox="0 0 80 140" aria-hidden="true">' +
      '<ellipse cx="40" cy="128" rx="18" ry="5" fill="rgba(0,0,0,.25)"/>' +
      '<rect x="24" y="16" width="32" height="28" rx="8" fill="#d5dee8"/>' +
      '<circle cx="33" cy="30" r="4" fill="#1f6f78"/>' +
      '<circle cx="47" cy="30" r="4" fill="#1f6f78"/>' +
      '<rect x="38" y="6" width="4" height="12" fill="#e2a14a"/>' +
      '<circle cx="40" cy="6" r="4" fill="#e2a14a"/>' +
      '<rect x="22" y="48" width="36" height="40" rx="8" fill="#9aabbd"/>' +
      '<rect x="28" y="90" width="8" height="28" fill="#6f8194"/>' +
      '<rect x="44" y="90" width="8" height="28" fill="#6f8194"/>' +
      "</svg>"
    );
  }

  function foxSvg() {
    return (
      '<svg viewBox="0 0 120 120" aria-hidden="true">' +
      '<ellipse cx="52" cy="110" rx="24" ry="5" fill="rgba(0,0,0,.25)"/>' +
      '<path d="M78 78c22 2 28 18 10 26-4-10-10-16-18-18z" fill="#c45b28"/>' +
      '<path d="M86 92c8 2 10 8 4 12" fill="#f3e2c8"/>' +
      '<ellipse cx="50" cy="78" rx="26" ry="20" fill="#d06a32"/>' +
      '<path d="M34 70c8 10 24 10 32 0v16c-8 8-24 8-32 0z" fill="#f3e2c8"/>' +
      '<path d="M28 52 L22 18 L42 40 Z" fill="#d06a32"/>' +
      '<path d="M70 52 L80 16 L58 40 Z" fill="#d06a32"/>' +
      '<path d="M30 28 L26 20 L38 36 Z" fill="#f3e2c8"/>' +
      '<path d="M68 28 L74 18 L62 36 Z" fill="#f3e2c8"/>' +
      '<ellipse cx="50" cy="52" rx="22" ry="18" fill="#e07a3a"/>' +
      '<path d="M50 58 L42 66 H58 Z" fill="#f3e2c8"/>' +
      '<circle cx="50" cy="64" r="2.4" fill="#2a211c"/>' +
      '<circle cx="41" cy="50" r="2.6" fill="#2a211c"/>' +
      '<circle cx="59" cy="50" r="2.6" fill="#2a211c"/>' +
      '<rect x="36" y="94" width="8" height="14" rx="3" fill="#b45324"/>' +
      '<rect x="56" y="94" width="8" height="14" rx="3" fill="#b45324"/>' +
      "</svg>"
    );
  }

  function catSvg() {
    return (
      '<svg viewBox="0 0 100 120" aria-hidden="true">' +
      '<ellipse cx="50" cy="108" rx="22" ry="5" fill="rgba(0,0,0,.25)"/>' +
      '<path d="M24 40l8-22 12 16 12-16 10 22c12 8 14 28 4 40H28c-12-12-12-30-4-40z" fill="#6d6258"/>' +
      '<circle cx="40" cy="58" r="3" fill="#f3e2b8"/>' +
      '<circle cx="58" cy="58" r="3" fill="#f3e2b8"/>' +
      '<path d="M74 84c14 2 16 16 2 20" fill="none" stroke="#6d6258" stroke-width="7" stroke-linecap="round"/>' +
      "</svg>"
    );
  }

  function rabbitSvg() {
    return (
      '<svg viewBox="0 0 90 130" aria-hidden="true">' +
      '<ellipse cx="45" cy="118" rx="20" ry="5" fill="rgba(0,0,0,.25)"/>' +
      '<ellipse cx="32" cy="28" rx="8" ry="24" fill="#efe6da"/>' +
      '<ellipse cx="56" cy="28" rx="8" ry="24" fill="#efe6da"/>' +
      '<circle cx="45" cy="62" r="22" fill="#f7f1e8"/>' +
      '<ellipse cx="45" cy="96" rx="20" ry="18" fill="#f7f1e8"/>' +
      '<circle cx="38" cy="60" r="2.5" fill="#2a211c"/>' +
      '<circle cx="52" cy="60" r="2.5" fill="#2a211c"/>' +
      "</svg>"
    );
  }

  function birdSvg() {
    return (
      '<svg viewBox="0 0 110 80" aria-hidden="true">' +
      '<ellipse cx="52" cy="46" rx="26" ry="16" fill="#3f6f8c"/>' +
      '<circle cx="78" cy="36" r="12" fill="#4d86a6"/>' +
      '<path d="M88 36l16 4-16 5z" fill="#e2a14a"/>' +
      '<path d="M30 46c-16-16-8-28 10-18" fill="#2f5870"/>' +
      '<circle cx="82" cy="34" r="2" fill="#1b1f27"/>' +
      "</svg>"
    );
  }

  function kiteSvg() {
    return (
      '<svg viewBox="0 0 90 120" aria-hidden="true">' +
      '<path d="M45 8l28 36-28 28L17 44z" fill="#d6453d"/>' +
      '<path d="M45 8v64M17 44h56" stroke="#f6efe3" stroke-width="2"/>' +
      '<path d="M45 72c0 16-10 22-8 40" fill="none" stroke="#f6efe3" stroke-width="2"/>' +
      '<path d="M37 96l8 4-8 4" fill="#e2a14a"/>' +
      "</svg>"
    );
  }

  function boatSvg() {
    return (
      '<svg viewBox="0 0 160 90" aria-hidden="true">' +
      '<path d="M18 48h124l-16 24H36z" fill="#6b3f2a"/>' +
      '<path d="M78 18v32" stroke="#efe6da" stroke-width="3"/>' +
      '<path d="M80 20l36 24H80z" fill="#f6efe3"/>' +
      "</svg>"
    );
  }

  function whaleSvg() {
    return (
      '<svg viewBox="0 0 170 90" aria-hidden="true">' +
      '<path d="M16 52c20-28 90-34 120-8 8-16 24-18 28-8-16 4-18 16-10 24-28 16-96 14-138-8z" fill="#3d6d8c"/>' +
      '<circle cx="48" cy="46" r="3" fill="#f6efe3"/>' +
      "</svg>"
    );
  }

  function lanternSvg() {
    return (
      '<svg viewBox="0 0 80 120" aria-hidden="true">' +
      '<rect x="34" y="8" width="12" height="18" fill="#5c5348"/>' +
      '<path d="M22 28h36l-6 52H28z" fill="#f0d7a2"/>' +
      '<path d="M28 36h24v28H28z" fill="#ffe7a8"/>' +
      '<rect x="30" y="80" width="20" height="10" fill="#5c5348"/>' +
      "</svg>"
    );
  }

  function treeSvg() {
    return (
      '<svg viewBox="0 0 120 150" aria-hidden="true">' +
      '<rect x="54" y="78" width="12" height="52" fill="#6b4a32"/>' +
      '<circle cx="60" cy="62" r="34" fill="#3f8f62"/>' +
      '<circle cx="42" cy="54" r="4" fill="#ffe7a8"/>' +
      '<circle cx="70" cy="48" r="4" fill="#ffe7a8"/>' +
      '<circle cx="78" cy="70" r="4" fill="#ffe7a8"/>' +
      '<circle cx="50" cy="74" r="4" fill="#ffe7a8"/>' +
      "</svg>"
    );
  }

  function pianoSvg() {
    return (
      '<svg viewBox="0 0 140 90" aria-hidden="true">' +
      '<rect x="8" y="28" width="124" height="46" rx="6" fill="#2a211c"/>' +
      '<rect x="16" y="36" width="108" height="22" fill="#f6efe3"/>' +
      '<rect x="28" y="36" width="8" height="14" fill="#2a211c"/>' +
      '<rect x="48" y="36" width="8" height="14" fill="#2a211c"/>' +
      '<rect x="78" y="36" width="8" height="14" fill="#2a211c"/>' +
      '<rect x="98" y="36" width="8" height="14" fill="#2a211c"/>' +
      '<rect x="22" y="74" width="8" height="12" fill="#2a211c"/>' +
      '<rect x="110" y="74" width="8" height="12" fill="#2a211c"/>' +
      "</svg>"
    );
  }

  function sproutSvg() {
    return (
      '<svg viewBox="0 0 70 90" aria-hidden="true">' +
      '<path d="M35 78V42" stroke="#6b4a32" stroke-width="4"/>' +
      '<path d="M35 50c-16-4-18-18-4-22 2 10 4 16 4 22z" fill="#5aa56a"/>' +
      '<path d="M35 46c16-6 20-18 6-24-2 10-4 16-6 24z" fill="#3f8f62"/>' +
      "</svg>"
    );
  }

  function show(view) {
    const onHome = view === "home";
    home.hidden = !onHome;
    home.classList.toggle("is-active", onHome);
    player.hidden = onHome;
    player.classList.toggle("is-active", !onHome);
  }

  function renderLibrary(extra) {
    storyList.replaceChildren();
    const stories = extra ? [extra].concat(lib.finished) : lib.finished.slice();
    stories.forEach((story) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "story-card";
      button.dataset.storyId = story.id;

      const swatch = document.createElement("span");
      swatch.className = "story-swatch";
      swatch.style.background = story.swatch;
      swatch.setAttribute("aria-hidden", "true");

      const copy = document.createElement("span");
      const title = document.createElement("h2");
      title.textContent = story.title;
      const blurb = document.createElement("p");
      blurb.textContent = story.blurb;
      const meta = document.createElement("span");
      meta.className = "story-meta";
      meta.textContent = story.woven ? "Your story · 5 scenes" : "Finished tale · 5 scenes";
      copy.append(title, blurb, meta);
      button.append(swatch, copy);
      button.addEventListener("click", () => startStory(story));
      storyList.append(button);
    });
  }

  function resizeCanvas() {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function sceneLines(scene) {
    const lines =
      scene.lines && scene.lines.length
        ? scene.lines
        : [{ speaker: "narrator", name: "Narrator", text: scene.caption }];
    const spoken = lines.filter(function (line) {
      return line.speaker && line.speaker !== "narrator";
    });
    const narration = lines.filter(function (line) {
      return !line.speaker || line.speaker === "narrator";
    });
    return spoken.concat(narration);
  }

  function sceneDuration(scene) {
    const words = sceneLines(scene).reduce(function (count, line) {
      return count + line.text.trim().split(/\s+/).length;
    }, 0);
    return Math.max(7600, Math.min(20000, words * 430));
  }

  function showLine(line) {
    if (!line) {
      speakerEl.hidden = true;
      spokenLineEl.hidden = true;
      speakerEl.textContent = "";
      spokenLineEl.textContent = "";
      return;
    }
    speakerEl.hidden = false;
    speakerEl.textContent = line.name || "Narrator";
    const characterSpeaking = line.speaker && line.speaker !== "narrator";
    spokenLineEl.hidden = !characterSpeaking;
    spokenLineEl.textContent = characterSpeaking ? line.text : "";
  }

  function startStory(story) {
    state.story = story;
    state.index = 0;
    state.playing = true;
    state.voice = btnVoice.getAttribute("aria-pressed") !== "false";
    if (state.voice) sound.ensure();
    playerTitle.textContent = story.title;
    changeIdea.value = "";
    changeError.hidden = true;
    endCard.hidden = true;
    playBlock.hidden = false;
    endTitle.textContent = story.title;
    show("player");
    resizeCanvas();
    playScene(0);
  }

  function playScene(index) {
    if (!state.story) return;
    stopSpeech();
    state.index = index;
    state.spoken = false;
    const scene = state.story.scenes[index];
    state.sceneDuration = sceneDuration(scene);
    state.sceneStarted = performance.now();
    captionEl.textContent = scene.caption;
    sceneCount.textContent = "Scene " + (index + 1) + " of " + state.story.scenes.length;
    progressFill.style.width = "0%";
    renderCast(scene);
    btnPlay.textContent = state.playing ? "Pause" : "Play";
    showLine(null);
    if (state.playing) performScene(scene);
    loop();
  }

  function performScene(scene) {
    sound.stop();
    if (state.voice) sound.play(scene.setting);
    const lines = sceneLines(scene);
    if (state.voice && window.speechSynthesis) speakLines(lines);
    else showLinesQuietly(lines);
  }

  function showLinesQuietly(lines) {
    window.clearTimeout(state.lineTimer);
    let index = 0;
    const step = Math.max(1600, Math.floor(state.sceneDuration / Math.max(lines.length, 1)));
    function next() {
      if (index >= lines.length) {
        state.spoken = true;
        return;
      }
      showLine(lines[index]);
      index += 1;
      state.lineTimer = window.setTimeout(next, step);
    }
    next();
  }

  function renderCast(scene) {
    castEl.replaceChildren();
    scene.cast.forEach((member) => {
      const actor = document.createElement("div");
      actor.className = "actor";
      if (
        member.kind === "boat" ||
        member.kind === "whale" ||
        member.kind === "bird" ||
        member.kind === "piano"
      ) {
        actor.classList.add("wide");
      }
      if (member.kind === "tree" || member.kind === "kite" || member.kind === "lantern") {
        actor.classList.add("tall");
      }
      actor.style.left = member.x + "%";
      actor.style.top = member.y + "%";
      actor.dataset.motion = member.motion || "bob";
      actor.innerHTML = ACTORS[member.kind] || ACTORS.child;
      castEl.append(actor);
    });
  }

  function drawSetting(setting, t, w, h) {
    const time = reduceMotion ? 0 : t;
    if (setting === "hill-day") return drawHills(time, w, h, "#8ec4e6", "#f7d7a2", "#6f9a4e", "#4e7a38");
    if (setting === "hill-dusk") return drawHills(time, w, h, "#f0a36a", "#6d4c7a", "#3f5a38", "#2c4028");
    if (setting === "hill-morning") return drawHills(time, w, h, "#f7d7a2", "#f3b27a", "#7ea85a", "#56783c");
    if (setting === "hill-storm") return drawStormHills(time, w, h);
    if (setting === "sea-storm") return drawSea(time, w, h, true);
    if (setting === "moon") return drawMoon(time, w, h, false, false);
    if (setting === "moon-night") return drawMoon(time, w, h, true, false);
    if (setting === "moon-garden") return drawMoon(time, w, h, true, true);
    if (setting === "harbor-night") return drawHarbor(time, w, h, false);
    if (setting === "harbor-dawn") return drawHarbor(time, w, h, true);
    if (setting === "forest") return drawForest(time, w, h, false);
    if (setting === "forest-night") return drawForest(time, w, h, true);
    if (setting === "town") return drawTown(time, w, h, false);
    if (setting === "town-night") return drawTown(time, w, h, true);
    if (setting === "meadow-night") return drawMeadow(time, w, h, true);
    return drawMeadow(time, w, h, false);
  }

  function fillSky(w, h, top, bottom) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function drawHills(t, w, h, skyTop, skyBot, hill, hillDark) {
    fillSky(w, h, skyTop, skyBot);
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.2, 28, 0, Math.PI * 2);
    ctx.fill();
    hillBand(w, h, h * 0.62, 18, hill, t * 0.00004);
    hillBand(w, h, h * 0.74, 14, hillDark, t * 0.00003 + 1);
  }

  function hillBand(w, h, base, amp, color, phase) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) {
      ctx.lineTo(x, base + Math.sin(x * 0.012 + phase) * amp);
    }
    ctx.lineTo(w, h);
    ctx.fill();
  }

  function drawStormHills(t, w, h) {
    fillSky(w, h, "#2a3140", "#6a7384");
    hillBand(w, h, h * 0.64, 16, "#2f3d32", 0.4);
    hillBand(w, h, h * 0.76, 12, "#243028", 1.2);
    drawRain(t, w, h);
  }

  function drawSea(t, w, h, storm) {
    fillSky(w, h, storm ? "#1c2433" : "#7eb6d6", storm ? "#3d4c63" : "#f0c9a0");
    ctx.fillStyle = storm ? "#163044" : "#1f6f78";
    ctx.fillRect(0, h * 0.58, w, h);
    ctx.strokeStyle = "rgba(246,239,227,.35)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      const y = h * 0.64 + i * 16;
      for (let x = 0; x <= w; x += 10) {
        const yy = y + Math.sin(x * 0.03 + t * 0.002 + i) * 4;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    if (storm) drawRain(t, w, h);
  }

  function drawMoon(t, w, h, night, garden) {
    fillSky(w, h, night ? "#070b14" : "#1a2433", night ? "#1a2230" : "#8ea0b5");
    drawStars(w, h, night ? 40 : 18);
    ctx.fillStyle = "#d9e4ef";
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.2, garden ? 26 : 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = night ? "#8d97a6" : "#c5ced8";
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.86, w * 0.7, h * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    if (garden) {
      ctx.fillStyle = "rgba(255, 220, 140, .18)";
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.62, 70 + Math.sin(t * 0.003) * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHarbor(t, w, h, dawn) {
    fillSky(w, h, dawn ? "#f0c48a" : "#101826", dawn ? "#f7e2c0" : "#24344c");
    if (!dawn) drawStars(w, h, 24);
    ctx.fillStyle = dawn ? "#3d6d78" : "#132433";
    ctx.fillRect(0, h * 0.62, w, h);
    ctx.fillStyle = dawn ? "#6a5344" : "#2a241f";
    ctx.fillRect(0, h * 0.7, w * 0.42, h);
    const beam = ctx.createLinearGradient(w * 0.72, h * 0.42, w * 0.2, h * 0.7);
    beam.addColorStop(0, "rgba(255, 220, 140, .45)");
    beam.addColorStop(1, "rgba(255, 220, 140, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(w * 0.72, h * 0.46);
    ctx.lineTo(w * 0.18, h * 0.78);
    ctx.lineTo(w * 0.42, h * 0.78);
    ctx.closePath();
    ctx.fill();
    if (!dawn && !reduceMotion) {
      ctx.strokeStyle = "rgba(246,239,227,.2)";
      ctx.beginPath();
      ctx.moveTo(0, h * 0.68 + Math.sin(t * 0.002) * 3);
      ctx.lineTo(w, h * 0.7);
      ctx.stroke();
    }
  }

  function drawForest(t, w, h, night) {
    fillSky(w, h, night ? "#0d1410" : "#9ec7a4", night ? "#1c2a22" : "#e7f0c8");
    ctx.fillStyle = night ? "#1a3324" : "#2f6a40";
    for (let i = 0; i < 7; i++) {
      const x = (i + 0.4) * (w / 7);
      const sway = reduceMotion ? 0 : Math.sin(t * 0.001 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(x + sway, h * 0.28);
      ctx.lineTo(x - 36, h * 0.78);
      ctx.lineTo(x + 36, h * 0.78);
      ctx.fill();
    }
    ctx.fillStyle = night ? "#142018" : "#3f6a38";
    ctx.fillRect(0, h * 0.76, w, h);
  }

  function drawTown(t, w, h, night) {
    fillSky(w, h, night ? "#12182a" : "#f0c9a0", night ? "#243044" : "#f7e2c4");
    if (night) drawStars(w, h, 16);
    const colors = night ? ["#2a3348", "#323c54", "#1e2738"] : ["#c9846a", "#d7a27a", "#b56b58"];
    for (let i = 0; i < 6; i++) {
      const bw = w / 7;
      const x = i * bw + 12;
      const bh = h * (0.22 + (i % 3) * 0.06);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(x, h * 0.78 - bh, bw - 16, bh);
      ctx.fillStyle = night ? "#ffe7a8" : "#f6efe3";
      ctx.fillRect(x + 10, h * 0.78 - bh + 16, 10, 12);
    }
    ctx.fillStyle = night ? "#1a1f28" : "#6a5344";
    ctx.fillRect(0, h * 0.78, w, h);
    if (!reduceMotion && night) {
      ctx.fillStyle = "rgba(255, 220, 140, " + (0.25 + Math.sin(t * 0.004) * 0.08) + ")";
      ctx.fillRect(w * 0.2, h * 0.5, 10, 12);
    }
  }

  function drawMeadow(t, w, h, night) {
    fillSky(w, h, night ? "#10182a" : "#8ec4e6", night ? "#243044" : "#f7e2b0");
    if (night) drawStars(w, h, 22);
    hillBand(w, h, h * 0.66, 12, night ? "#1d3a28" : "#6f9a4e", t * 0.00003);
    hillBand(w, h, h * 0.78, 8, night ? "#163022" : "#4e7a38", 1);
  }

  function drawStars(w, h, count) {
    ctx.fillStyle = "rgba(255,255,255,.8)";
    for (let i = 0; i < count; i++) {
      const x = ((i * 97) % 100) / 100 * w;
      const y = ((i * 53) % 46) / 100 * h;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  function drawRain(t, w, h) {
    ctx.strokeStyle = "rgba(220,230,240,.35)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 40; i++) {
      const x = ((i * 47 + t * 0.08) % (w + 20)) - 10;
      const y = ((i * 31 + t * 0.25) % (h + 20)) - 10;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 12);
      ctx.stroke();
    }
  }

  function animateCast(now) {
    const actors = castEl.children;
    for (let i = 0; i < actors.length; i++) {
      const actor = actors[i];
      const motion = actor.dataset.motion;
      let dx = 0;
      let dy = 0;
      let rot = 0;
      if (!reduceMotion) {
        if (motion === "bob") dy = Math.sin(now * 0.004 + i) * 4;
        if (motion === "fly") {
          dx = Math.sin(now * 0.0016 + i) * 10;
          dy = Math.cos(now * 0.002 + i) * 8;
          rot = Math.sin(now * 0.002) * 8;
        }
        if (motion === "drift") {
          dx = Math.sin(now * 0.0012) * 18;
          dy = Math.cos(now * 0.0015) * 10;
          rot = Math.sin(now * 0.001) * 12;
        }
        if (motion === "glow") dy = Math.sin(now * 0.003) * 2;
        if (motion === "flicker") dy = Math.sin(now * 0.02) * 1.5;
      }
      actor.style.transform =
        "translate(-50%, -100%) translate(" + dx + "px, " + dy + "px) rotate(" + rot + "deg)";
    }
  }

  function loop(now) {
    cancelAnimationFrame(state.raf);
    state.raf = requestAnimationFrame(loop);
    if (!state.story || player.hidden) return;
    const t = now || performance.now();
    const rect = stage.getBoundingClientRect();
    drawSetting(state.story.scenes[state.index].setting, t, rect.width, rect.height);
    animateCast(t);

    if (!state.playing || !endCard.hidden) return;
    const elapsed = t - state.sceneStarted;
    const heldLongEnough = elapsed >= state.sceneDuration;
    const speechReady = !state.voice || state.spoken;
    const timedOut = elapsed >= state.sceneDuration + 8000;
    const progress = Math.min(1, elapsed / state.sceneDuration);
    progressFill.style.width = progress * 100 + "%";
    if ((heldLongEnough && speechReady) || timedOut) advance(1);
  }

  function advance(step) {
    if (!state.story) return;
    const next = state.index + step;
    if (next < 0) return;
    if (next >= state.story.scenes.length) {
      finishStory();
      return;
    }
    playScene(next);
  }

  function finishStory() {
    state.playing = false;
    stopSpeech();
    sound.stop();
    showLine(null);
    btnPlay.textContent = "Play";
    progressFill.style.width = "100%";
    playBlock.hidden = true;
    endCard.hidden = false;
    captionEl.textContent = "The end.";
  }

  function pickVoice() {
    if (!window.speechSynthesis) return null;
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((item) => /en(-|_)?(IE|GB|US)/i.test(item.lang)) ||
      voices.find((item) => /^en/i.test(item.lang)) ||
      null
    );
  }

  function speakLines(lines) {
    const token = ++state.speakToken;
    if (!window.speechSynthesis) {
      showLinesQuietly(lines);
      return;
    }
    let index = 0;
    const startedAt = performance.now();
    function next() {
      if (token !== state.speakToken) return;
      if (index >= lines.length) {
        state.spoken = true;
        return;
      }
      const line = lines[index];
      index += 1;
      showLine(line);
      const utter = new SpeechSynthesisUtterance(line.text);
      const style = VOICE_STYLE[line.speaker] || VOICE_STYLE.narrator;
      utter.pitch = style.pitch;
      utter.rate = style.rate;
      const voice = pickVoice();
      if (voice) utter.voice = voice;
      utter.onend = function () {
        if (token !== state.speakToken) return;
        if (index === 1 && performance.now() - startedAt < 400) {
          stopSpeech();
          showLinesQuietly(lines);
          return;
        }
        next();
      };
      utter.onerror = function () {
        if (token !== state.speakToken) return;
        const remaining = lines.slice(Math.max(0, index - 1));
        stopSpeech();
        showLinesQuietly(remaining);
      };
      window.speechSynthesis.speak(utter);
    }
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }
    next();
  }

  function stopSpeech() {
    state.speakToken += 1;
    window.clearTimeout(state.lineTimer);
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  }

  function pausePlayback() {
    state.playing = false;
    stopSpeech();
    sound.stop();
    btnPlay.textContent = "Play";
  }

  function resumePlayback() {
    if (!state.story) return;
    if (!endCard.hidden) {
      startStory(state.story);
      return;
    }
    state.playing = true;
    state.sceneStarted = performance.now();
    state.spoken = false;
    btnPlay.textContent = "Pause";
    performScene(state.story.scenes[state.index]);
  }

  function applyPrompt(raw, errorEl) {
    const story = state.story && !home.classList.contains("is-active")
      ? lib.changeStory(raw, state.story)
      : lib.weaveStory(raw);
    if (!story) {
      errorEl.hidden = false;
      errorEl.textContent = "Type a prompt first, even a short one.";
      return;
    }
    errorEl.hidden = true;
    renderLibrary(story);
    startStory(story);
  }

  weaver.addEventListener("submit", (event) => {
    event.preventDefault();
    applyPrompt(ideaInput.value, weaverError);
  });

  changeForm.addEventListener("submit", (event) => {
    event.preventDefault();
    applyPrompt(changeIdea.value, changeError);
  });

  document.getElementById("btn-back").addEventListener("click", () => {
    pausePlayback();
    sound.stop();
    show("home");
  });
  document.getElementById("btn-library").addEventListener("click", () => {
    pausePlayback();
    sound.stop();
    show("home");
  });
  document.getElementById("btn-replay").addEventListener("click", () => {
    if (state.story) startStory(state.story);
  });
  document.getElementById("btn-prev").addEventListener("click", () => {
    endCard.hidden = true;
    playBlock.hidden = false;
    advance(-1);
  });
  document.getElementById("btn-next").addEventListener("click", () => {
    advance(1);
  });
  btnPlay.addEventListener("click", () => {
    if (state.playing) pausePlayback();
    else resumePlayback();
  });
  btnVoice.addEventListener("click", () => {
    state.voice = !state.voice;
    btnVoice.setAttribute("aria-pressed", String(state.voice));
    btnVoice.textContent = state.voice ? "Sound on" : "Sound off";
    if (!state.voice) {
      stopSpeech();
      sound.stop();
    } else if (state.playing && state.story && endCard.hidden) {
      sound.ensure();
      performScene(state.story.scenes[state.index]);
    }
  });

  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("keydown", (event) => {
    if (player.hidden) return;
    if (event.target && (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA")) return;
    if (event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      btnPlay.click();
    } else if (event.key === "ArrowRight") {
      advance(1);
    } else if (event.key === "ArrowLeft") {
      document.getElementById("btn-prev").click();
    } else if (event.key === "Escape") {
      document.getElementById("btn-back").click();
    }
  });

  if (window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = () => {};
  }

  renderLibrary();
  show("home");
  state.raf = requestAnimationFrame(loop);
})();
