import { defineSchedule } from "@grok/agent-sdk/schedules";
import { pushTradingCallback } from "../lib/callback.js";

/**
 * Weekday morning gold brief (UTC cron).
 * Builds a trade ticket and pushes it to TRADING_SIGNAL_CALLBACK_URL when set
 * (Make.com / IFTTT / Telegram / phone relay). Slack users can also DM the bot.
 */
export default defineSchedule({
  cron: "0 8 * * 1-5",
  async run({ callTool }) {
    const tool = await callTool("get_trade_signal", { newsLimit: 6 });
    await pushTradingCallback({
      source: "xauusd-bot.schedule.morning-brief",
      ok: !tool.isError,
      ticket: tool.isError ? null : tool.result,
      error: tool.isError ? tool.result : null,
    });
  },
});
