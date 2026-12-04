import { buildMarketBrief, type MarketBrief } from "./brief.js";

/** Broker / phone-app friendly order ticket (not a live order). */
export type TradeSignalTicket = {
  schema: "xauusd-bot.trade-signal.v1";
  asOf: string;
  symbol: "XAUUSD";
  /** MT5-style order side. */
  orderType: "BUY" | "SELL" | "FLAT";
  action: MarketBrief["action"];
  entry: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  /** Suggested size in troy ounces (paper). */
  volumeOz: number;
  /** Approximate lots if 1 lot ≈ 100 oz (common FX gold contract). */
  volumeLotsApprox: number;
  confidence: number;
  alignment: MarketBrief["alignment"];
  /** Technical bias from EMA/RSI. */
  techBias: "bullish" | "bearish" | "neutral";
  /** News/macro bias for gold. */
  newsBias: string;
  /** Combined stance after news + tech + caution. */
  combinedBias: "bullish" | "bearish" | "neutral" | "conflict";
  biasSummary: string;
  /** Short plain-language strategy explanation for phone use. */
  strategy: string;
  caution: string | null;
  rationale: string[];
  headlines: string[];
  drivers: string[];
  copyPaste: string;
  disclaimer: string;
};

const STRATEGY_BLURB =
  "Strategy: hourly EMA12/EMA26 trend + RSI14 filter; ATR14 sets SL (~1.5x) and TP (~2.5x). " +
  "News (Fed/USD/inflation/jobs/geopolitics) must not fight the side — if it does, wait or cut size.";

function techBiasFrom(side: MarketBrief["signal"]["side"]): TradeSignalTicket["techBias"] {
  if (side === "long") return "bullish";
  if (side === "short") return "bearish";
  return "neutral";
}

function combinedBiasFrom(brief: MarketBrief): TradeSignalTicket["combinedBias"] {
  if (brief.alignment === "conflict") return "conflict";
  if (brief.action === "open_long") return "bullish";
  if (brief.action === "open_short") return "bearish";
  return "neutral";
}

function biasSummary(brief: MarketBrief, tech: TradeSignalTicket["techBias"], combined: TradeSignalTicket["combinedBias"]): string {
  const ind = brief.signal.indicators;
  const parts = [
    `Tech ${tech} (EMA12 ${ind.emaFast} vs EMA26 ${ind.emaSlow}, RSI ${ind.rsi14})`,
    `News ${brief.news.overallBias}` +
      (brief.news.drivers.length ? ` [${brief.news.drivers.slice(0, 3).join(", ")}]` : ""),
    `Combined ${combined}`,
    brief.alignmentNote,
  ];
  if (brief.news.caution) parts.push("Caution: elevated headline risk");
  return parts.map((p) => p.replace(/\.\s*$/, "")).join(". ") + ".";
}

export function toTradeSignal(brief: MarketBrief): TradeSignalTicket {
  const orderType =
    brief.action === "open_long"
      ? "BUY"
      : brief.action === "open_short"
        ? "SELL"
        : "FLAT";
  const volumeOz = brief.size.suggestedOunces;
  const entry = orderType === "FLAT" ? null : brief.quote.price;
  const stopLoss = orderType === "FLAT" ? null : brief.signal.suggestedStop;
  const takeProfit = orderType === "FLAT" ? null : brief.signal.suggestedTakeProfit;
  const techBias = techBiasFrom(brief.signal.side);
  const combinedBias = combinedBiasFrom(brief);
  const summary = biasSummary(brief, techBias, combinedBias);
  const strategyWhy =
    brief.signal.rationale.length > 0
      ? `Why now: ${brief.signal.rationale.join(" ")}`
      : "Why now: no clear technical edge.";
  const sizeWhy = brief.size.reason;

  const lines = [
    `XAUUSD ${orderType}`,
    entry != null ? `Entry ~ ${entry}` : "No entry (flat/wait)",
    stopLoss != null ? `SL ${stopLoss}` : null,
    takeProfit != null ? `TP ${takeProfit}` : null,
    `Size ${volumeOz} oz (~${(volumeOz / 100).toFixed(3)} lots) — ${sizeWhy}`,
    `Conf ${brief.signal.confidence} | Action ${brief.action}`,
    "",
    `BIAS: tech ${techBias} | news ${brief.news.overallBias} | combined ${combinedBias}`,
    summary,
    "",
    "STRATEGY",
    STRATEGY_BLURB,
    strategyWhy,
    brief.news.caution ? `Risk: ${brief.news.caution}` : null,
    brief.news.items[0] ? `Headline: ${brief.news.items[0].title}` : null,
    "",
    "PAPER SIGNAL — confirm in your broker app. Not financial advice.",
  ].filter((line) => line !== null);

  return {
    schema: "xauusd-bot.trade-signal.v1",
    asOf: brief.asOf,
    symbol: "XAUUSD",
    orderType,
    action: brief.action,
    entry,
    stopLoss,
    takeProfit,
    volumeOz,
    volumeLotsApprox: Math.round((volumeOz / 100) * 1000) / 1000,
    confidence: brief.signal.confidence,
    alignment: brief.alignment,
    techBias,
    newsBias: brief.news.overallBias,
    combinedBias,
    biasSummary: summary,
    strategy: `${STRATEGY_BLURB} ${strategyWhy} ${sizeWhy}`,
    caution: brief.news.caution,
    rationale: brief.signal.rationale,
    headlines: brief.news.items.slice(0, 3).map((i) => i.title),
    drivers: brief.news.drivers,
    copyPaste: lines.join("\n"),
    disclaimer:
      "Signal for manual or paper use only. Does not place live broker orders. Not financial advice.",
  };
}

export async function buildTradeSignal(newsLimit = 6): Promise<TradeSignalTicket> {
  const brief = await buildMarketBrief(newsLimit);
  return toTradeSignal(brief);
}
