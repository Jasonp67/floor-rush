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

export type RiskLevels = {
  stop: number;
  takeProfit: number;
  stopDist: number;
  rewardDist: number;
  rMultiple: number;
  method: string;
};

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
  /** Composite edge score used to decide if we send an official BUY/SELL. */
  edgeScore: number;
  /** True only for high-conviction official signals. */
  officialOk: boolean;
  officialBlockReason: string | null;
  swingHigh: number | null;
  swingLow: number | null;
  /** Alex-style multi-touch area of interest near price. */
  aoiNear: boolean;
  /** Engulfing confirmation on last M5 bar. */
  engulfConfirm: boolean;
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
  // Slightly wider pullback band vs locked gate — more EMA-return tickets both ways.
  if (side === "long") {
    if (dist <= 0.25 && dist >= -0.95 && rsi14 <= 64) {
      return { style: "pullback", pullbackAtr: round(dist) };
    }
    if (dist > 1.15 || rsi14 >= 72) {
      return { style: "chase", pullbackAtr: round(dist) };
    }
    if (abs <= 1.15) return { style: "continuation", pullbackAtr: round(dist) };
    return { style: "chase", pullbackAtr: round(dist) };
  }
  // short
  if (dist >= -0.25 && dist <= 0.95 && rsi14 >= 36) {
    return { style: "pullback", pullbackAtr: round(dist) };
  }
  if (dist < -1.15 || rsi14 <= 28) {
    return { style: "chase", pullbackAtr: round(dist) };
  }
  if (abs <= 1.15) return { style: "continuation", pullbackAtr: round(dist) };
  return { style: "chase", pullbackAtr: round(dist) };
}

function qualityLabel(q: number): StrategyContext["qualityLabel"] {
  if (q >= 75) return "A";
  if (q >= 55) return "B";
  if (q >= 35) return "C";
  return "F";
}

const STUDY_BLURB =
  "Momentum-swing + trader-study: H1 bias + M5/M1 pullback both ways; prefer Alex-style multi-touch AOI + engulf. " +
  "Set-and-forget TP ~2.0R (no BE@1R). TJR mechanical sweeps / MentFx BE@1R failed offline on GC=F. " +
  "London/overlap only. No strategy is guaranteed profitable.";

/** Recent H1 swing high/low for structure stops (last N bars). */
export function recentSwingLevels(
  bars: Bar[],
  lookback = 24,
): { swingHigh: number; swingLow: number } {
  const slice = bars.slice(-Math.max(5, lookback));
  let swingHigh = slice[0]!.high;
  let swingLow = slice[0]!.low;
  for (const b of slice) {
    if (b.high > swingHigh) swingHigh = b.high;
    if (b.low < swingLow) swingLow = b.low;
  }
  return { swingHigh: round(swingHigh), swingLow: round(swingLow) };
}

/**
 * ATR + structure hybrid risk. Wider of ATR/structure within a cap so stops
 * sit beyond local range without becoming lottery tickets.
 */
