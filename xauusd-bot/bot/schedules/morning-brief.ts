import { defineSchedule } from "@grok/agent-sdk/schedules";

/**
 * Weekday morning gold brief. Schedules never auto-fire under `agent-sdk dev`.
 * Trigger locally with: POST /v1/dev/schedules/morning-brief
 */
export default defineSchedule({
  cron: "0 8 * * 1-5",
  markdown:
    "Run a short XAUUSD morning brief for paper trading: call get_news, get_quote, and get_signal. Summarize (1) top gold-moving headlines and overallBias/caution, (2) price, (3) signal side/confidence/stop/take-profit, and (4) whether news and tech agree. Keep it paper-only — not financial advice.",
});
