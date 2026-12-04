import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { fetchQuote } from "../lib/market.js";
import {
  PORTFOLIO_KV_KEY,
  emptyPortfolio,
  equity,
  isPortfolio,
  unrealizedPnl,
} from "../lib/portfolio.js";

export default defineTool({
  description:
    "Show the paper XAUUSD portfolio: cash, open positions with unrealized PnL, closed trades, and equity vs starting balance.",
  effect: "read",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    const raw = await ctx.host.kv.get(PORTFOLIO_KV_KEY);
    const portfolio = isPortfolio(raw) ? raw : emptyPortfolio();
    const quote = await fetchQuote();
    const openMarked = portfolio.open.map((pos) => ({
      ...pos,
      markPrice: quote.price,
      unrealizedPnlUsd: unrealizedPnl(pos, quote.price),
    }));
    const totalEquity = equity(portfolio, quote.price);
    const realized = portfolio.closed.reduce((sum, t) => sum + t.pnlUsd, 0);
    return {
      markPrice: quote.price,
      asOf: quote.asOf,
      cashUsd: portfolio.cashUsd,
      equityUsd: totalEquity,
      startingCashUsd: portfolio.startingCashUsd,
      returnPct:
        Math.round(((totalEquity / portfolio.startingCashUsd - 1) * 10000)) / 100,
      realizedPnlUsd: Math.round(realized * 100) / 100,
      open: openMarked,
      closed: portfolio.closed.slice(0, 10),
      updatedAt: portfolio.updatedAt,
      disclaimer: "Paper portfolio only. No real broker account is connected.",
    };
  },
});
