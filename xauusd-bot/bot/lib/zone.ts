/**
 * Process coaching: Mark Douglas + Bill Lipschutz + Stanley Druckenmiller.
 * Probability / structure / asymmetry for paper/manual tickets.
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

/** Lipschutz / Druckenmiller operational maxims (adapted for micro XAUUSD). */
export const MASTERS_MAXIMS = [
  "Lipschutz: know the € you will lose before you click; structure ≥~3R upside vs downside.",
  "Lipschutz: no gut entries — if wrong, the exit is already defined.",
  "Lipschutz: right idea + wrong structure still loses (pullback > chase).",
  "Druckenmiller: not right/wrong — make more when right than you lose when wrong.",
  "Druckenmiller: flat when the thesis fails (M5/HTF invalidate), ego irrelevant.",
  "Druckenmiller: play small when cold; when hot, press by letting TP run — not by blowing lot size on €80.",
  "Douglas: edge is probability; judge ≥20 official trades.",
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
  /** Extra one-liner blending Lipschutz + Druckenmiller for phone. */
  mastersLine: string;
  truths: readonly string[];
  masters: readonly string[];
};

/**
 * Map live gate state → Douglas process checklist + masters coaching.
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

  // 2 — predefine risk (Douglas + Lipschutz exit-first)
  if (input.hasPredefinedRisk) {
    principlesOk.push("2 Risk predefined (Entry/SL/TP) — Lipschutz: exit known before entry");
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
    principlesWarn.push("3 Chase = wrong structure (Lipschutz) — let it go");
  } else {
    principlesOk.push("3 Flat is valid — accepting 'no trade' is still accepting risk correctly");
  }

  // 4 — act without hesitation / don't invent
  if (input.officialOk && input.hasPredefinedRisk && !input.calendarStandAside) {
    principlesOk.push("4 Edge present — execute without hesitation (or consciously skip)");
  } else if (!input.officialOk) {
    principlesOk.push("4 No hesitation needed — inventing a trade would violate the edge");
  }

  // 5 — pay yourself / press asymmetry (Douglas + Druckenmiller)
  principlesOk.push(
    "5 Honor plan TP (2.8–3.0R); Druckenmiller: press winners by not cutting early — not by max lots",
  );

  // 6 — monitor errors (+ micro-account size discipline)
  principlesOk.push(
    "6 Micro (~€80): Lipschutz $loss cap ~€8–12 / 0.01 lot; cold after ~−€25 → stop (Druckenmiller)",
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
  let mastersLine: string;
  if (input.calendarStandAside) {
    coachLine =
      "ZONE: Stand aside. Anything can happen into the print — accepting no-trade is principle 3.";
    mastersLine = "MASTERS: Lipschutz $constraint + Douglas unknowns — no trade is the trade.";
  } else if (input.officialOk && input.hasPredefinedRisk) {
    coachLine =
      "ZONE: Edge defined + risk predefined. Accept the SL or skip. Act without hesitation — one of ≥20.";
    mastersLine =
      "MASTERS: Lipschutz structure ≥2.8R · Druckenmiller pay when right > lose when wrong · 0.01 lot.";
  } else if (input.entryStyle === "chase") {
    coachLine =
      "ZONE: Chase is FOMO. Every moment is unique — wait for the pullback edge, don't need the next tick.";
    mastersLine = "MASTERS: Lipschutz — right bias, wrong structure. Wait pullback.";
  } else {
    coachLine =
      "ZONE: No objective edge yet. Random distribution only applies to trades that match the edge — WAIT.";
    mastersLine =
      "MASTERS: Druckenmiller — if thesis isn't there, stay flat and watch the basket.";
  }

  return {
    schema: "xauusd-bot.zone.v1",
    inZone: Boolean(inZone && input.officialOk),
    sampleSizeNote:
      "Judge official results over ≥20 trades, not today's P&L. Loss ≠ broken edge; win ≠ foresight.",
    principlesOk,
    principlesWarn,
    coachLine,
    mastersLine,
    truths: ZONE_TRUTHS,
    masters: MASTERS_MAXIMS,
  };
}

export function zonePhoneLine(z: ZoneCheck): string {
  return `${z.coachLine}\n${z.mastersLine}`;
}
