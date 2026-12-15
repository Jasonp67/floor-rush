import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { buildWeekCalendar } from "../lib/calendar.js";

export default defineTool({
  description:
    "Build the gold-relevant weekly USD economic calendar (FOMC, CPI, NFP, PCE, claims, etc.) with Europe/Dublin times, impact tags, and a copyPaste trading plan. Use for Sunday/Monday planning or when the user asks for next week's news calendar.",
  effect: "read",
  inputSchema: z.object({
    nextFullWeek: z
      .boolean()
      .optional()
      .describe(
        "If true (default), return the upcoming Mon–Sun week. If false, return a rolling 7 days from now.",
      ),
  }),
  async execute({ nextFullWeek }) {
    return buildWeekCalendar({ nextFullWeek: nextFullWeek ?? true });
  },
});