export function computeRiskLevels(args: {
  side: SignalSide;
  price: number;
  atr14: number;
  qualityLabel: StrategyContext["qualityLabel"];
  entryStyle: EntryStyle;
  swingHigh: number | null;
  swingLow: number | null;
}): RiskLevels | null {
  const { side, price, atr14, qualityLabel: q, entryStyle, swingHigh, swingLow } = args;
  if (side === "flat" || atr14 <= 0) return null;

  const atrMult = entryStyle === "pullback" ? 1.35 : 1.55;
  // Trader-study (Alex set-forget + Thu live TP): bank ~2.0R; avoid BE@1R.
  // Continuation/chase still not official; C only when H1-aligned pullback.
  const rMult = q === "A" ? 2.2 : q === "B" ? 2.0 : 1.8;
  let stopDist = atr14 * atrMult;
  let method = `M5 ATR×${atrMult}`;

  if (side === "long" && swingLow != null) {
    const structDist = price - (swingLow - atr14 * 0.15);
    if (structDist > atr14 * 0.8 && structDist < atr14 * 2.4) {
      stopDist = Math.max(stopDist, structDist);
      method = `H1 swing low + ATR cushion`;
    }
  } else if (side === "short" && swingHigh != null) {
    const structDist = swingHigh + atr14 * 0.15 - price;
    if (structDist > atr14 * 0.8 && structDist < atr14 * 2.4) {
      stopDist = Math.max(stopDist, structDist);
      method = `H1 swing high + ATR cushion`;
    }
  }

  stopDist = round(Math.min(Math.max(stopDist, atr14 * 1.0), atr14 * 2.5));
  const rewardDist = round(stopDist * rMult);
  if (side === "long") {
    return {
      stop: round(price - stopDist),
      takeProfit: round(price + rewardDist),
      stopDist,
      rewardDist,
      rMultiple: rMult,
      method,
    };
  }
  return {
    stop: round(price + stopDist),
    takeProfit: round(price - rewardDist),
    stopDist,
    rewardDist,
    rMultiple: rMult,
    method,
  };
}

/**
 * Official signal gate — momentum-swing + trader-study (Alex AOI soft promote):
 * H1-aligned pullbacks both ways in London/overlap.
 * AOI / engulf raise conviction (Alex set-forget lab); without AOI need higher edge.
 * TJR mechanical sweeps / MentFx BE@1R failed offline — not required.
 */
export function evaluateOfficialGate(args: {
  technicalSide: SignalSide;
  htfBias: SignalSide;
  h1Supports: boolean;
  entryStyle: EntryStyle;
  qualityLabel: StrategyContext["qualityLabel"];
  quality: number;
  session: SessionId;
  volRegime: VolRegime;
  aoiNear?: boolean;
  engulfConfirm?: boolean;
}): { officialOk: boolean; edgeScore: number; blockReason: string | null } {
  const {
    technicalSide,
    htfBias,
    h1Supports,
    entryStyle,
    qualityLabel: q,
    quality,
    session,
    volRegime,
    aoiNear = false,
    engulfConfirm = false,
  } = args;

  let edge = quality;
  if (technicalSide === "flat") {
    return { officialOk: false, edgeScore: Math.min(edge, 30), blockReason: "No technical side." };
  }
  if (q === "F") {
    return { officialOk: false, edgeScore: edge, blockReason: "Quality F — no official ticket." };
  }
  // Pullback-only: continuation diluted E below 0 in momentum sweep.
  if (entryStyle !== "pullback") {
    return {
      officialOk: false,
      edgeScore: edge - 10,
      blockReason: "Official tickets require EMA pullback (no continuation/chase).",
    };
  }
  // H1 is the swing bias. Counter-daily OK only when H1 supports the ticket.
  if (!h1Supports) {
    return {
      officialOk: false,
      edgeScore: edge - 12,
      blockReason: "Need H1 momentum support for swing tickets (both directions).",
    };
  }
  if (htfBias !== "flat" && technicalSide !== htfBias) {
    edge -= 5; // soft — daily context only
  }
  // Session lock: London + overlap only.
  if (session === "quiet") {
    return { officialOk: false, edgeScore: edge - 20, blockReason: "Quiet/rollover session." };
  }
  if (session === "asia") {
    return { officialOk: false, edgeScore: edge - 12, blockReason: "Asia session blocked for official tickets." };
  }
  if (session === "new_york") {
    return { officialOk: false, edgeScore: edge - 12, blockReason: "NY session blocked for official tickets (backtest)." };
  }
  if (session !== "london" && session !== "london_ny_overlap") {
    return { officialOk: false, edgeScore: edge - 10, blockReason: "Outside London/overlap window." };
  }
  if (volRegime === "extreme" && q !== "A") {
    return { officialOk: false, edgeScore: edge - 10, blockReason: "Extreme vol without A-grade." };
  }
  if (entryStyle === "pullback") edge += 8;
  if (h1Supports) edge += 10;
  if (session === "london") edge += 4;
  if (aoiNear) edge += 8;
  if (engulfConfirm) edge += 6;
  if (q === "C") edge -= 6;

  // C-grade needs AOI (Alex confluence) — sniper, not machine gun.
  if (q === "C" && !aoiNear) {
    return {
      officialOk: false,
      edgeScore: edge,
      blockReason: "Quality C needs multi-touch AOI confluence (Alex study).",
    };
  }

  edge = Math.max(0, Math.min(100, Math.round(edge)));
  // With AOI: threshold 52. Without AOI: 58 (stricter — study lab).
  const threshold = aoiNear ? 52 : 58;
  const okGrade = q === "A" || q === "B" || q === "C";
  const officialOk = edge >= threshold && okGrade;
  return {
    officialOk,
    edgeScore: edge,
    blockReason: officialOk ? null : `Edge ${edge} below send threshold (${threshold}${aoiNear ? "" : ", no AOI"}).`,
  };
}

