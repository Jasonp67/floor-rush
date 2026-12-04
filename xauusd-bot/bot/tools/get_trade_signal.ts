import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { buildTradeSignal } from "../lib/trade-signal.js";

export default defineTool({
  description:
    "Build a phone/broker-friendly XAUUSD trade ticket (BUY/SELL/FLAT, entry, SL, TP, size, copyPaste text) from the live market brief. For Slack replies and mobile trading — does not place live orders.",
  effect: "read",
  inputSchema: z.object({
    newsLimit: z.number().int().min(3).max(12).optional(),
  }),
  async execute({ newsLimit }) {
    return buildTradeSignal(newsLimit ?? 6);
  },
});
