/**
 * XAUUSD strategy engine — research-backed filters for paper/training use.
 *
 * Evidence summary (educational, not a profit guarantee):
 * - LTF scalps / session OR breakouts / ICT killzone templates often lose after costs.
 * - Stronger evidence sits with HTF trend + pullback, daily structure, ATR risk.
 * - Time-series momentum (trend following) is the academic factor behind many FX rules.
 * - Gold: prefer quality London liquidity; late US hours = high variance, thinner drift.
 */

import { atr, ema, fetchBars, type Bar, type SignalSide } from "./market.js";

export type SessionId =
  | "asia"
  | "london"
  | "london_ny_overlap"
  | "new_york"
  | "quiet";

export type EntryStyle = "pullback" | "continuation" | "chase" | "none";

export type VolRegime = "calm" | "normal" | "elevated" | "extreme";

export type StrategyContext = {
  asOf: string;
  session: SessionId;
  sessionLabel: string;
  sessionNote: string;
  /** Daily EMA50 vs EMA200 regime. */
  htfBias: SignalSide;
  dailyEma50: number;
  dailyEma200: number;
  weeklyOpen: number;
  priceVsWeeklyOpen: number;
  entryStyle: EntryStyle;
  /** Distance from price to M5 EMA12 in M5 ATR units (signed: + above EMA). */
  pullbackAtr: number;
  volRegime: VolRegime;
  m5Atr: number;
  atrPercentile: number;
  quality: number;
  qualityLabel: "A" | "B" | "C" | "F";
  preferWait: boolean;
  rulesApplied: string[];
  studyBlurb: string;
};

function round(n: number, d = 2): number {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

/** Trading session in UTC (gold is 24h; these are liquidity windows). */
export function classifySession(now = new Date()): {
  session: SessionId;
  label: string;
  note: string;
} {
  const h = now.getUTCHours() + now.getUTCMinutes() / 60;
  // Approx: Asia 00–07, London 07–12, overlap 12–16, NY 16–21, quiet 21–24
  if (h >= 7 && h < 12) {
    return {
      session: "london",
      label: "London",
      note: "Primary gold liquidity window — prefer pullback entries with HTF bias.",
    };
  }
  if (h >= 12 && h < 16) {
    return {
      session: "london_ny_overlap",
      label: "London/NY overlap",
      note: "Highest volume — good for trend continuation; avoid chasing spikes.",
    };
  }
  if (h >= 16 && h < 21) {
    return {
      session: "new_york",
      label: "New York",
      note: "Often high variance / news-driven — size down; US-session momentum edges are weak after costs.",
    };
  }
  if (h >= 0 && h < 7) {
    return {
      session: "asia",
      label: "Asia",
      note: "Can carry overnight drift; spreads/liquidity thinner — prefer HTF pullbacks over scalps.",
    };
  }
  return {
    session: "quiet",
    label: "Quiet / rollover",
    note: "Thin liquidity near rollover — stand aside unless managing an open trade.",
  };
}

function percentileRank(value: number, sample: number[]): number {
  if (sample.length === 0) return 0.5;
  const sorted = [...sample].sort((a, b) => a - b);
  let below = 0;
  for (const v of sorted) {
    if (v < value) below++;
    else break;
  }
  return below / sorted.length;
}

function rollingAtrSeries(bars: Bar[], period = 14): number[] {
  const out: number[] = [];
  for (let i = period + 1; i <= bars.length; i++) {
    out.push(atr(bars.slice(0, i), period));
  }
  return out;
}

function startOfIsoWeekUtc(d: Date): Date {
  // Monday 00:00 UTC as weekly open proxy (gold "weekly open" varies by broker).
  const day = d.getUTCDay(); // 0 Sun
  const diff = day === 0 ? 6 : day - 1;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - diff, 0, 0, 0));
}

/**
 * Classify entry quality vs M5 EMA12:
 * pullback = price near EMA in trend direction
 * continuation = mild extension still tradable
 * chase = far from EMA / stretched
 */
export function classifyEntryStyle(args: {
  side: SignalSide;
  price: number;
  emaFast: number;
  atr14: number;
  rsi14: number;
}): { style: EntryStyle; pullbackAtr: number } {
  const { side, price, emaFast, atr14, rsi14 } = args;
  if (side === "flat" || atr14 <= 0) {
    return { style: "none", pullbackAtr: 0 };
  }
  const dist = (price - emaFast) / atr14;
  const abs = Math.abs(dist);
  if (side === "long") {
    if (dist <= 0.15 && dist >= -0.85 && rsi14 <= 62) {
      return { style: "pullback", pullbackAtr: round(dist) };
    }
    if (dist > 1.1 || rsi14 >= 70) {
      return { style: "chase", pullbackAtr: round(dist) };
    }
    if (abs <= 1.1) return { style: "continuation", pullbackAtr: round(dist) };
    return { style: "chase", pullbackAtr: round(dist) };
  }
  // short
  if (dist >= -0.15 && dist <= 0.85 && rsi14 >= 38) {
    return { style: "pullback", pullbackAtr: round(dist) };
  }
  if (dist < -1.1 || rsi14 <= 30) {
    return { style: "chase", pullbackAtr: round(dist) };
  }
  if (abs <= 1.1) return { style: "continuation", pullbackAtr: round(dist) };
  return { style: "chase", pullbackAtr: round(dist) };
}

function qualityLabel(q: number): StrategyContext["qualityLabel"] {
  if (q >= 75) return "A";
  if (q >= 55) return "B";
  if (q >= 35) return "C";
  return "F";
}

