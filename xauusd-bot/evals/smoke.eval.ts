import { defineEval } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  description: "Asks for the latest XAUUSD quote and uses get_quote.",
  async test(t) {
    await t.send("What is the latest XAUUSD gold price? Use your quote tool.");
    t.succeeded();
    t.calledTool("get_quote");
  },
});
