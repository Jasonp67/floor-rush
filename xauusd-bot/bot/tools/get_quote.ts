import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { fetchQuote } from "../lib/market.js";

export default defineTool({
  description:
    "Get the latest XAUUSD gold price quote (COMEX GC=F futures proxy). Use before advising on entries or sizing.",
  effect: "read",
  inputSchema: z.object({}),
  async execute() {
    const quote = await fetchQuote();
    return {
      ...quote,
      disclaimer:
        "Paper-trading quote only. Not live broker XAUUSD. Not financial advice.",
    };
  },
});
