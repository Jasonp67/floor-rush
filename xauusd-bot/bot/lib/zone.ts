/**
 * Mark Douglas — Trading in the Zone process checks.
 * Probability / consistency coaching for paper/manual tickets.
 */

export const ZONE_TRUTHS = [
  "Anything can happen.",
  "You don't need to know what happens next to make money.",
  "Wins and losses for a defined edge are randomly distributed.",
  "An edge is only a higher probability of one outcome over another.",
  "Every moment in the market is unique.",
] as const;

export const ZONE_PRINCIPLES = [
  "Objectively identify edges",
  "Predefine the risk of every trade",
  "Accept the risk or let the trade go",
  "Act on edges without hesitation",
  "Pay yourself as the market makes money available",
  "Monitor susceptibility to making errors",
  "Never violate these principles",
] as const;

export type ZoneCheckInput = {
  officialOk: boolean;
  officialBlockReason: string | null;
  hasPredefinedRisk: boolean; // Entry + SL + TP present
  calendarStandAside: boolean;
  entryStyle: string;
  qualityLabel: string;
  sessionLabel: string;
  preferWait: boolean;
};

export type ZoneCheck = {
  schema: "xauusd-bot.zone.v1";
  inZone: boolean;
  sampleSizeNote: string;
  principlesOk: string[];
  principlesWarn: string[];
  coachLine: string;
  truths: readonly string[];
};

/**
 * Map live gate state → Douglas process checklist for coaching.
 */
export function buildZoneCheck(input: ZoneCheckInput): ZoneCheck {
  const principlesOk: string[] = [];
  const principlesWarn: string[] = [];

  // 1 — objectively identify edges
  if (input.officialOk) {
    principlesOk.push("1 Edge objectively identified (gate open)");
  } else {
    principlesOk.push(
      `1 No objective edge yet${input.officialBlockReason ? ` — ${input.officialBlockReason.replace(/\.$/, "")}` : ""}`,
    );
  }

  // 2 — predefine risk
  if (input.hasPredefinedRisk) {
    principlesOk.push("2 Risk predefined (Entry/SL/TP published)");
  } else if (input.officialOk) {
    principlesWarn.push("2 Edge open but levels missing — do not enter naked");
  } else {
    principlesOk.push("2 Waiting — no risk to predefine until edge forms");
  }

  // 3 — accept risk or let go
  if (input.calendarStandAside) {
    principlesWarn.push("3 Calendar stand-aside — accept that unknown forces dominate; let the trade go");
  } else if (input.officialOk && input.hasPredefinedRisk) {
    principlesOk.push("3 Accept full SL before SEND, or skip — no hope trades");
  } else if (input.entryStyle === "chase") {
    principlesWarn.push("3 Chase = not accepting planned risk — let it go");
  } else {
    principlesOk.push("3 Flat is valid — accepting 'no trade' is still accepting risk correctly");
  }

  // 4 — act without hesitation / don't invent
  if (input.officialOk && input.hasPredefinedRisk && !input.calendarStandAside) {
    principlesOk.push("4 Edge present — execute without hesitation (or consciously skip)");
  } else if (!input.officialOk) {
    principlesOk.push("4 No hesitation needed — inventing a trade would violate the edge");
  }

  // 5 — pay yourself per plan
  principlesOk.push("5 Honor plan TP (2.5–2.8R); do not default BE@1R from fear");

  // 6 — monitor errors (+ micro-account size discipline)
  principlesOk.push(
    "6 Micro (~€80): risk ~€8–12 / 0.01 lot max; journal FOMO / revenge / high-lot urges — high lots = ruin not edge",
  );

  // 7 — never violate
  if (
    input.preferWait ||
    !input.officialOk ||
    input.calendarStandAside ||
    input.qualityLabel === "C" ||
    input.qualityLabel === "F"
  ) {
    principlesOk.push("7 Principles held — WAIT over violation");
  } else {
    principlesOk.push("7 SEND only if you will honor SL/TP without moving the goalposts");
  }

  const inZone =
    (input.officialOk &&
      input.hasPredefinedRisk &&
      !input.calendarStandAside &&
      principlesWarn.length === 0) ||
    (!input.officialOk && principlesWarn.every((w) => w.startsWith("3 Calendar")));

  let coachLine: string;
  if (input.calendarStandAside) {
    coachLine =
      "ZONE: Stand aside. Anything can happen into the print — accepting no-trade is principle 3.";
  } else if (input.officialOk && input.hasPredefinedRisk) {
    coachLine =
      "ZONE: Edge defined + risk predefined. Accept the SL or skip. Act without hesitation — one of ≥20.";
  } else if (input.entryStyle === "chase") {
    coachLine =
      "ZONE: Chase is FOMO. Every moment is unique — wait for the pullback edge, don't need the next tick.";
  } else {
    coachLine =
      "ZONE: No objective edge yet. Random distribution only applies to trades that match the edge — WAIT.";
  }

  return {
    schema: "xauusd-bot.zone.v1",
    inZone: Boolean(inZone && input.officialOk),
    sampleSizeNote:
      "Judge official results over ≥20 trades, not today's P&L. Loss ≠ broken edge; win ≠ foresight.",
    principlesOk,
    principlesWarn,
    coachLine,
    truths: ZONE_TRUTHS,
  };
}

export function zonePhoneLine(z: ZoneCheck): string {
  return z.coachLine;
}
