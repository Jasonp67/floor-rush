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
  const filmVideo = document.getElementById("scene-film");
  const filmWait = document.getElementById("film-wait");
  const filmSceneStatus = document.getElementById("film-scene-status");
  const filmSceneSignin = document.getElementById("film-scene-signin");
  const filmRetry = document.getElementById("film-retry");
  const filmSignin = document.getElementById("film-signin");
  const filmStatus = document.getElementById("film-status");
  const film = window.LanternFilm;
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
    look: "pixar",
    filmToken: 0,
    filmUrl: "",
    filmReady: false,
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
    return Math.max(7600, Math.min(24000, words * 430));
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
    btnPlay.textContent = state.playing ? "Pause" : "Play";
    showLine(null);
    showFilm();
    loop();
  }

  function setFilmWait(text, mode) {
    if (filmWait) filmWait.hidden = !text;
    if (filmSceneStatus) filmSceneStatus.textContent = text || "";
    if (filmSceneSignin) filmSceneSignin.hidden = mode !== "signin";
    if (filmRetry) filmRetry.hidden = mode !== "retry";
  }

  function releaseFilmUrl(url) {
    if (url && url.indexOf("blob:") === 0) URL.revokeObjectURL(url);
  }

  function clearFilm() {
    state.filmToken += 1;
    state.filmReady = false;
    releaseFilmUrl(state.filmUrl);
    state.filmUrl = "";
    if (filmVideo) {
      filmVideo.pause();
      filmVideo.removeAttribute("src");
      filmVideo.hidden = true;
    }
    if (stage) stage.classList.remove("is-filmed");
    setFilmWait("");
  }

  function playFilm(url) {
    if (!filmVideo) return;
    if (state.filmUrl && state.filmUrl !== url) releaseFilmUrl(state.filmUrl);
    state.filmUrl = url;
    filmVideo.src = url;
    filmVideo.hidden = false;
    filmVideo.loop = true;
    if (stage) stage.classList.add("is-filmed");
    filmVideo.currentTime = 0;
    if (state.playing) {
      const attempt = filmVideo.play();
      if (attempt && attempt.catch) attempt.catch(function () {});
    }
  }

  function beginFilmedScene() {
    state.filmReady = true;
    setFilmWait("");
    if (state.playing && state.story) performScene(state.story.scenes[state.index]);
  }

  function showFilm() {
    clearFilm();
    if (!state.story) return;
    if (!film || !film.filmEnabled()) {
      setFilmWait("The film service did not load. Check the connection and try again.", "retry");
      return;
    }
    if (!film.signedIn()) {
      setFilmWait("Continue with Puter to film this scene.", "signin");
      return;
    }
    const token = state.filmToken;
    setFilmWait("Filming scene " + (state.index + 1) + ". This can take a minute.", "");
    film
      .filmScene(state.story, state.index, state.look)
      .then(function (url) {
        if (token !== state.filmToken) {
          releaseFilmUrl(url);
          return;
        }
        playFilm(url);
        beginFilmedScene();
        prefetchFilm(state.index + 1);
      })
      .catch(function (err) {
        if (token !== state.filmToken) return;
        const needsSignIn = !film.signedIn();
        setFilmWait(
          err && err.message ? err.message : "This scene could not be filmed.",
          needsSignIn ? "signin" : "retry"
        );
      });
  }

  function prefetchFilm(index) {
    if (!film || !film.signedIn() || !state.story || index >= state.story.scenes.length) return;
    film.filmScene(state.story, index, state.look).catch(function () {});
  }

  function continueWithPuter() {
    if (!film) return;
    setFilmWait("Opening Puter…", "");
    film
      .signIn()
      .then(function () {
        refreshFilmStatus();
        if (state.story && !player.hidden && endCard.hidden) showFilm();
      })
      .catch(function (err) {
        refreshFilmStatus();
        const message = err && (err.message || err.msg) ? err.message || err.msg : "Puter sign-in did not finish.";
        if (state.story && !player.hidden) setFilmWait(message, "signin");
        if (filmStatus) filmStatus.textContent = message;
      });
  }

  function performScene(scene) {
    stopSpeech();
    state.spoken = false;
    state.sceneStarted = performance.now();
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

  function loop(now) {
    cancelAnimationFrame(state.raf);
    state.raf = requestAnimationFrame(loop);
    if (!state.story || player.hidden) return;
    const t = now || performance.now();
    if (!state.playing || !endCard.hidden || !state.filmReady) return;
    const elapsed = t - state.sceneStarted;
    const heldLongEnough = elapsed >= state.sceneDuration;
    const speechReady = !state.voice || state.spoken;
    const speaking =
      state.voice &&
      window.speechSynthesis &&
      (window.speechSynthesis.speaking || window.speechSynthesis.pending);
    const timedOut = elapsed >= Math.max(state.sceneDuration * 3, 30000);
    const speechStuck = speechReady && speaking && elapsed >= state.sceneDuration + 4000;
    const progress = Math.min(1, elapsed / state.sceneDuration);
    progressFill.style.width = progress * 100 + "%";
    if (heldLongEnough && speechReady && (!speaking || speechStuck)) advance(1);
    else if (timedOut) {
      stopSpeech();
      state.spoken = true;
      advance(1);
    }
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
    if (filmVideo) filmVideo.pause();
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
    if (filmVideo && !filmVideo.hidden) filmVideo.pause();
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
    if (!state.filmReady) {
      showFilm();
      return;
    }
    if (filmVideo && filmVideo.src && !filmVideo.hidden) {
      const attempt = filmVideo.play();
      if (attempt && attempt.catch) attempt.catch(function () {});
    }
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

  function setAnimationStyle(style) {
    const next = style === "cel" ? "cel" : "pixar";
    state.look = next;
    document.querySelectorAll(".style-pick").forEach(function (button) {
      const selected = button.dataset.style === next;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    if (state.story && !player.hidden && endCard.hidden) showFilm();
  }

  function refreshFilmStatus() {
    if (!filmStatus) return;
    if (!film || !film.filmEnabled()) {
      filmStatus.textContent = "The film service did not load. Stories cannot be filmed until it does.";
      return;
    }
    if (film.signedIn()) filmStatus.textContent = "Puter is ready. Each scene will be filmed in the selected style.";
    else filmStatus.textContent = "Continue with Puter before a story can be filmed.";
  }

  if (filmSignin) filmSignin.addEventListener("click", continueWithPuter);
  if (filmSceneSignin) filmSceneSignin.addEventListener("click", continueWithPuter);
  if (filmRetry) {
    filmRetry.addEventListener("click", function () {
      if (state.story && !player.hidden && endCard.hidden) showFilm();
    });
  }
  refreshFilmStatus();

  document.querySelectorAll(".style-pick").forEach(function (button) {
    button.addEventListener("click", function () {
      setAnimationStyle(button.dataset.style);
    });
  });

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
    clearFilm();
    show("home");
  });
  document.getElementById("btn-library").addEventListener("click", () => {
    pausePlayback();
    sound.stop();
    clearFilm();
    show("home");
  });
  document.getElementById("btn-replay").addEventListener("click", () => {
    if (state.story) startStory(state.story);
  });
  document.getElementById("btn-prev").addEventListener("click", () => {
    if (!endCard.hidden) {
      endCard.hidden = true;
      playBlock.hidden = false;
      state.playing = false;
      playScene(state.index);
      pausePlayback();
      return;
    }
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
      if (state.playing && state.story && state.filmReady && endCard.hidden && !state.spoken) {
        showLinesQuietly(sceneLines(state.story.scenes[state.index]));
      }
    } else if (state.playing && state.story && state.filmReady && endCard.hidden) {
      state.spoken = false;
      sound.ensure();
      performScene(state.story.scenes[state.index]);
    }
  });

  window.addEventListener("keydown", (event) => {
    if (player.hidden) return;
    const tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A") return;
    if (event.key === " " || event.key === "Spacebar") {
      if (event.repeat) return;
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
