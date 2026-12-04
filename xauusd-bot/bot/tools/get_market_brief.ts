import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { buildMarketBrief } from "../lib/brief.js";

export default defineTool({
  description:
    "One-shot XAUUSD pre-trade brief: live quote + gold-moving news + EMA/RSI signal, plus alignment, suggested paper size, and action (open_long/open_short/stay_flat/wait). Prefer this before paper_trade or for 'should I trade / morning brief' questions.",
  effect: "read",
  inputSchema: z.object({
    newsLimit: z
      .number()
      .int()
      .min(3)
      .max(12)
      .optional()
      .describe("Max headlines to include. Default 6."),
  }),
  async execute({ newsLimit }) {
    const brief = await buildMarketBrief(newsLimit ?? 6);
    return {
      ...brief,
      disclaimer:
        "Paper-trading brief only. Not financial advice. Confirm with the user before paper_trade.",
    };
  },
});
