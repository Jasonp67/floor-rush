/**
 * Offline + live XAUUSD structure study for Monday readiness.
 * Run: node scripts/chart-study.mjs
 */
const YAHOO = "GC=F";

async function fetchChart(range, interval) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(YAHOO)}?interval=${interval}&range=${range}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "xauusd-bot-chart-study/1.0", Accept: "application/json" },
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
  const trs = [];
  for (let i = 1; i < bars.length; i++) {
    const cur = bars[i], prev = bars[i - 1];
    trs.push(Math.max(cur.h - cur.l, Math.abs(cur.h - prev.c), Math.abs(cur.l - prev.c)));
  }
  const slice = trs.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / slice.length;
}

function swings(bars, left = 2, right = 2) {
  const highs = [], lows = [];
  for (let i = left; i < bars.length - right; i++) {
    let isH = true, isL = true;
    for (let j = i - left; j <= i + right; j++) {
      if (j === i) continue;
      if (bars[j].h >= bars[i].h) isH = false;
      if (bars[j].l <= bars[i].l) isL = false;
    }
    if (isH) highs.push(bars[i]);
    if (isL) lows.push(bars[i]);
  }
  return { highs, lows };
}

function sessionOf(ms) {
  const h = new Date(ms).getUTCHours() + new Date(ms).getUTCMinutes() / 60;
  if (h >= 7 && h < 12) return "london";
  if (h >= 12 && h < 16) return "overlap";
  if (h >= 16 && h < 21) return "ny";
  if (h >= 0 && h < 7) return "asia";
  return "quiet";
}

function summarizeTf(name, bars) {
  const closes = bars.map((b) => b.c);
  const e12 = ema(closes, 12);
  const e26 = ema(closes, 26);
  const e50 = ema(closes, Math.min(50, closes.length - 1));
  const last = bars[bars.length - 1];
  const a = atr(bars, 14);
  const r = rsi(closes, 14);
  const { highs, lows } = swings(bars);
  const lastHighs = highs.slice(-3).map((b) => ({ t: b.time, p: +b.h.toFixed(2) }));
  const lastLows = lows.slice(-3).map((b) => ({ t: b.time, p: +b.l.toFixed(2) }));
  const range5 = bars.slice(-5);
  const hh = Math.max(...range5.map((b) => b.h));
  const ll = Math.min(...range5.map((b) => b.l));
  let side = "flat";
  if (e12.at(-1) > e26.at(-1) && r < 70) side = "long";
  if (e12.at(-1) < e26.at(-1) && r > 30) side = "short";
  return {
    name,
    bars: bars.length,
    from: bars[0]?.time,
    to: last?.time,
    mark: +last.c.toFixed(2),
    side,
    rsi: +r.toFixed(1),
    atr: +a.toFixed(2),
    ema12: +e12.at(-1).toFixed(2),
    ema26: +e26.at(-1).toFixed(2),
    ema50: +e50.at(-1).toFixed(2),
    distEma12Atr: +((last.c - e12.at(-1)) / a).toFixed(2),
    last5High: +hh.toFixed(2),
    last5Low: +ll.toFixed(2),
    swingHighs: lastHighs,
    swingLows: lastLows,
  };
}

function fridayMove(daily) {
  // last completed week Fri vs prior Fri-ish
  const last = daily[daily.length - 1];
  const week = daily.slice(-6);
  const lo = Math.min(...week.map((b) => b.l));
  const hi = Math.max(...week.map((b) => b.h));
  const open = week[0].o;
  return {
    weekOpen: +open.toFixed(2),
    weekHigh: +hi.toFixed(2),
    weekLow: +lo.toFixed(2),
    lastClose: +last.c.toFixed(2),
    weekChange: +(((last.c - open) / open) * 100).toFixed(2),
  };
}

