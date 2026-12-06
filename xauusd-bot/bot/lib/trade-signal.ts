import { buildMarketBrief, type MarketBrief } from "./brief.js";
import { buildZoneCheck, zonePhoneLine, type ZoneCheck } from "./zone.js";

/** Broker / phone-app friendly order ticket (not a live order). */
export type TradeSignalTicket = {
  schema: "xauusd-bot.trade-signal.v1";
  asOf: string;
  symbol: "XAUUSD";
  /** MT5-style order side. */
  orderType: "BUY" | "SELL" | "FLAT";
  action: MarketBrief["action"];
  entry: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  /** Suggested size in troy ounces (paper). */
  volumeOz: number;
  /** Approximate lots if 1 lot ≈ 100 oz (common FX gold contract). */
  volumeLotsApprox: number;
  confidence: number;
  alignment: MarketBrief["alignment"];
  /** Technical bias from multi-timeframe stack. */
  techBias: "bullish" | "bearish" | "neutral";
  /** News/macro bias for gold. */
  newsBias: string;
  /** Combined stance after news + tech + caution. */
  combinedBias: "bullish" | "bearish" | "neutral" | "conflict";
  biasSummary: string;
  /** Short plain-language strategy explanation for phone use. */
  strategy: string;
  /** Compact M1/M5/M15/H1 stack line. */
  mtfStack: string;
  /** Forming setup to watch before entry confirms. */
  upcomingSetup: string | null;
  /** Always-on levels line for live monitor (even when news blocks the official BUY/SELL). */
  levelsLine: string | null;
  /** Ultra-short phone status (action · stack · levels). Prefer this over spammy walls of text. */
  phoneStatus: string;
  /** Strategy study snapshot: edge score, session, HTF, entry style, quality grade. */
  studyCard: string;
  edgeScore: number;
  officialOk: boolean;
  /** Mark Douglas process check — probabilities / consistency. */
  zoneCheck: ZoneCheck;
  caution: string | null;
  rationale: string[];
  headlines: string[];
  drivers: string[];
  copyPaste: string;
  disclaimer: string;
};

const STRATEGY_BLURB =
  "Strategy stack (XAUUSD study): daily EMA50/200 bias + M5/M1 pullback (not chase). " +
  "M5 trigger + M1 confirm; M15 must not oppose; prefer London/overlap; skip RSI stretch & quiet hours. " +
  "SL/TP from M5 ATR (~1.4x pullback / ~2.8–3.0R overnight-lab). News/calendar must not fight. " +
  "Micro live (~€80): riskier growth = ~€8–12 risk / prefer 0.01 lot — not max leverage. " +
  "Evidence favors HTF trend/pullbacks over M1 scalps, OR breakouts, grids, martingale.";

function techBiasFrom(side: MarketBrief["signal"]["side"]): TradeSignalTicket["techBias"] {
  if (side === "long") return "bullish";
  if (side === "short") return "bearish";
  return "neutral";
}

function combinedBiasFrom(brief: MarketBrief): TradeSignalTicket["combinedBias"] {
  if (brief.alignment === "conflict") return "conflict";
  if (brief.action === "open_long") return "bullish";
  if (brief.action === "open_short") return "bearish";
  return "neutral";
}

function biasSummary(
  brief: MarketBrief,
  tech: TradeSignalTicket["techBias"],
  combined: TradeSignalTicket["combinedBias"],
): string {
  const ind = brief.signal.indicators;
  const parts = [
    `MTF ${brief.mtf.stackLine}`,
    `Tech ${tech} (M5 EMA12 ${ind.emaFast} vs EMA26 ${ind.emaSlow}, RSI ${ind.rsi14})`,
    `News ${brief.news.overallBias}` +
      (brief.news.drivers.length ? ` [${brief.news.drivers.slice(0, 3).join(", ")}]` : ""),
    `Combined ${combined}`,
    brief.alignmentNote,
  ];
  if (brief.news.caution) parts.push("Caution: elevated headline risk");
  return parts.map((p) => p.replace(/\.\s*$/, "")).join(". ") + ".";
}

