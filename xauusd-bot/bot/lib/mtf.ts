import { computeSignal, fetchBars, type Signal, type SignalSide } from "./market.js";
import {
  buildStrategyContext,
  computeRiskLevels,
  type StrategyContext,
} from "./strategy.js";

export type TimeframeId = "M1" | "M5" | "M15" | "H1";

export type TfSnapshot = {
  tf: TimeframeId;
  interval: string;
  side: SignalSide;
  confidence: number;
  rsi14: number;
  emaFast: number;
  emaSlow: number;
  atr14: number;
  barsUsed: number;
  rationale: string[];
};

export type UpcomingSetup = {
  ready: boolean;
  side: SignalSide;
  label: string;
  watchFor: string;
  invalidateIf: string;
  provisionalEntry: number;
  provisionalStop: number | null;
  provisionalTakeProfit: number | null;
};

export type MtfSetup = {
  frames: TfSnapshot[];
  /** Higher-timeframe context from H1. */
  biasSide: SignalSide;
  /** True when M15 agrees with the M5/M1 entry side (or is flat). */
  structureAligned: boolean;
  /** True when M5 has a directional side. */
  triggerAligned: boolean;
  /** True when M1 agrees with M5. */
  entryAligned: boolean;
  /** True when H1 agrees with the entry side. */
  h1Supports: boolean;
  /** Final technical side after M1/M5 entry filter. */
  side: SignalSide;
  confidence: number;
  suggestedStop: number | null;
  suggestedTakeProfit: number | null;
  price: number;
  stackLine: string;
  rationale: string[];
  /** Forming setup to watch before M1 confirms (or next candidate). */
  upcoming: UpcomingSetup | null;
  /** Research-backed session / HTF / pullback quality context. */
  strategy: StrategyContext;
  /** Primary signal object used by brief/ticket (M5 levels + entry side). */
  primary: Signal & { barsUsed: number; interval: string };
};

const TF_SPECS: Array<{ tf: TimeframeId; interval: string; range: string }> = [
  { tf: "H1", interval: "60m", range: "1mo" },
  { tf: "M15", interval: "15m", range: "1mo" },
  { tf: "M5", interval: "5m", range: "5d" },
  { tf: "M1", interval: "1m", range: "5d" },
];

function biasLabel(side: SignalSide): string {
  if (side === "long") return "bull";
  if (side === "short") return "bear";
  return "flat";
}

/**
 * Live/entry-focused MTF + research filters:
 * - M5 + M1 must agree; M15 must not oppose; H1 = bias context
 * - Prefer pullback to M5 EMA over chase extensions (cost-aware)
 * - Daily EMA50/200 regime + session quality score
 * - SL/TP from M5 ATR (tighter, matches LTF entries)
 */
