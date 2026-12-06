/**
 * Overnight learn+backtest lab — free exploration, then lock what works.
 * Writes artifacts/overnight-wl-report.json (+ .md) for Monday morning delivery.
 * Run: node scripts/overnight-lab.mjs
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const YAHOO = "GC=F";
const __dir = dirname(fileURLToPath(import.meta.url));
const ART = join(__dir, "..", "artifacts");

async function fetchChart(range, interval) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(YAHOO)}?interval=${interval}&range=${range}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "xauusd-bot-overnight-lab/1.0", Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`yahoo ${res.status} ${interval} ${range}`);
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

function sideFrom(closes, fast = 12, slow = 26) {
  const eF = ema(closes, fast);
  const eS = ema(closes, slow);
  const f = eF[eF.length - 1], s = eS[eS.length - 1];
  const r = rsi(closes, 14);
  if (f > s && r < 70) return { side: "long", emaFast: f, rsi: r };
  if (f < s && r > 30) return { side: "short", emaFast: f, rsi: r };
  return { side: "flat", emaFast: f, rsi: r };
}

function styleOf(side, price, emaFast, atr14, rsi14) {
  if (side === "flat" || atr14 <= 0) return "none";
  const dist = (price - emaFast) / atr14;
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
  const a = e50.at(-1), b = e200.at(-1);
  if (a > b * 1.001) return "long";
  if (a < b * 0.999) return "short";
  return "flat";
}

function simulate(m5, daily, opts = {}) {
  const {
    stopAtr = 1.4,
    tpR = 2.5,
    minBarsBetween = 6,
    allowSessions = ["london", "overlap"],
    styles = ["pullback"],
    requireHtf = true,
    maxPerDay = null,
    emaFast = 12,
    emaSlow = 26,
    costUsdPerOz = 0,
    beAtR = null,
    softTrailAtR = null,
    softLockR = 0.5,
  } = opts;

  const trades = [];
  let i = 80;
  let cooldownUntil = 0;
  const dayCount = new Map();

  while (i < m5.length - 2) {
    const bar = m5[i];
    if (bar.t < cooldownUntil) { i++; continue; }
    const sess = sessionOf(bar.t);
    if (!allowSessions.includes(sess)) { i++; continue; }
    const dk = dayKey(bar.t);
    if (maxPerDay != null && (dayCount.get(dk) || 0) >= maxPerDay) { i++; continue; }

    const window = m5.slice(Math.max(0, i - 79), i + 1);
    const closes = window.map((b) => b.c);
    const sig = sideFrom(closes, emaFast, emaSlow);
    if (sig.side === "flat") { i++; continue; }

    const prev = m5.slice(Math.max(0, i - 20), i + 1);
    if (sideFrom(prev.map((b) => b.c), emaFast, emaSlow).side !== sig.side) { i++; continue; }

    const a = atr(window, 14);
    if (a <= 0) { i++; continue; }
    const style = styleOf(sig.side, bar.c, sig.emaFast, a, sig.rsi);
    if (!styles.includes(style)) { i++; continue; }

    const htf = dailyBiasAt(daily, bar.t);
    if (requireHtf && htf !== "flat" && htf !== sig.side) { i++; continue; }
    if (sig.side === "long" && sig.rsi >= 70) { i++; continue; }
    if (sig.side === "short" && sig.rsi <= 30) { i++; continue; }

    const stopDist = a * stopAtr;
    const entry = bar.c;
    let stop = sig.side === "long" ? entry - stopDist : entry + stopDist;
    const tp = sig.side === "long" ? entry + stopDist * tpR : entry - stopDist * tpR;
    const beLevel = entry;
    const lockLevel =
      softTrailAtR == null
        ? null
        : sig.side === "long"
          ? entry + stopDist * softLockR
          : entry - stopDist * softLockR;

    let exit = null, reason = null, exitBar = null, moved = false;
    for (let j = i + 1; j < Math.min(m5.length, i + 96); j++) {
      const b = m5[j];
      const fav = sig.side === "long" ? (b.h - entry) / stopDist : (entry - b.l) / stopDist;
      if (!moved && beAtR != null && fav >= beAtR) {
        stop = beLevel;
        moved = true;
      }
      if (!moved && softTrailAtR != null && fav >= softTrailAtR) {
        stop = lockLevel;
        moved = true;
      }
      if (sig.side === "long") {
        if (b.l <= stop) {
          exit = stop;
          reason = moved ? (stop === beLevel ? "be" : "trail") : "sl";
          exitBar = b;
          break;
        }
        if (b.h >= tp) { exit = tp; reason = "tp"; exitBar = b; break; }
      } else {
        if (b.h >= stop) {
          exit = stop;
          reason = moved ? (stop === beLevel ? "be" : "trail") : "sl";
          exitBar = b;
          break;
        }
        if (b.l <= tp) { exit = tp; reason = "tp"; exitBar = b; break; }
      }
    }
    if (!exit) {
      const last = m5[Math.min(m5.length - 1, i + 96)];
      exit = last.c; reason = "time"; exitBar = last;
    }

    let pnlR = sig.side === "long" ? (exit - entry) / stopDist : (entry - exit) / stopDist;
    if (costUsdPerOz > 0 && stopDist > 0) pnlR -= costUsdPerOz / stopDist;

    trades.push({
      entryTime: bar.time,
      exitTime: exitBar.time,
      side: sig.side,
      style,
      sess,
      htf,
      pnlR: +pnlR.toFixed(3),
      reason,
      win: pnlR > 0,
    });
    dayCount.set(dk, (dayCount.get(dk) || 0) + 1);
    cooldownUntil = exitBar.t + minBarsBetween * 5 * 60 * 1000;
    const exitIdx = m5.findIndex((b) => b.t === exitBar.t);
    i = exitIdx > i ? exitIdx + 1 : i + minBarsBetween;
  }
  return trades;
}

function summarize(name, trades, meta = {}) {
  const wins = trades.filter((t) => t.win);
  const losses = trades.filter((t) => !t.win);
  const sum = trades.reduce((a, t) => a + t.pnlR, 0);
  return {
    name,
    ...meta,
    n: trades.length,
    winners: wins.length,
    losers: losses.length,
    winRate: trades.length ? +((wins.length / trades.length) * 100).toFixed(1) : 0,
    expectancyR: trades.length ? +(sum / trades.length).toFixed(3) : -99,
    totalR: +sum.toFixed(2),
    avgWinR: wins.length ? +(wins.reduce((a, t) => a + t.pnlR, 0) / wins.length).toFixed(3) : 0,
    avgLossR: losses.length ? +(losses.reduce((a, t) => a + t.pnlR, 0) / losses.length).toFixed(3) : 0,
  };
}

function grade(row, lockedE) {
  if (row.n < 12) return "thin_sample";
  if (row.expectancyR >= lockedE + 0.05 && row.n >= 15) return "KEEP_CANDIDATE";
  if (row.expectancyR >= lockedE - 0.02) return "HOLD";
  if (row.expectancyR > 0) return "WEAK";
  return "KILL";
}

console.log("Fetching charts...");
const [m5_1mo, m5_5d, m15, daily] = await Promise.all([
  fetchChart("1mo", "5m"),
  fetchChart("5d", "5m"),
  fetchChart("1mo", "15m"),
  fetchChart("2y", "1d"),
]);

// Use longest M5 available
const m5 = m5_1mo.length >= m5_5d.length ? m5_1mo : m5_5d;

const experiments = [
  ["LOCKED_pb_htf_lonOL_2.5R", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: true }],
  ["pb_2.5R_cost0.30", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: true, costUsdPerOz: 0.3 }],
  ["pb_2.5R_cost0.75", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: true, costUsdPerOz: 0.75 }],
  ["pb_3.0R", { stopAtr: 1.4, tpR: 3.0, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: true }],
  ["pb_2.0R", { stopAtr: 1.4, tpR: 2.0, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: true }],
  ["pb_london_only", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london"], styles: ["pullback"], requireHtf: true }],
  ["pb_overlap_only", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["overlap"], styles: ["pullback"], requireHtf: true }],
  ["pb_plus_ny", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london", "overlap", "ny"], styles: ["pullback"], requireHtf: true }],
  ["pb_plus_asia", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london", "overlap", "asia"], styles: ["pullback"], requireHtf: true }],
  ["pb_cont_allowed", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london", "overlap"], styles: ["pullback", "continuation"], requireHtf: true }],
  ["any_style", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london", "overlap"], styles: ["pullback", "continuation", "chase"], requireHtf: true }],
  ["no_htf", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: false }],
  ["max1_day", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: true, maxPerDay: 1 }],
  ["max3_day", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: true, maxPerDay: 3 }],
  ["stop_1.2", { stopAtr: 1.2, tpR: 2.5, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: true }],
  ["stop_1.6", { stopAtr: 1.6, tpR: 2.5, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: true }],
  ["ema8_21", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: true, emaFast: 8, emaSlow: 21 }],
  ["ema20_50", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: true, emaFast: 20, emaSlow: 50 }],
  ["be_at_1R", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: true, beAtR: 1.0 }],
  ["soft_trail_1.5", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: true, softTrailAtR: 1.5, softLockR: 0.5 }],
  ["london_max3_cost0.30", { stopAtr: 1.4, tpR: 2.5, allowSessions: ["london"], styles: ["pullback"], requireHtf: true, maxPerDay: 3, costUsdPerOz: 0.3 }],
  ["pb_2.8R_cost0.30", { stopAtr: 1.4, tpR: 2.8, allowSessions: ["london", "overlap"], styles: ["pullback"], requireHtf: true, costUsdPerOz: 0.3 }],
];

const results = [];
for (const [name, opts] of experiments) {
  const trades = simulate(m5, daily, opts);
  results.push({ ...summarize(name, trades), opts });
}

// Also run on M15 as slower study (same logic)
const m15res = summarize(
  "M15_pb_htf_lonOL_2.5R",
  simulate(m15, daily, {
    stopAtr: 1.4,
    tpR: 2.5,
    allowSessions: ["london", "overlap"],
    styles: ["pullback"],
    requireHtf: true,
    minBarsBetween: 2,
  }),
);
results.push({ ...m15res, opts: { tf: "15m" } });

results.sort((a, b) => (b.expectancyR || -99) - (a.expectancyR || -99));
const locked = results.find((r) => r.name.startsWith("LOCKED")) || results[0];
for (const r of results) r.grade = grade(r, locked.expectancyR);

const m5Results = results.filter((r) => !String(r.name).startsWith("M15_"));
const m5Locked = m5Results.find((r) => r.name.startsWith("LOCKED")) || locked;
const m5Champion =
  m5Results.find((r) => r.grade === "KEEP_CANDIDATE") || m5Locked;
const killed = results.filter((r) => r.grade === "KILL").map((r) => r.name);
const kept = results.filter((r) => r.grade === "KEEP_CANDIDATE" || r.name.startsWith("LOCKED"));

// Primary delivery = live M5 locked/champion (what Jason trades). M15 is study-only.
const primary = m5Locked;
const exploreBest = m5Champion;
const primaryTrades = simulate(
  m5,
  daily,
  primary.opts || {
    stopAtr: 1.4,
    tpR: 2.5,
    allowSessions: ["london", "overlap"],
    styles: ["pullback"],
    requireHtf: true,
  },
);

const report = {
  schema: "xauusd-bot.overnight-wl-report.v1",
  asOf: new Date().toISOString(),
  timezoneNote: "Europe/Dublin for Jason delivery",
  coverage: {
    m5: m5.length,
    from: m5[0]?.time,
    to: m5[m5.length - 1]?.time,
    daily: daily.length,
    m15: m15.length,
  },
  headline: {
    label: "Official live stack (M5 locked) — W/L count for Jason",
    strategy: primary.name,
    trades: primary.n,
    winners: primary.winners,
    losers: primary.losers,
    winRate: primary.winRate,
    expectancyR: primary.expectancyR,
    totalR: primary.totalR,
  },
  exploreBestM5: {
    strategy: exploreBest.name,
    trades: exploreBest.n,
    winners: exploreBest.winners,
    losers: exploreBest.losers,
    winRate: exploreBest.winRate,
    expectancyR: exploreBest.expectancyR,
    totalR: exploreBest.totalR,
    grade: exploreBest.grade,
  },
  lockedBaseline: {
    name: m5Locked.name,
    winners: m5Locked.winners,
    losers: m5Locked.losers,
    n: m5Locked.n,
    expectancyR: m5Locked.expectancyR,
    totalR: m5Locked.totalR,
  },
  integrateRecommendation: {
    champion: exploreBest.name,
    grade: exploreBest.grade,
    action:
      exploreBest.name.startsWith("LOCKED")
        ? "Keep locked M5 gate; no rule change required."
        : `M5 explore best=${exploreBest.name}. Integrate only if it beats locked after costs and overnight re-runs. M15 results are study-only (not live gate).`,
    kill: killed.slice(0, 12),
    keepOrHold: kept.map((k) => k.name),
  },
  leaderboard: results.map(({ name, n, winners, losers, winRate, expectancyR, totalR, grade }) => ({
    name, n, winners, losers, winRate, expectancyR, totalR, grade,
  })),
  sampleTrades: primaryTrades.slice(-12),
};

mkdirSync(ART, { recursive: true });
const jsonPath = join(ART, "overnight-wl-report.json");
const mdPath = join(ART, "overnight-wl-report.md");
writeFileSync(jsonPath, JSON.stringify(report, null, 2));

const md = `# Overnight backtest W/L report

As of: ${report.asOf}

## Headline for Jason (official M5 stack)

- Strategy: **${report.headline.strategy}**
- Trades: **${report.headline.trades}**
- Winners: **${report.headline.winners}**
- Losers: **${report.headline.losers}**
- Win rate: ${report.headline.winRate}%
- Expectancy: ${report.headline.expectancyR}R · Total: ${report.headline.totalR}R

## Best M5 explore (may integrate)

- ${report.exploreBestM5.strategy}: ${report.exploreBestM5.winners}W / ${report.exploreBestM5.losers}L (n=${report.exploreBestM5.trades}, E=${report.exploreBestM5.expectancyR}R, ${report.exploreBestM5.grade})

## Integrate

- ${report.integrateRecommendation.action}
- Kill: ${report.integrateRecommendation.kill.join(", ") || "(none)"}

## Coverage

M5 ${report.coverage.m5} bars · ${report.coverage.from} → ${report.coverage.to}

## Leaderboard (top 12)

| Strategy | n | W | L | WR% | E(R) | Grade |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
${report.leaderboard
  .slice(0, 12)
  .map(
    (r) =>
      `| ${r.name} | ${r.n} | ${r.winners} | ${r.losers} | ${r.winRate} | ${r.expectancyR} | ${r.grade} |`,
  )
  .join("\n")}
`;
writeFileSync(mdPath, md);

console.log(JSON.stringify({
  wrote: [jsonPath, mdPath],
  headline: report.headline,
  exploreBestM5: report.exploreBestM5,
  top8: report.leaderboard.slice(0, 8),
  integrate: report.integrateRecommendation.action,
}, null, 2));
