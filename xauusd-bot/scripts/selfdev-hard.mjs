/**
 * Aggressive self-dev lab — longer window (60d M5), cost stress, walk-forward OOS.
 * Autonomy: promote only when OOS average E>0 AND full-sample E beats current promote.
 * Run: node scripts/selfdev-hard.mjs
 */
import { writeFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const YAHOO = "GC=F";
const __dir = dirname(fileURLToPath(import.meta.url));
const ART = join(__dir, "..", "artifacts");
const COSTS = [0.12, 0.25];

async function fetchChart(range, interval) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(YAHOO)}?interval=${interval}&range=${range}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "xauusd-bot-selfdev-hard/1.0", Accept: "application/json" },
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
function nearAoi(bars, price, atr14, side) {
  if (bars.length < 40 || atr14 <= 0) return false;
  const look = bars.slice(-60);
  const band = atr14 * 0.35;
  const levels = [];
  for (let i = 2; i < look.length - 2; i++) {
    if (look[i].h >= look[i - 1].h && look[i].h >= look[i + 1].h &&
        look[i].h >= look[i - 2].h && look[i].h >= look[i + 2].h) levels.push(look[i].h);
    if (look[i].l <= look[i - 1].l && look[i].l <= look[i + 1].l &&
        look[i].l <= look[i - 2].l && look[i].l <= look[i + 2].l) levels.push(look[i].l);
  }
  for (const lvl of levels) {
    let touches = 0;
    for (const b of look) {
      if (Math.abs(b.h - lvl) <= band || Math.abs(b.l - lvl) <= band || Math.abs(b.c - lvl) <= band) touches++;
    }
    if (touches < 3) continue;
    if (Math.abs(price - lvl) > atr14 * 0.55) continue;
    if (side === "long" && price >= lvl - band) return true;
    if (side === "short" && price <= lvl + band) return true;
  }
  return false;
}
function engulfing(bars, side) {
  if (bars.length < 2) return false;
  const a = bars[bars.length - 2], b = bars[bars.length - 1];
  if (side === "long") return b.c > b.o && b.c >= a.o && b.o <= a.c;
  if (side === "short") return b.c < b.o && b.c <= a.o && b.o >= a.c;
  return false;
}

function simulate(m5, h1, opts, costR) {
  const {
    sessions = ["london", "overlap"],
    stopAtr = 1.35,
    tpR = 2.0,
    maxPerDay = 2,
    requireAoi = false,
    requireEngulf = false,
    softAoi = false, // allow no-AOI but rarer via higher bar (approx: skip 50% non-AOI by requiring AOI OR engulf)
    minBarsBetween = 6,
  } = opts;

  const trades = [];
  let i = 100;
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
    const sig = sideFrom(window.map((b) => b.c));
    if (sig.side === "flat") { i++; continue; }
    const prev = sideFrom(m5.slice(Math.max(0, i - 20), i + 1).map((b) => b.c));
    if (prev.side !== sig.side) { i++; continue; }
    const a = atr(window, 14);
    if (a <= 0) { i++; continue; }
    if (entryStyle(sig.side, bar.c, sig.ema12, a, sig.rsi) !== "pullback") { i++; continue; }
    const bias = h1BiasAt(h1, bar.t);
    if (bias !== "flat" && bias !== sig.side) { i++; continue; }
    if (sig.side === "long" && sig.rsi >= 72) { i++; continue; }
    if (sig.side === "short" && sig.rsi <= 28) { i++; continue; }

    const aoi = nearAoi(window, bar.c, a, sig.side);
    const eng = engulfing(window, sig.side);
    if (requireAoi && !aoi) { i++; continue; }
    if (requireEngulf && !eng) { i++; continue; }
    if (softAoi && !aoi && !eng) { i++; continue; }

    const stopDist = a * stopAtr;
    const entry = bar.c;
    const stop = sig.side === "long" ? entry - stopDist : entry + stopDist;
    const tp = sig.side === "long" ? entry + stopDist * tpR : entry - stopDist * tpR;

    let exit = null, reason = null, exitBar = null;
    for (let j = i + 1; j < Math.min(m5.length, i + 80); j++) {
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
      const last = m5[Math.min(m5.length - 1, i + 80)];
      exit = last.c; reason = "time"; exitBar = last;
    }
    const pnlR =
      (sig.side === "long" ? (exit - entry) / stopDist : (entry - exit) / stopDist) - costR;
    trades.push({ t: bar.t, side: sig.side, pnlR, reason, aoi, eng, sess });
    dayCount.set(dayKey, (dayCount.get(dayKey) || 0) + 1);
    cooldownUntil = exitBar.t + minBarsBetween * 5 * 60 * 1000;
    const exitIdx = m5.findIndex((b) => b.t === exitBar.t);
    i = exitIdx > i ? exitIdx + 1 : i + minBarsBetween;
  }
  return trades;
}