/** Alex-style AOI proxy: ≥3 touches of a swing level within ~0.55 ATR of price. */
export function nearMultiTouchAoi(
  bars: Bar[],
  price: number,
  atr14: number,
  side: SignalSide,
): boolean {
  if (bars.length < 40 || atr14 <= 0 || side === "flat") return false;
  const look = bars.slice(-60);
  const band = atr14 * 0.35;
  const levels: number[] = [];
  for (let i = 2; i < look.length - 2; i++) {
    const b = look[i]!;
    if (
      b.high >= look[i - 1]!.high &&
      b.high >= look[i + 1]!.high &&
      b.high >= look[i - 2]!.high &&
      b.high >= look[i + 2]!.high
    ) {
      levels.push(b.high);
    }
    if (
      b.low <= look[i - 1]!.low &&
      b.low <= look[i + 1]!.low &&
      b.low <= look[i - 2]!.low &&
      b.low <= look[i + 2]!.low
    ) {
      levels.push(b.low);
    }
  }
  for (const lvl of levels) {
    let touches = 0;
    for (const b of look) {
      if (
        Math.abs(b.high - lvl) <= band ||
        Math.abs(b.low - lvl) <= band ||
        Math.abs(b.close - lvl) <= band
      ) {
        touches++;
      }
    }
    if (touches < 3) continue;
    if (Math.abs(price - lvl) > atr14 * 0.55) continue;
    if (side === "long" && price >= lvl - band) return true;
    if (side === "short" && price <= lvl + band) return true;
  }
  return false;
}

/** Engulfing confirmation on last completed-ish M5 bar (Alex entry candle proxy). */
export function engulfingConfirm(bars: Bar[], side: SignalSide): boolean {
  if (bars.length < 2 || side === "flat") return false;
  const a = bars[bars.length - 2]!;
  const b = bars[bars.length - 1]!;
  if (side === "long") {
    return b.close > b.open && b.close >= a.open && b.open <= a.close && b.close >= a.high * 0.999;
  }
  return b.close < b.open && b.close <= a.open && b.open >= a.close && b.close <= a.low * 1.001;
}

