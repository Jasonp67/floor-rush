import { buildTradeSignal } from "../bot/lib/trade-signal.ts";

const t = await buildTradeSignal(6);
console.log(
  JSON.stringify(
    {
      asOf: t.asOf,
      phoneStatus: t.phoneStatus,
      officialOk: t.officialOk,
      orderType: t.orderType,
      action: t.action,
      entry: t.entry,
      stopLoss: t.stopLoss,
      takeProfit: t.takeProfit,
      edgeScore: t.edgeScore,
      studyCard: t.studyCard,
      upcomingSetup: t.upcomingSetup,
      levelsLine: t.levelsLine,
      caution: t.caution,
      mtfStack: t.mtfStack,
      zoneCheck: t.zoneCheck,
    },
    null,
    2,
  ),
);