const STUDY_BLURB =
  "Study stack: HTF trend (daily EMA50/200) + M5/M1 pullback — not M1 scalps or OR breakouts. " +
  "Research repeatedly shows LTF gold scalps and many killzone templates lose after spread/slippage; " +
  "trend-following / pullbacks / daily structure fare better. No strategy is guaranteed profitable.";

export async function buildStrategyContext(args: {
  price: number;
  m5Bars: Bar[];
  m5EmaFast: number;
  m5Atr: number;
  m5Rsi: number;
  technicalSide: SignalSide;
  now?: Date;
}): Promise<StrategyContext> {
  const now = args.now ?? new Date();
  const sess = classifySession(now);
  const rules: string[] = [];

  const daily = await fetchBars("2y", "1d");
  const closes = daily.map((b) => b.close);
  const e50 = ema(closes, 50);
  const e200 = ema(closes, 200);
  const dailyEma50 = e50[e50.length - 1]!;
  const dailyEma200 = e200[e200.length - 1]!;
  let htfBias: SignalSide = "flat";
  if (dailyEma50 > dailyEma200 * 1.001 && args.price >= dailyEma50) htfBias = "long";
  else if (dailyEma50 < dailyEma200 * 0.999 && args.price <= dailyEma50) htfBias = "short";
  else if (dailyEma50 > dailyEma200) htfBias = "long";
  else if (dailyEma50 < dailyEma200) htfBias = "short";

  rules.push(
    `HTF daily ${htfBias} (EMA50 ${round(dailyEma50)} vs EMA200 ${round(dailyEma200)}).`,
  );

  const weekStart = startOfIsoWeekUtc(now);
  // Weekly open ≈ first daily bar on/after Monday UTC
  let weeklyOpen = daily[0]!.open;
  for (const b of daily) {
    if (Date.parse(b.time) >= weekStart.getTime()) {
      weeklyOpen = b.open;
      break;
    }
  }
  const priceVsWeeklyOpen = round(args.price - weeklyOpen);

  const atrSeries = rollingAtrSeries(args.m5Bars, 14).slice(-80);
  const atrPercentile = round(percentileRank(args.m5Atr, atrSeries), 2);
  let volRegime: VolRegime = "normal";
  if (atrPercentile >= 0.9) volRegime = "extreme";
  else if (atrPercentile >= 0.7) volRegime = "elevated";
  else if (atrPercentile <= 0.25) volRegime = "calm";
  rules.push(`M5 ATR regime ${volRegime} (pctl ${atrPercentile}).`);

  const { style, pullbackAtr } = classifyEntryStyle({
    side: args.technicalSide === "flat" ? inferTrendSide(args.m5EmaFast, args.price) : args.technicalSide,
    price: args.price,
    emaFast: args.m5EmaFast,
    atr14: args.m5Atr,
    rsi14: args.m5Rsi,
  });
  // If technical side flat, entry style none unless we still want pullback watch on M5 trend
  const entryStyle =
    args.technicalSide === "flat" && style !== "pullback" ? "none" : style;
  rules.push(`Entry style ${entryStyle} (dist EMA12 ${pullbackAtr} ATR).`);
  rules.push(`Session ${sess.label}.`);

  let quality = 40;
  if (htfBias !== "flat" && args.technicalSide === htfBias) {
    quality += 22;
    rules.push("Aligned with daily trend (+).");
  } else if (args.technicalSide !== "flat" && htfBias !== "flat" && args.technicalSide !== htfBias) {
    quality -= 18;
    rules.push("Counter daily trend (−).");
  }

  if (entryStyle === "pullback") {
    quality += 24;
    rules.push("Pullback to M5 EMA preferred (+).");
  } else if (entryStyle === "continuation") {
    quality += 8;
  } else if (entryStyle === "chase") {
    quality -= 28;
    rules.push("Chase / extension (−) — wait for pullback.");
  }

  if (sess.session === "london" || sess.session === "london_ny_overlap") {
    quality += 10;
  } else if (sess.session === "new_york") {
    quality -= 6;
  } else if (sess.session === "quiet") {
    quality -= 15;
  }

  if (volRegime === "extreme") {
    quality -= 12;
    rules.push("Extreme vol — cut size / widen patience.");
  } else if (volRegime === "calm") {
    quality -= 4;
    rules.push("Calm vol — expect slower follow-through.");
  }

  // Weekly open as context level (retests tested better than blind bias).
  const nearWeekly =
    args.m5Atr > 0 && Math.abs(args.price - weeklyOpen) <= args.m5Atr * 1.2;
  if (nearWeekly) {
    quality += 6;
    rules.push(`Near weekly open ${round(weeklyOpen)} (retest context).`);
  }

  quality = Math.max(0, Math.min(100, Math.round(quality)));
  const preferWait =
    entryStyle === "chase" ||
    sess.session === "quiet" ||
    (args.technicalSide !== "flat" &&
      htfBias !== "flat" &&
      args.technicalSide !== htfBias &&
      entryStyle !== "pullback");

  return {
    asOf: now.toISOString(),
    session: sess.session,
    sessionLabel: sess.label,
    sessionNote: sess.note,
    htfBias,
    dailyEma50: round(dailyEma50),
    dailyEma200: round(dailyEma200),
    weeklyOpen: round(weeklyOpen),
    priceVsWeeklyOpen,
    entryStyle,
    pullbackAtr,
    volRegime,
    m5Atr: round(args.m5Atr),
    atrPercentile,
    quality,
    qualityLabel: qualityLabel(quality),
    preferWait,
    rulesApplied: rules,
    studyBlurb: STUDY_BLURB,
  };
}

function inferTrendSide(emaFast: number, price: number): SignalSide {
  if (price > emaFast) return "long";
  if (price < emaFast) return "short";
  return "flat";
}
