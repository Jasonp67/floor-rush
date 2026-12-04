import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { buildMarketBrief } from "../lib/brief.js";

export default defineTool({
  description:
    "Return the XAUUSD strategy study card: what research supports, what to avoid, and the live quality grade (session, HTF daily bias, pullback vs chase, vol regime). Use when the user asks how we trade, what strategies are best, or wants training notes.",
  effect: "read",
  inputSchema: z.object({}),
  async execute() {
    const brief = await buildMarketBrief(5);
    const st = brief.mtf.strategy;
    return {
      schema: "xauusd-bot.strategy-study.v1",
      asOf: brief.asOf,
      live: {
        quality: st.quality,
        qualityLabel: st.qualityLabel,
        edgeScore: st.edgeScore,
        officialOk: st.officialOk,
        officialBlockReason: st.officialBlockReason,
        entryStyle: st.entryStyle,
        htfBias: st.htfBias,
        session: st.sessionLabel,
        volRegime: st.volRegime,
        weeklyOpen: st.weeklyOpen,
        swingHigh: st.swingHigh,
        swingLow: st.swingLow,
        mtfStack: brief.mtf.stackLine,
        action: brief.action,
        preferWait: st.preferWait,
        rulesApplied: st.rulesApplied,
      },
      implementedStack: [
        "Daily EMA50/200 regime filter (HTF bias)",
        "M5 trigger + M1 confirm; M15 must not oppose",
        "Prefer pullback to M5 EMA12 over chase extensions",
        "RSI stretch filter (no long ≥70 / short ≤30 on M5)",
        "Official edge gate: A/B only, HTF-aligned, score≥58 before BUY/SELL",
        "Session quality (London/overlap preferred; quiet hours stand aside)",
        "H1 swing + ATR hybrid stops; quality-scaled R targets",
        "ATR volatility regime sizing",
        "Weekly open as retest context",
        "News + economic calendar stand-aside",
      ],
      researchNotes: [
        "Academic FX literature: many technical rules collapse to time-series momentum; edges decay after costs out of sample.",
        "Large XAUUSD LTF backtests: most M1/M5 scalps, London/NY OR breakouts, and killzone templates lose after spread/slippage.",
        "Comparatively better: HTF trend + pullback, daily inside-bar / structure, trailing exits on slower charts — still not guaranteed.",
        "Avoid martingale, grids, news straddles — high ruin risk despite pretty win rates.",
        "Gold microstructure: US hours often high variance with weaker continuation after costs; liquidity better in London/overlap.",
      ],
      studyBlurb: st.studyBlurb,
      disclaimer:
        "Educational strategy study for paper/training. No strategy is ‘most profitable’ in a guaranteed sense. Not financial advice.",
    };
  },
});
