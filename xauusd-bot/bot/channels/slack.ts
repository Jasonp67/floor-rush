import { slackChannel } from "@grok/agent-sdk/channels/slack";

/**
 * Phone-friendly surface: DM the bot from the Slack mobile app while you trade.
 * Create tokens with: npx @grok/agent-sdk@0.7.7 slack create --dir . --name "XAUUSD Bot"
 * Env: XAUUSD_BOT_SLACK_BOT_TOKEN + XAUUSD_BOT_SLACK_APP_TOKEN
 */
export default slackChannel({
  envPrefix: "XAUUSD_BOT",
  suggestedPrompts: [
    {
      title: "Trade ticket",
      message: "Give me a phone-ready XAUUSD trade ticket with entry, SL, TP, and size.",
    },
    {
      title: "Should I trade?",
      message: "Should I paper-trade XAUUSD right now? Use the market brief.",
    },
    {
      title: "News check",
      message: "What news could move gold before I enter a trade?",
    },
  ],
});
