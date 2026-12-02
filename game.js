(() => {
  "use strict";

  const SAVE_KEY = "rising-boots-demo-v1";

  const CLUBS = [
    { id: "rovers", name: "Riverside Rovers", tier: 1, wage: 40, attack: 48, defense: 50, color: "#1e6b4a", accent: "#e8f7ee" },
    { id: "mill", name: "Millbridge FC", tier: 2, wage: 90, attack: 56, defense: 55, color: "#1c3d7a", accent: "#dce8ff" },
    { id: "county", name: "County Athletic", tier: 3, wage: 160, attack: 64, defense: 62, color: "#7a1c2e", accent: "#ffe0e6" },
    { id: "harbor", name: "Harbor United", tier: 4, wage: 260, attack: 72, defense: 70, color: "#0f4f6b", accent: "#dff6ff" },
    { id: "capital", name: "Capital City", tier: 5, wage: 420, attack: 80, defense: 78, color: "#4a1570", accent: "#f0e0ff" },
  ];

  const TRAININGS = [
    { id: "shooting", name: "Finishing lane", blurb: "+SHO, small COM. −12 fitness", costFit: 12, gains: { sho: 2, com: 1 } },
    { id: "passing", name: "Rondo circles", blurb: "+PAS, +DRI. −10 fitness", costFit: 10, gains: { pas: 2, dri: 1 } },
    { id: "speed", name: "Sprint repeats", blurb: "+PAC, +STA. −14 fitness", costFit: 14, gains: { pac: 2, sta: 1 } },
    { id: "gym", name: "Gym & recovery", blurb: "+STA, restore fitness", costFit: -18, gains: { sta: 2 }, morale: -4 },
  ];

  const STAT_KEYS = [
    { key: "pac", label: "PAC" },
    { key: "sho", label: "SHO" },
    { key: "pas", label: "PAS" },
    { key: "dri", label: "DRI" },
    { key: "sta", label: "STA" },
    { key: "com", label: "COM" },
  ];

  const screens = {
    create: document.getElementById("screen-create"),
    hub: document.getElementById("screen-hub"),
    train: document.getElementById("screen-train"),
    match: document.getElementById("screen-match"),
    post: document.getElementById("screen-post"),
    offer: document.getElementById("screen-offer"),
  };

  const els = {
    name: document.getElementById("input-name"),
    pos: document.getElementById("input-pos"),
    foot: document.getElementById("input-foot"),
    create: document.getElementById("btn-create"),
    hubClub: document.getElementById("hub-club"),
    hubName: document.getElementById("hub-name"),
    hubMeta: document.getElementById("hub-meta"),
    hubMoney: document.getElementById("hub-money"),
    hubWage: document.getElementById("hub-wage"),
    hubOvr: document.getElementById("hub-ovr"),
    hubPos: document.getElementById("hub-pos"),
    hubStats: document.getElementById("hub-stats"),
    barFitness: document.getElementById("bar-fitness"),
    hubFitness: document.getElementById("hub-fitness"),
    barMorale: document.getElementById("bar-morale"),
    hubMorale: document.getElementById("hub-morale"),
    hubForm: document.getElementById("hub-form"),
    nextFixture: document.getElementById("next-fixture"),
    nextDetail: document.getElementById("next-detail"),
    hubRecord: document.getElementById("hub-record"),
    play: document.getElementById("btn-play"),
    train: document.getElementById("btn-train"),
    reset: document.getElementById("btn-reset"),
    trainGrid: document.getElementById("train-grid"),
    trainBack: document.getElementById("btn-train-back"),
    canvas: document.getElementById("pitch"),
    scoreHome: document.getElementById("score-home"),
    scoreAway: document.getElementById("score-away"),
    scoreLine: document.getElementById("score-line"),
    clock: document.getElementById("match-clock"),
    barStamina: document.getElementById("bar-stamina"),
    powerWrap: document.getElementById("power-wrap"),
    powerBar: document.getElementById("power-bar"),
    matchHint: document.getElementById("match-hint"),
    btnLeft: document.getElementById("btn-left"),
    btnRight: document.getElementById("btn-right"),
    btnSprint: document.getElementById("btn-sprint"),
    btnPass: document.getElementById("btn-pass"),
    btnShoot: document.getElementById("btn-shoot"),
    postResult: document.getElementById("post-result"),
    postScore: document.getElementById("post-score"),
    postFixture: document.getElementById("post-fixture"),
    postRating: document.getElementById("post-rating"),
    postStats: document.getElementById("post-stats"),
    postGains: document.getElementById("post-gains"),
    postHub: document.getElementById("btn-post-hub"),
    offerClub: document.getElementById("offer-club"),
    offerBlurb: document.getElementById("offer-blurb"),
    offerWage: document.getElementById("offer-wage"),
    accept: document.getElementById("btn-accept"),
    reject: document.getElementById("btn-reject"),
    toast: document.getElementById("toast"),
  };

  const ctx = els.canvas.getContext("2d");
  const W = els.canvas.width;
  const H = els.canvas.height;

  let save = null;
  let toastTimer = 0;
  let pendingOffer = null;
  let match = null;
  let raf = 0;
  let lastTs = 0;

  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    sprint: false,
    shootHeld: false,
    shootPower: 0,
  };

  function clamp(n, a, b) {
    return Math.max(a, Math.min(b, n));
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("is-on"), 1600);
  }

  function showScreen(name) {
    Object.entries(screens).forEach(([key, el]) => {
      const on = key === name;
      el.hidden = !on;
      el.classList.toggle("is-active", on);
    });
  }

  function ovrFromStats(s) {
    return Math.round((s.pac + s.sho + s.pas + s.dri + s.sta + s.com) / 6);
  }

  function baseStatsForPos(pos) {
    const base = { pac: 60, sho: 58, pas: 60, dri: 61, sta: 62, com: 57 };
    if (pos === "ST") Object.assign(base, { sho: 66, pac: 63, pas: 54, com: 60 });
    if (pos === "CAM") Object.assign(base, { pas: 65, dri: 64, sho: 60, com: 62 });
    if (pos === "CM") Object.assign(base, { pas: 66, sta: 66, dri: 58, sho: 55 });
    if (pos === "W") Object.assign(base, { pac: 68, dri: 65, sho: 58, pas: 57 });
    STAT_KEYS.forEach(({ key }) => {
      base[key] = clamp(base[key] + Math.round(rand(-2, 3)), 45, 78);
    });
    return base;
  }

  function clubById(id) {
    return CLUBS.find((c) => c.id === id) || CLUBS[0];
  }

  function nextOpponent(saveData) {
    const my = clubById(saveData.clubId);
    const others = CLUBS.filter((c) => c.id !== my.id);
    const near = others.filter((c) => Math.abs(c.tier - my.tier) <= 1);
    return pick(near.length ? near : others);
  }

  function moraleLabel(m) {
    if (m >= 80) return "Buzzing";
    if (m >= 65) return "Good";
    if (m >= 45) return "Okay";
    if (m >= 30) return "Low";
    return "Fragile";
  }

  function defaultSave(profile) {
    return {
      name: profile.name.slice(0, 16) || "Jamie Cole",
      pos: profile.pos,
      foot: profile.foot,
      stats: baseStatsForPos(profile.pos),
      fitness: 100,
      morale: 72,
      money: 250,
      clubId: "rovers",
      week: 1,
      season: 1,
      apps: 0,
      goals: 0,
      assists: 0,
      form: [],
      trainedThisWeek: false,
      matchesPlayed: 0,
      pendingOffer: null,
      nextOppId: "mill",
      homeNext: true,
    };
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function writeSave() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  }

  function renderHub() {
    const club = clubById(save.clubId);
    const opp = clubById(save.nextOppId);
    els.hubClub.textContent = club.name;
    els.hubName.textContent = save.name;
    els.hubMeta.textContent = `Week ${save.week} · Season ${save.season}`;
    els.hubMoney.textContent = `£${save.money}`;
    els.hubWage.textContent = `Wage £${club.wage}`;
    els.hubOvr.textContent = String(ovrFromStats(save.stats));
    els.hubPos.textContent = save.pos;
    els.hubStats.innerHTML = STAT_KEYS.map(
      ({ key, label }) =>
        `<div class="stat"><b>${save.stats[key]}</b><span>${label}</span></div>`
    ).join("");
    els.barFitness.style.width = `${clamp(save.fitness, 0, 100)}%`;
    els.hubFitness.textContent = `${Math.round(save.fitness)}%`;
    els.barMorale.style.width = `${clamp(save.morale, 0, 100)}%`;
    els.hubMorale.textContent = moraleLabel(save.morale);
    const form = (save.form || []).slice(-5);
    while (form.length < 5) form.unshift("·");
    els.hubForm.textContent = form.join(" ");
    els.nextFixture.textContent = `${save.homeNext ? "vs" : "@"} ${opp.name}`;
    els.nextDetail.textContent = `League · ${save.homeNext ? "Home" : "Away"} · Tier ${opp.tier}`;
    els.hubRecord.textContent = `${save.apps} apps · ${save.goals} goals · ${save.assists} assists`;
    els.play.disabled = save.fitness < 25;
    els.play.textContent = save.fitness < 25 ? "Too fatigued" : "Play match";
  }

  function renderTrain() {
    els.trainGrid.innerHTML = "";
    TRAININGS.forEach((t) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "train-card";
      btn.disabled = save.trainedThisWeek;
      const gainTxt = Object.entries(t.gains)
        .map(([k, v]) => `+${v} ${k.toUpperCase()}`)
        .join(", ");
      btn.innerHTML = `<strong>${t.name}</strong><span>${t.blurb}<br>${gainTxt}</span>`;
      btn.onclick = () => doTrain(t);
      els.trainGrid.appendChild(btn);
    });
  }

  function doTrain(t) {
    if (save.trainedThisWeek) return toast("Already trained this week");
    save.fitness = clamp(save.fitness - t.costFit, 5, 100);
    Object.entries(t.gains).forEach(([k, v]) => {
      save.stats[k] = clamp(save.stats[k] + v, 1, 99);
    });
    if (t.morale) save.morale = clamp(save.morale + t.morale, 0, 100);
    else save.morale = clamp(save.morale + 3, 0, 100);
    save.trainedThisWeek = true;
    writeSave();
    renderTrain();
    toast(`${t.name} complete`);
  }

  function advanceWeek() {
    save.week += 1;
    save.trainedThisWeek = false;
    save.fitness = clamp(save.fitness + 18, 0, 100);
    save.money += clubById(save.clubId).wage;
    save.morale = clamp(save.morale + (save.morale < 60 ? 2 : -1), 0, 100);
    if (save.week > 12) {
      save.week = 1;
      save.season += 1;
    }
    const opp = nextOpponent(save);
    save.nextOppId = opp.id;
    save.homeNext = Math.random() > 0.45;
    writeSave();
  }

  function createMatch() {
    const homeClub = save.homeNext ? clubById(save.clubId) : clubById(save.nextOppId);
    const awayClub = save.homeNext ? clubById(save.nextOppId) : clubById(save.clubId);
    const heroTeam = save.homeNext ? "home" : "away";
    const players = [];

    function addTeam(team, club, count, isHeroTeam) {
      for (let i = 0; i < count; i++) {
        const isHero = isHeroTeam && i === 0;
        const xBase = team === "home" ? 180 + i * 70 : W - 180 - i * 70;
        const y = 120 + (i % 5) * 70 + rand(-10, 10);
        players.push({
          id: `${team}-${i}`,
          team,
          hero: isHero,
          x: isHero ? (team === "home" ? 320 : W - 320) : xBase + rand(-20, 20),
          y: isHero ? H / 2 : clamp(y, 80, H - 80),
          vx: 0,
          vy: 0,
          facing: team === "home" ? 1 : -1,
          radius: isHero ? 14 : 12,
          pace: isHero ? save.stats.pac : club.attack * 0.85 + rand(5, 18),
          stamina: 100,
          color: club.color,
          accent: club.accent,
          number: isHero ? 10 : i + 2,
        });
      }
    }

    addTeam("home", homeClub, 5, heroTeam === "home");
    addTeam("away", awayClub, 5, heroTeam === "away");

    return {
      homeClub,
      awayClub,
      heroTeam,
      players,
      ball: { x: W / 2, y: H / 2, vx: 0, vy: 0, owner: null },
      score: { home: 0, away: 0 },
      minute: 0,
      timeAcc: 0,
      durationSec: 60,
      phase: "live",
      phaseTimer: 0,
      kickoffTimer: 1.2,
      heroStats: { goals: 0, assists: 0, shots: 0, passes: 0, tackles: 0, touches: 0 },
      lastPasser: null,
      lastTouchHero: false,
      message: "",
      messageTimer: 0,
    };
  }

  function hero() {
    return match.players.find((p) => p.hero);
  }

  function teamGoalX(team) {
    return team === "home" ? 36 : W - 36;
  }

  function resetKickoff(toward) {
    match.ball.x = W / 2;
    match.ball.y = H / 2;
    match.ball.vx = toward * 1.2;
    match.ball.vy = rand(-0.4, 0.4);
    match.ball.owner = null;
    match.players.forEach((p, i) => {
      const homeSide = p.team === "home";
      p.vx = 0;
      p.vy = 0;
      if (p.hero) {
        p.x = homeSide ? 340 : W - 340;
        p.y = H / 2;
      } else {
        p.x = homeSide ? 150 + (i % 5) * 55 : W - 150 - (i % 5) * 55;
        p.y = 100 + ((i * 97) % 340);
      }
    });
    match.kickoffTimer = 1.0;
  }

  function nearestTeammate(p) {
    let best = null;
    let bestD = 1e9;
    match.players.forEach((o) => {
      if (o.team !== p.team || o === p) return;
      const dir = p.team === "home" ? 1 : -1;
      const ahead = (o.x - p.x) * dir;
      const d = Math.hypot(o.x - p.x, o.y - p.y) - ahead * 0.35;
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    });
    return best;
  }

  function tryPossess(p) {
    const b = match.ball;
    if (b.owner) return;
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    const reach = p.hero ? p.radius + 9 : p.radius + 11;
    const catchSpeed = p.hero ? 4.8 : 6.2;
    if (d < reach && Math.hypot(b.vx, b.vy) < catchSpeed) {
      b.owner = p;
      b.vx = 0;
      b.vy = 0;
      if (p.hero) {
        match.heroStats.touches += 1;
        match.lastTouchHero = true;
      } else {
        match.lastTouchHero = false;
      }
    }
  }

  function releaseBall(owner, vx, vy) {
    const b = match.ball;
    b.owner = null;
    b.x = owner.x + owner.facing * (owner.radius + 8);
    b.y = owner.y;
    b.vx = vx;
    b.vy = vy;
  }

  function doPass() {
    const p = hero();
    if (!p || match.ball.owner !== p || match.phase !== "live") return;
    const mate = nearestTeammate(p);
    if (!mate) return;
    const pas = save.stats.pas / 99;
    const dx = mate.x - p.x;
    const dy = mate.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = 6.2 + pas * 4.5;
    const spread = (1 - pas) * 0.35;
    releaseBall(p, (dx / dist) * speed + rand(-spread, spread), (dy / dist) * speed + rand(-spread, spread));
    match.lastPasser = p;
    match.heroStats.passes += 1;
    match.message = "Pass";
    match.messageTimer = 0.6;
  }

  function doShoot(power01) {
    const p = hero();
    if (!p || match.ball.owner !== p || match.phase !== "live") return;
    const goalX = teamGoalX(p.team === "home" ? "away" : "home");
    const dx = goalX - p.x;
    const dy = H / 2 - p.y + rand(-40, 40) * (1 - save.stats.com / 120);
    const dist = Math.hypot(dx, dy) || 1;
    const sho = save.stats.sho / 99;
    const com = save.stats.com / 99;
    const fit = save.fitness / 100;
    const power = 5.5 + power01 * (6.5 + sho * 5.5);
    const accuracy = clamp(0.42 + sho * 0.22 + com * 0.18 - (1 - fit) * 0.2, 0.28, 0.88);
    const err = (1 - accuracy) * rand(-80, 80);
    releaseBall(p, (dx / dist) * power, (dy / dist) * power + err * 0.04);
    match.heroStats.shots += 1;
    match.lastPasser = null;
    match.message = power01 > 0.75 ? "Hit it!" : "Shot";
    match.messageTimer = 0.7;
  }

  function aiThink(p, dt) {
    if (p.hero) return;
    const b = match.ball;
    const attackDir = p.team === "home" ? 1 : -1;
    const goalX = teamGoalX(p.team === "home" ? "away" : "home");
    let tx = p.x;
    let ty = p.y;

    if (b.owner === p) {
      const distGoal = Math.abs(goalX - p.x);
      if (distGoal < 150 && Math.random() < 0.018) {
        const dx = goalX - p.x;
        const dy = H / 2 - p.y + rand(-30, 30);
        const dist = Math.hypot(dx, dy) || 1;
        releaseBall(p, (dx / dist) * (8 + Math.random() * 5), (dy / dist) * (8 + Math.random() * 5));
        return;
      }
      if (Math.random() < 0.012) {
        const mate = nearestTeammate(p);
        if (mate) {
          const dx = mate.x - p.x;
          const dy = mate.y - p.y;
          const dist = Math.hypot(dx, dy) || 1;
          releaseBall(p, (dx / dist) * 8, (dy / dist) * 8);
          return;
        }
      }
      tx = p.x + attackDir * 80;
      ty = H / 2 + Math.sin(performance.now() / 700 + p.number) * 40;
    } else if (!b.owner) {
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < 220) {
        tx = b.x;
        ty = b.y;
      } else {
        tx = clamp(b.x * 0.35 + (p.team === "home" ? 220 : W - 220), 60, W - 60);
        ty = clamp(b.y * 0.5 + p.y * 0.5, 70, H - 70);
      }
    } else if (b.owner.team === p.team) {
      tx = b.owner.x + attackDir * (60 + p.number * 18);
      ty = clamp(b.owner.y + (p.number % 2 ? 50 : -50), 70, H - 70);
    } else {
      tx = b.owner.x - attackDir * 40;
      ty = b.owner.y + (p.y < b.owner.y ? -20 : 20);
    }

    const maxSpd = 1.3 + p.pace / 55;
    const dx = tx - p.x;
    const dy = ty - p.y;
    p.vx += clamp(dx * 0.08, -maxSpd, maxSpd) * dt * 60 * 0.08;
    p.vy += clamp(dy * 0.08, -maxSpd, maxSpd) * dt * 60 * 0.08;
  }

  function updateHero(dt) {
    const p = hero();
    if (!p) return;
    const tired = clamp(p.stamina / 100, 0.45, 1);
    const fit = clamp(save.fitness / 100, 0.55, 1);
    const base = 1.55 + (save.stats.pac / 99) * 1.5;
    const spd = base * tired * fit * (input.sprint && p.stamina > 8 ? 1.45 : 1);
    let ax = 0;
    let ay = 0;
    if (input.left) ax -= 1;
    if (input.right) ax += 1;
    if (input.up) ay -= 1;
    if (input.down) ay += 1;
    if (ax || ay) {
      const len = Math.hypot(ax, ay) || 1;
      p.vx += (ax / len) * spd * 0.55;
      p.vy += (ay / len) * spd * 0.55;
      p.facing = ax !== 0 ? Math.sign(ax) : p.facing;
    }
    if (input.sprint && (ax || ay)) p.stamina = Math.max(0, p.stamina - 22 * dt);
    else p.stamina = Math.min(100, p.stamina + 10 * dt * (save.stats.sta / 90));

    if (input.shootHeld && match.ball.owner === p) {
      input.shootPower = Math.min(1, input.shootPower + dt * 1.15);
      els.powerWrap.hidden = false;
      els.powerBar.style.width = `${Math.round(input.shootPower * 100)}%`;
    }
  }

  function registerGoal(team) {
    if (match.phase !== "live") return;
    match.score[team] += 1;
    match.phase = "goal";
    match.phaseTimer = 1.8;
    const heroTeamScored = team === match.heroTeam;
    const last = match.ball.owner;
    if (heroTeamScored) {
      if (match.lastTouchHero || (last && last.hero)) {
        match.heroStats.goals += 1;
        match.message = "GOAL!";
      } else if (match.lastPasser && match.lastPasser.hero) {
        match.heroStats.assists += 1;
        match.message = "Assist!";
      } else match.message = "Team goal";
    } else match.message = "Conceded";
    match.messageTimer = 1.8;
    match.ball.owner = null;
    match.ball.vx = 0;
    match.ball.vy = 0;
  }

  function physics(dt) {
    const b = match.ball;
    match.players.forEach((p) => {
      if (!p.hero) aiThink(p, dt);
      p.vx *= 0.84;
      p.vy *= 0.84;
      p.x = clamp(p.x + p.vx, 40, W - 40);
      p.y = clamp(p.y + p.vy, 60, H - 60);
      match.players.forEach((o) => {
        if (o === p) return;
        const dx = o.x - p.x;
        const dy = o.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const min = p.radius + o.radius;
        if (d < min) {
          const push = (min - d) * 0.5;
          p.x -= (dx / d) * push;
          p.y -= (dy / d) * push;
          o.x += (dx / d) * push;
          o.y += (dy / d) * push;
          if (b.owner === p && o.team !== p.team && Math.random() < 0.02) {
            b.owner = null;
            b.vx = rand(-2, 2);
            b.vy = rand(-2, 2);
            if (o.hero) match.heroStats.tackles += 1;
          }
        }
      });
      tryPossess(p);
    });

    if (b.owner) {
      b.x = b.owner.x + b.owner.facing * (b.owner.radius + 6);
      b.y = b.owner.y + 2;
      b.vx = b.owner.vx;
      b.vy = b.owner.vy;
    } else {
      b.vx *= 0.991;
      b.vy *= 0.991;
      b.x += b.vx;
      b.y += b.vy;
      if (b.y < 55 || b.y > H - 55) {
        b.vy *= -0.75;
        b.y = clamp(b.y, 55, H - 55);
      }
      const inGoalMouth = b.y > H * 0.38 && b.y < H * 0.62;
      if (b.x < 28) {
        if (inGoalMouth) registerGoal("away");
        else {
          b.x = 28;
          b.vx *= -0.7;
        }
      }
      if (b.x > W - 28) {
        if (inGoalMouth) registerGoal("home");
        else {
          b.x = W - 28;
          b.vx *= -0.7;
        }
      }
    }
  }

  function drawPitch() {
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? "#128554" : "#0f6b45";
      ctx.fillRect((W / 12) * i, 0, W / 12 + 1, H);
    }
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 3;
    ctx.strokeRect(40, 40, W - 80, H - 80);
    ctx.beginPath();
    ctx.moveTo(W / 2, 40);
    ctx.lineTo(W / 2, H - 40);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 50, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(40, H * 0.22, 90, H * 0.56);
    ctx.strokeRect(W - 130, H * 0.22, 90, H * 0.56);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(18, H * 0.35, 22, H * 0.3);
    ctx.fillRect(W - 40, H * 0.35, 22, H * 0.3);
  }

  function drawPlayer(p) {
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + p.radius + 2, p.radius * 0.9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f0c2a0";
    ctx.beginPath();
    ctx.arc(p.x, p.y - p.radius * 0.85, p.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    if (p.hero) {
      ctx.strokeStyle = "#e6b35a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = p.accent;
    ctx.font = `700 ${p.hero ? 11 : 10}px Manrope, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(p.number), p.x, p.y + 1);
  }

  function drawBall() {
    const b = match.ball;
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 8, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f5f5f5";
    ctx.beginPath();
    ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a1a1a";
    ctx.beginPath();
    ctx.arc(b.x - 2, b.y - 1, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHudOverlay() {
    if (match.messageTimer > 0) {
      ctx.fillStyle = "rgba(8,30,22,0.55)";
      ctx.fillRect(W / 2 - 120, 56, 240, 40);
      ctx.fillStyle = "#f3fff8";
      ctx.font = "700 22px Bebas Neue, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(match.message, W / 2, 84);
    }
    if (match.kickoffTimer > 0) {
      ctx.fillStyle = "rgba(8,30,22,0.35)";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fff";
      ctx.font = "700 40px Bebas Neue, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("KICK OFF", W / 2, H / 2);
    }
  }

  function renderMatch() {
    drawPitch();
    [...match.players].sort((a, b) => a.y - b.y).forEach(drawPlayer);
    drawBall();
    drawHudOverlay();
  }

  function updateMatch(dt) {
    if (!match || match.phase === "over") return;

    if (match.messageTimer > 0) match.messageTimer -= dt;
    if (match.kickoffTimer > 0) {
      match.kickoffTimer -= dt;
      renderMatch();
      return;
    }

    if (match.phase === "goal") {
      match.phaseTimer -= dt;
      renderMatch();
      if (match.phaseTimer <= 0) {
        match.phase = "live";
        resetKickoff((match.score.home + match.score.away) % 2 === 0 ? 1 : -1);
      }
      return;
    }

    match.timeAcc += dt;
    match.minute = Math.min(90, (match.timeAcc / match.durationSec) * 90);
    els.clock.textContent = `${Math.floor(match.minute)}'`;
    els.scoreLine.textContent = `${match.score.home}–${match.score.away}`;
    const h = hero();
    if (h) els.barStamina.style.width = `${Math.round(h.stamina)}%`;

    updateHero(dt);
    physics(dt);
    renderMatch();

    if (match.timeAcc >= match.durationSec) endMatch();
  }

  function matchFrame(ts) {
    if (!match || match.phase === "over") return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.033, (ts - lastTs) / 1000);
    lastTs = ts;
    updateMatch(dt);
    raf = requestAnimationFrame(matchFrame);
  }

  function startMatch() {
    if (save.fitness < 25) return toast("You need rest — train recovery");
    match = createMatch();
    els.scoreHome.textContent = match.homeClub.name.split(" ")[0];
    els.scoreAway.textContent = match.awayClub.name.split(" ")[0];
    els.scoreLine.textContent = "0–0";
    els.clock.textContent = "0'";
    els.powerWrap.hidden = true;
    els.matchHint.hidden = false;
    setTimeout(() => {
      els.matchHint.hidden = true;
    }, 3500);
    showScreen("match");
    lastTs = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(matchFrame);
  }

  function endMatch() {
    match.phase = "over";
    cancelAnimationFrame(raf);
    const home = match.score.home;
    const away = match.score.away;
    const heroIsHome = match.heroTeam === "home";
    const gf = heroIsHome ? home : away;
    const ga = heroIsHome ? away : home;
    let result = "D";
    if (gf > ga) result = "W";
    if (gf < ga) result = "L";

    let rating =
      6.0 +
      match.heroStats.goals * 0.9 +
      match.heroStats.assists * 0.55 +
      match.heroStats.shots * 0.08 +
      match.heroStats.passes * 0.03 +
      match.heroStats.tackles * 0.12;
    if (result === "W") rating += 0.4;
    if (result === "L") rating -= 0.35;
    rating -= (1 - save.fitness / 100) * 0.4;
    rating = clamp(rating + rand(-0.15, 0.2), 4.5, 9.8);

    save.apps += 1;
    save.goals += match.heroStats.goals;
    save.assists += match.heroStats.assists;
    save.form = [...(save.form || []), result].slice(-5);
    save.fitness = clamp(save.fitness - (18 + (100 - hero().stamina) * 0.12), 8, 100);
    save.matchesPlayed += 1;

    const bonus = Math.round(30 + rating * 8 + match.heroStats.goals * 25 + match.heroStats.assists * 15);
    save.money += bonus;
    if (result === "W") save.morale = clamp(save.morale + 8, 0, 100);
    if (result === "D") save.morale = clamp(save.morale + 2, 0, 100);
    if (result === "L") save.morale = clamp(save.morale - 7, 0, 100);

    const gains = [];
    if (match.heroStats.goals > 0) {
      save.stats.sho = clamp(save.stats.sho + 1, 1, 99);
      save.stats.com = clamp(save.stats.com + 1, 1, 99);
      gains.push("+1 SHO  +1 COM (goals)");
    }
    if (match.heroStats.assists > 0) {
      save.stats.pas = clamp(save.stats.pas + 1, 1, 99);
      gains.push("+1 PAS (assist)");
    }
    if (match.heroStats.passes >= 6) {
      save.stats.pas = clamp(save.stats.pas + 1, 1, 99);
      gains.push("+1 PAS (passing)");
    }
    if (match.heroStats.touches >= 10) {
      save.stats.dri = clamp(save.stats.dri + 1, 1, 99);
      gains.push("+1 DRI (on ball)");
    }
    gains.push(`£${bonus} match bonus`);
    gains.push(`Fitness now ${Math.round(save.fitness)}%`);

    pendingOffer = null;
    const my = clubById(save.clubId);
    const better = CLUBS.filter((c) => c.tier === my.tier + 1);
    if (better.length && rating >= 7.2 && (result === "W" || match.heroStats.goals > 0)) {
      pendingOffer = better[0];
      save.pendingOffer = pendingOffer.id;
    } else save.pendingOffer = null;

    writeSave();

    els.postResult.textContent = result === "W" ? "Win" : result === "L" ? "Defeat" : "Draw";
    els.postScore.textContent = `${home}–${away}`;
    els.postFixture.textContent = `${match.homeClub.name} ${home}–${away} ${match.awayClub.name}`;
    els.postRating.textContent = rating.toFixed(1);
    els.postStats.innerHTML = `
      <li><span>Goals</span><b>${match.heroStats.goals}</b></li>
      <li><span>Assists</span><b>${match.heroStats.assists}</b></li>
      <li><span>Shots</span><b>${match.heroStats.shots}</b></li>
      <li><span>Passes</span><b>${match.heroStats.passes}</b></li>
      <li><span>Result</span><b>${result}</b></li>`;
    els.postGains.innerHTML = gains.map((g) => `<div>${g}</div>`).join("");
    showScreen("post");
  }

  function afterPost() {
    advanceWeek();
    if (pendingOffer) {
      els.offerClub.textContent = pendingOffer.name;
      els.offerWage.textContent = `£${pendingOffer.wage} / week`;
      els.offerBlurb.textContent = `${pendingOffer.name} tracked your rating and want you on a bigger stage.`;
      showScreen("offer");
    } else {
      renderHub();
      showScreen("hub");
    }
  }

  function acceptOffer() {
    if (!pendingOffer) return;
    save.clubId = pendingOffer.id;
    save.morale = clamp(save.morale + 12, 0, 100);
    save.money += 150;
    toast(`Signed for ${pendingOffer.name}`);
    pendingOffer = null;
    save.pendingOffer = null;
    writeSave();
    renderHub();
    showScreen("hub");
  }

  function rejectOffer() {
    pendingOffer = null;
    save.pendingOffer = null;
    save.morale = clamp(save.morale - 3, 0, 100);
    writeSave();
    toast("You stayed loyal — for now");
    renderHub();
    showScreen("hub");
  }

  function bindHold(btn, key) {
    const down = (e) => {
      e.preventDefault();
      input[key] = true;
      btn.classList.add("is-on");
    };
    const up = (e) => {
      e.preventDefault();
      input[key] = false;
      btn.classList.remove("is-on");
    };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointerleave", up);
    btn.addEventListener("pointercancel", up);
  }

  bindHold(els.btnLeft, "left");
  bindHold(els.btnRight, "right");
  bindHold(els.btnSprint, "sprint");

  els.btnPass.addEventListener("click", (e) => {
    e.preventDefault();
    doPass();
  });

  const shootDown = (e) => {
    e.preventDefault();
    if (match?.ball.owner === hero()) {
      input.shootHeld = true;
      input.shootPower = 0.05;
      els.btnShoot.classList.add("is-on");
    }
  };
  const shootUp = (e) => {
    e.preventDefault();
    if (input.shootHeld) doShoot(input.shootPower);
    input.shootHeld = false;
    input.shootPower = 0;
    els.powerWrap.hidden = true;
    els.powerBar.style.width = "0%";
    els.btnShoot.classList.remove("is-on");
  };
  els.btnShoot.addEventListener("pointerdown", shootDown);
  els.btnShoot.addEventListener("pointerup", shootUp);
  els.btnShoot.addEventListener("pointerleave", shootUp);
  els.btnShoot.addEventListener("pointercancel", shootUp);

  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a") input.left = true;
    if (e.key === "ArrowRight" || e.key === "d") input.right = true;
    if (e.key === "ArrowUp" || e.key === "w") input.up = true;
    if (e.key === "ArrowDown" || e.key === "s") input.down = true;
    if (e.key === "Shift") input.sprint = true;
    if (e.key === " " && !input.shootHeld) {
      e.preventDefault();
      input.shootHeld = true;
      input.shootPower = 0.05;
    }
    if (e.key === "q" || e.key === "e" || e.key === "Enter") doPass();
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a") input.left = false;
    if (e.key === "ArrowRight" || e.key === "d") input.right = false;
    if (e.key === "ArrowUp" || e.key === "w") input.up = false;
    if (e.key === "ArrowDown" || e.key === "s") input.down = false;
    if (e.key === "Shift") input.sprint = false;
    if (e.key === " ") {
      if (input.shootHeld) doShoot(input.shootPower);
      input.shootHeld = false;
      input.shootPower = 0;
      els.powerWrap.hidden = true;
    }
  });

  let pointerOnPitch = null;
  els.canvas.addEventListener("pointerdown", (e) => {
    pointerOnPitch = { x: e.clientX, y: e.clientY };
    els.canvas.setPointerCapture(e.pointerId);
  });
  els.canvas.addEventListener("pointermove", (e) => {
    if (!pointerOnPitch) return;
    const dx = e.clientX - pointerOnPitch.x;
    const dy = e.clientY - pointerOnPitch.y;
    input.left = dx < -12;
    input.right = dx > 12;
    input.up = dy < -12;
    input.down = dy > 12;
  });
  els.canvas.addEventListener("pointerup", () => {
    pointerOnPitch = null;
    input.left = input.right = input.up = input.down = false;
  });

  els.create.onclick = () => {
    save = defaultSave({
      name: els.name.value.trim() || "Jamie Cole",
      pos: els.pos.value,
      foot: els.foot.value,
    });
    writeSave();
    renderHub();
    showScreen("hub");
    toast(`Welcome to ${clubById(save.clubId).name}`);
  };

  els.play.onclick = startMatch;
  els.train.onclick = () => {
    renderTrain();
    showScreen("train");
  };
  els.trainBack.onclick = () => {
    renderHub();
    showScreen("hub");
  };
  els.postHub.onclick = afterPost;
  els.accept.onclick = acceptOffer;
  els.reject.onclick = rejectOffer;
  els.reset.onclick = () => {
    localStorage.removeItem(SAVE_KEY);
    save = null;
    showScreen("create");
    toast("Career cleared");
  };

  save = loadSave();
  if (save && save.name) {
    renderHub();
    showScreen("hub");
  } else {
    showScreen("create");
  }
})();
