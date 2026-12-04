import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { computeSignal, fetchBars } from "../lib/market.js";

export default defineTool({
  description:
    "Compute a mechanical XAUUSD trading signal from EMA12/EMA26 crossover, RSI14, and ATR14 on hourly gold futures bars. Returns side, confidence, stops, and rationale.",
  effect: "read",
  inputSchema: z.object({
    range: z
      .enum(["5d", "1mo", "3mo"])
      .optional()
      .describe("Yahoo chart range for hourly bars. Default 1mo."),
  }),
  async execute({ range }) {
    const bars = await fetchBars(range ?? "1mo", "1h");
    const signal = computeSignal(bars);
    return {
      ...signal,
      barsUsed: bars.length,
      interval: "1h",
      disclaimer:
        "Rule-based signal for paper trading. Not financial advice. Confirm with get_quote before paper_trade.",
    };
  },
});
