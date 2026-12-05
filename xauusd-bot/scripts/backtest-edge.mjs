/**
 * Offline backtest of the XAUUSD edge stack on Yahoo GC=F M5 bars.
 * Run: node scripts/backtest-edge.mjs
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

function simulate(m5, m1Map, daily, opts = {}) {
  const {
    requirePullback = true,
    allowContinuationInLondon = true,
    skipAsia = true,
    skipQuiet = true,
    skipNy = false,
    requireHtf = true,
    stopAtr = 1.4,
    tpR = 2.2,
    minBarsBetween = 6,
  } = opts;

  const trades = [];
  let i = 80;
  let cooldownUntil = 0;

  while (i < m5.length - 2) {
    const bar = m5[i];
    if (bar.t < cooldownUntil) { i++; continue; }

    const sess = sessionOf(bar.t);
    if (skipQuiet && sess === "quiet") { i++; continue; }
    if (skipAsia && sess === "asia") { i++; continue; }
    if (skipNy && sess === "ny") { i++; continue; }

    const window = m5.slice(Math.max(0, i - 79), i + 1);
    const closes = window.map((b) => b.c);
    const sig = sideFrom(closes);
    if (sig.side === "flat") { i++; continue; }

    // M1 confirm proxy: last ~5 one-minute bars near this M5 close (or same M5 EMA side persistence)
    const m1Bars = (m1Map.get(Math.floor(bar.t / 60000)) || []).slice(-5);
    let m1Side = sig.side; // fallback: require next M5 same side as confirm proxy
    if (m1Bars.length >= 5) {
      const m1sig = sideFrom(m1Bars.map((b) => b.c));
      m1Side = m1sig.side;
    } else {
      // use prior M5 bar agreement as weak confirm
      const prev = m5.slice(Math.max(0, i - 20), i + 1);
      const prevSig = sideFrom(prev.map((b) => b.c));
      m1Side = prevSig.side;
    }
    if (m1Side !== sig.side) { i++; continue; }

    const a = atr(window, 14);
    if (a <= 0) { i++; continue; }
    const style = entryStyle(sig.side, bar.c, sig.ema12, a, sig.rsi);
    if (style === "chase" || style === "none") { i++; continue; }
    if (requirePullback && style !== "pullback") {
      if (!(allowContinuationInLondon && style === "continuation" && (sess === "london" || sess === "overlap"))) {
        i++; continue;
      }
    }

    const htf = dailyBiasAt(daily, bar.t);
    if (requireHtf && htf !== "flat" && htf !== sig.side) { i++; continue; }
    if (sig.side === "long" && sig.rsi >= 70) { i++; continue; }
    if (sig.side === "short" && sig.rsi <= 30) { i++; continue; }

    const stopDist = a * stopAtr;
    const tpDist = stopDist * tpR;
    const entry = bar.c;
    const stop = sig.side === "long" ? entry - stopDist : entry + stopDist;
    const tp = sig.side === "long" ? entry + tpDist : entry - tpDist;

    // walk forward to exit
    let exit = null, reason = null, exitBar = null;
    for (let j = i + 1; j < Math.min(m5.length, i + 96); j++) {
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
      const last = m5[Math.min(m5.length - 1, i + 96)];
      exit = last.c; reason = "time"; exitBar = last;
    }

    const pnlR = sig.side === "long" ? (exit - entry) / stopDist : (entry - exit) / stopDist;
    trades.push({
      entryTime: bar.time,
      exitTime: exitBar.time,
      side: sig.side,
      style,
      sess,
      htf,
      entry: +entry.toFixed(2),
      stop: +stop.toFixed(2),
      tp: +tp.toFixed(2),
      exit: +exit.toFixed(2),
      pnlR: +pnlR.toFixed(3),
      reason,
    });

    cooldownUntil = exitBar.t + minBarsBetween * 5 * 60 * 1000;
    // jump i to exit bar index
    const exitIdx = m5.findIndex((b) => b.t === exitBar.t);
    i = exitIdx > i ? exitIdx + 1 : i + minBarsBetween;
  }

  return trades;
}

function summarize(name, trades) {
  if (!trades.length) return { name, n: 0 };
  const wins = trades.filter((t) => t.pnlR > 0);
  const losses = trades.filter((t) => t.pnlR <= 0);
  const sum = trades.reduce((a, t) => a + t.pnlR, 0);
  const bySess = {};
  const byStyle = {};
  for (const t of trades) {
    bySess[t.sess] = bySess[t.sess] || { n: 0, r: 0 };
    bySess[t.sess].n++; bySess[t.sess].r += t.pnlR;
    byStyle[t.style] = byStyle[t.style] || { n: 0, r: 0 };
    byStyle[t.style].n++; byStyle[t.style].r += t.pnlR;
  }
  return {
    name,
    n: trades.length,
    winRate: +(wins.length / trades.length * 100).toFixed(1),
    expectancyR: +(sum / trades.length).toFixed(3),
    totalR: +sum.toFixed(2),
    avgWin: wins.length ? +(wins.reduce((a, t) => a + t.pnlR, 0) / wins.length).toFixed(3) : 0,
    avgLoss: losses.length ? +(losses.reduce((a, t) => a + t.pnlR, 0) / losses.length).toFixed(3) : 0,
    tp: trades.filter((t) => t.reason === "tp").length,
    sl: trades.filter((t) => t.reason === "sl").length,
    time: trades.filter((t) => t.reason === "time").length,
    bySess,
    byStyle,
  };
}

const m5 = await fetchChart("1mo", "5m");
const m1raw = await fetchChart("5d", "1m");
const daily = await fetchChart("2y", "1d");

// index m1 by minute for optional confirm (limited history)
const m1Map = new Map();
for (const b of m1raw) {
  const k = Math.floor(b.t / 60000);
  if (!m1Map.has(k)) m1Map.set(k, []);
  m1Map.get(k).push(b);
}

console.log(JSON.stringify({
  coverage: { m5: m5.length, from: m5[0]?.time, to: m5[m5.length - 1]?.time, daily: daily.length, m1: m1raw.length },
}, null, 2));

const variants = [
  ["baseline_pullback_htf_skipAsia", { requirePullback: true, skipAsia: true, skipNy: false, requireHtf: true, allowContinuationInLondon: false }],
  ["pullback_plus_londonCont", { requirePullback: true, skipAsia: true, skipNy: false, requireHtf: true, allowContinuationInLondon: true }],
  ["pullback_htf_skipAsiaNy", { requirePullback: true, skipAsia: true, skipNy: true, requireHtf: true, allowContinuationInLondon: false }],
  ["pullback_noHtf_skipAsia", { requirePullback: true, skipAsia: true, skipNy: false, requireHtf: false, allowContinuationInLondon: false }],
  ["anyStyle_htf_skipAsia", { requirePullback: false, skipAsia: true, skipNy: false, requireHtf: true, allowContinuationInLondon: true }],
  ["strict_londonOnly_pullback", { requirePullback: true, skipAsia: true, skipNy: true, requireHtf: true, allowContinuationInLondon: false, /* london+overlap only via skip */ }],
];

// For london-only: also skip overlap? Keep overlap. skipNy+skipAsia leaves london+overlap+quiet; quiet already skipped.

const results = [];
for (const [name, opts] of variants) {
  const trades = simulate(m5, m1Map, daily, opts);
  results.push({ ...summarize(name, trades), sample: trades.slice(0, 3) });
}

results.sort((a, b) => (b.expectancyR || -99) - (a.expectancyR || -99));
console.log(JSON.stringify({ results }, null, 2));
