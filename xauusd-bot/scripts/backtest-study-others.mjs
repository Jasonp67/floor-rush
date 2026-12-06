/**
 * Study external strategy ideas vs our locked edge.
 * Ideas drawn from public gold research (ripbacktest, FXAbsolute-style filters,
 * London-open fades, ATR trails) — most should FAIL; we keep only if they beat locked.
 * Run: node scripts/backtest-study-others.mjs
 */
const YAHOO = "GC=F";

async function fetchChart(range, interval) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(YAHOO)}?interval=${interval}&range=${range}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "xauusd-bot-study/1.0", Accept: "application/json" },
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

function dayKey(ms) {
  return new Date(ms).toISOString().slice(0, 10);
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

/** London-open mean-reversion fade (external idea) — first stretch from London open. */
function londonOpenFades(m5, opts = {}) {
  const bandSd = opts.bandSd ?? 0.75;
  const stopSd = opts.stopSd ?? 1.25;
  const tpFrac = opts.tpFrac ?? 0.75; // fraction of stretch back to open
  const trades = [];
  // group by UTC day
  const byDay = new Map();
  for (const b of m5) {
    const k = dayKey(b.t);
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(b);
  }
  for (const [, bars] of byDay) {
    const lon = bars.filter((b) => sessionOf(b.t) === "london");
    if (lon.length < 20) continue;
    const open = lon[0].o;
    // session vol proxy from first 12 bars
    const seed = lon.slice(0, 12);
    const rets = seed.map((b) => b.h - b.l);
    const sd = Math.sqrt(rets.reduce((a, x) => a + x * x, 0) / rets.length) || 1;
    const band = sd * bandSd;
    let taken = false;
    for (let i = 12; i < lon.length; i++) {
      if (taken) break;
      const b = lon[i];
      const stretchUp = b.h >= open + band;
      const stretchDn = b.l <= open - band;
      if (!stretchUp && !stretchDn) continue;
      const side = stretchUp ? "short" : "long"; // fade
      const entry = stretchUp ? open + band : open - band;
      const stop = stretchUp ? entry + sd * (stopSd - bandSd) : entry - sd * (stopSd - bandSd);
      const stopDist = Math.abs(entry - stop);
      if (stopDist <= 0) continue;
      const tp = stretchUp ? entry - stopDist * tpFrac : entry + stopDist * tpFrac;
      let exit = null, reason = null, exitBar = null;
      for (let j = i + 1; j < Math.min(bars.length, i + 60); j++) {
        const x = bars[j];
        if (side === "long") {
          if (x.l <= stop) { exit = stop; reason = "sl"; exitBar = x; break; }
          if (x.h >= tp) { exit = tp; reason = "tp"; exitBar = x; break; }
        } else {
          if (x.h >= stop) { exit = stop; reason = "sl"; exitBar = x; break; }
          if (x.l <= tp) { exit = tp; reason = "tp"; exitBar = x; break; }
        }
      }
      if (!exit) {
        exitBar = bars[Math.min(bars.length - 1, i + 60)];
        exit = exitBar.c; reason = "time";
      }
      const pnlR = side === "long" ? (exit - entry) / stopDist : (entry - exit) / stopDist;
      trades.push({ pnlR, reason, side, sess: "london", style: "london_open_fade" });
      taken = true;
    }
  }
  return trades;
}

function simulateLockedFamily(m5, daily, opts = {}) {
  const {
    stopAtr = 1.4,
    tpR = 2.5,
    minBarsBetween = 6,
    londonOnly = false,
    maxPerDay = null,
    softTrailAtR = null, // move stop to +0.5R lock after this favor (not full BE)
    costUsdPerOz = 0, // round-trip cost haircut
    requireHtf = true,
  } = opts;

  const trades = [];
  let i = 80;
  let cooldownUntil = 0;
  const dayCount = new Map();

  while (i < m5.length - 2) {
    const bar = m5[i];
    if (bar.t < cooldownUntil) { i++; continue; }
    const sess = sessionOf(bar.t);
    if (sess === "quiet" || sess === "asia" || sess === "ny") { i++; continue; }
    if (londonOnly && sess !== "london") { i++; continue; }

    const dk = dayKey(bar.t);
    if (maxPerDay != null && (dayCount.get(dk) || 0) >= maxPerDay) { i++; continue; }

    const window = m5.slice(Math.max(0, i - 79), i + 1);
    const closes = window.map((b) => b.c);
    const sig = sideFrom(closes);
    if (sig.side === "flat") { i++; continue; }
    const prev = m5.slice(Math.max(0, i - 20), i + 1);
    if (sideFrom(prev.map((b) => b.c)).side !== sig.side) { i++; continue; }

    const a = atr(window, 14);
    if (a <= 0) { i++; continue; }
    if (entryStyle(sig.side, bar.c, sig.ema12, a, sig.rsi) !== "pullback") { i++; continue; }

    const htf = dailyBiasAt(daily, bar.t);
    if (requireHtf && htf !== "flat" && htf !== sig.side) { i++; continue; }
    if (sig.side === "long" && sig.rsi >= 70) { i++; continue; }
    if (sig.side === "short" && sig.rsi <= 30) { i++; continue; }

    const stopDist = a * stopAtr;
    const entry = bar.c;
    let stop = sig.side === "long" ? entry - stopDist : entry + stopDist;
    const tp = sig.side === "long" ? entry + stopDist * tpR : entry - stopDist * tpR;
    const lockLevel =
      softTrailAtR == null
        ? null
        : sig.side === "long"
          ? entry + stopDist * 0.5
          : entry - stopDist * 0.5;

    let exit = null, reason = null, exitBar = null, trailed = false;
    for (let j = i + 1; j < Math.min(m5.length, i + 96); j++) {
      const b = m5[j];
      if (softTrailAtR != null && !trailed) {
        const fav = sig.side === "long" ? (b.h - entry) / stopDist : (entry - b.l) / stopDist;
        if (fav >= softTrailAtR) {
          stop = lockLevel;
          trailed = true;
        }
      }
      if (sig.side === "long") {
        if (b.l <= stop) { exit = stop; reason = trailed && stop === lockLevel ? "trail" : "sl"; exitBar = b; break; }
        if (b.h >= tp) { exit = tp; reason = "tp"; exitBar = b; break; }
      } else {
        if (b.h >= stop) { exit = stop; reason = trailed && stop === lockLevel ? "trail" : "sl"; exitBar = b; break; }
        if (b.l <= tp) { exit = tp; reason = "tp"; exitBar = b; break; }
      }
    }
    if (!exit) {
      const last = m5[Math.min(m5.length - 1, i + 96)];
      exit = last.c; reason = "time"; exitBar = last;
    }

    let pnlR = sig.side === "long" ? (exit - entry) / stopDist : (entry - exit) / stopDist;
    if (costUsdPerOz > 0 && stopDist > 0) {
      pnlR -= costUsdPerOz / stopDist; // dollar cost / stop distance ≈ R haircut per oz
    }

    trades.push({ pnlR, reason, side: sig.side, sess, style: "pullback" });
    dayCount.set(dk, (dayCount.get(dk) || 0) + 1);
    cooldownUntil = exitBar.t + minBarsBetween * 5 * 60 * 1000;
    const exitIdx = m5.findIndex((b) => b.t === exitBar.t);
    i = exitIdx > i ? exitIdx + 1 : i + minBarsBetween;
  }
  return trades;
}

function summarize(name, trades, note = "") {
  if (!trades.length) return { name, n: 0, expectancyR: -99, note };
  const wins = trades.filter((t) => t.pnlR > 0);
  const sum = trades.reduce((a, t) => a + t.pnlR, 0);
  return {
    name,
    n: trades.length,
    winRate: +(wins.length / trades.length * 100).toFixed(1),
    expectancyR: +(sum / trades.length).toFixed(3),
    totalR: +sum.toFixed(2),
    tp: trades.filter((t) => t.reason === "tp").length,
    sl: trades.filter((t) => t.reason === "sl").length,
    trail: trades.filter((t) => t.reason === "trail").length,
    time: trades.filter((t) => t.reason === "time").length,
    note,
  };
}

const m5 = await fetchChart("1mo", "5m");
const daily = await fetchChart("2y", "1d");

const variants = [
  ["LOCKED_pb_2.5R", { stopAtr: 1.4, tpR: 2.5 }, "Our locked edge"],
  ["locked+1_per_day", { stopAtr: 1.4, tpR: 2.5, maxPerDay: 1 }, "External: max 1/day discipline"],
  ["locked+cost_0.30", { stopAtr: 1.4, tpR: 2.5, costUsdPerOz: 0.3 }, "Haircut $0.30/oz RT costs"],
  ["locked+cost_0.75", { stopAtr: 1.4, tpR: 2.5, costUsdPerOz: 0.75 }, "Haircut $0.75/oz RT (stress)"],
  ["soft_trail_1.5R_lock0.5", { stopAtr: 1.4, tpR: 2.5, softTrailAtR: 1.5 }, "Trail to +0.5R after 1.5R fav (not BE@1)"],
  ["london_only_2.5R", { stopAtr: 1.4, tpR: 2.5, londonOnly: true }, "London-only (fewer trades)"],
  ["london_only+1pd+cost0.30", { stopAtr: 1.4, tpR: 2.5, londonOnly: true, maxPerDay: 1, costUsdPerOz: 0.3 }, "Conservative combo"],
];

const results = [];
for (const [name, opts, note] of variants) {
  results.push(summarize(name, simulateLockedFamily(m5, daily, opts), note));
}
results.push(summarize("EXT_london_open_fade", londonOpenFades(m5), "External: fade London-open stretch"));
results.push(summarize("EXT_london_open_fade_wide", londonOpenFades(m5, { bandSd: 1.0, stopSd: 1.5, tpFrac: 1.0 }), "Wider fade bands"));

results.sort((a, b) => (b.expectancyR || -99) - (a.expectancyR || -99));
const locked = results.find((r) => r.name === "LOCKED_pb_2.5R");

console.log(JSON.stringify({
  coverage: { m5: m5.length, from: m5[0]?.time, to: m5[m5.length - 1]?.time },
  locked,
  results,
  verdictHints: {
    keepIf: "Expectancy >= locked AND n decent after costs",
    killIf: "Expectancy collapses with costs OR weekday/fade curve-fits",
  },
}, null, 2));
