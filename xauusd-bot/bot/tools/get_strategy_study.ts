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
        "Official edge gate: A/B, HTF-aligned, pullback-only, score≥58",
        "Session lock: London / London-NY overlap only (Asia+NY blocked — backtest)",
        "H1 swing + ATR hybrid stops; quality-scaled R targets",
        "ATR volatility regime sizing",
        "Weekly open as retest context",
        "News + economic calendar ±45m stand-aside",
        "Mark Douglas zone check: objective edge, predefined risk, sample-size thinking",
      ],
      backtestNote:
        "Offline GC=F M5 ~1mo: pullback+HTF+London/overlap ≈ +0.35R @ 2.2R TP (57 trades). Sweep: 2.5R TP ≈ +0.46R; London-only ≈ +0.43R (fewer trades); news skip ≈ +0.40R. BE@1R killed edge. Not a guarantee.",
      researchNotes: [
        "Academic FX literature: many technical rules collapse to time-series momentum; edges decay after costs out of sample.",
        "Large XAUUSD LTF backtests: most M1/M5 scalps, London/NY OR breakouts, and killzone templates lose after spread/slippage.",
        "Our offline test: pullback+HTF+London/overlap best; skip Asia/NY for official tickets; continuation hurt expectancy.",
        "Parameter sweep: raise B-grade TP to 2.5R; prefer London for full size; keep ±45m calendar stand-aside; do not move SL to BE at 1R by default.",
        "Mark Douglas: anything can happen; random win/loss distribution for a defined edge; think in sample sizes of ≥20; accept risk or stand aside.",
        "External gold studies: many M5 EMA PBs and VWAP fades bury after costs; London-open weekday maps look curve-fit. Our PB+HTF+Lon/OL survives a $0.30–0.75/oz cost haircut offline.",
        "Process upgrade from study: max 1 official trade/day (esp. micro accounts) — stacking diluted expectancy vs first clean Lon/OL pullback.",
        "Avoid martingale, grids, news straddles, soft BE/trails that cut winners early — high ruin or expectancy drag.",
        "Gold microstructure: US hours often high variance with weaker continuation after costs; liquidity better in London/overlap.",
      ],
      studyBlurb: st.studyBlurb,
      disclaimer:
        "Educational strategy study for paper/training. No strategy is ‘most profitable’ in a guaranteed sense. Not financial advice.",
    };
  },
});
