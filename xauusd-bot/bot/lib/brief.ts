import { highImpactStandAside } from "./calendar.js";
import { fetchQuote, type Signal } from "./market.js";
import { computeMultiTimeframeSetup, type MtfSetup } from "./mtf.js";
import { fetchGoldNews, type GoldBias, type NewsBrief } from "./news.js";

export type Alignment = "agree" | "conflict" | "neutral";

export type SizePlan = {
  suggestedOunces: number;
  reason: string;
};

export type MarketBrief = {
  asOf: string;
  quote: Awaited<ReturnType<typeof fetchQuote>>;
  news: NewsBrief;
  mtf: MtfSetup;
  signal: Signal & { barsUsed: number; interval: string };
  alignment: Alignment;
  alignmentNote: string;
  size: SizePlan;
  action: "open_long" | "open_short" | "stay_flat" | "wait";
  summary: string;
  /** HIGH-impact calendar stand-aside (±45m FOMC/CPI/NFP/PCE). */
  calendarStandAside: string | null;
};

function alignmentFor(newsBias: GoldBias, side: Signal["side"]): Alignment {
  if (side === "flat" || newsBias === "unclear" || newsBias === "mixed") return "neutral";
  if (side === "long" && newsBias === "bullish") return "agree";
  if (side === "short" && newsBias === "bearish") return "agree";
  return "conflict";
}

export function planSize(args: {
  side: Signal["side"];
  confidence: number;
  caution: string | null;
  alignment: Alignment;
  entryAligned: boolean;
  qualityLabel?: "A" | "B" | "C" | "F";
  entryStyle?: string;
  volRegime?: string;
}): SizePlan {
  if (args.side === "flat") {
    return { suggestedOunces: 0, reason: "Signal is flat — no new paper risk." };
  }
  if (args.caution && args.alignment === "conflict") {
    return {
      suggestedOunces: 0,
      reason: "Headline caution plus news/tech conflict — wait or stay flat.",
    };
  }
  if (args.entryStyle === "chase") {
    return {
      suggestedOunces: 0,
      reason: "Chase entry filtered — wait for pullback to M5 EMA.",
    };
  }
  if (args.caution) {
    return {
      suggestedOunces: 0.25,
      reason: "Elevated headline risk — use a small probe size only if the user insists.",
    };
  }
  if (args.alignment === "conflict") {
    return {
      suggestedOunces: 0.5,
      reason: "News and technicals disagree — half size if trading anyway.",
    };
  }
  if (!args.entryAligned) {
    return {
      suggestedOunces: 0,
      reason: "Waiting for M1 to confirm M5 — no entry yet.",
    };
  }
  if (args.volRegime === "extreme") {
    return {
      suggestedOunces: 0.25,
      reason: "Extreme M5 volatility — minimum size only.",
    };
  }
  if (args.qualityLabel === "A" && args.alignment === "agree") {
    return {
      suggestedOunces: 1,
      reason: "A-quality pullback/trend entry with news agreement.",
    };
  }
  if (args.qualityLabel === "A" || (args.alignment === "agree" && args.confidence >= 0.7)) {
    return {
      suggestedOunces: 0.75,
      reason: "High-quality M1+M5 entry.",
    };
  }
  if (args.alignment === "agree" || args.qualityLabel === "B") {
    return {
      suggestedOunces: 0.5,
      reason: "B-quality live entry — standard small size.",
    };
  }
  return {
    suggestedOunces: 0.35,
    reason: "Lower-quality setup — reduced size.",
  };
}

export async function buildMarketBrief(limit = 6): Promise<MarketBrief> {
  const [quote, news, mtf, calAside] = await Promise.all([
    fetchQuote(),
    fetchGoldNews(limit),
    computeMultiTimeframeSetup(),
    highImpactStandAside(new Date(), 45),
  ]);

  const signal = {
    ...mtf.primary,
    price: quote.price,
  };

  const alignment = alignmentFor(news.overallBias, signal.side);
  let size = planSize({
    side: signal.side,
    confidence: signal.confidence,
    caution: news.caution,
    alignment,
    entryAligned: mtf.entryAligned,
    qualityLabel: mtf.strategy.qualityLabel,
    entryStyle: mtf.strategy.entryStyle,
    volRegime: mtf.strategy.volRegime,
  });

  let action: MarketBrief["action"] = "stay_flat";
  let alignmentNote = "No clear combined edge.";

  if (calAside.active) {
    action = "wait";
    alignmentNote = calAside.note ?? "Calendar stand-aside around HIGH print.";
    size = { suggestedOunces: 0, reason: "Calendar stand-aside — no new risk into the print." };
  } else if (signal.side === "flat") {
    action = "wait";
    alignmentNote =
      mtf.strategy.officialBlockReason ??
      mtf.rationale.find((r) => r.includes("wait") || r.includes("flat") || r.includes("opposing") || r.includes("Edge gate")) ??
      "Waiting for M1+M5 live entry alignment.";
  } else if (news.caution && alignment === "conflict") {
    action = "wait";
    alignmentNote = "Wait: caution headlines conflict with the live M1/M5 side.";
  } else if (news.caution) {
    action = "wait";
    alignmentNote = "Wait or tiny probe: elevated Fed/jobs/inflation/geopolitics headlines.";
  } else if (alignment === "conflict") {
    action = "wait";
    alignmentNote = `Conflict: news bias is ${news.overallBias} but live entry is ${signal.side}.`;
  } else if (!mtf.strategy.officialOk) {
    action = "wait";
    alignmentNote =
      mtf.strategy.officialBlockReason ??
      `Edge gate closed (score ${mtf.strategy.edgeScore}) — no official ticket.`;
  } else if (signal.side === "long") {
    action = "open_long";
    alignmentNote = `Official BUY · edge ${mtf.strategy.edgeScore} · Q${mtf.strategy.qualityLabel} · ${mtf.strategy.entryStyle}${
      mtf.h1Supports ? " · H1 supports" : ""
    }.`;
  } else {
    action = "open_short";
    alignmentNote = `Official SELL · edge ${mtf.strategy.edgeScore} · Q${mtf.strategy.qualityLabel} · ${mtf.strategy.entryStyle}${
      mtf.h1Supports ? " · H1 supports" : ""
    }.`;
  }

  const summary =
    `XAUUSD ~$${quote.price} | ${mtf.stackLine} | news ${news.overallBias} | ${action} | size ${size.suggestedOunces} oz`;

  return {
    asOf: new Date().toISOString(),
    quote,
    news,
    mtf,
    signal,
    alignment,
    alignmentNote,
    size,
    action,
    summary,
    calendarStandAside: calAside.active ? calAside.note : null,
  };
}
