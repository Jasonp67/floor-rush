import { computeSignal, fetchBars, fetchQuote, type Signal } from "./market.js";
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
  if (args.alignment === "agree" && args.confidence >= 0.7) {
    return {
      suggestedOunces: 1.5,
      reason: "News and technicals agree with a strong signal.",
    };
  }
  if (args.alignment === "agree") {
    return {
      suggestedOunces: 1,
      reason: "News and technicals agree.",
    };
  }
  return {
    suggestedOunces: 0.75,
    reason: "Neutral news backdrop — standard small size.",
  };
}

export async function buildMarketBrief(limit = 6): Promise<MarketBrief> {
  const [quote, news, bars] = await Promise.all([
    fetchQuote(),
    fetchGoldNews(limit),
    fetchBars("1mo", "1h"),
  ]);
  const signalBase = computeSignal(bars);
  const signal = {
    ...signalBase,
    // Prefer the live quote mark when available.
    price: quote.price,
    barsUsed: bars.length,
    interval: "1h",
  };
  const alignment = alignmentFor(news.overallBias, signal.side);
  const size = planSize({
    side: signal.side,
    confidence: signal.confidence,
    caution: news.caution,
    alignment,
  });

  let action: MarketBrief["action"] = "stay_flat";
  let alignmentNote = "No clear combined edge.";
  if (signal.side === "flat") {
    action = "stay_flat";
    alignmentNote = "Technical signal is flat.";
  } else if (news.caution && alignment === "conflict") {
    action = "wait";
    alignmentNote = "Wait: caution headlines conflict with the technical side.";
  } else if (news.caution) {
    action = "wait";
    alignmentNote = "Wait or tiny probe: elevated Fed/jobs/inflation/geopolitics headlines.";
  } else if (alignment === "conflict") {
    action = "wait";
    alignmentNote = `Conflict: news bias is ${news.overallBias} but signal is ${signal.side}.`;
  } else if (signal.side === "long") {
    action = "open_long";
    alignmentNote =
      alignment === "agree"
        ? "News bias supports the long technical signal."
        : "Technical long with a neutral news backdrop.";
  } else {
    action = "open_short";
    alignmentNote =
      alignment === "agree"
        ? "News bias supports the short technical signal."
        : "Technical short with a neutral news backdrop.";
  }

  const topHeadlines = news.items
    .slice(0, 3)
    .map((i) => i.title)
    .join(" | ");
  const summary =
    `XAUUSD ~$${quote.price} | signal ${signal.side} (${signal.confidence}) | ` +
    `news ${news.overallBias} | ${action} | size ${size.suggestedOunces} oz` +
    (topHeadlines ? ` || ${topHeadlines}` : "");

  return {
    asOf: new Date().toISOString(),
    quote,
    news,
    signal,
    alignment,
    alignmentNote,
    size,
    action,
    summary,
  };
}
