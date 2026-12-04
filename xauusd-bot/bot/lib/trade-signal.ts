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
  newsBias: string;
  caution: string | null;
  rationale: string[];
  headlines: string[];
  copyPaste: string;
  disclaimer: string;
};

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
  const lines = [
    `XAUUSD ${orderType}`,
    entry != null ? `Entry ~ ${entry}` : "No entry (flat/wait)",
    stopLoss != null ? `SL ${stopLoss}` : null,
    takeProfit != null ? `TP ${takeProfit}` : null,
    `Size ${volumeOz} oz (~${(volumeOz / 100).toFixed(3)} lots)`,
    `Action ${brief.action} | conf ${brief.signal.confidence} | news ${brief.news.overallBias}`,
    brief.alignmentNote,
    brief.news.caution,
    "PAPER SIGNAL — confirm in your broker app. Not financial advice.",
  ].filter(Boolean);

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
    newsBias: brief.news.overallBias,
    caution: brief.news.caution,
    rationale: brief.signal.rationale,
    headlines: brief.news.items.slice(0, 3).map((i) => i.title),
    copyPaste: lines.join("\n"),
    disclaimer:
      "Signal for manual or paper use only. Does not place live broker orders. Not financial advice.",
  };
}

export async function buildTradeSignal(newsLimit = 6): Promise<TradeSignalTicket> {
  const brief = await buildMarketBrief(newsLimit);
  return toTradeSignal(brief);
}