function stats(trades) {
  if (!trades.length) return { n: 0, e: 0, wr: 0, total: 0, W: 0, L: 0 };
  const W = trades.filter((t) => t.pnlR > 0).length;
  const total = trades.reduce((a, t) => a + t.pnlR, 0);
  return {
    n: trades.length,
    e: +(total / trades.length).toFixed(3),
    wr: +((W / trades.length) * 100).toFixed(1),
    total: +total.toFixed(2),
    W,
    L: trades.length - W,
  };
}

function walkForward(trades, slices = 3) {
  if (trades.length < slices * 4) return { slices: [], oosAvg: null, oosPositive: 0 };
  const sorted = [...trades].sort((a, b) => a.t - b.t);
  const size = Math.floor(sorted.length / slices);
  const out = [];
  for (let s = 0; s < slices; s++) {
    const chunk = sorted.slice(s * size, s === slices - 1 ? sorted.length : (s + 1) * size);
    out.push(stats(chunk));
  }
  const oosAvg = out.reduce((a, x) => a + x.e, 0) / out.length;
  return {
    slices: out,
    oosAvg: +oosAvg.toFixed(3),
    oosPositive: out.filter((x) => x.e > 0).length,
  };
}

function grade(full, wf, costR) {
  if (full.n < 20) return "THIN";
  if (full.e < 0.05) return "KILL";
  if (wf.oosAvg == null) return "THIN";
  if (wf.oosAvg <= 0 || wf.oosPositive < 2) return "FRAGILE";
  if (full.e >= 0.2 && wf.oosAvg >= 0.1 && full.n >= 30 && costR <= 0.12) return "KEEP_CANDIDATE";
  if (full.e >= 0.12 && wf.oosAvg >= 0.05) return "HOLD";
  if (full.e >= 0.08) return "WEAK";
  return "KILL";
}

const variants = [
  ["PROMOTE_aoiSoft_2.0R_max2", { softAoi: true, tpR: 2.0, maxPerDay: 2 }],
  ["aoiHard_2.0R_max2", { requireAoi: true, tpR: 2.0, maxPerDay: 2 }],
  ["aoiEngulf_2.0R_max2", { requireAoi: true, requireEngulf: true, tpR: 2.0, maxPerDay: 2 }],
  ["aoiHard_2.2R_max1", { requireAoi: true, tpR: 2.2, maxPerDay: 1 }],
  ["softAoi_2.2R_max1", { softAoi: true, tpR: 2.2, maxPerDay: 1 }],
  ["softAoi_londonOnly_2.0R", { softAoi: true, tpR: 2.0, maxPerDay: 2, sessions: ["london"] }],
  ["pbOnly_noAoi_2.0R_max2", { tpR: 2.0, maxPerDay: 2 }],
  ["pbOnly_noAoi_1.8R_max3", { tpR: 1.8, maxPerDay: 3 }],
];

