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
  ],
});
