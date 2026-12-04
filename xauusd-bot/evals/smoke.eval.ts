import { defineEval } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  cases: [
    {
      id: "quote",
      description: "Asks for the latest XAUUSD quote and uses get_quote.",
      async test(t) {
        await t.send("What is the latest XAUUSD gold price? Use your quote tool.");
        t.succeeded();
        t.calledTool("get_quote");
      },
    },
    {
      id: "news",
      description: "Asks what could move gold and uses get_news.",
      async test(t) {
        await t.send(
          "Before I trade gold, what news could move XAUUSD right now? Use your news tool.",
        );
        t.succeeded();
        t.calledTool("get_news");
      },
    },
    {
      id: "brief",
      description: "Asks whether to trade and uses get_market_brief.",
      async test(t) {
        await t.send(
          "Should I paper-trade XAUUSD right now? Use your market brief tool.",
        );
        t.succeeded();
        t.calledTool("get_market_brief");
      },
    },
    {
      id: "phone-ticket",
      description: "Asks for a phone trade ticket and uses get_trade_signal.",
      async test(t) {
        await t.send(
          "I'm trading on my phone — give me an XAUUSD trade ticket I can paste into my broker. Use your trade signal tool.",
        );
        t.succeeded();
        t.calledTool("get_trade_signal");
      },
    },
    {
      id: "week-calendar",
      description: "Asks for next week's gold news calendar and uses get_week_calendar.",
      async test(t) {
        await t.send(
          "Show me next week's XAUUSD news calendar with Dublin times. Use your week calendar tool.",
        );
        t.succeeded();
        t.calledTool("get_week_calendar");
      },
    },
    {
      id: "strategy-study",
      description: "Asks which gold strategies we use and calls get_strategy_study.",
      async test(t) {
        await t.send(
          "What XAUUSD strategies are we using and which ones actually have evidence? Use your strategy study tool.",
        );
        t.succeeded();
        t.calledTool("get_strategy_study");
      },
    },
  ],
});
