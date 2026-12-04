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
      suggestedOunces: 0.5,
      reason: "H1/M15/M5 aligned but M1 lagging — half size on pullback entry.",
    };
  }
  if (args.alignment === "agree" && args.confidence >= 0.7) {
    return {
      suggestedOunces: 1.5,
      reason: "Full MTF + news agreement with a strong signal.",
    };
  }
  if (args.alignment === "agree") {
    return {
      suggestedOunces: 1,
      reason: "MTF and news agree.",
    };
  }
  return {
    suggestedOunces: 0.75,
    reason: "Neutral news backdrop with MTF setup — standard small size.",
  };
}

export async function buildMarketBrief(limit = 6): Promise<MarketBrief> {
  const [quote, news, mtf] = await Promise.all([
    fetchQuote(),
    fetchGoldNews(limit),
    computeMultiTimeframeSetup(),
  ]);

  const signal = {
    ...mtf.primary,
    price: quote.price,
  };

  const alignment = alignmentFor(news.overallBias, signal.side);
  const size = planSize({
    side: signal.side,
    confidence: signal.confidence,
    caution: news.caution,
    alignment,
    entryAligned: mtf.entryAligned,
  });

  let action: MarketBrief["action"] = "stay_flat";
  let alignmentNote = "No clear combined edge.";

  if (signal.side === "flat") {
    action = "stay_flat";
    alignmentNote = mtf.rationale[0] ?? "Multi-timeframe stack is not aligned.";
    if (!mtf.structureAligned && mtf.biasSide !== "flat") {
      action = "wait";
      alignmentNote = `H1 bias ${mtf.biasSide} but M15 not confirmed — wait.`;
    } else if (mtf.structureAligned && !mtf.triggerAligned) {
      action = "wait";
      alignmentNote = `H1+M15 ${mtf.biasSide}, waiting for M5 trigger.`;
    }
  } else if (news.caution && alignment === "conflict") {
    action = "wait";
    alignmentNote = "Wait: caution headlines conflict with the MTF technical side.";
  } else if (news.caution) {
    action = "wait";
    alignmentNote = "Wait or tiny probe: elevated Fed/jobs/inflation/geopolitics headlines.";
  } else if (alignment === "conflict") {
    action = "wait";
    alignmentNote = `Conflict: news bias is ${news.overallBias} but MTF is ${signal.side}.`;
  } else if (signal.side === "long") {
    action = "open_long";
    alignmentNote = mtf.entryAligned
      ? "MTF aligned long (H1/M15/M5/M1)."
      : "MTF long on H1/M15/M5 — enter on M1 pullback.";
  } else {
    action = "open_short";
    alignmentNote = mtf.entryAligned
      ? "MTF aligned short (H1/M15/M5/M1)."
      : "MTF short on H1/M15/M5 — enter on M1 pullback.";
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
  };
}
