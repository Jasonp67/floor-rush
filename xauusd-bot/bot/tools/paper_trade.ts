import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { fetchQuote } from "../lib/market.js";
import {
  PORTFOLIO_KV_KEY,
  emptyPortfolio,
  isPortfolio,
  newPositionId,
  roundMoney,
  unrealizedPnl,
  type Portfolio,
  type PositionSide,
} from "../lib/portfolio.js";

type TradeResult = {
  ok: boolean;
  action: string;
  portfolio: Portfolio;
  markPrice: number;
  message: string;
  trade?: {
    id: string;
    side: PositionSide;
    ounces: number;
    entryPrice: number;
    exitPrice?: number;
    pnlUsd?: number;
    stopLoss?: number | null;
    takeProfit?: number | null;
    openedAt: string;
    closedAt?: string;
    reason?: string;
    note?: string | null;
    symbol?: "XAUUSD";
  };
};

async function loadPortfolio(ctx: {
  host: { kv: { get(key: string): Promise<unknown> } };
}): Promise<Portfolio> {
  const raw = await ctx.host.kv.get(PORTFOLIO_KV_KEY);
  if (isPortfolio(raw)) return raw;
  return emptyPortfolio();
}

async function savePortfolio(
  ctx: { host: { kv: { put(key: string, value: Portfolio): Promise<void> } } },
  portfolio: Portfolio,
): Promise<void> {
  portfolio.updatedAt = new Date().toISOString();
  await ctx.host.kv.put(PORTFOLIO_KV_KEY, portfolio);
}

export default defineTool({
  description:
    "Paper-trade XAUUSD only (no real money). Actions: open long/short, close a position, or reset the virtual account. Uses the live gold futures mark price.",
  effect: "write",
  inputSchema: z.object({
    action: z.enum(["open", "close", "reset"]),
    side: z.enum(["long", "short"]).optional().describe("Required for open."),
    ounces: z
      .number()
      .positive()
      .max(50)
      .optional()
      .describe("Position size in troy ounces. Default 1. Max 50."),
    stopLoss: z.number().positive().optional(),
    takeProfit: z.number().positive().optional(),
    positionId: z.string().optional().describe("Required for close when multiple positions are open."),
    note: z.string().max(200).optional(),
    startingCashUsd: z
      .number()
      .min(100)
      .max(1_000_000)
      .optional()
      .describe("Only for reset. Default 10000."),
  }),
  dryRunResult: {
    ok: true,
    action: "dry-run",
    markPrice: 0,
    message: "Dry run: paper trade not executed.",
    portfolio: emptyPortfolio(),
  },
  async execute(input, ctx): Promise<TradeResult> {
    const quote = await fetchQuote();
    const markPrice = quote.price;

    if (input.action === "reset") {
      const portfolio = emptyPortfolio(input.startingCashUsd);
      await savePortfolio(ctx, portfolio);
      return {
        ok: true,
        action: "reset",
        markPrice,
        portfolio,
        message: `Paper account reset to $${portfolio.cashUsd.toFixed(2)}.`,
      };
    }

    const portfolio = await loadPortfolio(ctx);

    if (input.action === "open") {
      if (!input.side) {
        return {
          ok: false,
          action: "open",
          markPrice,
          portfolio,
          message: "side is required for open (long or short).",
        };
      }
      const ounces = input.ounces ?? 1;
      const notional = roundMoney(markPrice * ounces);
      if (notional > portfolio.cashUsd) {
        return {
          ok: false,
          action: "open",
          markPrice,
          portfolio,
          message: `Insufficient paper cash. Need ~$${notional} for ${ounces} oz at $${markPrice}; have $${portfolio.cashUsd}.`,
        };
      }
      const side = input.side as PositionSide;
      const position = {
        id: newPositionId(),
        symbol: "XAUUSD" as const,
        side,
        ounces,
        entryPrice: markPrice,
        stopLoss: input.stopLoss ?? null,
        takeProfit: input.takeProfit ?? null,
        openedAt: new Date().toISOString(),
        note: input.note ?? null,
      };
      // Reserve notional in cash for margin-style paper accounting.
      portfolio.cashUsd = roundMoney(portfolio.cashUsd - notional);
      portfolio.open.push(position);
      await savePortfolio(ctx, portfolio);
      return {
        ok: true,
        action: "open",
        markPrice,
        portfolio,
        trade: position,
        message: `Opened paper ${side} ${ounces} oz XAUUSD @ $${markPrice}.`,
      };
    }

    // close
    if (portfolio.open.length === 0) {
      return {
        ok: false,
        action: "close",
        markPrice,
        portfolio,
        message: "No open paper positions to close.",
      };
    }
    let idx = 0;
    if (input.positionId) {
      idx = portfolio.open.findIndex((p) => p.id === input.positionId);
      if (idx < 0) {
        return {
          ok: false,
          action: "close",
          markPrice,
          portfolio,
          message: `Position ${input.positionId} not found.`,
        };
      }
    } else if (portfolio.open.length > 1) {
      return {
        ok: false,
        action: "close",
        markPrice,
        portfolio,
        message: "Multiple open positions; pass positionId to close one.",
      };
    }

    const [position] = portfolio.open.splice(idx, 1);
    if (!position) {
      return {
        ok: false,
        action: "close",
        markPrice,
        portfolio,
        message: "Position lookup failed.",
      };
    }
    const pnl = unrealizedPnl(position, markPrice);
    const returnedNotional = roundMoney(position.entryPrice * position.ounces);
    portfolio.cashUsd = roundMoney(portfolio.cashUsd + returnedNotional + pnl);
    const closed = {
      id: position.id,
      side: position.side,
      ounces: position.ounces,
      entryPrice: position.entryPrice,
      exitPrice: markPrice,
      pnlUsd: pnl,
      openedAt: position.openedAt,
      closedAt: new Date().toISOString(),
      reason: input.note ?? "manual close",
    };
    portfolio.closed = [closed, ...portfolio.closed].slice(0, 50);
    await savePortfolio(ctx, portfolio);
    return {
      ok: true,
      action: "close",
      markPrice,
      portfolio,
      trade: closed,
      message: `Closed paper ${position.side} ${position.ounces} oz @ $${markPrice}. PnL $${pnl.toFixed(2)}.`,
    };
  },
});
