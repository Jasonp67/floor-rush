/** Paper-trading portfolio stored in host.kv. */

export type PositionSide = "long" | "short";

export type Position = {
  id: string;
  symbol: "XAUUSD";
  side: PositionSide;
  ounces: number;
  entryPrice: number;
  stopLoss: number | null;
  takeProfit: number | null;
  openedAt: string;
  note: string | null;
};

export type ClosedTrade = {
  id: string;
  side: PositionSide;
  ounces: number;
  entryPrice: number;
  exitPrice: number;
  pnlUsd: number;
  openedAt: string;
  closedAt: string;
  reason: string;
};

export type Portfolio = {
  cashUsd: number;
  startingCashUsd: number;
  open: Position[];
  closed: ClosedTrade[];
  updatedAt: string;
};

export const DEFAULT_STARTING_CASH = 10_000;
export const PORTFOLIO_KV_KEY = "xauusd:paper-portfolio";

export function emptyPortfolio(startingCashUsd = DEFAULT_STARTING_CASH): Portfolio {
  return {
    cashUsd: startingCashUsd,
    startingCashUsd,
    open: [],
    closed: [],
    updatedAt: new Date().toISOString(),
  };
}

export function isPortfolio(value: unknown): value is Portfolio {
  if (!value || typeof value !== "object") return false;
  const p = value as Portfolio;
  return (
    typeof p.cashUsd === "number" &&
    typeof p.startingCashUsd === "number" &&
    Array.isArray(p.open) &&
    Array.isArray(p.closed)
  );
}

export function unrealizedPnl(position: Position, markPrice: number): number {
  const diff =
    position.side === "long"
      ? markPrice - position.entryPrice
      : position.entryPrice - markPrice;
  return roundMoney(diff * position.ounces);
}

export function equity(portfolio: Portfolio, markPrice: number): number {
  const openPnl = portfolio.open.reduce((sum, pos) => sum + unrealizedPnl(pos, markPrice), 0);
  return roundMoney(portfolio.cashUsd + openPnl);
}

export function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

export function newPositionId(): string {
  return `pos_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
