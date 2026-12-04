import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { fetchGoldNews } from "../lib/news.js";

export default defineTool({
  description:
    "Fetch recent headlines that can move XAUUSD/gold (Fed/rates, USD, yields, inflation, jobs, geopolitics, ETF flows, central-bank buying). Returns ranked items with topics, gold bias, overallBias, and a caution flag. Call before get_signal or paper_trade.",
  effect: "read",
  inputSchema: z.object({
    limit: z
      .number()
      .int()
      .min(3)
      .max(15)
      .optional()
      .describe("Max headlines to return. Default 8."),
  }),
  async execute({ limit }) {
    const brief = await fetchGoldNews(limit ?? 8);
    return {
      ...brief,
      disclaimer:
        "Automated headline scan for paper trading context. Not financial advice. Sources may lag; verify before large risk.",
    };
  },
});
