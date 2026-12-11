/**
 * Trader-study lab: Alex Gonzalez / TJR / MentFx / Gold-SMC inspired filters
 * vs live baseline swing_h1_pbOnly_lonOL_1.8R.
 *
 * Principle: extract *testable* mechanics — not copy influencer claims.
 * Independent public audits of Alex "set & forget" and TJR mechanical SMC
 * often fail after costs; we only promote if E>0 after COST_R on GC=F M5.
 *
 * Run: node scripts/backtest-trader-study.mjs
 */
const YAHOO = "GC=F";
const COST_R = 0.12;

async function fetchChart(range, interval) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(YAHOO)}?interval=${interval}&range=${range}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "xauusd-bot-trader-study/1.0", Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`yahoo ${res.status}`);
  const data = await res.json();
  const r = data.chart?.result?.[0];
  const ts = r?.timestamp ?? [];
  const q = r?.indicators?.quote?.[0];
  const bars = [];
  for (let i = 0; i < ts.length; i++) {
    const o = q.open?.[i], h = q.high?.[i], l = q.low?.[i], c = q.close?.[i];
    if (![o, h, l, c].every((x) => typeof x === "number")) continue;
    bars.push({ t: ts[i] * 1000, time: new Date(ts[i] * 1000).toISOString(), o, h, l, c });
  }
  return bars;
}

function ema(vals, period) {
  const k = 2 / (period + 1);
  const out = [];
  let prev = vals[0];
  for (let i = 0; i < vals.length; i++) {
    prev = i === 0 ? vals[i] : vals[i] * k + prev * (1 - k);
    out.push(prev);
  }
  return out;
}

function rsi(vals, period = 14) {
  if (vals.length <= period) return 50;
  let gains = 0, losses = 0;
  for (let i = 1; i <= period; i++) {
    const d = vals[i] - vals[i - 1];
    if (d >= 0) gains += d; else losses -= d;
  }
  let avgG = gains / period, avgL = losses / period;
  for (let i = period + 1; i < vals.length; i++) {
    const d = vals[i] - vals[i - 1];
    const g = d > 0 ? d : 0, l = d < 0 ? -d : 0;
    avgG = (avgG * (period - 1) + g) / period;
    avgL = (avgL * (period - 1) + l) / period;
  }
  if (avgL === 0) return 100;
  return 100 - 100 / (1 + avgG / avgL);
}

function atr(bars, period = 14) {
  if (bars.length < 2) return 0;
  const trs = [];
  for (let i = 1; i < bars.length; i++) {
    const cur = bars[i], prev = bars[i - 1];
    trs.push(Math.max(cur.h - cur.l, Math.abs(cur.h - prev.c), Math.abs(cur.l - prev.c)));
  }
  const slice = trs.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / slice.length;
}

function sessionOf(ms) {
  const h = new Date(ms).getUTCHours() + new Date(ms).getUTCMinutes() / 60;
  if (h >= 7 && h < 12) return "london";
  if (h >= 12 && h < 16) return "overlap";
  if (h >= 16 && h < 21) return "ny";
  if (h >= 0 && h < 7) return "asia";
  return "quiet";
}

function sideFrom(closes) {
  const e12 = ema(closes, 12);
  const e26 = ema(closes, 26);
  const f = e12[e12.length - 1], s = e26[e26.length - 1];
  const r = rsi(closes, 14);
  if (f > s && r < 72) return { side: "long", ema12: f, rsi: r };
  if (f < s && r > 28) return { side: "short", ema12: f, rsi: r };
  return { side: "flat", ema12: f, rsi: r };
}

function entryStyle(side, price, ema12, atr14, rsi14) {
  if (side === "flat" || atr14 <= 0) return "none";
  const dist = (price - ema12) / atr14;
  if (side === "long") {
    if (dist <= 0.25 && dist >= -0.95 && rsi14 <= 64) return "pullback";
    if (dist > 1.15 || rsi14 >= 72) return "chase";
    if (Math.abs(dist) <= 1.15) return "continuation";
    return "chase";
  }
  if (dist >= -0.25 && dist <= 0.95 && rsi14 >= 36) return "pullback";
  if (dist < -1.15 || rsi14 <= 28) return "chase";
  if (Math.abs(dist) <= 1.15) return "continuation";
  return "chase";
}

