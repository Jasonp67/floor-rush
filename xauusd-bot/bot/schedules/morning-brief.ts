import { defineSchedule } from "@grok/agent-sdk/schedules";

/**
 * Weekday morning gold brief. Schedules never auto-fire under `agent-sdk dev`.
 * Trigger locally with: POST /v1/dev/schedules/morning-brief
 */
export default defineSchedule({
  cron: "0 8 * * 1-5",
  markdown:
    "Run a short XAUUSD morning brief for paper trading: call get_market_brief, then summarize price, top news drivers/overallBias/caution, signal side/confidence, alignment, recommended action and size, and stops. Keep it paper-only — not financial advice.",
});