export function toTradeSignal(brief: MarketBrief): TradeSignalTicket {
  const orderType =
    brief.action === "open_long"
      ? "BUY"
      : brief.action === "open_short"
        ? "SELL"
        : "FLAT";
  const volumeOz = brief.size.suggestedOunces;
  const techSide = brief.mtf.side;
  const up = brief.mtf.upcoming;

  // Always publish levels when we have a tech side or an upcoming candidate —
  // even if news keeps the official orderType at FLAT.
  let entry: number | null = null;
  let stopLoss: number | null = null;
  let takeProfit: number | null = null;
  if (techSide === "long" || techSide === "short") {
    entry = brief.quote.price;
    stopLoss = brief.signal.suggestedStop;
    takeProfit = brief.signal.suggestedTakeProfit;
  } else if (up && up.side !== "flat" && up.provisionalStop != null) {
    entry = up.provisionalEntry;
    stopLoss = up.provisionalStop;
    takeProfit = up.provisionalTakeProfit;
  }

  const levelsLine =
    entry != null && stopLoss != null && takeProfit != null
      ? `Entry ~ ${entry} | SL ${stopLoss} | TP ${takeProfit}`
      : null;

  const techBias = techBiasFrom(brief.signal.side);
  const combinedBias = combinedBiasFrom(brief);
  const summary = biasSummary(brief, techBias, combinedBias);
  const strategyWhy =
    brief.mtf.rationale.length > 0
      ? `Why now: ${brief.mtf.rationale.join(" ")}`
      : "Why now: no clear multi-timeframe edge.";
  const sizeWhy = brief.size.reason;
  const frameLines = brief.mtf.frames
    .map(
      (f) =>
        `${f.tf}: ${f.side} (conf ${f.confidence}, RSI ${f.rsi14})`,
    )
    .join("\n");

  let upcomingSetup = up
    ? [
        up.label,
        `Watch: ${up.watchFor}`,
        `Invalidate: ${up.invalidateIf}`,
        up.provisionalStop != null
          ? `If triggered ~${up.provisionalEntry} | SL ${up.provisionalStop} | TP ${up.provisionalTakeProfit}`
          : null,
      ]
        .filter(Boolean)
        .join(" | ")
    : null;

  // Tech ready but news/caution blocked the official BUY/SELL — still show levels.
  if (!upcomingSetup && (techSide === "long" || techSide === "short") && orderType === "FLAT") {
    upcomingSetup = [
      `Tech ${techSide === "long" ? "BUY" : "SELL"} ready — official WAIT (${brief.alignmentNote})`,
      levelsLine,
    ]
      .filter(Boolean)
      .join(" | ");
  }

  const actionWord =
    orderType === "BUY" || orderType === "SELL"
      ? orderType
      : brief.action === "wait"
        ? "WAIT"
        : "FLAT";
  const stEarly = brief.mtf.strategy;
  const reasonBit =
    orderType !== "FLAT"
      ? brief.alignmentNote
      : brief.calendarStandAside
        ? "calendar stand-aside (HIGH print)"
        : upcomingSetup?.includes("mark through EMA")
          ? `HTF ${stEarly.htfBias} · mark through plan — wait EMA return`
          : upcomingSetup?.includes("No M5 trigger")
          ? `need M5 trigger (HTF ${stEarly.htfBias})`
          : stEarly.officialBlockReason === "No technical side."
            ? stEarly.htfBias !== "flat"
              ? `need M5 trigger (HTF ${stEarly.htfBias})`
              : "no technical side"
            : stEarly.officialBlockReason
              ? stEarly.officialBlockReason.replace(/\.$/, "")
              : upcomingSetup?.includes("Chase") || upcomingSetup?.includes("stretch")
                ? "stretched/chase — wait EMA pullback"
                : upcomingSetup?.includes("Tech")
                  ? "tech ready · official WAIT"
                  : upcomingSetup?.includes("Upcoming")
                    ? "need M1 confirm"
                    : upcomingSetup?.includes("No live")
                      ? "no live setup"
                      : brief.alignmentNote;

  const dublinClock = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Dublin",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(brief.asOf));

  const st = stEarly;
  const studyCard =
    `Edge ${st.edgeScore} · Q${st.qualityLabel} · ${st.entryStyle} · HTF ${st.htfBias} · ${st.sessionLabel} · vol ${st.volRegime}` +
    (st.officialOk ? " · SEND" : " · HOLD");

  const zoneCheck = buildZoneCheck({
    officialOk: st.officialOk,
    officialBlockReason: st.officialBlockReason,
    hasPredefinedRisk: entry != null && stopLoss != null && takeProfit != null,
    calendarStandAside: Boolean(brief.calendarStandAside),
    entryStyle: st.entryStyle,
    qualityLabel: st.qualityLabel,
    sessionLabel: st.sessionLabel,
    preferWait: st.preferWait,
  });

  // How far the live mark sits from the planned pullback/entry (coaching).
  const mark = brief.quote.price;
  const markGap =
    entry != null && orderType === "FLAT"
      ? Math.round((mark - entry) * 100) / 100
      : null;
  const markGapLine =
    markGap != null && Math.abs(markGap) >= 0.3
      ? `Mark ${mark} · Δ${markGap > 0 ? "+" : ""}${markGap} vs plan entry`
      : null;

  const phoneStatus = [
    `${actionWord} — ${reasonBit}`,
    brief.mtf.stackLine,
    studyCard,
    zonePhoneLine(zoneCheck),
    levelsLine,
    markGapLine,
    `(${dublinClock} Europe/Dublin)`,
  ]
    .filter(Boolean)
    .join("\n");

  const lines = [
    `XAUUSD ${orderType}`,
    levelsLine ?? "No entry levels yet",
    entry != null && orderType === "FLAT" ? "(Levels = live tech setup; official ticket still WAIT)" : null,
    `Size ${volumeOz} oz (~${(volumeOz / 100).toFixed(3)} lots) — ${sizeWhy}`,
    `Conf ${brief.signal.confidence} | Action ${brief.action}`,
    "",
    `MTF: ${brief.mtf.stackLine}`,
    frameLines,
    "",
    `STUDY: ${studyCard}`,
    st.sessionNote,
    `Weekly open ${st.weeklyOpen} (price ${st.priceVsWeeklyOpen >= 0 ? "+" : ""}${st.priceVsWeeklyOpen})`,
    "",
    "ZONE / MASTERS (Douglas · Lipschutz · Druckenmiller)",
    zoneCheck.coachLine,
    zoneCheck.mastersLine,
    zoneCheck.sampleSizeNote,
    ...zoneCheck.principlesWarn.map((w) => `! ${w}`),
    "",
    upcomingSetup ? "UPCOMING / LEVELS" : null,
    upcomingSetup,
    upcomingSetup ? "" : null,
    `BIAS: tech ${techBias} | news ${brief.news.overallBias} | combined ${combinedBias}`,
    summary,
    "",
    "STRATEGY",
    STRATEGY_BLURB,
    strategyWhy,
    brief.news.caution ? `Risk: ${brief.news.caution}` : null,
    brief.news.items[0] ? `Headline: ${brief.news.items[0].title}` : null,
    "",
    "PAPER SIGNAL — confirm in your broker app. Not financial advice.",
  ].filter((line) => line !== null);

  return {
    schema: "xauusd-bot.trade-signal.v1",
    asOf: brief.asOf,
    symbol: "XAUUSD",
    orderType,
    action: brief.action,
    entry,
    stopLoss,
    takeProfit,
    volumeOz,
    volumeLotsApprox: Math.round((volumeOz / 100) * 1000) / 1000,
    confidence: brief.signal.confidence,
    alignment: brief.alignment,
    techBias,
    newsBias: brief.news.overallBias,
    combinedBias,
    biasSummary: summary,
    strategy: `${STRATEGY_BLURB} ${strategyWhy} ${sizeWhy}`,
    mtfStack: brief.mtf.stackLine,
    upcomingSetup,
    levelsLine,
    phoneStatus,
    studyCard,
    edgeScore: st.edgeScore,
    officialOk: st.officialOk,
    zoneCheck,
    caution: brief.news.caution,
    rationale: brief.mtf.rationale,
    headlines: brief.news.items.slice(0, 3).map((i) => i.title),
    drivers: brief.news.drivers,
    copyPaste: lines.join("\n"),
    disclaimer:
      "Signal for manual or paper use only. Does not place live broker orders. Not financial advice.",
  };
}

export async function buildTradeSignal(newsLimit = 6): Promise<TradeSignalTicket> {
  const brief = await buildMarketBrief(newsLimit);
  return toTradeSignal(brief);
}