function h1BiasAt(h1, t) {
  const upto = h1.filter((b) => b.t <= t);
  if (upto.length < 40) return "flat";
  const closes = upto.slice(-40).map((b) => b.c);
  const e12 = ema(closes, 12);
  const e26 = ema(closes, 26);
  const a = e12[e12.length - 1], b = e26[e26.length - 1];
  if (a > b) return "long";
  if (a < b) return "short";
  return "flat";
}

function dailyBiasAt(daily, t) {
  const upto = daily.filter((b) => b.t <= t);
  if (upto.length < 210) return "flat";
  const closes = upto.map((b) => b.c);
  const e50 = ema(closes, 50);
  const e200 = ema(closes, 200);
  const a = e50[e50.length - 1], b = e200[e200.length - 1];
  if (a > b * 1.001) return "long";
  if (a < b * 0.999) return "short";
  return "flat";
}

/** Alex-style AOI proxy: price near a swing level with ≥3 touches in lookback. */
function nearMultiTouchAoi(bars, price, atr14, side) {
  if (bars.length < 40 || atr14 <= 0) return false;
  const look = bars.slice(-60);
  const highs = look.map((b) => b.h);
  const lows = look.map((b) => b.l);
  const band = atr14 * 0.35;
  const levels = [];
  for (let i = 2; i < look.length - 2; i++) {
    if (look[i].h >= look[i - 1].h && look[i].h >= look[i + 1].h &&
        look[i].h >= look[i - 2].h && look[i].h >= look[i + 2].h) {
      levels.push(look[i].h);
    }
    if (look[i].l <= look[i - 1].l && look[i].l <= look[i + 1].l &&
        look[i].l <= look[i - 2].l && look[i].l <= look[i + 2].l) {
      levels.push(look[i].l);
    }
  }
  for (const lvl of levels) {
    let touches = 0;
    for (const b of look) {
      if (Math.abs(b.h - lvl) <= band || Math.abs(b.l - lvl) <= band || Math.abs(b.c - lvl) <= band) {
        touches++;
      }
    }
    if (touches < 3) continue;
    const dist = Math.abs(price - lvl);
    if (dist > atr14 * 0.55) continue;
    // Longs prefer support AOI (price near/above); shorts resistance
    if (side === "long" && price >= lvl - band) return true;
    if (side === "short" && price <= lvl + band) return true;
  }
  return false;
}

/** TJR-style sweep proxy: recent swing extreme taken, then close back inside. */
function liquiditySweep(bars, side, atr14) {
  if (bars.length < 25 || atr14 <= 0) return false;
  const look = bars.slice(-24, -1);
  const last = bars[bars.length - 1];
  const swingHigh = Math.max(...look.map((b) => b.h));
  const swingLow = Math.min(...look.map((b) => b.l));
  if (side === "short") {
    // Sweep highs then reject (bearish)
    const swept = last.h > swingHigh + atr14 * 0.05;
    const reject = last.c < swingHigh;
    return swept && reject;
  }
  if (side === "long") {
    const swept = last.l < swingLow - atr14 * 0.05;
    const reject = last.c > swingLow;
    return swept && reject;
  }
  return false;
}

/** MentFx ICI proxy: impulse (≥1.2 ATR move) then correction into EMA (pullback). */
function iciPullback(bars, side, atr14) {
  if (bars.length < 20 || atr14 <= 0) return false;
  const look = bars.slice(-18);
  const first = look[0].c;
  const mid = look[Math.floor(look.length / 2)];
  const last = look[look.length - 1];
  if (side === "long") {
    const impulse = mid.c - first >= atr14 * 1.1;
    const correction = last.c < mid.c && last.c > first;
    return impulse && correction;
  }
  if (side === "short") {
    const impulse = first - mid.c >= atr14 * 1.1;
    const correction = last.c > mid.c && last.c < first;
    return impulse && correction;
  }
  return false;
}

