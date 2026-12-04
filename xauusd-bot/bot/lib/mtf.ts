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
  /** Direction from H1 (bias). */
  biasSide: SignalSide;
  /** True when H1 + M15 agree on long or short. */
  structureAligned: boolean;
  /** True when M5 also agrees with bias. */
  triggerAligned: boolean;
  /** True when M1 also agrees with bias. */
  entryAligned: boolean;
  /** Final technical side after MTF filter. */
  side: SignalSide;
  confidence: number;
  suggestedStop: number | null;
  suggestedTakeProfit: number | null;
  price: number;
  stackLine: string;
  rationale: string[];
  /** Primary signal object used by brief/ticket (M15 levels + MTF side). */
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
  const structureAligned =
    biasSide !== "flat" && m15.snap.side === biasSide;
  const triggerAligned = structureAligned && m5.snap.side === biasSide;
  const entryAligned = triggerAligned && m1.snap.side === biasSide;

  const rationale: string[] = [];
  rationale.push(
    `MTF stack H1=${biasLabel(h1.snap.side)} M15=${biasLabel(m15.snap.side)} M5=${biasLabel(m5.snap.side)} M1=${biasLabel(m1.snap.side)}.`,
  );

  let side: SignalSide = "flat";
  let confidence = 0.35;

  if (biasSide === "flat") {
    rationale.push("H1 bias is flat — no multi-timeframe trade.");
  } else if (!structureAligned) {
    rationale.push(`H1 is ${biasSide} but M15 does not confirm — wait for structure.`);
  } else if (!triggerAligned) {
    rationale.push(`H1+M15 agree ${biasSide}, M5 not ready — wait for M5 trigger.`);
  } else if (!entryAligned) {
    // Allow trade when H1+M15+M5 agree; M1 lag = enter on pullback note, slightly lower conf
    side = biasSide;
    confidence = Math.min(h1.snap.confidence, m15.snap.confidence, m5.snap.confidence) - 0.05;
    rationale.push(
      `H1+M15+M5 agree ${biasSide}; M1 not aligned yet — entry on M1 pullback in trend.`,
    );
  } else {
    side = biasSide;
    confidence =
      (h1.snap.confidence + m15.snap.confidence + m5.snap.confidence + m1.snap.confidence) / 4;
    rationale.push(`Full alignment H1/M15/M5/M1 on ${biasSide}.`);
  }

  confidence = Math.max(0.2, Math.min(0.95, Math.round(confidence * 100) / 100));

  // Stops from M15 ATR (matches phone M15 trading), direction from MTF side.
  const price = m1.signal.price;
  const atr = m15.signal.indicators.atr14;
  const stopDist = atr * 1.5;
  const tpDist = atr * 2.5;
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
  const stackLine = frames
    .map((f) => `${f.tf}:${biasLabel(f.side)}`)
    .join(" ");

  const primary: Signal & { barsUsed: number; interval: string } = {
    symbol: "XAUUSD",
    side,
    confidence,
    price,
    asOf: m1.signal.asOf,
    rationale: [...rationale, ...m15.signal.rationale.slice(0, 2)],
    indicators: m15.signal.indicators,
    suggestedStop,
    suggestedTakeProfit,
    barsUsed: m15.snap.barsUsed,
    interval: "mtf:H1+M15+M5+M1",
  };

  return {
    frames,
    biasSide,
    structureAligned,
    triggerAligned,
    entryAligned,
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