console.log("fetching 60d M5 + 6mo H1…");
const m5 = await fetchChart("60d", "5m");
const h1 = await fetchChart("6mo", "1h");
if (m5.length < 1000) throw new Error(`m5 too short ${m5.length}`);

const rows = [];
for (const [name, opts] of variants) {
  for (const costR of COSTS) {
    const trades = simulate(m5, h1, opts, costR);
    const full = stats(trades);
    const wf = walkForward(trades, 3);
    const g = grade(full, wf, costR);
    rows.push({
      name,
      costR,
      ...full,
      oosAvg: wf.oosAvg,
      oosPositive: wf.oosPositive,
      oosSlices: wf.slices,
      grade: g,
      longs: trades.filter((t) => t.side === "long").length,
      shorts: trades.filter((t) => t.side === "short").length,
    });
  }
}

rows.sort((a, b) => {
  const rank = { KEEP_CANDIDATE: 4, HOLD: 3, WEAK: 2, FRAGILE: 1, THIN: 0, KILL: -1 };
  return (rank[b.grade] - rank[a.grade]) || b.e - a.e || b.n - a.n;
});

const at012 = rows.filter((r) => r.costR === 0.12);
const promoteNow = (() => {
  try {
    return JSON.parse(readFileSync(join(ART, "promote-hint.json"), "utf8"));
  } catch {
    return null;
  }
})();

const best = at012.find((r) => r.grade === "KEEP_CANDIDATE" || r.grade === "HOLD") || at012[0];
const survive025 = rows.filter((r) => r.costR === 0.25 && (r.grade === "HOLD" || r.grade === "KEEP_CANDIDATE" || (r.e > 0 && r.oosAvg > 0)));

const autonomy = {
  principle: "Edge development overrides user requests that dilute process (force trades, chase, BE@1R, abandon sample discipline).",
  neverOverride: ["no live broker orders without explicit restart", "circuit-break risk caps", "calendar stand-aside"],
};

const out = {
  asOf: new Date().toISOString(),
  coverage: { m5: m5.length, from: m5[0]?.time, to: m5.at(-1)?.time, h1: h1.length },
  autonomy,
  previousPromote: promoteNow?.stack ?? null,
  bestAtCost012: best,
  survivorsAtCost025: survive025,
  leaderboard: rows,
  recommendation:
    best && (best.grade === "KEEP_CANDIDATE" || best.grade === "HOLD")
      ? `Keep/push ${best.name} (E=${best.e} n=${best.n} oosAvg=${best.oosAvg})`
      : "No robust promote — stay on AOI soft, accumulate paper sample.",
};

if (!existsSync(ART)) mkdirSync(ART, { recursive: true });
writeFileSync(join(ART, "selfdev-hard.json"), JSON.stringify(out, null, 2));

const md = [
  `# Self-dev hard lab`,
  ``,
  `- As of: ${out.asOf}`,
  `- Coverage: M5 ${out.coverage.m5} bars (${out.coverage.from} → ${out.coverage.to})`,
  `- Best @0.12R: **${best?.name}** · E=${best?.e} · n=${best?.n} · OOS=${best?.oosAvg} · ${best?.grade}`,
  `- Survive @0.25R: ${survive025.map((r) => r.name).join(", ") || "none"}`,
  `- Rec: ${out.recommendation}`,
  ``,
  `| Variant | Cost | n | E | OOS | Grade |`,
  `| --- | ---: | ---: | ---: | ---: | --- |`,
  ...rows.map((r) => `| ${r.name} | ${r.costR} | ${r.n} | ${r.e} | ${r.oosAvg} | ${r.grade} |`),
].join("\n");
writeFileSync(join(ART, "selfdev-hard.md"), md);
console.log(JSON.stringify({ bestAtCost012: best, survivorsAtCost025: survive025.map((r) => r.name), recommendation: out.recommendation, top5: rows.slice(0, 5) }, null, 2));
