(() => {
  "use strict";

  const SAVE_KEY = "rising-boots-fm-v3";

  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const MONTHS = ["Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May"];

  // Parody English pyramid names — readable nods, not real trademarks
  const CLUBS = [
    // League Two
    { id: "stockport", name: "Stockport Hatters", short: "Hatters", tier: 1, wage: 45, rep: 18, color: "#1e4d8c", accent: "#ffffff" },
    { id: "bradford", name: "Bradford Bantams", short: "Bantams", tier: 1, wage: 42, rep: 17, color: "#c4a000", accent: "#6b0000" },
    { id: "wrexham", name: "Wrexham Dragons", short: "Dragons", tier: 1, wage: 50, rep: 20, color: "#c8102e", accent: "#ffffff" },
    { id: "donny", name: "Donny Rovers", short: "Donny", tier: 1, wage: 40, rep: 16, color: "#c8102e", accent: "#ffffff" },
    { id: "notts", name: "Notts Magpies", short: "Magpies", tier: 1, wage: 44, rep: 18, color: "#111111", accent: "#ffffff" },
    { id: "gills", name: "Gills Priestfield", short: "Gills", tier: 1, wage: 38, rep: 15, color: "#0057b8", accent: "#ffffff" },
    // Championship
    { id: "leeds", name: "Leeds Whites", short: "Whites", tier: 2, wage: 130, rep: 40, color: "#ffffff", accent: "#0033a0" },
    { id: "leicester", name: "Leicester Foxes", short: "Foxes", tier: 2, wage: 145, rep: 44, color: "#003090", accent: "#fdb913" },
    { id: "saints", name: "South Coast Saints", short: "Saints", tier: 2, wage: 125, rep: 38, color: "#d71920", accent: "#ffffff" },
    { id: "canaries", name: "Norwich Canaries", short: "Canaries", tier: 2, wage: 120, rep: 37, color: "#fff200", accent: "#00a650" },
    { id: "boro", name: "Teesside Boro", short: "Boro", tier: 2, wage: 128, rep: 39, color: "#e11b22", accent: "#ffffff" },
    { id: "blades", name: "Sheffield Blades", short: "Blades", tier: 2, wage: 135, rep: 41, color: "#ee2737", accent: "#000000" },
    // Premier League
    { id: "liverbird", name: "LiverBird FC", short: "LiverBird", tier: 3, wage: 320, rep: 85, color: "#c8102e", accent: "#ffffff" },
    { id: "cityzens", name: "Manch Cityzens", short: "Cityzens", tier: 3, wage: 340, rep: 90, color: "#6cabdd", accent: "#ffffff" },
    { id: "reddevils", name: "Manch Red Devils", short: "Red Devils", tier: 3, wage: 330, rep: 88, color: "#da291c", accent: "#ffffff" },
    { id: "gunners", name: "North London Gunners", short: "Gunners", tier: 3, wage: 310, rep: 84, color: "#ef0107", accent: "#ffffff" },
    { id: "blues", name: "West London Blues", short: "Blues", tier: 3, wage: 300, rep: 82, color: "#034694", accent: "#ffffff" },
    { id: "spurs", name: "North Lane Spurs", short: "Spurs", tier: 3, wage: 295, rep: 80, color: "#132257", accent: "#ffffff" },
    { id: "hammers", name: "East End Hammers", short: "Hammers", tier: 3, wage: 270, rep: 72, color: "#7a263a", accent: "#1bb1e7" },
    { id: "magpies", name: "Toon Magpies", short: "Toon", tier: 3, wage: 280, rep: 75, color: "#241f20", accent: "#ffffff" },
  ];

  const TECH = [
    ["finishing", "Finishing"],
    ["crossing", "Crossing"],
    ["dribbling", "Dribbling"],
    ["firstTouch", "First Touch"],
    ["passing", "Passing"],
    ["technique", "Technique"],
    ["longShots", "Long Shots"],
  ];
  const MENTAL = [
    ["composure", "Composure"],
    ["decisions", "Decisions"],
    ["offBall", "Off the Ball"],
    ["vision", "Vision"],
    ["workRate", "Work Rate"],
    ["ambition", "Ambition"],
    ["loyalty", "Loyalty"],
    ["pressure", "Pressure"],
  ];
  const PHYS = [
    ["acceleration", "Acceleration"],
    ["pace", "Pace"],
    ["stamina", "Stamina"],
    ["strength", "Strength"],
    ["agility", "Agility"],
    ["naturalFitness", "Nat. Fitness"],
    ["jumping", "Jumping"],
  ];
  const HIDDEN = [
    ["consistency", "Consistency"],
    ["importantMatches", "Big matches"],
    ["injuryProneness", "Injury prone"],
    ["versatility", "Versatility"],
  ];

  const TRAIN_PLANS = [
    {
      id: "attack",
      name: "Attacking patterns",
      blurb: "+Finishing, Off the Ball, Sharpness. Medium injury risk.",
      intensity: 3,
      gains: { finishing: 1, offBall: 1, sharpness: 8 },
      fatigue: 7,
    },
    {
      id: "tech",
      name: "Technical circuit",
      blurb: "+First Touch, Passing, Technique. Low–medium risk.",
      intensity: 2,
      gains: { firstTouch: 1, passing: 1, technique: 1, sharpness: 5 },
      fatigue: 5,
    },
    {
      id: "phys",
      name: "Athletic development",
      blurb: "+Pace/Acc/Stamina. Higher injury risk.",
      intensity: 4,
      gains: { pace: 1, acceleration: 1, stamina: 1, sharpness: 4 },
      fatigue: 10,
    },
    {
      id: "recovery",
      name: "Recovery & sharpness hold",
      blurb: "Restore condition. Slight sharpness drop if overused.",
      intensity: 1,
      gains: { fitness: 14, sharpness: -2 },
      fatigue: -12,
    },
    {
      id: "setpiece",
      name: "Set-piece lab",
      blurb: "+Crossing, Composure, Decisions.",
      intensity: 2,
      gains: { crossing: 1, composure: 1, decisions: 1, sharpness: 4 },
      fatigue: 4,
    },
  ];

  const ROLE_LABEL = { ST: "AF", CAM: "AP", CM: "CM", W: "W" };

  const els = {
    create: document.getElementById("screen-create"),
    main: document.getElementById("screen-main"),
    match: document.getElementById("screen-match"),
    post: document.getElementById("screen-post"),
    offer: document.getElementById("screen-offer"),
    name: document.getElementById("input-name"),
    pos: document.getElementById("input-pos"),
    persona: document.getElementById("input-persona"),
    btnCreate: document.getElementById("btn-create"),
    topName: document.getElementById("top-name"),
    topClub: document.getElementById("top-club"),
    topDate: document.getElementById("top-date"),
    topMoney: document.getElementById("top-money"),
    inboxBadge: document.getElementById("inbox-badge"),
    homeCa: document.getElementById("home-ca"),
    homePa: document.getElementById("home-pa"),
    homeRole: document.getElementById("home-role"),
    homeKv: document.getElementById("home-kv"),
    mFit: document.getElementById("m-fit"),
    mFitT: document.getElementById("m-fit-t"),
    mSharp: document.getElementById("m-sharp"),
    mSharpT: document.getElementById("m-sharp-t"),
    mMorale: document.getElementById("m-morale"),
    mMoraleT: document.getElementById("m-morale-t"),
    mHappy: document.getElementById("m-happy"),
    mHappyT: document.getElementById("m-happy-t"),
    homeFixture: document.getElementById("home-fixture"),
    homeFixtureSub: document.getElementById("home-fixture-sub"),
    homeHint: document.getElementById("home-hint"),
    homeSeason: document.getElementById("home-season"),
    btnContinue: document.getElementById("btn-continue"),
    btnJumpInbox: document.getElementById("btn-jump-inbox"),
    mailList: document.getElementById("mail-list"),
    mailBody: document.getElementById("mail-body"),
    attrsPersona: document.getElementById("attrs-persona"),
    attrCols: document.getElementById("attr-cols"),
    hiddenGrid: document.getElementById("hidden-grid"),
    trainOptions: document.getElementById("train-options"),
    trainStatus: document.getElementById("train-status"),
    diaryTable: document.getElementById("diary-table").querySelector("tbody"),
    ratingsTable: document.getElementById("ratings-table").querySelector("tbody"),
    leagueTitle: document.getElementById("league-title"),
    tableLeague: document.getElementById("table-league").querySelector("tbody"),
    fixtureList: document.getElementById("fixture-list"),
    dealKv: document.getElementById("deal-kv"),
    financeKv: document.getElementById("finance-kv"),
    dealHint: document.getElementById("deal-hint"),
    btnAskRaise: document.getElementById("btn-ask-raise"),
    btnAskMove: document.getElementById("btn-ask-move"),
    btnReset: document.getElementById("btn-reset"),
    matchComp: document.getElementById("match-comp"),
    matchScoreline: document.getElementById("match-scoreline"),
    matchClock: document.getElementById("match-clock"),
    matchPhase: document.getElementById("match-phase"),
    matchWeather: document.getElementById("match-weather"),
    matchLiveRating: document.getElementById("match-live-rating"),
    possHome: document.getElementById("poss-home"),
    possAway: document.getElementById("poss-away"),
    possFill: document.getElementById("poss-fill"),
    momFill: document.getElementById("mom-fill"),
    board: document.getElementById("board"),
    goalFlash: document.getElementById("goal-flash"),
    matchTimeline: document.getElementById("match-timeline"),
    matchStatsGrid: document.getElementById("match-stats-grid"),
    matchZones: document.getElementById("match-zones"),
    comms: document.getElementById("comms"),
    instrRow: document.getElementById("instr-row"),
    btnDemand: document.getElementById("btn-demand"),
    btnSpeed: document.getElementById("btn-speed"),
    postKicker: document.getElementById("post-kicker"),
    postTabloid: document.getElementById("post-tabloid"),
    postScore: document.getElementById("post-score"),
    postFixture: document.getElementById("post-fixture"),
    postRating: document.getElementById("post-rating"),
    postKv: document.getElementById("post-kv"),
    postGains: document.getElementById("post-gains"),
    btnPostOk: document.getElementById("btn-post-ok"),
    offerClub: document.getElementById("offer-club"),
    offerBlurb: document.getElementById("offer-blurb"),
    offerKv: document.getElementById("offer-kv"),
    btnAccept: document.getElementById("btn-accept"),
    btnNegotiate: document.getElementById("btn-negotiate"),
    btnReject: document.getElementById("btn-reject"),
    toast: document.getElementById("toast"),
  };

  const bctx = els.board.getContext("2d");
  const BW = els.board.width;
  const BH = els.board.height;

  let save = null;
  let selectedMail = null;
  let toastTimer = 0;
  let matchState = null;
  let matchTimer = 0;
  let pendingOffer = null;

  function clamp(n, a, b) {
    return Math.max(a, Math.min(b, n));
  }
  function rand(a, b) {
    return a + Math.random() * (b - a);
  }
  function irand(a, b) {
    return Math.floor(rand(a, b + 1));
  }
  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("is-on"), 1800);
  }

  function showScreen(id) {
    ["create", "main", "match", "post", "offer"].forEach((key) => {
      const el = els[key];
      const on = key === id;
      el.hidden = !on;
      el.classList.toggle("is-active", on);
    });
  }

  function club(id) {
    return CLUBS.find((c) => c.id === id) || CLUBS[0];
  }

  function leagueClubs(clubId) {
    const id = clubId || (save && save.clubId) || "stockport";
    const tier = club(id).tier;
    return CLUBS.filter((c) => c.tier === tier);
  }

  function caFromAttrs(a) {
    // Map 1–20 FM-style attrs to a CA-like 40–160 band for the desk
    const keys = [...TECH, ...MENTAL.slice(0, 5), ...PHYS.slice(0, 5)].map((x) => x[0]);
    const avg = keys.reduce((s, k) => s + (a[k] || 10), 0) / keys.length;
    return clamp(Math.round(avg * 7.2 + 8), 40, 180);
  }

  function moraleWord(v) {
    if (v >= 85) return "Superb";
    if (v >= 70) return "Good";
    if (v >= 55) return "Okay";
    if (v >= 40) return "Poor";
    return "Very poor";
  }
  function happyWord(v) {
    if (v >= 80) return "Delighted";
    if (v >= 65) return "Content";
    if (v >= 50) return "Settled";
    if (v >= 35) return "Unsettled";
    return "Wants away";
  }

  function dateLabel(s) {
    const day = DAYS[s.dayIndex % 7];
    const month = MONTHS[Math.min(MONTHS.length - 1, Math.floor((s.week - 1) / 2))];
    const dateNum = 1 + ((s.week * 3 + s.dayIndex) % 27);
    return `${day} ${dateNum} ${month} · Wk ${s.week}`;
  }

  function kv(container, rows) {
    container.innerHTML = rows
      .map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}</b></div>`)
      .join("");
  }

  function baseAttrs(pos, persona) {
    const a = {};
    const fill = (list, lo, hi) => list.forEach(([k]) => (a[k] = irand(lo, hi)));
    fill(TECH, 8, 13);
    fill(MENTAL, 8, 13);
    fill(PHYS, 8, 13);
    fill(HIDDEN, 8, 15);
    if (pos === "ST") {
      a.finishing += 4;
      a.offBall += 3;
      a.composure += 2;
      a.pace += 2;
    }
    if (pos === "CAM") {
      a.passing += 4;
      a.vision += 4;
      a.technique += 3;
      a.dribbling += 2;
    }
    if (pos === "CM") {
      a.passing += 3;
      a.workRate += 4;
      a.stamina += 3;
      a.decisions += 2;
      a.strength += 2;
    }
    if (pos === "W") {
      a.pace += 4;
      a.acceleration += 3;
      a.dribbling += 3;
      a.crossing += 3;
      a.agility += 2;
    }
    if (persona === "ambitious") {
      a.ambition += 5;
      a.loyalty -= 2;
      a.pressure += 2;
    }
    if (persona === "professional") {
      a.workRate += 3;
      a.consistency += 3;
      a.naturalFitness += 2;
    }
    if (persona === "temperamental") {
      a.pressure -= 2;
      a.composure -= 1;
      a.ambition += 2;
    }
    if (persona === "loyal") {
      a.loyalty += 5;
      a.ambition -= 1;
      a.workRate += 2;
    }
    [...TECH, ...MENTAL, ...PHYS, ...HIDDEN].forEach(([k]) => {
      a[k] = clamp(a[k], 1, 20);
    });
    return a;
  }

  function paRoll(persona) {
    let pa = irand(115, 155);
    if (persona === "ambitious" || persona === "professional") pa += irand(5, 15);
    return clamp(pa, 100, 180);
  }

  function makeLeagueState(tier) {
    return CLUBS.filter((c) => c.tier === tier).map((c) => ({
      id: c.id,
      p: 0,
      w: 0,
      d: 0,
      l: 0,
      gf: 0,
      ga: 0,
      pts: 0,
    }));
  }

  function buildFixtures(clubId) {
    const peers = leagueClubs(clubId).filter((c) => c.id !== clubId);
    const fixtures = [];
    // 6 matchdays demo
    for (let i = 0; i < 6; i++) {
      const opp = peers[i % peers.length];
      fixtures.push({
        week: i + 1,
        oppId: opp.id,
        home: i % 2 === 0,
        played: false,
        score: null,
      });
    }
    return fixtures;
  }

  function defaultSave(profile) {
    const attrs = baseAttrs(profile.pos, profile.persona);
    return {
      name: profile.name || "Jamie Cole",
      pos: profile.pos,
      persona: profile.persona,
      attrs,
      ca: caFromAttrs(attrs),
      pa: paRoll(profile.persona),
      fitness: 96,
      sharpness: 62,
      morale: 70,
      happiness: 68,
      reputation: 22,
      money: 320,
      wage: club("stockport").wage,
      clubId: "stockport",
      week: 1,
      dayIndex: 0,
      season: 1,
      apps: 0,
      goals: 0,
      assists: 0,
      avgRating: 0,
      ratingSum: 0,
      ratingCount: 0,
      trainPlan: null,
      trainLockedWeek: 0,
      inbox: [],
      diary: [],
      matchLog: [],
      fixtures: buildFixtures("stockport"),
      league: makeLeagueState(1),
      injuredDays: 0,
      mediaHeat: 20,
      agentPush: 0,
      mailSeq: 1,
    };
  }

  function load() {
    try {
      return JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    } catch {
      return null;
    }
  }
  function write() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  }

  function addMail(from, subject, body, opts = {}) {
    const mail = {
      id: save.mailSeq++,
      from,
      subject,
      body,
      unread: true,
      week: save.week,
      dayIndex: save.dayIndex,
      actions: opts.actions || null,
      tag: opts.tag || null,
    };
    save.inbox.unshift(mail);
    return mail;
  }

  function addDiary(type, detail) {
    save.diary.unshift({
      when: dateLabel(save),
      type,
      detail,
    });
    save.diary = save.diary.slice(0, 40);
  }

  function unreadCount() {
    return save.inbox.filter((m) => m.unread).length;
  }

  function seedOpeningInbox() {
    addMail(
      "Academy Manager",
      "Welcome to the first-team picture",
      `Jamie — you're with ${club(save.clubId).name} now. Impress in training, stay available, and the shirt will come. We'll review your role weekly.`,
      { tag: "welcome" }
    );
    addMail(
      "Agent",
      "Early thoughts on your deal",
      `Wage is £${save.wage}/wk. It's a foothold, not a destination. Play well and I'll lean on clubs higher up. Ambition setting noted: ${save.persona}.`,
      { tag: "agent" }
    );
    addMail(
      "Sports Desk",
      "Local press want a word",
      "A quiet start or a statement? Your first media answer will nudge reputation and dressing-room noise.",
      {
        tag: "press",
        actions: [
          { id: "humble", label: "Stay humble" },
          { id: "confident", label: "Talk yourself up" },
        ],
      }
    );
  }

  // ---------- RENDER ----------
  function setTab(name) {
    document.querySelectorAll(".tab").forEach((t) => {
      t.classList.toggle("is-on", t.dataset.tab === name);
    });
    document.querySelectorAll(".tab-panels .panel").forEach((p) => {
      const on = p.id === `tab-${name}`;
      p.classList.toggle("is-on", on);
      p.hidden = !on;
    });
    if (name === "inbox") renderInbox();
    if (name === "attrs") renderAttrs();
    if (name === "train") renderTrain();
    if (name === "sched") renderSched();
    if (name === "league") renderLeague();
    if (name === "contract") renderContract();
    if (name === "home") renderHome();
  }

  function renderChrome() {
    const c = club(save.clubId);
    els.topName.textContent = save.name;
    els.topClub.textContent = `${c.name} · ${ROLE_LABEL[save.pos] || save.pos}`;
    els.topDate.textContent = dateLabel(save);
    els.topMoney.textContent = `£${save.money}`;
    const u = unreadCount();
    els.inboxBadge.hidden = u === 0;
    els.inboxBadge.textContent = String(u);
  }

  function renderHome() {
    renderChrome();
    save.ca = caFromAttrs(save.attrs);
    els.homeCa.textContent = String(save.ca);
    els.homePa.textContent = String(save.pa);
    els.homeRole.textContent = ROLE_LABEL[save.pos] || save.pos;
    kv(els.homeKv, [
      ["Age (demo)", "18"],
      ["Reputation", `${save.reputation}`],
      ["Value (est.)", `£${Math.round(save.ca * save.reputation * 0.8)}k`],
      ["Media heat", `${save.mediaHeat}`],
      ["Injury", save.injuredDays > 0 ? `${save.injuredDays}d` : "Fit"],
    ]);
    els.mFit.style.width = `${save.fitness}%`;
    els.mFitT.textContent = `${Math.round(save.fitness)}%`;
    els.mSharp.style.width = `${save.sharpness}%`;
    els.mSharpT.textContent = `${Math.round(save.sharpness)}%`;
    els.mMorale.style.width = `${save.morale}%`;
    els.mMoraleT.textContent = moraleWord(save.morale);
    els.mHappy.style.width = `${save.happiness}%`;
    els.mHappyT.textContent = happyWord(save.happiness);

    const next = save.fixtures.find((f) => !f.played);
    if (next) {
      const opp = club(next.oppId);
      els.homeFixture.textContent = `${next.home ? "vs" : "@"} ${opp.name}`;
      els.homeFixtureSub.textContent = `League · Week ${next.week} · ${
        save.injuredDays > 0 ? "Doubtful (injury)" : "Expected in squad"
      }`;
      els.homeHint.textContent =
        next.week === save.week
          ? "Matchday is due — Continue opens the match centre."
          : "Continue advances days (training, inbox, recovery) until the next matchday.";
    } else {
      els.homeFixture.textContent = "Demo fixtures complete";
      els.homeFixtureSub.textContent = "Reset career or keep browsing the desk";
      els.homeHint.textContent = "You've played the short demo season.";
    }

    const avg = save.ratingCount ? (save.ratingSum / save.ratingCount).toFixed(2) : "—";
    els.homeSeason.innerHTML = [
      ["Apps", save.apps],
      ["Goals", save.goals],
      ["Ast", save.assists],
      ["Avg", avg],
    ]
      .map(([l, v]) => `<div><b>${v}</b><span>${l}</span></div>`)
      .join("");
  }

  function renderInboxList() {
    els.mailList.innerHTML = "";
    if (!save.inbox.length) {
      els.mailList.innerHTML = `<li><button type="button"><span class="from">Empty</span><span class="subj">No messages</span></button></li>`;
      return;
    }
    save.inbox.forEach((m) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      if (m.unread) btn.classList.add("unread");
      if (selectedMail === m.id) btn.classList.add("is-on");
      btn.innerHTML = `<span class="from">${m.from}</span><span class="subj">${m.subject}</span>`;
      btn.onclick = () => openMail(m.id);
      li.appendChild(btn);
      els.mailList.appendChild(li);
    });
  }

  function renderInbox() {
    renderChrome();
    renderInboxList();
    if (!save.inbox.length) {
      els.mailBody.innerHTML = `<p class="empty">Nothing in the inbox.</p>`;
      return;
    }
    if (selectedMail && save.inbox.some((m) => m.id === selectedMail)) {
      paintMailBody(selectedMail);
    } else {
      els.mailBody.innerHTML = `<p class="empty">Select a message.</p>`;
    }
  }

  function paintMailBody(id) {
    const m = save.inbox.find((x) => x.id === id);
    if (!m) return;
    let actions = "";
    if (m.actions) {
      actions = `<div class="row-actions" style="margin-top:0.8rem">${m.actions
        .map(
          (a) =>
            `<button type="button" class="btn ghost mail-act" data-mail="${m.id}" data-act="${a.id}">${a.label}</button>`
        )
        .join("")}</div>`;
    }
    els.mailBody.innerHTML = `<h3>${m.subject}</h3><div class="meta">${m.from} · ${DAYS[m.dayIndex % 7]} Wk ${m.week}</div><p>${m.body}</p>${actions}`;
    els.mailBody.querySelectorAll(".mail-act").forEach((btn) => {
      btn.onclick = () => handleMailAction(+btn.dataset.mail, btn.dataset.act);
    });
  }

  function openMail(id) {
    const m = save.inbox.find((x) => x.id === id);
    if (!m) return;
    selectedMail = id;
    m.unread = false;
    write();
    renderChrome();
    renderInboxList();
    paintMailBody(id);
  }

  function handleMailAction(mailId, act) {
    const m = save.inbox.find((x) => x.id === mailId);
    if (!m) return;
    m.actions = null;
    if (m.tag === "press") {
      if (act === "humble") {
        save.morale = clamp(save.morale + 2, 0, 100);
        save.mediaHeat = clamp(save.mediaHeat - 5, 0, 100);
        save.happiness = clamp(save.happiness + 3, 0, 100);
        toast("Press like the humility");
        addDiary("Media", "Humble interview");
      } else {
        save.reputation = clamp(save.reputation + 3, 1, 200);
        save.mediaHeat = clamp(save.mediaHeat + 12, 0, 100);
        save.happiness = clamp(save.happiness - 2, 0, 100);
        if (save.persona === "loyal") save.morale = clamp(save.morale - 3, 0, 100);
        toast("Bold quotes — heat rises");
        addDiary("Media", "Confident interview");
      }
    }
    write();
    openMail(mailId);
    renderHome();
  }

  function renderAttrs() {
    renderChrome();
    els.attrsPersona.textContent = `Personality · ${save.persona} · CA ${save.ca} / PA ${save.pa}`;
    const groups = [
      ["Technical", TECH],
      ["Mental", MENTAL],
      ["Physical", PHYS],
    ];
    els.attrCols.innerHTML = groups
      .map(([title, list]) => {
        const rows = list
          .map(([k, label]) => {
            const v = save.attrs[k];
            const cls = v >= 15 ? "hi" : v <= 7 ? "lo" : "";
            return `<div class="attr"><span>${label}</span><b class="${cls}">${v}</b></div>`;
          })
          .join("");
        return `<div class="attr-col"><h4>${title}</h4>${rows}</div>`;
      })
      .join("");
    els.hiddenGrid.innerHTML = HIDDEN.map(([k, label]) => {
      const v = save.attrs[k];
      const note =
        k === "injuryProneness"
          ? v >= 14
            ? "Careful with intensity"
            : "Generally robust"
          : k === "consistency"
            ? v >= 14
              ? "Reliable week to week"
              : "Needs rhythm"
            : k === "importantMatches"
              ? v >= 14
                ? "Shows up in big games"
                : "Can go quiet"
              : v >= 14
                ? "Can cover roles"
                : "Best in preferred role";
      return `<div><strong>${label}: ${v}</strong><span>${note}</span></div>`;
    }).join("");
  }

  function renderTrain() {
    renderChrome();
    els.trainOptions.innerHTML = "";
    const locked = save.trainLockedWeek === save.week && save.trainPlan;
    TRAIN_PLANS.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `train-card${save.trainPlan === p.id ? " is-on" : ""}`;
      btn.disabled = locked && save.trainPlan !== p.id;
      btn.innerHTML = `<strong>${p.name}</strong><span>${p.blurb}<br>Intensity ${p.intensity}/5</span>`;
      btn.onclick = () => {
        if (locked) return toast("Plan locked for this week");
        save.trainPlan = p.id;
        write();
        renderTrain();
        toast(`Training focus: ${p.name}`);
      };
      els.trainOptions.appendChild(btn);
    });
    const plan = TRAIN_PLANS.find((p) => p.id === save.trainPlan);
    els.trainStatus.innerHTML = plan
      ? `<strong>Current plan:</strong> ${plan.name}<br><span class="sub">${
          locked ? "Locked until week rolls." : "Will apply when the week advances."
        }</span>`
      : `<span class="sub">No plan selected — coach will use a maintenance default.</span>`;
  }

  function renderSched() {
    renderChrome();
    els.diaryTable.innerHTML = save.diary
      .slice(0, 16)
      .map((d) => `<tr><td>${d.when}</td><td>${d.type}</td><td>${d.detail}</td></tr>`)
      .join("") || `<tr><td colspan="3">Diary empty</td></tr>`;
    els.ratingsTable.innerHTML = save.matchLog
      .slice(0, 12)
      .map(
        (m) =>
          `<tr><td>${m.opp}</td><td>${m.res}</td><td>${m.mins}</td><td>${m.rating.toFixed(
            1
          )}</td><td>${m.goals}/${m.assists}</td></tr>`
      )
      .join("") || `<tr><td colspan="5">No matches yet</td></tr>`;
  }

  function renderLeague() {
    renderChrome();
    const tier = club(save.clubId).tier;
    els.leagueTitle.textContent = tier === 1 ? "EFL League Two" : tier === 2 ? "EFL Championship" : "Premier Division";
    const rows = [...save.league].sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga));
    els.tableLeague.innerHTML = rows
      .map((r, i) => {
        const c = club(r.id);
        const gd = r.gf - r.ga;
        const me = r.id === save.clubId ? "me" : "";
        return `<tr class="${me}"><td>${i + 1}</td><td>${c.short}</td><td>${r.p}</td><td>${
          gd > 0 ? "+" : ""
        }${gd}</td><td>${r.pts}</td></tr>`;
      })
      .join("");
    els.fixtureList.innerHTML = save.fixtures
      .map((f) => {
        const opp = club(f.oppId);
        const label = `${f.home ? "vs" : "@"} ${opp.name}`;
        const right = f.played
          ? `${f.score.home}-${f.score.away}`
          : `Wk ${f.week}`;
        return `<li class="${f.played ? "done" : ""}"><span>${label}</span><span>${right}</span></li>`;
      })
      .join("");
  }

  function renderContract() {
    renderChrome();
    const c = club(save.clubId);
    kv(els.dealKv, [
      ["Club", c.name],
      ["Wage", `£${save.wage} / week`],
      ["Contract", "Demo rolling deal"],
      ["Squad status", save.apps < 2 ? "Prospect" : "Rotation / important"],
      ["Agent pressure", `${save.agentPush}/10`],
    ]);
    kv(els.financeKv, [
      ["Bank balance", `£${save.money}`],
      ["Weekly wage in", `£${save.wage}`],
      ["Est. market value", `£${Math.round(save.ca * save.reputation * 0.8)}k`],
      ["Happiness", happyWord(save.happiness)],
    ]);
    els.dealHint.textContent =
      save.happiness < 45
        ? "You're unsettled — a move request will carry weight."
        : save.persona === "ambitious" && c.tier === 1
          ? "Ambition is tugging toward a bigger club."
          : "Desk is calm. Perform and the offers come.";
  }

  // ---------- TIME / TRAINING ----------
  function applyWeeklyTraining() {
    const plan = TRAIN_PLANS.find((p) => p.id === save.trainPlan) || TRAIN_PLANS[3];
    const prone = save.attrs.injuryProneness / 20;
    Object.entries(plan.gains).forEach(([k, v]) => {
      if (k === "fitness") save.fitness = clamp(save.fitness + v, 1, 100);
      else if (k === "sharpness") save.sharpness = clamp(save.sharpness + v, 1, 100);
      else if (save.attrs[k] != null) save.attrs[k] = clamp(save.attrs[k] + v, 1, 20);
    });
    save.fitness = clamp(save.fitness - plan.fatigue, 1, 100);
    // injury roll
    if (plan.intensity >= 3 && Math.random() < 0.06 + prone * 0.08 * (plan.intensity / 5)) {
      save.injuredDays = irand(3, 10);
      addMail(
        "Physio",
        "Training knock",
        `Scans look manageable — roughly ${save.injuredDays} days. Don't force intensity.`,
        { tag: "physio" }
      );
      addDiary("Injury", `Knock · ${save.injuredDays} days`);
      toast("Picked up a training knock");
    } else {
      addDiary("Training", plan.name);
    }
    save.trainLockedWeek = save.week;
    save.ca = caFromAttrs(save.attrs);
  }

  function tickDay() {
    if (save.injuredDays > 0) {
      save.injuredDays -= 1;
      save.fitness = clamp(save.fitness + 3, 1, 100);
    } else {
      save.fitness = clamp(save.fitness + 1.5, 1, 100);
      save.sharpness = clamp(save.sharpness - 0.4, 20, 100);
    }
    save.dayIndex += 1;
    if (save.dayIndex % 7 === 0) {
      // week roll
      applyWeeklyTraining();
      save.week += 1;
      save.money += save.wage;
      save.trainPlan = save.trainPlan; // keep
      save.trainLockedWeek = 0; // unlock new week plan choice
      // soft morale drift
      const clubRepGap = club(save.clubId).rep - save.reputation;
      if (save.persona === "ambitious" && club(save.clubId).tier === 1) {
        save.happiness = clamp(save.happiness - 1.5, 0, 100);
      }
      if (save.morale < 60) save.morale += 1;
      // random inbox
      if (Math.random() < 0.45) randomInbox();
      addDiary("Calendar", `Week ${save.week} begins`);
    }
  }

  function randomInbox() {
    const roll = Math.random();
    if (roll < 0.25) {
      addMail(
        "Coach",
        "Midweek note",
        `Sharpness ${Math.round(save.sharpness)}%, condition ${Math.round(
          save.fitness
        )}%. ${
          save.sharpness < 55
            ? "We need more intensity in the plan."
            : "Keep the standards high."
        }`
      );
    } else if (roll < 0.45) {
      addMail(
        "Teammate",
        "Dressing room chat",
        save.happiness >= 65
          ? "Group's happy with your attitude. Keep linking play."
          : "A few lads reckon your head's elsewhere. Sort it on the grass."
      );
    } else if (roll < 0.65) {
      addMail(
        "Agent",
        "Quiet interest",
        club(save.clubId).tier === 1
          ? "A Championship side has you watched. Ratings of 7.3+ will flush something real."
          : "You're on lists. Stay visible."
      );
      save.agentPush = clamp(save.agentPush + 1, 0, 10);
    } else {
      addMail(
        "Fans Forum",
        "Noise online",
        save.mediaHeat > 50
          ? "You're a talking point. Deliver or the narrative turns."
          : "Still under the radar — useful for a quiet rise."
      );
    }
  }

  function continueTime() {
    const next = save.fixtures.find((f) => !f.played);
    if (!next) {
      toast("Demo fixtures complete — browse the desk or reset");
      return;
    }

    // Already on this fixture's week → match centre (or sit out if injured)
    if (save.week >= next.week) {
      if (save.injuredDays > 0) {
        missMatch(next);
        return;
      }
      startMatchCentre(next);
      return;
    }

    // Jump the calendar forward one week at a time toward the fixture
    let guard = 0;
    while (save.week < next.week && guard++ < 14) {
      tickDay();
    }
    write();
    renderAll();
    setTab("home");
    if (save.week >= next.week) {
      toast("Matchweek — Continue again to play");
    } else {
      toast(`Advanced to week ${save.week}`);
    }
  }

  function missMatch(fixture) {
    fixture.played = true;
    fixture.score = { home: irand(0, 2), away: irand(0, 2) };
    // simulate club result lightly without player
    applyLeagueResult(fixture);
    addMail(
      "Manager",
      "You weren't risked",
      "Physio won the argument. Team went without you — focus on returning sharp.",
      { tag: "selection" }
    );
    addDiary("Match", `Missed vs ${club(fixture.oppId).short} (injury)`);
    save.morale = clamp(save.morale - 4, 0, 100);
    write();
    renderAll();
    showScreen("main");
    setTab("home");
    toast("Sat out through injury");
  }

  // ---------- MATCH SIM ----------
  const WEATHERS = [
    "Cool · Light breeze",
    "Damp · Heavy pitch",
    "Crisp evening · Floodlights",
    "Warm · Still air",
    "Windy · Swirling stands",
  ];

  function formationSlots(home) {
    // Classic 4-3-3 (11): GK, RB, CB, CB, LB, CM, CM, CM, RW, ST, LW
    const homeXY = [
      [0.10, 0.50],
      [0.22, 0.18], [0.20, 0.38], [0.20, 0.62], [0.22, 0.82],
      [0.36, 0.30], [0.34, 0.50], [0.36, 0.70],
      [0.52, 0.20], [0.58, 0.50], [0.52, 0.80],
    ];
    return homeXY.map(([x, y]) => (home ? { x, y } : { x: 1 - x, y }));
  }

  function liveRatingEstimate(ms) {
    let rating =
      6.2 +
      ms.hero.goals * 0.85 +
      ms.hero.assists * 0.55 +
      ms.hero.keyPasses * 0.12 +
      ms.hero.shots * 0.08 +
      ms.hero.involvements * 0.04;
    return clamp(rating, 5.0, 9.4);
  }

  function startMatchCentre(fixture) {
    const homeClub = fixture.home ? club(save.clubId) : club(fixture.oppId);
    const awayClub = fixture.home ? club(fixture.oppId) : club(save.clubId);
    const homeSlots = formationSlots(true);
    const awaySlots = formationSlots(false);
    const units = [];
    homeSlots.forEach((s, i) => {
      units.push({
        side: "home",
        idx: i,
        hero: fixture.home && i === 9,
        x: s.x * BW,
        y: s.y * BH,
        tx: s.x * BW,
        ty: s.y * BH,
        color: homeClub.color,
        accent: homeClub.accent || "#ffffff",
        num: i === 0 ? 1 : i + 1,
      });
    });
    awaySlots.forEach((s, i) => {
      units.push({
        side: "away",
        idx: i,
        hero: !fixture.home && i === 9,
        x: s.x * BW,
        y: s.y * BH,
        tx: s.x * BW,
        ty: s.y * BH,
        color: awayClub.color,
        accent: awayClub.accent || "#ffffff",
        num: i === 0 ? 1 : i + 1,
      });
    });
    matchState = {
      fixture,
      homeClub,
      awayClub,
      home: 0,
      away: 0,
      minute: 0,
      possHome: 50,
      momentum: 50,
      instr: "balanced",
      demandUsed: false,
      speed: 2,
      events: [],
      timeline: [],
      ball: { x: BW / 2, y: BH / 2, trail: [] },
      attackFocus: "mid",
      units,
      stats: {
        shotsH: 0,
        shotsA: 0,
        sotH: 0,
        sotA: 0,
        xgH: 0,
        xgA: 0,
        cornersH: 0,
        cornersA: 0,
        foulsH: 0,
        foulsA: 0,
        zoneDef: 33,
        zoneMid: 34,
        zoneAtt: 33,
      },
      hero: {
        goals: 0,
        assists: 0,
        shots: 0,
        keyPasses: 0,
        involvements: 0,
        mins: 0,
        onPitch: true,
      },
      goalPause: 0,
      done: false,
      weather: pick(WEATHERS),
    };
    const leagueName =
      homeClub.tier === 3 ? "Premier Division" : homeClub.tier === 2 ? "Championship" : "League Two";
    els.matchComp.textContent = `${leagueName} · Match centre`;
    els.matchWeather.textContent = matchState.weather;
    els.comms.innerHTML = "";
    els.matchTimeline.innerHTML = '<i class="playhead" id="tl-playhead"></i>';
    els.btnDemand.disabled = false;
    els.btnDemand.classList.remove("is-on");
    els.btnSpeed.dataset.speed = "2";
    els.btnSpeed.textContent = "Speed ×2";
    els.btnSpeed.classList.add("is-on");
    els.goalFlash.hidden = true;
    document.querySelectorAll(".chip-btn[data-instr]").forEach((b) => {
      b.classList.toggle("is-on", b.dataset.instr === "balanced");
    });
    pushComm(0, `${homeClub.short} vs ${awayClub.short} — elevens out.`, false);
    showScreen("match");
    updateMatchHeader();
    drawBoard(true);
    clearTimeout(matchTimer);
    if (matchState.animRaf) cancelAnimationFrame(matchState.animRaf);
    const animate = () => {
      if (!matchState || matchState.done) return;
      drawBoard(false);
      matchState.animRaf = requestAnimationFrame(animate);
    };
    matchState.animRaf = requestAnimationFrame(animate);
    matchTimer = setTimeout(matchTick, 280);
  }

  function updateMatchHeader() {
    const ms = matchState;
    els.matchScoreline.textContent = `${ms.homeClub.short} ${ms.home}–${ms.away} ${ms.awayClub.short}`;
    els.matchClock.textContent = `${ms.minute}'`;
    els.matchPhase.textContent =
      ms.minute < 1 ? "KO" : ms.minute < 45 ? "1st" : ms.minute < 46 ? "HT" : ms.minute < 90 ? "2nd" : "FT";
    els.possHome.textContent = `${Math.round(ms.possHome)}%`;
    els.possAway.textContent = `${Math.round(100 - ms.possHome)}%`;
    els.possFill.style.width = `${ms.possHome}%`;
    els.momFill.style.width = `${ms.momentum}%`;
    els.matchLiveRating.textContent = `Your rating · ${liveRatingEstimate(ms).toFixed(1)}`;
    const st = ms.stats;
    els.matchStatsGrid.innerHTML = [
      ["Shots", `${st.shotsH}–${st.shotsA}`],
      ["On target", `${st.sotH}–${st.sotA}`],
      ["xG", `${st.xgH.toFixed(1)}–${st.xgA.toFixed(1)}`],
      ["Corners", `${st.cornersH}–${st.cornersA}`],
    ]
      .map(([l, v]) => `<div><b>${v}</b><span>${l}</span></div>`)
      .join("");
    const z = [
      ["Def third", st.zoneDef],
      ["Middle", st.zoneMid],
      ["Att third", st.zoneAtt],
    ];
    els.matchZones.innerHTML = z
      .map(([l, v]) => `<div>${l}<i style="width:${clamp(v, 8, 100)}%"></i></div>`)
      .join("");
    const head = document.getElementById("tl-playhead");
    if (head) head.style.left = `${(ms.minute / 90) * 100}%`;
  }

  function pushComm(minute, text, em) {
    const li = document.createElement("li");
    if (em) li.classList.add("em");
    li.innerHTML = `<span class="min">${minute}'</span>${text}`;
    els.comms.prepend(li);
    matchState.events.push({ minute, text, em });
  }

  function addTimelineGoal(homeTeam) {
    const tick = document.createElement("span");
    tick.className = `tick${homeTeam ? "" : " away"}`;
    tick.style.left = `${(matchState.minute / 90) * 100}%`;
    els.matchTimeline.appendChild(tick);
    matchState.timeline.push({ minute: matchState.minute, home: homeTeam });
  }

  function flashGoal() {
    els.goalFlash.hidden = false;
    matchState.goalPause = 1;
    setTimeout(() => {
      if (els.goalFlash) els.goalFlash.hidden = true;
    }, 450);
  }

  function moveBallToward(nx, ny) {
    const b = matchState.ball;
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 8) b.trail.shift();
    b.x += (nx - b.x) * 0.7;
    b.y += (ny - b.y) * 0.7;
  }

  function updateUnitTargets(homeAttacking) {
    const ms = matchState;
    const ballX = ms.ball.x;
    const ballY = ms.ball.y;
    const push = ms.instr === "forward" ? 36 : ms.instr === "track" ? -22 : 0;
    const homeAttack = homeAttacking === true;
    ms.units.forEach((u) => {
      const base = formationSlots(u.side === "home")[u.idx];
      let tx = base.x * BW;
      let ty = base.y * BH;
      // shape holds more; slight ball bias (not all collapse)
      const bias = u.idx === 0 ? 0.08 : 0.22;
      tx = tx * (1 - bias) + ballX * bias;
      ty = ty * (1 - bias * 0.8) + ballY * bias * 0.8;
      if (u.side === "home") tx += push;
      else tx -= push;
      if (homeAttack && u.side === "home" && u.idx >= 8) tx += 22;
      if (!homeAttack && u.side === "away" && u.idx >= 8) tx -= 22;
      if (u.hero) {
        const roleX = save.pos === "ST" ? 0.62 : save.pos === "W" ? 0.55 : save.pos === "CM" ? 0.42 : 0.5;
        const mirror = u.side === "home" ? roleX : 1 - roleX;
        tx = mirror * BW * 0.55 + ballX * 0.45;
        ty = clamp(ballY + Math.sin(performance.now() / 280 + u.idx) * 22, 48, BH - 48);
      }
      u.tx = clamp(tx, 36, BW - 36);
      u.ty = clamp(ty, 36, BH - 36);
      u.x += (u.tx - u.x) * 0.38;
      u.y += (u.ty - u.y) * 0.38;
    });
  }

  function drawBoard(init) {
    const ms = matchState;
    if (!ms) return;
    const BW = els.board.width;
    const BH = els.board.height;
    bctx.clearRect(0, 0, BW, BH);

    // stands / bowl
    bctx.fillStyle = "#243040";
    bctx.fillRect(0, 0, BW, BH);
    // grass stripes
    for (let i = 0; i < 14; i++) {
      bctx.fillStyle = i % 2 ? "#1f6b48" : "#1a5d3e";
      bctx.fillRect(24 + ((BW - 48) / 14) * i, 22, (BW - 48) / 14 + 1, BH - 44);
    }
    bctx.strokeStyle = "rgba(255,255,255,0.82)";
    bctx.lineWidth = 2;
    bctx.strokeRect(24, 22, BW - 48, BH - 44);
    // halfway + circle
    bctx.beginPath();
    bctx.moveTo(BW / 2, 22);
    bctx.lineTo(BW / 2, BH - 22);
    bctx.stroke();
    bctx.beginPath();
    bctx.arc(BW / 2, BH / 2, 42, 0, Math.PI * 2);
    bctx.stroke();
    // boxes
    bctx.strokeRect(24, BH * 0.22, 70, BH * 0.56);
    bctx.strokeRect(BW - 94, BH * 0.22, 70, BH * 0.56);
    bctx.strokeRect(24, BH * 0.34, 32, BH * 0.32);
    bctx.strokeRect(BW - 56, BH * 0.34, 32, BH * 0.32);
    // goals
    bctx.fillStyle = "rgba(255,255,255,0.2)";
    bctx.fillRect(12, BH * 0.38, 12, BH * 0.24);
    bctx.fillRect(BW - 24, BH * 0.38, 12, BH * 0.24);
    // center spot
    bctx.fillStyle = "#fff";
    bctx.beginPath();
    bctx.arc(BW / 2, BH / 2, 3, 0, Math.PI * 2);
    bctx.fill();

    if (!init) {
      const homeHasBall = ms.possHome >= 50;
      const attackingHome =
        ms.attackFocus === "att" ? homeHasBall : ms.attackFocus === "def" ? !homeHasBall : homeHasBall;
      updateUnitTargets(attackingHome);
    }

    // pass shadow / attack lane
    bctx.strokeStyle = "rgba(255,255,255,0.08)";
    bctx.beginPath();
    bctx.moveTo(ms.ball.x, 22);
    bctx.lineTo(ms.ball.x, BH - 22);
    bctx.stroke();

    // players (11v11)
    ms.units.forEach((u) => {
      const r = u.hero ? 7.5 : u.idx === 0 ? 7 : 6;
      bctx.fillStyle = "rgba(0,0,0,0.28)";
      bctx.beginPath();
      bctx.ellipse(u.x, u.y + r + 1, r * 0.9, 2.8, 0, 0, Math.PI * 2);
      bctx.fill();
      bctx.fillStyle = u.color;
      bctx.beginPath();
      bctx.arc(u.x, u.y, r, 0, Math.PI * 2);
      bctx.fill();
      bctx.strokeStyle = u.side === "home" ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.35)";
      bctx.lineWidth = 1.2;
      bctx.stroke();
      bctx.fillStyle = u.accent || "#fff";
      bctx.font = `700 ${u.hero ? 8 : 7}px IBM Plex Sans, sans-serif`;
      bctx.textAlign = "center";
      bctx.textBaseline = "middle";
      bctx.fillText(String(u.num), u.x, u.y + 0.5);
      if (u.hero) {
        bctx.strokeStyle = "#d7b15c";
        bctx.lineWidth = 2.4;
        bctx.beginPath();
        bctx.arc(u.x, u.y, r + 3, 0, Math.PI * 2);
        bctx.stroke();
        bctx.fillStyle = "#ffe9a0";
        bctx.font = "700 8px IBM Plex Sans, sans-serif";
        bctx.fillText("YOU", u.x, u.y - r - 7);
      }
    });

    // ball trail
    ms.ball.trail.forEach((p, i) => {
      bctx.fillStyle = `rgba(255,255,255,${0.1 + i * 0.08})`;
      bctx.beginPath();
      bctx.arc(p.x, p.y, 2 + i * 0.2, 0, Math.PI * 2);
      bctx.fill();
    });
    bctx.fillStyle = "rgba(0,0,0,0.3)";
    bctx.beginPath();
    bctx.ellipse(ms.ball.x, ms.ball.y + 5, 5, 2.5, 0, 0, Math.PI * 2);
    bctx.fill();
    bctx.fillStyle = "#f5f5f5";
    bctx.beginPath();
    bctx.arc(ms.ball.x, ms.ball.y, 5, 0, Math.PI * 2);
    bctx.fill();
    bctx.fillStyle = "#222";
    bctx.beginPath();
    bctx.arc(ms.ball.x - 1.5, ms.ball.y - 1, 1.6, 0, Math.PI * 2);
    bctx.fill();
  }

  function involvementChance() {
    let base = 0.18;
    if (matchState.instr === "forward") base += 0.1;
    if (matchState.instr === "track") base -= 0.05;
    if (matchState.demandUsed) base += 0.04;
    base += (save.sharpness - 50) / 400;
    base += (save.attrs.offBall + save.attrs.workRate) / 220;
    return clamp(base, 0.08, 0.45);
  }

  function matchTick() {
    if (!matchState || matchState.done) return;
    if (matchState.goalPause > 0) {
      matchState.goalPause -= 1;
      drawBoard();
      matchTimer = setTimeout(matchTick, 160 / matchState.speed);
      return;
    }

    const step = matchState.minute >= 44 && matchState.minute < 45 ? 1 : irand(4, 8);
    matchState.minute = Math.min(90, matchState.minute + step);
    if (matchState.hero.onPitch) matchState.hero.mins = matchState.minute;

    const drift =
      (matchState.instr === "forward" ? -1.2 : matchState.instr === "track" ? 1.0 : 0) +
      rand(-2.5, 2.5);
    matchState.possHome = clamp(matchState.possHome + drift, 32, 68);
    matchState.momentum = clamp(
      matchState.momentum + (matchState.possHome - 50) * 0.08 + rand(-3, 3),
      15,
      85
    );

    // action zones accumulate
    const st = matchState.stats;
    const focusRoll = Math.random();
    if (focusRoll < matchState.possHome / 300) {
      st.zoneAtt = clamp(st.zoneAtt + 2, 10, 70);
      st.zoneDef = clamp(st.zoneDef - 1, 10, 70);
      matchState.attackFocus = "att";
    } else if (focusRoll < 0.45) {
      st.zoneMid = clamp(st.zoneMid + 2, 10, 70);
      matchState.attackFocus = "mid";
    } else {
      st.zoneDef = clamp(st.zoneDef + 2, 10, 70);
      st.zoneAtt = clamp(st.zoneAtt - 1, 10, 70);
      matchState.attackFocus = "def";
    }
    const zsum = st.zoneDef + st.zoneMid + st.zoneAtt;
    st.zoneDef = Math.round((st.zoneDef / zsum) * 100);
    st.zoneMid = Math.round((st.zoneMid / zsum) * 100);
    st.zoneAtt = 100 - st.zoneDef - st.zoneMid;

    // ball drifts with possession / attack
    const targetX =
      BW * (0.22 + (matchState.possHome / 100) * 0.56) +
      (matchState.attackFocus === "att" ? 30 : matchState.attackFocus === "def" ? -30 : 0);
    const targetY = BH * (0.35 + Math.random() * 0.3);
    moveBallToward(targetX, targetY);

    const minute = matchState.minute;
    if (minute === 45) {
      pushComm(
        45,
        `HT · xG ${st.xgH.toFixed(1)}–${st.xgA.toFixed(1)} · Poss ${Math.round(matchState.possHome)}%`,
        true
      );
    }

    const attackHome = Math.random() < matchState.possHome / 210;
    const attackAway = Math.random() < (100 - matchState.possHome) / 210;
    if (attackHome) resolveAttack(true);
    else if (attackAway) resolveAttack(false);
    else if (Math.random() < involvementChance()) heroMoment();
    else if (Math.random() < 0.2) {
      if (Math.random() < 0.35) {
        if (Math.random() < 0.5) st.foulsH += 1;
        else st.foulsA += 1;
        pushComm(minute, pick(["Soft foul in midfield.", "Referee pulls play back.", "Shirt tug spotted."]), false);
      } else {
        pushComm(
          minute,
          pick([
            "Patient build-up in midfield.",
            "Switcher finds the far touchline.",
            "Crowd lifts after a crunching tackle.",
            "Keeper claims a looping cross.",
          ]),
          false
        );
      }
    }

    updateMatchHeader();
    drawBoard();

    if (matchState.minute >= 90) {
      finishMatch();
      return;
    }
    const delay = (matchState.minute === 45 ? 420 : 200) / matchState.speed;
    matchTimer = setTimeout(matchTick, delay);
  }

  function resolveAttack(homeAttacking) {
    const ms = matchState;
    const st = ms.stats;
    const heroIsHome = ms.fixture.home;
    const heroAttacking = homeAttacking === heroIsHome;
    const fin = save.attrs.finishing + save.attrs.composure * 0.4 + save.sharpness * 0.04;
    const chance = heroAttacking ? 0.22 + fin / 120 : 0.2;
    const quality = Math.random();
    const xgBite = rand(0.04, 0.28);

    // push ball into box
    moveBallToward(homeAttacking ? BW * 0.82 : BW * 0.18, BH * (0.35 + Math.random() * 0.3));

    if (Math.random() < 0.18) {
      if (homeAttacking) st.cornersH += 1;
      else st.cornersA += 1;
      pushComm(ms.minute, "Corner won.", false);
    }

    if (heroAttacking && Math.random() < involvementChance() + 0.1) {
      ms.hero.involvements += 1;
      if (homeAttacking) {
        st.shotsH += 1;
        st.xgH += xgBite;
      } else {
        st.shotsA += 1;
        st.xgA += xgBite;
      }
      if (quality < chance) {
        if (Math.random() < 0.55) {
          ms.hero.goals += 1;
          ms.hero.shots += 1;
          if (homeAttacking) {
            ms.home += 1;
            st.sotH += 1;
          } else {
            ms.away += 1;
            st.sotA += 1;
          }
          ms.momentum = clamp(ms.momentum + (heroIsHome === homeAttacking ? 12 : -12), 10, 90);
          pushComm(ms.minute, `${save.name} finishes — clinical movement!`, true);
          addTimelineGoal(homeAttacking);
          flashGoal();
        } else {
          ms.hero.assists += 1;
          ms.hero.keyPasses += 1;
          if (homeAttacking) {
            ms.home += 1;
            st.sotH += 1;
          } else {
            ms.away += 1;
            st.sotA += 1;
          }
          pushComm(ms.minute, `Keyed by ${save.name} — teammate taps in.`, true);
          addTimelineGoal(homeAttacking);
          flashGoal();
        }
      } else if (quality < chance + 0.25) {
        ms.hero.shots += 1;
        if (homeAttacking) st.sotH += 1;
        else st.sotA += 1;
        pushComm(ms.minute, `${save.name} forces a save. (xG ${xgBite.toFixed(2)})`, true);
      } else {
        pushComm(ms.minute, `${save.name} involved; move breaks down.`, false);
      }
      return;
    }

    if (homeAttacking) {
      st.shotsH += 1;
      st.xgH += xgBite * 0.85;
    } else {
      st.shotsA += 1;
      st.xgA += xgBite * 0.85;
    }
    if (quality < 0.2) {
      if (homeAttacking) {
        ms.home += 1;
        st.sotH += 1;
      } else {
        ms.away += 1;
        st.sotA += 1;
      }
      ms.momentum = clamp(ms.momentum + (homeAttacking ? 10 : -10), 10, 90);
      pushComm(ms.minute, `Goal for ${homeAttacking ? ms.homeClub.short : ms.awayClub.short}!`, true);
      addTimelineGoal(homeAttacking);
      flashGoal();
    } else if (quality < 0.4) {
      if (homeAttacking) st.sotH += 1;
      else st.sotA += 1;
      pushComm(ms.minute, pick(["Saved!", "Deflected over.", "Keeper holds."]), false);
    } else {
      pushComm(ms.minute, pick(["Shot skewed wide.", "Cross claimed by the keeper.", "Dense block in the box."]), false);
    }
  }

  function heroMoment() {
    const ms = matchState;
    ms.hero.involvements += 1;
    const heroUnit = ms.units.find((u) => u.hero);
    if (heroUnit) moveBallToward(heroUnit.x, heroUnit.y);
    const line = pick([
      `${save.name} drops into a pocket and switches play.`,
      `${save.name} presses high — turnover won.`,
      `${save.name} asks for it between the lines.`,
      `Smart angle from ${save.name}; recycled.`,
      `${save.name} carries into the half-space.`,
    ]);
    pushComm(ms.minute, line, true);
  }

  function finishMatch() {
    matchState.done = true;
    clearTimeout(matchTimer);
    if (matchState.animRaf) cancelAnimationFrame(matchState.animRaf);
    const ms = matchState;
    const fixture = ms.fixture;
    fixture.played = true;
    fixture.score = { home: ms.home, away: ms.away };

    const gf = fixture.home ? ms.home : ms.away;
    const ga = fixture.home ? ms.away : ms.home;
    let res = "D";
    if (gf > ga) res = "W";
    if (gf < ga) res = "L";

    let rating =
      6.2 +
      ms.hero.goals * 0.85 +
      ms.hero.assists * 0.55 +
      ms.hero.keyPasses * 0.12 +
      ms.hero.shots * 0.08 +
      ms.hero.involvements * 0.04;
    rating += (save.attrs.consistency - 10) * 0.03;
    rating += (save.attrs.importantMatches - 10) * 0.02;
    if (ms.instr === "forward") rating += ms.hero.goals > 0 ? 0.15 : -0.1;
    if (res === "W") rating += 0.25;
    if (res === "L") rating -= 0.2;
    rating = clamp(rating + rand(-0.15, 0.15), 4.8, 9.6);

    save.apps += 1;
    save.goals += ms.hero.goals;
    save.assists += ms.hero.assists;
    save.ratingSum += rating;
    save.ratingCount += 1;
    save.avgRating = save.ratingSum / save.ratingCount;
    save.fitness = clamp(save.fitness - rand(8, 16), 20, 100);
    save.sharpness = clamp(save.sharpness + rand(3, 8), 1, 100);
    if (res === "W") {
      save.morale = clamp(save.morale + 6, 0, 100);
      save.happiness = clamp(save.happiness + 3, 0, 100);
      save.reputation = clamp(save.reputation + 1, 1, 200);
    } else if (res === "L") {
      save.morale = clamp(save.morale - 5, 0, 100);
    }

    const bonus = Math.round(25 + rating * 7 + ms.hero.goals * 20);
    save.money += bonus;

    const gains = [];
    if (ms.hero.goals > 0) {
      save.attrs.finishing = clamp(save.attrs.finishing + 1, 1, 20);
      save.attrs.composure = clamp(save.attrs.composure + 1, 1, 20);
      gains.push("+1 Finishing, +1 Composure");
    }
    if (ms.hero.assists > 0 || ms.hero.keyPasses >= 2) {
      save.attrs.passing = clamp(save.attrs.passing + 1, 1, 20);
      save.attrs.vision = clamp(save.attrs.vision + 1, 1, 20);
      gains.push("+1 Passing, +1 Vision");
    }
    if (ms.instr === "track") {
      save.attrs.workRate = clamp(save.attrs.workRate + 1, 1, 20);
      gains.push("+1 Work Rate");
    }
    gains.push(`£${bonus} appearance / bonuses`);
    save.ca = caFromAttrs(save.attrs);

    save.matchLog.unshift({
      opp: club(fixture.oppId).short,
      res,
      mins: ms.hero.mins,
      rating,
      goals: ms.hero.goals,
      assists: ms.hero.assists,
    });

    applyLeagueResult(fixture);
    addDiary("Match", `${res} vs ${club(fixture.oppId).short} · ${rating.toFixed(1)}`);
    addMail(
      "Analyst",
      `Match report · ${rating.toFixed(1)}`,
      `Minutes ${ms.hero.mins}. Involvements ${ms.hero.involvements}. Shots ${ms.hero.shots}. Instructions: ${ms.instr}.`,
      { tag: "report" }
    );

    // offer?
    pendingOffer = null;
    if (rating >= 7.4 && (res === "W" || ms.hero.goals > 0) && club(save.clubId).tier === 1) {
      const stepUps = CLUBS.filter((c) => c.tier === club(save.clubId).tier + 1);
      pendingOffer = {
        clubId: (stepUps[0] || club("leeds")).id,
        wage: 150,
        countered: false,
      };
      if (stepUps.length) pendingOffer.clubId = pick(stepUps).id;
      pendingOffer.wage = club(pendingOffer.clubId).wage + irand(0, 40);
    }

    write();

    const xgLine = `${ms.stats.xgH.toFixed(1)}–${ms.stats.xgA.toFixed(1)}`;
    let tabloid = "GRITTY SHIFT BETWEEN THE LINES";
    if (ms.hero.goals >= 2) tabloid = "LOCAL HERO BAGS A BRACE";
    else if (ms.hero.goals === 1) tabloid = "COLE ON THE SCORESHEET";
    else if (res === "W") tabloid = "JOB DONE — DESK QUIET FOR A NIGHT";
    else if (res === "L" && ms.stats.xgH > ms.stats.xgA) tabloid = "OUTPLAYED THE XG — STILL LOST";
    else if (res === "L") tabloid = "ROUGH NIGHT UNDER THE LIGHTS";
    else tabloid = "POINTS SHARED AFTER TIGHT SCRAP";

    els.postKicker.textContent = res === "W" ? "Win" : res === "L" ? "Defeat" : "Draw";
    els.postTabloid.textContent = tabloid;
    els.postScore.textContent = `${ms.home}–${ms.away}`;
    els.postFixture.textContent = `${ms.homeClub.name} ${ms.home}–${ms.away} ${ms.awayClub.name}`;
    els.postRating.textContent = rating.toFixed(1);
    kv(els.postKv, [
      ["Minutes", String(ms.hero.mins)],
      ["Goals / Ast", `${ms.hero.goals} / ${ms.hero.assists}`],
      ["Shots (match)", `${ms.stats.shotsH}–${ms.stats.shotsA}`],
      ["xG", xgLine],
      ["Result", res],
    ]);
    gains.unshift(`Match xG ${xgLine}`);
    els.postGains.innerHTML = gains.map((g) => `<div>${g}</div>`).join("");
    showScreen("post");
  }

  function applyLeagueResult(fixture) {
    // update both clubs in league table with this score; also sim other matches lightly
    const homeId = fixture.home ? save.clubId : fixture.oppId;
    const awayId = fixture.home ? fixture.oppId : save.clubId;
    const hs = fixture.score.home;
    const as = fixture.score.away;
    const bump = (id, gf, ga) => {
      const row = save.league.find((r) => r.id === id);
      if (!row) return;
      row.p += 1;
      row.gf += gf;
      row.ga += ga;
      if (gf > ga) {
        row.w += 1;
        row.pts += 3;
      } else if (gf === ga) {
        row.d += 1;
        row.pts += 1;
      } else row.l += 1;
    };
    bump(homeId, hs, as);
    bump(awayId, as, hs);

    // ghost results for other pairs so table moves
    const ids = save.league.map((r) => r.id).filter((id) => id !== homeId && id !== awayId);
    for (let i = 0; i + 1 < ids.length; i += 2) {
      const a = irand(0, 3);
      const b = irand(0, 3);
      bump(ids[i], a, b);
      bump(ids[i + 1], b, a);
    }
  }

  // ---------- OFFERS / AGENT ----------
  function showOffer() {
    const c = club(pendingOffer.clubId);
    els.offerClub.textContent = c.name;
    els.offerBlurb.textContent = `${c.name} want you as a ${ROLE_LABEL[save.pos]}. Tier step-up.`;
    kv(els.offerKv, [
      ["Wage offer", `£${pendingOffer.wage} / week`],
      ["Current wage", `£${save.wage} / week`],
      ["Club rep", String(c.rep)],
      ["Your happiness", happyWord(save.happiness)],
    ]);
    showScreen("offer");
  }

  function acceptOffer() {
    if (!pendingOffer) return;
    const c = club(pendingOffer.clubId);
    save.clubId = c.id;
    save.wage = pendingOffer.wage;
    save.happiness = clamp(save.happiness + 15, 0, 100);
    save.morale = clamp(save.morale + 10, 0, 100);
    save.reputation = clamp(save.reputation + 5, 1, 200);
    save.fixtures = buildFixtures(save.clubId);
    save.league = makeLeagueState(c.tier);
    save.week = 1;
    save.dayIndex = 0;
    addMail("Agent", "Deal done", `Welcome to ${c.name}. Don't waste the platform.`);
    addDiary("Transfer", `Signed for ${c.name}`);
    pendingOffer = null;
    write();
    showScreen("main");
    renderAll();
    setTab("home");
    toast(`Signed for ${c.name}`);
  }

  function negotiateOffer() {
    if (!pendingOffer || pendingOffer.countered) {
      toast("They won't budge further");
      return;
    }
    pendingOffer.countered = true;
    if (Math.random() < 0.55) {
      pendingOffer.wage += irand(10, 35);
      toast("Counter accepted");
      showOffer();
    } else {
      toast("Club walked away from talks");
      pendingOffer = null;
      save.happiness = clamp(save.happiness - 4, 0, 100);
      write();
      showScreen("main");
      setTab("home");
      renderAll();
    }
  }

  function rejectOffer() {
    pendingOffer = null;
    if (save.persona === "ambitious") save.happiness = clamp(save.happiness - 6, 0, 100);
    else save.loyaltyFeel = true;
    save.attrs.loyalty = clamp(save.attrs.loyalty + 1, 1, 20);
    addDiary("Contract", "Turned down a move");
    write();
    showScreen("main");
    setTab("home");
    renderAll();
    toast("Stayed put");
  }

  function askRaise() {
    save.agentPush = clamp(save.agentPush + 1, 0, 10);
    if (save.avgRating >= 7.0 && save.apps >= 2) {
      const bump = irand(5, 15);
      save.wage += bump;
      save.happiness = clamp(save.happiness + 5, 0, 100);
      addMail("Agent", "Wage bump secured", `Club agreed +£${bump}/wk. Don't get comfortable.`);
      toast(`Wage now £${save.wage}`);
    } else {
      addMail(
        "Agent",
        "Not yet",
        "Club laughed it off. Put up match ratings and I'll try again."
      );
      save.morale = clamp(save.morale - 2, 0, 100);
      toast("Raise knocked back");
    }
    write();
    renderContract();
  }

  function askMove() {
    save.agentPush = clamp(save.agentPush + 2, 0, 10);
    save.happiness = clamp(save.happiness - 3, 0, 100);
    addMail(
      "Agent",
      "Transfer feelers",
      save.reputation >= 28
        ? "I've made noise. A strong matchday will force a concrete offer."
        : "You're not loud enough yet. Reputation and ratings first."
    );
    if (save.reputation >= 28 && Math.random() < 0.4) {
      pendingOffer = {
        clubId: club(save.clubId).tier === 1 ? "leeds" : club(save.clubId).tier === 2 ? "liverbird" : "cityzens",
        wage: 160,
        countered: false,
      };
      write();
      showOffer();
      return;
    }
    write();
    renderContract();
    toast("Agent working the phones");
  }

  function renderAll() {
    renderHome();
    renderChrome();
  }

  // ---------- WIRE ----------
  document.getElementById("nav-tabs").addEventListener("click", (e) => {
    const btn = e.target.closest(".tab");
    if (!btn) return;
    setTab(btn.dataset.tab);
  });

  els.btnCreate.onclick = () => {
    save = defaultSave({
      name: els.name.value.trim() || "Jamie Cole",
      pos: els.pos.value,
      persona: els.persona.value,
    });
    seedOpeningInbox();
    addDiary("Career", "Joined Stockport Hatters");
    write();
    showScreen("main");
    setTab("home");
    toast("Career started — check inbox");
  };

  els.btnContinue.onclick = continueTime;
  els.btnJumpInbox.onclick = () => setTab("inbox");
  els.btnReset.onclick = () => {
    localStorage.removeItem(SAVE_KEY);
    save = null;
    showScreen("create");
    toast("Demo reset");
  };

  els.instrRow.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-instr]");
    if (!btn || !matchState) return;
    matchState.instr = btn.dataset.instr;
    document.querySelectorAll(".chip-btn[data-instr]").forEach((b) => {
      b.classList.toggle("is-on", b === btn);
    });
    pushComm(matchState.minute, `Instruction: ${btn.textContent.trim()}`, true);
  });

  els.btnDemand.onclick = () => {
    if (!matchState || matchState.demandUsed) return;
    matchState.demandUsed = true;
    els.btnDemand.disabled = true;
    els.btnDemand.classList.add("is-on");
    pushComm(matchState.minute, `${save.name} demands the ball more.`, true);
  };

  els.btnSpeed.onclick = () => {
    if (!matchState) return;
    const next = matchState.speed === 2 ? 3 : matchState.speed === 3 ? 4 : 2;
    matchState.speed = next;
    els.btnSpeed.dataset.speed = String(next);
    els.btnSpeed.textContent = `Speed ×${next}`;
    els.btnSpeed.classList.toggle("is-on", next > 1);
  };

  els.btnPostOk.onclick = () => {
    if (pendingOffer) showOffer();
    else {
      // nudge calendar past matchday
      save.dayIndex += 1;
      write();
      showScreen("main");
      setTab("home");
      renderAll();
    }
  };

  els.btnAccept.onclick = acceptOffer;
  els.btnNegotiate.onclick = negotiateOffer;
  els.btnReject.onclick = rejectOffer;
  els.btnAskRaise.onclick = askRaise;
  els.btnAskMove.onclick = askMove;

  // boot
  save = load();
  if (save && save.name && save.attrs) {
    showScreen("main");
    setTab("home");
    renderAll();
  } else {
    showScreen("create");
  }
})();
