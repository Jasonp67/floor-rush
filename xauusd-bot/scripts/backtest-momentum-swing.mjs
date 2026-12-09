/**
 * Momentum-swing search: both long/short, pullback+continuation, faster TP.
 * Goal: more trades than locked pullback-only Lon/OL while keeping E>0 after cost.
 * Run: node scripts/backtest-momentum-swing.mjs
 */
const YAHOO = "GC=F";
const COST_R = 0.12; // ~$0.30–0.40 round-turn proxy in R units on micro ATR stops

async function fetchChart(range, interval) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(YAHOO)}?interval=${interval}&range=${range}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "xauusd-bot-momentum/1.0", Accept: "application/json" },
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
    if (dist <= 0.2 && dist >= -0.9 && rsi14 <= 64) return "pullback";
    if (dist > 1.15 || rsi14 >= 72) return "chase";
    if (Math.abs(dist) <= 1.15) return "continuation";
    return "chase";
  }
  if (dist >= -0.2 && dist <= 0.9 && rsi14 >= 36) return "pullback";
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

function simulate(m5, h1, daily, opts = {}) {
  const {
    styles = ["pullback", "continuation"],
    sessions = ["london", "overlap"],
    biasMode = "h1", // h1 | daily | none
    stopAtr = 1.35,
    tpR = 1.8,
    minBarsBetween = 4,
    maxPerDay = 4,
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

    // Prior M5 agreement as confirm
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

    if (sig.side === "long" && sig.rsi >= 72) { i++; continue; }
    if (sig.side === "short" && sig.rsi <= 28) { i++; continue; }

    const stopDist = a * stopAtr;
    const tpDist = stopDist * tpR;
    const entry = bar.c;
    const stop = sig.side === "long" ? entry - stopDist : entry + stopDist;
    const tp = sig.side === "long" ? entry + tpDist : entry - tpDist;

    let exit = null, reason = null, exitBar = null;
    for (let j = i + 1; j < Math.min(m5.length, i + 72); j++) {
      const b = m5[j];
      if (sig.side === "long") {
        if (b.l <= stop) { exit = stop; reason = "sl"; exitBar = b; break; }
        if (b.h >= tp) { exit = tp; reason = "tp"; exitBar = b; break; }
      } else {
        if (b.h >= stop) { exit = stop; reason = "sl"; exitBar = b; break; }
        if (b.l <= tp) { exit = tp; reason = "tp"; exitBar = b; break; }
      }
    }
    if (!exit) {
      const last = m5[Math.min(m5.length - 1, i + 72)];
      exit = last.c; reason = "time"; exitBar = last;
    }

    const pnlR =
      (sig.side === "long" ? (exit - entry) / stopDist : (entry - exit) / stopDist) - COST_R;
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

function summarize(name, trades) {
  if (!trades.length) return { name, n: 0, expectancyR: 0, winRate: 0, totalR: 0, grade: "KILL" };
  const wins = trades.filter((t) => t.pnlR > 0);
  const sum = trades.reduce((a, t) => a + t.pnlR, 0);
  const e = sum / trades.length;
  const wr = (wins.length / trades.length) * 100;
  const longs = trades.filter((t) => t.side === "long").length;
  const shorts = trades.filter((t) => t.side === "short").length;
  const tp = trades.filter((t) => t.reason === "tp").length;
  let grade = "KILL";
  if (trades.length >= 25 && e >= 0.25) grade = "KEEP_CANDIDATE";
  else if (trades.length >= 18 && e >= 0.15) grade = "HOLD";
  else if (trades.length >= 12 && e >= 0.08) grade = "WEAK";
  return {
    name,
    n: trades.length,
    W: wins.length,
    L: trades.length - wins.length,
    winRate: +wr.toFixed(1),
    expectancyR: +e.toFixed(3),
    totalR: +sum.toFixed(2),
    tpHits: tp,
    longs,
    shorts,
    grade,
  };
}

const m5 = await fetchChart("1mo", "5m");
const h1 = await fetchChart("3mo", "1h");
const daily = await fetchChart("2y", "1d");

const variants = [
  ["LOCKED_pb_daily_lonOL_2.8R", {
    styles: ["pullback"], sessions: ["london", "overlap"], biasMode: "daily", tpR: 2.8, stopAtr: 1.4, maxPerDay: 3,
  }],
  ["swing_h1_pbCont_lonOL_1.8R", {
    styles: ["pullback", "continuation"], sessions: ["london", "overlap"], biasMode: "h1", tpR: 1.8, stopAtr: 1.35, maxPerDay: 4,
  }],
  ["swing_h1_pbCont_lonOL_2.0R", {
    styles: ["pullback", "continuation"], sessions: ["london", "overlap"], biasMode: "h1", tpR: 2.0, stopAtr: 1.35, maxPerDay: 4,
  }],
  ["swing_h1_pbCont_lonOLNY_1.8R", {
    styles: ["pullback", "continuation"], sessions: ["london", "overlap", "ny"], biasMode: "h1", tpR: 1.8, stopAtr: 1.35, maxPerDay: 4,
  }],
  ["swing_noneBias_pbCont_lonOL_1.6R", {
    styles: ["pullback", "continuation"], sessions: ["london", "overlap"], biasMode: "none", tpR: 1.6, stopAtr: 1.3, maxPerDay: 5,
  }],
  ["swing_h1_pbOnly_lonOL_1.8R", {
    styles: ["pullback"], sessions: ["london", "overlap"], biasMode: "h1", tpR: 1.8, stopAtr: 1.35, maxPerDay: 4,
  }],
  ["swing_daily_pbCont_lonOL_1.8R", {
    styles: ["pullback", "continuation"], sessions: ["london", "overlap"], biasMode: "daily", tpR: 1.8, stopAtr: 1.35, maxPerDay: 4,
  }],
  ["swing_h1_pbCont_lonOL_1.5R_tight", {
    styles: ["pullback", "continuation"], sessions: ["london", "overlap"], biasMode: "h1", tpR: 1.5, stopAtr: 1.25, maxPerDay: 5,
  }],
];

const results = [];
for (const [name, opts] of variants) {
  results.push(summarize(name, simulate(m5, h1, daily, opts)));
}
results.sort((a, b) => b.expectancyR - a.expectancyR || b.n - a.n);

const best = results.find((r) => r.grade === "KEEP_CANDIDATE" || r.grade === "HOLD") || results[0];
const out = {
  asOf: new Date().toISOString(),
  coverage: { m5: m5.length, from: m5[0]?.time, to: m5[m5.length - 1]?.time, costR: COST_R },
  best,
  leaderboard: results,
};
console.log(JSON.stringify(out, null, 2));
