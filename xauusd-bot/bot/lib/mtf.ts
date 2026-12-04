import { computeSignal, fetchBars, type Signal, type SignalSide } from "./market.js";
import { buildStrategyContext, type StrategyContext } from "./strategy.js";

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
    technicalSide: side !== "flat" ? side : entrySide !== "flat" ? entrySide : m5.snap.side,
  });

  // Research filter: demote chase / low-quality / quiet session entries to WAIT + pullback watch.
  if (
    side !== "flat" &&
    (strategy.entryStyle === "chase" ||
      strategy.preferWait ||
      strategy.qualityLabel === "F" ||
      (strategy.htfBias !== "flat" &&
        strategy.htfBias !== side &&
        strategy.entryStyle !== "pullback"))
  ) {
    rationale.push(
      `Strategy filter: quality ${strategy.qualityLabel} (${strategy.quality}) · style ${strategy.entryStyle} · ${strategy.sessionLabel} — wait for a cleaner pullback.`,
    );
    side = "flat";
    confidence = Math.min(confidence, 0.4);
  } else if (side !== "flat") {
    const qBoost = (strategy.quality - 50) / 200;
    confidence = Math.max(0.2, Math.min(0.95, confidence + qBoost));
    rationale.push(
      `Strategy quality ${strategy.qualityLabel} (${strategy.quality}) · ${strategy.entryStyle} · HTF ${strategy.htfBias} · ${strategy.sessionLabel}.`,
    );
  }

  confidence = Math.max(0.2, Math.min(0.95, Math.round(confidence * 100) / 100));
  rationale.push(...strategy.rulesApplied.slice(0, 3));
  const stopDist = atr * 1.5;
  const tpDist = atr * 2.2;
  const levelsFor = (s: SignalSide) => {
    if (s === "long") {
      return {
        stop: Math.round((price - stopDist) * 100) / 100,
        takeProfit: Math.round((price + tpDist) * 100) / 100,
      };
    }
    if (s === "short") {
      return {
        stop: Math.round((price + stopDist) * 100) / 100,
        takeProfit: Math.round((price - tpDist) * 100) / 100,
      };
    }
    return { stop: null as number | null, takeProfit: null as number | null };
  };

  const suggestedStop = levelsFor(side).stop;
  const suggestedTakeProfit = levelsFor(side).takeProfit;

  let upcoming: UpcomingSetup | null = null;
  if (
    side === "flat" &&
    (stretched || strategy.entryStyle === "chase" || strategy.preferWait) &&
    (entryAligned || m5.snap.side !== "flat")
  ) {
    const candidate =
      entrySide !== "flat" ? entrySide : m5.snap.side !== "flat" ? m5.snap.side : "flat";
    if (candidate !== "flat") {
      const lv = levelsFor(candidate);
      upcoming = {
        ready: false,
        side: candidate,
        label:
          strategy.entryStyle === "chase" || stretched
            ? `Chase/stretch ${candidate === "long" ? "BUY" : "SELL"} — wait EMA pullback`
            : `Filtered ${candidate === "long" ? "BUY" : "SELL"} — wait higher quality`,
        watchFor: `Pullback toward M5 EMA12 (~${m5.signal.indicators.emaFast}) with M1 confirm; RSI cool; quality≥B`,
        invalidateIf: `M5 flips away from ${candidate} or daily HTF flips hard against`,
        provisionalEntry: price,
        provisionalStop: lv.stop,
        provisionalTakeProfit: lv.takeProfit,
      };
    }
  } else if (side === "flat" && m5.snap.side !== "flat") {
    const candidate = m5.snap.side;
    const m15Blocks = m15.snap.side !== "flat" && m15.snap.side !== candidate;
    const lv = levelsFor(candidate);
    if (m15Blocks) {
      upcoming = {
        ready: false,
        side: candidate,
        label: `Forming ${candidate === "long" ? "BUY" : "SELL"} blocked by M15`,
        watchFor: `M15 to stop opposing (now ${m15.snap.side}) and M1 to flip ${candidate}`,
        invalidateIf: `M5 flips away from ${candidate} or M1 trend keeps fighting`,
        provisionalEntry: price,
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
        provisionalEntry: price,
        provisionalStop: lv.stop,
        provisionalTakeProfit: lv.takeProfit,
      };
    }
  } else if (side === "flat" && m5.snap.side === "flat") {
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