/** Engulfing confirm (Alex entry candle proxy). */
function engulfing(bars, side) {
  if (bars.length < 2) return false;
  const a = bars[bars.length - 2];
  const b = bars[bars.length - 1];
  if (side === "long") {
    return b.c > b.o && b.c >= a.o && b.o <= a.c && b.c > a.h * 0.999;
  }
  if (side === "short") {
    return b.c < b.o && b.c <= a.o && b.o >= a.c && b.c < a.l * 1.001;
  }
  return false;
}

function simulate(m5, h1, daily, opts = {}) {
  const {
    styles = ["pullback"],
    sessions = ["london", "overlap"],
    biasMode = "h1",
    stopAtr = 1.35,
    tpR = 1.8,
    minBarsBetween = 4,
    maxPerDay = 3,
    requireAoi = false,
    requireSweep = false,
    requireIci = false,
    requireEngulf = false,
    requireDailyAgree = false,
    beAt1R = false,
  } = opts;

  const trades = [];
  let i = 80;
  let cooldownUntil = 0;
  const dayCount = new Map();

  while (i < m5.length - 2) {
    const bar = m5[i];
    if (bar.t < cooldownUntil) { i++; continue; }

    const sess = sessionOf(bar.t);
    if (!sessions.includes(sess)) { i++; continue; }

    const dayKey = new Date(bar.t).toISOString().slice(0, 10);
    if ((dayCount.get(dayKey) || 0) >= maxPerDay) { i++; continue; }

    const window = m5.slice(Math.max(0, i - 79), i + 1);
    const closes = window.map((b) => b.c);
    const sig = sideFrom(closes);
    if (sig.side === "flat") { i++; continue; }

    const prevSig = sideFrom(m5.slice(Math.max(0, i - 20), i + 1).map((b) => b.c));
    if (prevSig.side !== sig.side) { i++; continue; }

    const a = atr(window, 14);
    if (a <= 0) { i++; continue; }
    const style = entryStyle(sig.side, bar.c, sig.ema12, a, sig.rsi);
    if (!styles.includes(style)) { i++; continue; }

    let bias = "flat";
    if (biasMode === "h1") bias = h1BiasAt(h1, bar.t);
    else if (biasMode === "daily") bias = dailyBiasAt(daily, bar.t);
    if (biasMode !== "none" && bias !== "flat" && bias !== sig.side) { i++; continue; }

    if (requireDailyAgree) {
      const d = dailyBiasAt(daily, bar.t);
      if (d !== "flat" && d !== sig.side) { i++; continue; }
    }

    if (sig.side === "long" && sig.rsi >= 72) { i++; continue; }
    if (sig.side === "short" && sig.rsi <= 28) { i++; continue; }

    if (requireAoi && !nearMultiTouchAoi(window, bar.c, a, sig.side)) { i++; continue; }
    if (requireSweep && !liquiditySweep(window, sig.side, a)) { i++; continue; }
    if (requireIci && !iciPullback(window, sig.side, a)) { i++; continue; }
    if (requireEngulf && !engulfing(window, sig.side)) { i++; continue; }

    const stopDist = a * stopAtr;
    const tpDist = stopDist * tpR;
    const entry = bar.c;
    const stop0 = sig.side === "long" ? entry - stopDist : entry + stopDist;
    const tp = sig.side === "long" ? entry + tpDist : entry - tpDist;
    let stop = stop0;

    let exit = null, reason = null, exitBar = null;
    for (let j = i + 1; j < Math.min(m5.length, i + 72); j++) {
      const b = m5[j];
      if (beAt1R) {
        const fav =
          sig.side === "long" ? (b.h - entry) / stopDist : (entry - b.l) / stopDist;
        if (fav >= 1.0) stop = entry; // MentFx-style BE@1R — historically weak for us
      }
      if (sig.side === "long") {
        if (b.l <= stop) { exit = stop; reason = stop === entry ? "be" : "sl"; exitBar = b; break; }
        if (b.h >= tp) { exit = tp; reason = "tp"; exitBar = b; break; }
      } else {
        if (b.h >= stop) { exit = stop; reason = stop === entry ? "be" : "sl"; exitBar = b; break; }
        if (b.l <= tp) { exit = tp; reason = "tp"; exitBar = b; break; }
      }
    }
    if (!exit) {
      const last = m5[Math.min(m5.length - 1, i + 72)];
      exit = last.c; reason = "time"; exitBar = last;
    }

    const risk = Math.abs(entry - stop0) || stopDist;
    const pnlR =
      (sig.side === "long" ? (exit - entry) / risk : (entry - exit) / risk) - COST_R;
    trades.push({
      entryTime: bar.time,
      side: sig.side,
      style,
      sess,
      bias,
      pnlR: +pnlR.toFixed(3),
      reason,
    });
    dayCount.set(dayKey, (dayCount.get(dayKey) || 0) + 1);

    cooldownUntil = exitBar.t + minBarsBetween * 5 * 60 * 1000;
    const exitIdx = m5.findIndex((b) => b.t === exitBar.t);
    i = exitIdx > i ? exitIdx + 1 : i + minBarsBetween;
  }
  return trades;
}

