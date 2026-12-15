/** Market data + indicator helpers for XAUUSD (COMEX gold futures proxy). */

export type Bar = {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
};

export type Quote = {
  symbol: string;
  label: string;
  price: number;
  currency: string;
  changePercent: number | null;
  asOf: string;
  source: string;
};

export type SignalSide = "long" | "short" | "flat";

export type Signal = {
  symbol: string;
  side: SignalSide;
  confidence: number;
  price: number;
  asOf: string;
  rationale: string[];
  indicators: {
    emaFast: number;
    emaSlow: number;
    rsi14: number;
    atr14: number;
  };
  suggestedStop: number | null;
  suggestedTakeProfit: number | null;
};

const YAHOO_SYMBOL = "GC=F";
const YAHOO_LABEL = "XAUUSD (COMEX gold futures GC=F proxy)";

function round(n: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

export function ema(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const out: number[] = [];
  let prev = values[0]!;
  for (let i = 0; i < values.length; i++) {
    const v = values[i]!;
    prev = i === 0 ? v : v * k + prev * (1 - k);
    out.push(prev);
  }
  return out;
}

function rsi(values: number[], period = 14): number {
  if (values.length <= period) return 50;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = values[i]! - values[i - 1]!;
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < values.length; i++) {
    const diff = values[i]! - values[i - 1]!;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

export function atr(bars: Bar[], period = 14): number {
  if (bars.length < 2) return 0;
  const trs: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const cur = bars[i]!;
    const prev = bars[i - 1]!;
    trs.push(
      Math.max(
        cur.high - cur.low,
        Math.abs(cur.high - prev.close),
        Math.abs(cur.low - prev.close),
      ),
    );
  }
  const slice = trs.slice(-period);
  if (slice.length === 0) return 0;
  return slice.reduce((a, b) => a + b, 0) / slice.length;
}

type YahooChart = {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
        currency?: string;
        regularMarketTime?: number;
        regularMarketChangePercent?: number;
        symbol?: string;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
    error?: { description?: string };
  };
};

async function fetchYahooChart(range: string, interval: string): Promise<YahooChart> {
  const url =
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(YAHOO_SYMBOL)}` +
    `?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "xauusd-bot/1.0 (paper-trading agent)",
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    throw new Error(`Market data request failed (${res.status})`);
  }
  return (await res.json()) as YahooChart;
}

export async function fetchQuote(): Promise<Quote> {
  const data = await fetchYahooChart("1d", "1m");
  const result = data.chart?.result?.[0];
  const meta = result?.meta;
  const price = meta?.regularMarketPrice;
  if (typeof price !== "number" || !Number.isFinite(price)) {
    throw new Error(data.chart?.error?.description ?? "No quote available for gold");
  }
  const asOfSec = meta?.regularMarketTime ?? Math.floor(Date.now() / 1000);
  return {
    symbol: "XAUUSD",
    label: YAHOO_LABEL,
    price: round(price),
    currency: meta?.currency ?? "USD",
    changePercent:
      typeof meta?.regularMarketChangePercent === "number"
        ? round(meta.regularMarketChangePercent, 3)
        : null,
    asOf: new Date(asOfSec * 1000).toISOString(),
    source: `yahoo:${YAHOO_SYMBOL}`,
  };
}

export async function fetchBars(range = "1mo", interval = "1h"): Promise<Bar[]> {
  const data = await fetchYahooChart(range, interval);
  const result = data.chart?.result?.[0];
  const timestamps = result?.timestamp ?? [];
  const quote = result?.indicators?.quote?.[0];
  if (!quote || timestamps.length === 0) {
    throw new Error(data.chart?.error?.description ?? "No bars available for gold");
  }
  const bars: Bar[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    const open = quote.open?.[i];
    const high = quote.high?.[i];
    const low = quote.low?.[i];
    const close = quote.close?.[i];
    if (
      typeof open !== "number" ||
      typeof high !== "number" ||
      typeof low !== "number" ||
      typeof close !== "number"
    ) {
      continue;
    }
    bars.push({
      time: new Date(timestamps[i]! * 1000).toISOString(),
      open: round(open),
      high: round(high),
      low: round(low),
      close: round(close),
      volume: typeof quote.volume?.[i] === "number" ? quote.volume[i]! : null,
    });
  }
  if (bars.length < 30) {
    throw new Error(`Not enough bars for analysis (${bars.length})`);
  }
  return bars;
}

export function computeSignal(bars: Bar[]): Signal {
  const closes = bars.map((b) => b.close);
  const fastPeriod = 12;
  const slowPeriod = 26;
  const fast = ema(closes, fastPeriod);
  const slow = ema(closes, slowPeriod);
  const emaFast = fast[fast.length - 1]!;
  const emaSlow = slow[slow.length - 1]!;
  const prevFast = fast[fast.length - 2]!;
  const prevSlow = slow[slow.length - 2]!;
  const rsi14 = rsi(closes, 14);
  const atr14 = atr(bars, 14);
  const price = closes[closes.length - 1]!;
  const crossedUp = prevFast <= prevSlow && emaFast > emaSlow;
  const crossedDown = prevFast >= prevSlow && emaFast < emaSlow;
  const trendUp = emaFast > emaSlow;
  const trendDown = emaFast < emaSlow;

  const rationale: string[] = [];
  let side: SignalSide = "flat";
  let confidence = 0.35;

  if (crossedUp && rsi14 < 70) {
    side = "long";
    confidence = 0.72;
    rationale.push("EMA12 crossed above EMA26 (bullish momentum).");
  } else if (crossedDown && rsi14 > 30) {
    side = "short";
    confidence = 0.72;
    rationale.push("EMA12 crossed below EMA26 (bearish momentum).");
  } else if (trendUp && rsi14 < 65) {
    side = "long";
    confidence = 0.55;
    rationale.push("Price trend is up (EMA12 > EMA26).");
  } else if (trendDown && rsi14 > 35) {
    side = "short";
    confidence = 0.55;
    rationale.push("Price trend is down (EMA12 < EMA26).");
  } else {
    rationale.push("No clear EMA trend edge; stay flat.");
  }

  if (rsi14 >= 70) {
    rationale.push(`RSI14 is overbought at ${round(rsi14)}.`);
    if (side === "long") {
      confidence = Math.max(0.25, confidence - 0.2);
    }
  } else if (rsi14 <= 30) {
    rationale.push(`RSI14 is oversold at ${round(rsi14)}.`);
    if (side === "short") {
      confidence = Math.max(0.25, confidence - 0.2);
    }
  } else {
    rationale.push(`RSI14 is neutral at ${round(rsi14)}.`);
  }

  const stopDist = atr14 * 1.5;
  const tpDist = atr14 * 2.5;
  const suggestedStop =
    side === "long"
      ? round(price - stopDist)
      : side === "short"
        ? round(price + stopDist)
        : null;
  const suggestedTakeProfit =
    side === "long"
      ? round(price + tpDist)
      : side === "short"
        ? round(price - tpDist)
        : null;

  return {
    symbol: "XAUUSD",
    side,
    confidence: round(confidence, 2),
    price: round(price),
    asOf: bars[bars.length - 1]!.time,
    rationale,
    indicators: {
      emaFast: round(emaFast),
      emaSlow: round(emaSlow),
      rsi14: round(rsi14),
      atr14: round(atr14),
    },
    suggestedStop,
    suggestedTakeProfit,
  };
}
