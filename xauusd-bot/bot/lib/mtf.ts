import { computeSignal, fetchBars, type Signal, type SignalSide } from "./market.js";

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
 * Live/entry-focused MTF:
 * - M5 + M1 must agree to take a trade (get in on the move)
 * - M15 must not oppose (same side or flat OK)
 * - H1 is context: support = full size confidence; oppose = counter-trend scalp note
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

  confidence = Math.max(0.2, Math.min(0.95, Math.round(confidence * 100) / 100));

  // Tighter stops from M5 ATR for live LTF entries.
  const price = m1.signal.price;
  const atr = m5.signal.indicators.atr14;
  const stopDist = atr * 1.5;
  const tpDist = atr * 2.2;
  const suggestedStop =
    side === "long"
      ? Math.round((price - stopDist) * 100) / 100
      : side === "short"
        ? Math.round((price + stopDist) * 100) / 100
        : null;
  const suggestedTakeProfit =
    side === "long"
      ? Math.round((price + tpDist) * 100) / 100
      : side === "short"
        ? Math.round((price - tpDist) * 100) / 100
        : null;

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
    primary,
  };
}