function summarize(name, trades, source) {
  if (!trades.length) {
    return { name, source, n: 0, expectancyR: 0, winRate: 0, totalR: 0, grade: "KILL" };
  }
  const wins = trades.filter((t) => t.pnlR > 0);
  const sum = trades.reduce((a, t) => a + t.pnlR, 0);
  const e = sum / trades.length;
  const wr = (wins.length / trades.length) * 100;
  let grade = "KILL";
  if (trades.length >= 25 && e >= 0.25) grade = "KEEP_CANDIDATE";
  else if (trades.length >= 18 && e >= 0.15) grade = "HOLD";
  else if (trades.length >= 12 && e >= 0.08) grade = "WEAK";
  else if (trades.length >= 8 && e >= 0.05) grade = "THIN";
  return {
    name,
    source,
    n: trades.length,
    W: wins.length,
    L: trades.length - wins.length,
    winRate: +wr.toFixed(1),
    expectancyR: +e.toFixed(3),
    totalR: +sum.toFixed(2),
    tpHits: trades.filter((t) => t.reason === "tp").length,
    longs: trades.filter((t) => t.side === "long").length,
    shorts: trades.filter((t) => t.side === "short").length,
    grade,
  };
}

const m5 = await fetchChart("1mo", "5m");
const h1 = await fetchChart("3mo", "1h");
const daily = await fetchChart("2y", "1d");

