import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { buildMarketBrief } from "../lib/brief.js";
import {
  MASTERS_MAXIMS,
  ZONE_PRINCIPLES,
  ZONE_TRUTHS,
  buildZoneCheck,
} from "../lib/zone.js";

export default defineTool({
  description:
    "Return the XAUUSD strategy study card: what research supports, what to avoid, live quality grade, and Mark Douglas Trading-in-the-Zone process check. Use when the user asks how we trade, psychology/process, or training notes.",
  effect: "read",
  inputSchema: z.object({}),
  async execute() {
    const brief = await buildMarketBrief(5);
    const st = brief.mtf.strategy;
    const up = brief.mtf.upcoming;
    const hasLevels =
      (brief.signal.suggestedStop != null && brief.signal.suggestedTakeProfit != null) ||
      (up?.provisionalStop != null && up?.provisionalTakeProfit != null);
    const zoneCheck = buildZoneCheck({
      officialOk: st.officialOk,
      officialBlockReason: st.officialBlockReason,
      hasPredefinedRisk: hasLevels,
      calendarStandAside: Boolean(brief.calendarStandAside),
      entryStyle: st.entryStyle,
      qualityLabel: st.qualityLabel,
      sessionLabel: st.sessionLabel,
      preferWait: st.preferWait,
    });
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
      zone: zoneCheck,
      douglas: {
        truths: ZONE_TRUTHS,
        principles: ZONE_PRINCIPLES,
        note:
          "Edge = higher probability only. Judge ≥20 official trades. Accept SL before SEND or skip. No revenge/FOMO after FOMC/CPI.",
      },
      masters: {
        sources: ["Mark Douglas", "Bill Lipschutz", "Stanley Druckenmiller"],
        maxims: MASTERS_MAXIMS,
        note:
          "Lipschutz: € loss + structure before click. Druckenmiller: asymmetry + flat when thesis fails. Douglas: probabilities. Micro: press winners via TP not lot size.",
      },
      implementedStack: [
        "Daily EMA50/200 regime filter (HTF bias)",
        "M5 trigger + M1 confirm; M15 must not oppose",
        "Prefer pullback to M5 EMA12 over chase extensions",
        "RSI stretch filter (no long ≥70 / short ≤30 on M5)",
        "Official edge gate: H1-supported pullback both ways, Lon/OL, score≥52, Q A/B/C",
        "Session lock: London / London-NY overlap only (Asia+NY blocked — backtest)",
        "H1 swing bias + ATR hybrid stops; faster ~1.8–2.0R targets",
        "ATR volatility regime sizing",
        "Weekly open as retest context",
        "News + economic calendar ±45m stand-aside",
        "Mark Douglas zone check: objective edge, predefined risk, sample-size thinking",
      ],
      backtestNote:
        "Promoted Wed 9 Dec: swing_h1_pbOnly_lonOL_1.8R — 67 trades 29W/38L E~+0.09R after 0.12R cost (both long+short). Prior daily-HTF 2.8R stack higher E but 0 live SEND Mon–Wed. Continuation/NY/no-bias KILL. Not a guarantee.",
      researchNotes: [
        "Academic FX literature: many technical rules collapse to time-series momentum; edges decay after costs out of sample.",
        "Large XAUUSD LTF backtests: most M1/M5 scalps, London/NY OR breakouts, and killzone templates lose after spread/slippage.",
        "Momentum-swing promote: H1 bias + pullback-only Lon/OL; daily soft; faster TP to bank swings.",
        "Keep ±45m calendar stand-aside; do not move SL to BE at 1R by default.",
        "Mark Douglas: anything can happen; random win/loss distribution for a defined edge; think in sample sizes of ≥20; accept risk or stand aside.",
        "Avoid martingale, grids, news straddles, soft BE/trails that cut winners early — high ruin or expectancy drag.",
        "Gold microstructure: US hours often high variance with weaker continuation after costs; liquidity better in London/overlap.",
      ],
      studyBlurb: st.studyBlurb,
      disclaimer:
        "Educational strategy study for paper/training. No strategy is ‘most profitable’ in a guaranteed sense. Not financial advice.",
    };
  },
});