export async function computeMultiTimeframeSetup(): Promise<MtfSetup> {
  const settled = await Promise.all(
    TF_SPECS.map(async (spec) => {
      const bars = await fetchBars(spec.range, spec.interval);
      const signal = computeSignal(bars);
      const snap: TfSnapshot = {
        tf: spec.tf,
        interval: spec.interval,
        side: signal.side,
        confidence: signal.confidence,
        rsi14: signal.indicators.rsi14,
        emaFast: signal.indicators.emaFast,
        emaSlow: signal.indicators.emaSlow,
        atr14: signal.indicators.atr14,
        barsUsed: bars.length,
        rationale: signal.rationale,
      };
      return { spec, bars, signal, snap };
    }),
  );

  const byTf = Object.fromEntries(settled.map((s) => [s.spec.tf, s])) as Record<
    TimeframeId,
    (typeof settled)[number]
  >;
  const h1 = byTf.H1!;
  const m15 = byTf.M15!;
  const m5 = byTf.M5!;
  const m1 = byTf.M1!;

  const biasSide = h1.snap.side;
  const triggerAligned = m5.snap.side !== "flat";
  const entryAligned = triggerAligned && m1.snap.side === m5.snap.side;
  const entrySide: SignalSide = entryAligned ? m5.snap.side : "flat";
  const structureAligned =
    entrySide !== "flat" &&
    (m15.snap.side === entrySide || m15.snap.side === "flat");
  const h1Supports = entrySide !== "flat" && h1.snap.side === entrySide;
  /** Chase filter: long into RSI≥70 or short into RSI≤30 is stretched. */
  const stretchLong = entrySide === "long" && m5.snap.rsi14 >= 70;
  const stretchShort = entrySide === "short" && m5.snap.rsi14 <= 30;
  const stretched = stretchLong || stretchShort;

  const rationale: string[] = [];
  rationale.push(
    `MTF stack H1=${biasLabel(h1.snap.side)} M15=${biasLabel(m15.snap.side)} M5=${biasLabel(m5.snap.side)} M1=${biasLabel(m1.snap.side)}.`,
  );

  let side: SignalSide = "flat";
  let confidence = 0.35;

  if (!triggerAligned) {
    rationale.push("M5 is flat — no live entry trigger yet.");
  } else if (!entryAligned) {
    rationale.push(
      `M5 is ${m5.snap.side} but M1 is ${m1.snap.side} — wait for M1 to confirm so you can get in cleanly.`,
    );
  } else if (!structureAligned) {
    rationale.push(
      `M1+M5 agree ${entrySide}, but M15 is opposing (${m15.snap.side}) — skip / wait.`,
    );
  } else if (stretched) {
    rationale.push(
      `M1+M5 agree ${entrySide} but M5 RSI ${m5.snap.rsi14} is stretched — wait for a pullback/cool-off, do not chase a previous entry print.`,
    );
  } else {
    side = entrySide;
    confidence = (m5.snap.confidence + m1.snap.confidence) / 2;
    if (m15.snap.side === entrySide) confidence += 0.08;
    if (h1Supports) {
      confidence += 0.07;
      rationale.push(`Live entry ${entrySide}: M1+M5 aligned, M15 OK, H1 supports.`);
    } else if (biasSide !== "flat" && biasSide !== entrySide) {
      confidence -= 0.12;
      rationale.push(
        `Live entry ${entrySide}: M1+M5 aligned (counter H1 ${biasSide}) — smaller / quicker scalp only.`,
      );
    } else {
      rationale.push(`Live entry ${entrySide}: M1+M5 aligned; H1 flat — trade the lower TFs.`);
    }
  }

  // Tighter stops from M5 ATR for live LTF entries.
  const price = m1.signal.price;
  const atr = m5.signal.indicators.atr14;

  const strategy = await buildStrategyContext({
    price,
    m5Bars: m5.bars,
    m5EmaFast: m5.signal.indicators.emaFast,
    m5Atr: atr,
    m5Rsi: m5.snap.rsi14,
    technicalSide: side,
    watchSide: m5.snap.side,
    h1Bars: h1.bars,
    h1Supports,
  });

  // Strict edge gate: only officialOk setups become live BUY/SELL sides.
  if (side !== "flat" && !strategy.officialOk) {
    rationale.push(
      `Edge gate BLOCKED (score ${strategy.edgeScore}): ${strategy.officialBlockReason ?? "filters"} — holding ticket at WAIT.`,
    );
    side = "flat";
    confidence = Math.min(confidence, 0.42);
  } else if (side !== "flat") {
    const qBoost = (strategy.edgeScore - 50) / 180;
    confidence = Math.max(0.2, Math.min(0.95, confidence + qBoost));
    rationale.push(
      `Edge gate OPEN · score ${strategy.edgeScore} · Q${strategy.qualityLabel} · ${strategy.entryStyle} · HTF ${strategy.htfBias} · ${strategy.sessionLabel}.`,
    );
  }

  confidence = Math.max(0.2, Math.min(0.95, Math.round(confidence * 100) / 100));
  rationale.push(...strategy.rulesApplied.slice(0, 4));

  const emaPullback = m5.signal.indicators.emaFast;
  const levelsFor = (s: SignalSide, entryPrice = price, style: "pullback" | "continuation" | "chase" = "pullback") => {
    const risk = computeRiskLevels({
      side: s,
      price: entryPrice,
      atr14: atr,
      qualityLabel: strategy.qualityLabel === "F" || strategy.qualityLabel === "C" ? "B" : strategy.qualityLabel,
      entryStyle: style,
      swingHigh: strategy.swingHigh,
      swingLow: strategy.swingLow,
    });
    if (!risk) {
      return {
        entry: entryPrice,
        stop: null as number | null,
        takeProfit: null as number | null,
      };
    }
    return { entry: entryPrice, stop: risk.stop, takeProfit: risk.takeProfit };
  };

  const liveRisk =
    side !== "flat"
      ? computeRiskLevels({
          side,
          price,
          atr14: atr,
          qualityLabel: strategy.qualityLabel,
          entryStyle: strategy.entryStyle === "none" ? "continuation" : strategy.entryStyle,
          swingHigh: strategy.swingHigh,
          swingLow: strategy.swingLow,
        })
      : null;
  if (liveRisk) {
    rationale.push(`Risk: SL/TP via ${liveRisk.method} · ${liveRisk.rMultiple}R.`);
  }

  const suggestedStop = liveRisk?.stop ?? null;
  const suggestedTakeProfit = liveRisk?.takeProfit ?? null;

  let upcoming: UpcomingSetup | null = null;
  if (
    side === "flat" &&
    (stretched || strategy.entryStyle === "chase" || strategy.preferWait) &&
    (entryAligned || m5.snap.side !== "flat")
  ) {
    const candidate =
      entrySide !== "flat" ? entrySide : m5.snap.side !== "flat" ? m5.snap.side : "flat";
    if (candidate !== "flat") {
      // Provisional levels sit at the EMA12 pullback, not the chase mark.
      const lv = levelsFor(candidate, emaPullback, "pullback");
      upcoming = {
        ready: false,
        side: candidate,
        label:
          strategy.entryStyle === "chase" || stretched
            ? `Chase/stretch ${candidate === "long" ? "BUY" : "SELL"} — wait EMA pullback`
            : `Filtered ${candidate === "long" ? "BUY" : "SELL"} — wait higher quality`,
        watchFor: `Pullback toward M5 EMA12 (~${emaPullback}) with M1 confirm; RSI cool; H1 support`,
        invalidateIf: `M5 flips away from ${candidate} or H1 flips hard against`,
        provisionalEntry: lv.entry,
        provisionalStop: lv.stop,
        provisionalTakeProfit: lv.takeProfit,
      };
    }
  } else if (side === "flat" && m5.snap.side !== "flat") {
    const candidate = m5.snap.side;
    const m15Blocks = m15.snap.side !== "flat" && m15.snap.side !== candidate;
    const lv = levelsFor(candidate, price, "continuation");
    if (m15Blocks) {
      upcoming = {
        ready: false,
        side: candidate,
        label: `Forming ${candidate === "long" ? "BUY" : "SELL"} blocked by M15`,
        watchFor: `M15 to stop opposing (now ${m15.snap.side}) and M1 to flip ${candidate}`,
        invalidateIf: `M5 flips away from ${candidate} or M1 trend keeps fighting`,
        provisionalEntry: lv.entry,
        provisionalStop: lv.stop,
        provisionalTakeProfit: lv.takeProfit,
      };
    } else if (m1.snap.side !== candidate) {
      upcoming = {
        ready: false,
        side: candidate,
        label: `Upcoming ${candidate === "long" ? "BUY" : "SELL"} — waiting M1 confirm`,
        watchFor: `M1 flip to ${candidate} (M5 already ${candidate}; M15 OK)`,
        invalidateIf: `M5 flips to flat/${candidate === "long" ? "short" : "long"} before M1 confirms`,
        provisionalEntry: lv.entry,
        provisionalStop: lv.stop,
        provisionalTakeProfit: lv.takeProfit,
      };
    }
  } else if (side === "flat" && m5.snap.side === "flat") {
    // Prefer H1 swing bias for watch; fall back to daily context.
    const htfWatch = biasSide !== "flat" ? biasSide : strategy.htfBias;
    if (htfWatch !== "flat") {
      const lv = levelsFor(htfWatch, emaPullback, "pullback");
      const throughLong = htfWatch === "long" && price > emaPullback + atr * 0.5;
      const throughShort = htfWatch === "short" && price < emaPullback - atr * 0.5;
      const through = throughLong || throughShort;
      upcoming = {
        ready: false,
        side: htfWatch,
        label: through
          ? `H1 ${htfWatch === "long" ? "BUY" : "SELL"} — mark through EMA; wait pullback`
          : `No M5 trigger — watch ${htfWatch === "long" ? "BUY" : "SELL"} with H1 bias`,
        watchFor: through
          ? `Price already past EMA12 — wait return to ~${emaPullback}, then M5 ${htfWatch} + M1 confirm (${strategy.sessionLabel})`
          : `M5 flip ${htfWatch} → M1 confirm; enter near EMA12 (~${emaPullback}); ${strategy.sessionLabel}`,
        invalidateIf: `H1 flips away from ${htfWatch}`,
        provisionalEntry: lv.entry,
        provisionalStop: lv.stop,
        provisionalTakeProfit: lv.takeProfit,
      };
    } else {
      upcoming = {
        ready: false,
        side: "flat",
        label: "No live setup yet",
        watchFor: "M5 to print a clear long/short trigger, then M1 confirm",
        invalidateIf: "n/a",
        provisionalEntry: price,
        provisionalStop: null,
        provisionalTakeProfit: null,
      };
    }
  }

  const frames = settled.map((s) => s.snap);
  const stackLine = frames.map((f) => `${f.tf}:${biasLabel(f.side)}`).join(" ");

  const primary: Signal & { barsUsed: number; interval: string } = {
    symbol: "XAUUSD",
    side,
    confidence,
    price,
    asOf: m1.signal.asOf,
    rationale: [...rationale, ...m5.signal.rationale.slice(0, 2)],
    indicators: m5.signal.indicators,
    suggestedStop,
    suggestedTakeProfit,
    barsUsed: m5.snap.barsUsed,
    interval: "mtf:live-M1+M5",
  };

  return {
    frames,
    biasSide,
    structureAligned,
    triggerAligned,
    entryAligned,
    h1Supports,
    side,
    confidence,
    suggestedStop,
    suggestedTakeProfit,
    price,
    stackLine,
    rationale,
    upcoming,
    strategy,
    primary,
  };
}
