/**
 * Parameter sweep on the locked pullback+HTF+London/overlap edge.
 * Run: node scripts/backtest-sweep.mjs
 */
const YAHOO = "GC=F";

async function fetchChart(range, interval) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(YAHOO)}?interval=${interval}&range=${range}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "xauusd-bot-backtest/1.0", Accept: "application/json" },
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
  const rs = avgG / avgL;
  return 100 - 100 / (1 + rs);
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
  if (f > s && r < 70) return { side: "long", ema12: f, rsi: r };
  if (f < s && r > 30) return { side: "short", ema12: f, rsi: r };
  return { side: "flat", ema12: f, rsi: r };
}

function entryStyle(side, price, ema12, atr14, rsi14) {
  if (side === "flat" || atr14 <= 0) return "none";
  const dist = (price - ema12) / atr14;
  if (side === "long") {
    if (dist <= 0.15 && dist >= -0.85 && rsi14 <= 62) return "pullback";
    if (dist > 1.1 || rsi14 >= 70) return "chase";
    if (Math.abs(dist) <= 1.1) return "continuation";
    return "chase";
  }
  if (dist >= -0.15 && dist <= 0.85 && rsi14 >= 38) return "pullback";
  if (dist < -1.1 || rsi14 <= 30) return "chase";
  if (Math.abs(dist) <= 1.1) return "continuation";
  return "chase";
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

/** Approximate US high-impact windows (UTC) for stand-aside filter. */
function inNewsWindow(ms) {
  const d = new Date(ms);
  const dow = d.getUTCDay(); // 0 Sun
  const h = d.getUTCHours() + d.getUTCMinutes() / 60;
  // Typical CPI/NFP/FOMC: Thu 13:30 Dublin = 13:30 UTC winter; FOMC Wed 19:00 Dublin
  // Soft filter: Wed 18:15–20:30 UTC and Thu 12:45–14:15 UTC (winter Dublin=UTC)
  if (dow === 3 && h >= 18.25 && h <= 20.5) return true;
  if (dow === 4 && h >= 12.75 && h <= 14.25) return true;
  // NFP first Friday 13:30 window
  if (dow === 5 && d.getUTCDate() <= 7 && h >= 12.75 && h <= 14.25) return true;
  return false;
}

function simulate(m5, daily, opts = {}) {
  const {
    stopAtr = 1.4,
    tpR = 2.2,
    minBarsBetween = 6,
    londonOnly = false,
    requireStrictHtf = false, // reject flat HTF
    skipNews = false,
    maxRsiLong = 62,
    minRsiShort = 38,
    tightPullback = false, // |dist| <= 0.45 ATR
    beAtR = null, // move stop to BE after this R (partial manage sim)
  } = opts;

  const trades = [];
  let i = 80;
  let cooldownUntil = 0;

  while (i < m5.length - 2) {
    const bar = m5[i];
    if (bar.t < cooldownUntil) { i++; continue; }

    const sess = sessionOf(bar.t);
    if (sess === "quiet" || sess === "asia" || sess === "ny") { i++; continue; }
    if (londonOnly && sess !== "london") { i++; continue; }
    if (skipNews && inNewsWindow(bar.t)) { i++; continue; }

    const window = m5.slice(Math.max(0, i - 79), i + 1);
    const closes = window.map((b) => b.c);
    const sig = sideFrom(closes);
    if (sig.side === "flat") { i++; continue; }

    const prev = m5.slice(Math.max(0, i - 20), i + 1);
    const prevSig = sideFrom(prev.map((b) => b.c));
    if (prevSig.side !== sig.side) { i++; continue; }

    const a = atr(window, 14);
    if (a <= 0) { i++; continue; }
    const style = entryStyle(sig.side, bar.c, sig.ema12, a, sig.rsi);
    if (style !== "pullback") { i++; continue; }

    if (tightPullback) {
      const dist = Math.abs((bar.c - sig.ema12) / a);
      if (dist > 0.45) { i++; continue; }
    }
    if (sig.side === "long" && sig.rsi > maxRsiLong) { i++; continue; }
    if (sig.side === "short" && sig.rsi < minRsiShort) { i++; continue; }

    const htf = dailyBiasAt(daily, bar.t);
    if (htf !== "flat" && htf !== sig.side) { i++; continue; }
    if (requireStrictHtf && htf === "flat") { i++; continue; }
    if (sig.side === "long" && sig.rsi >= 70) { i++; continue; }
    if (sig.side === "short" && sig.rsi <= 30) { i++; continue; }

    const stopDist = a * stopAtr;
    const tpDist = stopDist * tpR;
    const entry = bar.c;
    let stop = sig.side === "long" ? entry - stopDist : entry + stopDist;
    const tp = sig.side === "long" ? entry + tpDist : entry - tpDist;
    const beLevel = entry;

    let exit = null, reason = null, exitBar = null, beMoved = false;
    for (let j = i + 1; j < Math.min(m5.length, i + 96); j++) {
      const b = m5[j];
      if (beAtR != null && !beMoved) {
        const fav = sig.side === "long" ? (b.h - entry) / stopDist : (entry - b.l) / stopDist;
        if (fav >= beAtR) {
          stop = beLevel;
          beMoved = true;
        }
      }
      if (sig.side === "long") {
        if (b.l <= stop) { exit = stop; reason = beMoved && stop === beLevel ? "be" : "sl"; exitBar = b; break; }
        if (b.h >= tp) { exit = tp; reason = "tp"; exitBar = b; break; }
      } else {
        if (b.h >= stop) { exit = stop; reason = beMoved && stop === beLevel ? "be" : "sl"; exitBar = b; break; }
        if (b.l <= tp) { exit = tp; reason = "tp"; exitBar = b; break; }
      }
    }
    if (!exit) {
      const last = m5[Math.min(m5.length - 1, i + 96)];
      exit = last.c; reason = "time"; exitBar = last;
    }

    const pnlR = sig.side === "long" ? (exit - entry) / stopDist : (entry - exit) / stopDist;
    trades.push({
      entryTime: bar.time,
      side: sig.side,
      sess,
      htf,
      pnlR: +pnlR.toFixed(3),
      reason,
      rsi: +sig.rsi.toFixed(1),
    });

    cooldownUntil = exitBar.t + minBarsBetween * 5 * 60 * 1000;
    const exitIdx = m5.findIndex((b) => b.t === exitBar.t);
    i = exitIdx > i ? exitIdx + 1 : i + minBarsBetween;
  }

  return trades;
}

function summarize(name, trades) {
  if (!trades.length) return { name, n: 0, expectancyR: -99 };
  const wins = trades.filter((t) => t.pnlR > 0);
  const sum = trades.reduce((a, t) => a + t.pnlR, 0);
  const bySess = {};
  for (const t of trades) {
    bySess[t.sess] = bySess[t.sess] || { n: 0, r: 0 };
    bySess[t.sess].n++; bySess[t.sess].r += t.pnlR;
  }
  return {
    name,
    n: trades.length,
    winRate: +(wins.length / trades.length * 100).toFixed(1),
    expectancyR: +(sum / trades.length).toFixed(3),
    totalR: +sum.toFixed(2),
    tp: trades.filter((t) => t.reason === "tp").length,
    sl: trades.filter((t) => t.reason === "sl").length,
    be: trades.filter((t) => t.reason === "be").length,
    time: trades.filter((t) => t.reason === "time").length,
    bySess,
  };
}

const m5 = await fetchChart("1mo", "5m");
const daily = await fetchChart("2y", "1d");

const locked = { stopAtr: 1.4, tpR: 2.2 };

const variants = [
  ["LOCKED_pb_htf_lonOL", { ...locked }],
  ["london_only", { ...locked, londonOnly: true }],
  ["strict_htf_noFlat", { ...locked, requireStrictHtf: true }],
  ["skip_news_windows", { ...locked, skipNews: true }],
  ["tight_pullback_0.45atr", { ...locked, tightPullback: true }],
  ["stop_1.2_tp_2.2", { stopAtr: 1.2, tpR: 2.2 }],
  ["stop_1.6_tp_2.2", { stopAtr: 1.6, tpR: 2.2 }],
  ["stop_1.4_tp_1.8", { stopAtr: 1.4, tpR: 1.8 }],
  ["stop_1.4_tp_2.5", { stopAtr: 1.4, tpR: 2.5 }],
  ["stop_1.4_tp_3.0", { stopAtr: 1.4, tpR: 3.0 }],
  ["be_at_1R", { ...locked, beAtR: 1.0 }],
  ["be_at_1.2R", { ...locked, beAtR: 1.2 }],
  ["strict+skipNews", { ...locked, requireStrictHtf: true, skipNews: true }],
  ["strict+skipNews+tight", { ...locked, requireStrictHtf: true, skipNews: true, tightPullback: true }],
  ["london_only+strict+skipNews", { ...locked, londonOnly: true, requireStrictHtf: true, skipNews: true }],
];

const results = [];
for (const [name, opts] of variants) {
  results.push(summarize(name, simulate(m5, daily, opts)));
}
results.sort((a, b) => (b.expectancyR || -99) - (a.expectancyR || -99));

console.log(JSON.stringify({
  coverage: { m5: m5.length, from: m5[0]?.time, to: m5[m5.length - 1]?.time },
  lockedBaseline: results.find((r) => r.name.startsWith("LOCKED")),
  results,
}, null, 2));