function recentLonOlPullbacks(m5, daily) {
  // scan last 10 trading days for short pullbacks in Lon/OL with HTF short-ish
  const closesD = daily.map((b) => b.c);
  const e50 = ema(closesD, 50);
  const e200 = ema(closesD, 200);
  const htfNow = e50.at(-1) < e200.at(-1) * 0.999 ? "short" : e50.at(-1) > e200.at(-1) * 1.001 ? "long" : "flat";

  const ideas = [];
  for (let i = 80; i < m5.length - 2; i++) {
    const bar = m5[i];
    const sess = sessionOf(bar.t);
    if (sess !== "london" && sess !== "overlap") continue;
    const window = m5.slice(i - 79, i + 1);
    const closes = window.map((b) => b.c);
    const e12 = ema(closes, 12);
    const e26 = ema(closes, 26);
    const r = rsi(closes, 14);
    const a = atr(window, 14);
    if (a <= 0) continue;
    const side = e12.at(-1) < e26.at(-1) && r > 30 ? "short" : e12.at(-1) > e26.at(-1) && r < 70 ? "long" : "flat";
    if (side === "flat") continue;
    const dist = (bar.c - e12.at(-1)) / a;
    const pullback =
      side === "short"
        ? dist >= -0.15 && dist <= 0.85 && r >= 38
        : dist <= 0.15 && dist >= -0.85 && r <= 62;
    if (!pullback) continue;
    // require HTF align when short/long
    if (htfNow !== "flat" && htfNow !== side) continue;
    ideas.push({
      time: bar.time,
      sess,
      side,
      entry: +bar.c.toFixed(2),
      ema12: +e12.at(-1).toFixed(2),
      rsi: +r.toFixed(1),
      stop: +(side === "short" ? bar.c + a * 1.4 : bar.c - a * 1.4).toFixed(2),
      tp: +(side === "short" ? bar.c - a * 1.4 * 2.5 : bar.c + a * 1.4 * 2.5).toFixed(2),
    });
    i += 6; // spacing
  }
  return { htfNow, count: ideas.length, recent: ideas.slice(-8) };
}

const daily = await fetchChart("1y", "1d");
const h1 = await fetchChart("1mo", "60m");
const m15 = await fetchChart("10d", "15m");
const m5 = await fetchChart("5d", "5m");

const dCloses = daily.map((b) => b.c);
const e50 = ema(dCloses, 50);
const e200 = ema(dCloses, 200);
const mark = daily.at(-1).c;
const htf =
  e50.at(-1) < e200.at(-1) * 0.999
    ? "short"
    : e50.at(-1) > e200.at(-1) * 1.001
      ? "long"
      : "flat";

const week = fridayMove(daily);
const pb = recentLonOlPullbacks(m5, daily);

// Monday scenarios around current structure
const m5s = summarizeTf("M5", m5);
const planShortEntry = m5s.ema12;
const planAtr = m5s.atr;
const scenarios = {
  primary: {
    name: "HTF-short pullback sell (official)",
    bias: htf,
    trigger: "M5 short + M1 confirm into EMA12 from below/above as pullback",
    watchEntry: +planShortEntry.toFixed(2),
    stopHint: +(planShortEntry + planAtr * 1.4).toFixed(2),
    tpHint: +(planShortEntry - planAtr * 1.4 * 2.5).toFixed(2),
    session: "London preferred, then overlap",
    invalidate: `Daily reclaim above EMA50 ${e50.at(-1).toFixed(2)} with M5 long persistence`,
  },
  secondary: {
    name: "Mark-through return to EMA12",
    note: "If mark stays below plan EMA, wait for return — do not chase dump",
    mark: m5s.mark,
    ema12: m5s.ema12,
    gapAtr: m5s.distEma12Atr,
  },
  avoid: [
    "Asia official entries",
    "NY official entries",
    "Chase shorts after extension >1 ATR below EMA12",
    "Longs against daily HTF short unless HTF flips",
    "Any new risk Tue ADP window / Wed FOMC / Thu CPI stand-aside",
  ],
};

const out = {
  asOf: new Date().toISOString(),
  symbol: "GC=F / XAUUSD proxy",
  daily: {
    htf,
    mark: +mark.toFixed(2),
    ema50: +e50.at(-1).toFixed(2),
    ema200: +e200.at(-1).toFixed(2),
    week,
    last5: daily.slice(-5).map((b) => ({
      d: b.time.slice(0, 10),
      o: +b.o.toFixed(2),
      h: +b.h.toFixed(2),
      l: +b.l.toFixed(2),
      c: +b.c.toFixed(2),
    })),
  },
  frames: {
    H1: summarizeTf("H1", h1),
    M15: summarizeTf("M15", m15),
    M5: m5s,
  },
  recentOfficialStyleSetups: pb,
  mondayPlaybook: scenarios,
};

console.log(JSON.stringify(out, null, 2));