const variants = [
  ["BASELINE_swing_h1_pbOnly_lonOL_1.8R", "live", {
    styles: ["pullback"], sessions: ["london", "overlap"], biasMode: "h1", tpR: 1.8, stopAtr: 1.35, maxPerDay: 3,
  }],
  ["ALEX_aoi_pb_h1_2.0R_max2", "alex_gonzalez", {
    styles: ["pullback"], sessions: ["london", "overlap"], biasMode: "h1", tpR: 2.0, stopAtr: 1.4, maxPerDay: 2,
    requireAoi: true, requireDailyAgree: false,
  }],
  ["ALEX_aoi_engulf_h1_2.0R", "alex_gonzalez", {
    styles: ["pullback"], sessions: ["london", "overlap"], biasMode: "h1", tpR: 2.0, stopAtr: 1.4, maxPerDay: 2,
    requireAoi: true, requireEngulf: true,
  }],
  ["ALEX_aoi_dailyAgree_2.0R", "alex_gonzalez", {
    styles: ["pullback"], sessions: ["london", "overlap"], biasMode: "h1", tpR: 2.0, stopAtr: 1.4, maxPerDay: 2,
    requireAoi: true, requireDailyAgree: true,
  }],
  ["TJR_sweep_pb_h1_1.8R", "tjr", {
    styles: ["pullback"], sessions: ["london", "overlap"], biasMode: "h1", tpR: 1.8, stopAtr: 1.35, maxPerDay: 2,
    requireSweep: true,
  }],
  ["TJR_sweep_pb_lonOLNY_1.8R", "tjr", {
    styles: ["pullback"], sessions: ["london", "overlap", "ny"], biasMode: "h1", tpR: 1.8, stopAtr: 1.35, maxPerDay: 2,
    requireSweep: true,
  }],
  ["TJR_sweep_engulf_2.0R", "tjr", {
    styles: ["pullback"], sessions: ["london", "overlap"], biasMode: "h1", tpR: 2.0, stopAtr: 1.4, maxPerDay: 1,
    requireSweep: true, requireEngulf: true,
  }],
  ["MENTFX_ici_pb_h1_2.0R", "mentfx", {
    styles: ["pullback"], sessions: ["london", "overlap"], biasMode: "h1", tpR: 2.0, stopAtr: 1.35, maxPerDay: 2,
    requireIci: true,
  }],
  ["MENTFX_ici_pb_BE1R_KILLTEST", "mentfx", {
    styles: ["pullback"], sessions: ["london", "overlap"], biasMode: "h1", tpR: 2.0, stopAtr: 1.35, maxPerDay: 2,
    requireIci: true, beAt1R: true,
  }],
  ["SMC_sweep_aoi_pb_2.0R", "gold_smc", {
    styles: ["pullback"], sessions: ["london", "overlap"], biasMode: "h1", tpR: 2.0, stopAtr: 1.4, maxPerDay: 2,
    requireSweep: true, requireAoi: true,
  }],
  ["STRICT_pb_h1_max1_2.0R", "process", {
    styles: ["pullback"], sessions: ["london", "overlap"], biasMode: "h1", tpR: 2.0, stopAtr: 1.35, maxPerDay: 1,
  }],
  ["STRICT_pb_h1_londonOnly_2.0R", "process", {
    styles: ["pullback"], sessions: ["london"], biasMode: "h1", tpR: 2.0, stopAtr: 1.35, maxPerDay: 2,
  }],
];

const results = [];
for (const [name, source, opts] of variants) {
  results.push(summarize(name, simulate(m5, h1, daily, opts), source));
}
results.sort((a, b) => b.expectancyR - a.expectancyR || b.n - a.n);

const bySource = {};
for (const r of results) {
  if (!bySource[r.source]) bySource[r.source] = [];
  bySource[r.source].push(r);
}

const promoteable = results.filter((r) =>
  r.grade === "KEEP_CANDIDATE" || r.grade === "HOLD" || (r.grade === "WEAK" && r.expectancyR > 0.09)
);
const baseline = results.find((r) => r.name.startsWith("BASELINE")) || results[0];
const bestVsBase = results.find((r) =>
  r.name !== baseline.name && r.n >= 12 && r.expectancyR > baseline.expectancyR
) || null;

const out = {
  asOf: new Date().toISOString(),
  thesis:
    "Study Alex Gonzalez (HTF AOI set-forget), TJR (sweep+BOS), MentFx (ICI), gold-SMC (sweep+POI). " +
    "Promote only if beats baseline after cost. Influencer WR claims are not evidence.",
  coverage: { m5: m5.length, from: m5[0]?.time, to: m5[m5.length - 1]?.time, costR: COST_R },
  livePaperSample: {
    note: "Thu 10 Dec official tickets under live gate",
    tickets: [
      { side: "SELL", resultR: -1.0, exit: "SL" },
      { side: "SELL", resultR: 2.0, exit: "TP" },
    ],
    netR: 1.0,
  },
  baseline,
  bestVsBase,
  promoteable,
  leaderboard: results,
  bySource,
  verdictNotes: [],
};

for (const r of results) {
  if (r.name.includes("BE1R") && r.expectancyR <= baseline.expectancyR) {
    out.verdictNotes.push(`${r.name}: BE@1R did not beat baseline — keep set-and-forget exits.`);
  }
  if (r.source === "tjr" && r.grade === "KILL") {
    out.verdictNotes.push(`${r.name}: mechanical sweep filter KILL/thin on this window.`);
  }
  if (r.source === "alex_gonzalez" && r.expectancyR > baseline.expectancyR && r.n >= 10) {
    out.verdictNotes.push(`${r.name}: AOI filter beat baseline offline — candidate for soft confluence bump.`);
  }
}

console.log(JSON.stringify(out, null, 2));