export async function buildStrategyContext(args: {
  price: number;
  m5Bars: Bar[];
  m5EmaFast: number;
  m5Atr: number;
  m5Rsi: number;
  /** Post M1/M5/M15 filter side — flat means not ready for an official ticket. */
  technicalSide: SignalSide;
  /** M5 (or candidate) side used only for pullback/chase labelling while waiting. */
  watchSide?: SignalSide;
  h1Bars?: Bar[];
  h1Supports?: boolean;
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

  const styleSide: SignalSide =
    args.technicalSide !== "flat"
      ? args.technicalSide
      : args.watchSide && args.watchSide !== "flat"
        ? args.watchSide
        : "flat";

  const { style, pullbackAtr } = classifyEntryStyle({
    side: styleSide,
    price: args.price,
    emaFast: args.m5EmaFast,
    atr14: args.m5Atr,
    rsi14: args.m5Rsi,
  });
  // Official path only scores style when technicalSide is live; otherwise label the watch.
  const entryStyle =
    args.technicalSide === "flat" && style !== "pullback" && style !== "chase"
      ? "none"
      : style;
  rules.push(`Entry style ${entryStyle} (dist EMA12 ${pullbackAtr} ATR).`);
  rules.push(`Session ${sess.label}.`);

  let quality = 40;
  if (args.technicalSide === "flat") {
    quality -= 12;
    rules.push("MTF not fully aligned yet (−).");
  } else if (args.h1Supports) {
    quality += 20;
    rules.push("H1 momentum supports swing (+).");
    if (htfBias !== "flat" && args.technicalSide === htfBias) {
      quality += 8;
      rules.push("Also aligned with daily trend (+).");
    } else if (htfBias !== "flat" && args.technicalSide !== htfBias) {
      quality -= 4;
      rules.push("Counter daily but H1 swing OK (− soft).");
    }
  } else if (htfBias !== "flat" && args.technicalSide === htfBias) {
    quality += 12;
    rules.push("Daily trend aligned but H1 not confirming yet.");
  } else if (htfBias !== "flat" && args.technicalSide !== htfBias) {
    quality -= 16;
    rules.push("Counter daily trend without H1 support (−).");
  }

  if (entryStyle === "pullback") {
    quality += 24;
    rules.push("Pullback to M5 EMA preferred (+).");
  } else if (entryStyle === "continuation") {
    quality += 4;
  } else if (entryStyle === "chase") {
    quality -= 28;
    rules.push("Chase / extension (−) — wait for pullback.");
  }

  if (sess.session === "london") {
    quality += 12;
  } else if (sess.session === "london_ny_overlap") {
    quality += 10;
  } else if (sess.session === "new_york") {
    quality -= 10; // backtest: NY pullbacks weak vs London/overlap
  } else if (sess.session === "asia") {
    quality -= 8;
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

  const aoiSide: SignalSide =
    args.technicalSide !== "flat" ? args.technicalSide : styleSide;
  const aoiNear = nearMultiTouchAoi(args.m5Bars, args.price, args.m5Atr, aoiSide);
  const engulfConfirm = engulfingConfirm(args.m5Bars, aoiSide);
  if (aoiNear) {
    quality += 12;
    rules.push("Multi-touch AOI near price (Alex set-forget confluence +).");
  }
  if (engulfConfirm) {
    quality += 8;
    rules.push("M5 engulfing confirm (+).");
  }

  quality = Math.max(0, Math.min(100, Math.round(quality)));
  const qLabel = qualityLabel(quality);
  const swings = args.h1Bars
    ? recentSwingLevels(args.h1Bars, 24)
    : { swingHigh: null as number | null, swingLow: null as number | null };

  const gate = evaluateOfficialGate({
    technicalSide: args.technicalSide,
    htfBias,
    h1Supports: args.h1Supports ?? false,
    entryStyle,
    qualityLabel: qLabel,
    quality,
    session: sess.session,
    volRegime,
    aoiNear,
    engulfConfirm,
  });
  if (gate.blockReason) rules.push(`Edge gate: ${gate.blockReason}`);
  else rules.push(`Edge gate OPEN · score ${gate.edgeScore}.`);

  const preferWait =
    !gate.officialOk ||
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
    qualityLabel: qLabel,
    edgeScore: gate.edgeScore,
    officialOk: gate.officialOk,
    officialBlockReason: gate.blockReason,
    swingHigh: swings.swingHigh,
    swingLow: swings.swingLow,
    aoiNear,
    engulfConfirm,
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
