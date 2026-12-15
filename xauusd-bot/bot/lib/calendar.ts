/**
 * Weekly gold-relevant economic calendar (USD high/medium impact).
 * Primary: ShowMyTrades public calendar. Fallback: Xoomar US high-impact feed.
 */

export type CalendarImpact = "high" | "medium" | "low";

export type CalendarEvent = {
  id: string;
  title: string;
  currency: string;
  impact: CalendarImpact;
  /** ISO UTC */
  timeUtc: string;
  /** Europe/Dublin wall clock for phone display */
  timeDublin: string;
  forecast: string | null;
  previous: string | null;
  actual: string | null;
  goldNote: string;
};

export type WeekCalendar = {
  schema: "xauusd-bot.week-calendar.v1";
  asOf: string;
  weekStartDublin: string;
  weekEndDublin: string;
  timezone: "Europe/Dublin";
  source: string;
  events: CalendarEvent[];
  /** Phone-friendly weekly board. */
  copyPaste: string;
  tradingPlan: string[];
  disclaimer: string;
};

type ShowMyTradesEvent = {
  id?: string;
  time?: string;
  currency?: string;
  impact?: string;
  title?: string;
  forecast?: string;
  previous?: string;
  actual?: string;
};

type XoomarEvent = {
  eventName?: string;
  importance?: string;
  scheduledAt?: string;
  previous?: string | null;
  forecast?: string | null;
  actual?: string | null;
  periodLabel?: string | null;
};

const GOLD_KEYWORDS =
  /\b(fomc|fed|powell|rate|cpi|pce|nfp|payroll|employment|jobless|claims|gdp|retail sales|ppi|ism|pmi|treasury|yield|dollar|michigan|sentiment|adp|jolts|bea|inflation)\b/i;

const SKIP_TITLES =
  /\b(eia|crude|gasoline|distillate|cftc|nat gas|api crude|baker hughes)\b/i;

function dublinParts(isoUtc: string): { date: string; time: string; weekday: string } {
  const d = new Date(isoUtc);
  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Dublin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Dublin",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
  const weekday = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Dublin",
    weekday: "short",
  }).format(d);
  return { date, time, weekday };
}

function formatDublinLine(isoUtc: string): string {
  const p = dublinParts(isoUtc);
  return `${p.weekday} ${p.date} ${p.time} Dublin`;
}

/** Monday 00:00 Dublin → next Sunday 23:59 Dublin for "next trading week". */
export function nextWeekBoundsDublin(now = new Date()): { start: Date; end: Date } {
  const dublinYmd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Dublin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const [y, m, d] = dublinYmd.split("-").map(Number);
  // Approximate weekday in Dublin via noon UTC that day.
  const noonUtc = new Date(Date.UTC(y!, m! - 1, d!, 12, 0, 0));
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Dublin",
    weekday: "short",
  }).format(noonUtc);
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const dow = map[weekday] ?? noonUtc.getUTCDay();
  // Days until next Monday (if today is Mon after hours, still prefer upcoming Mon).
  const daysUntilMon = dow === 0 ? 1 : dow === 1 ? 7 : 8 - dow;
  const startDay = new Date(Date.UTC(y!, m! - 1, d! + daysUntilMon, 0, 0, 0));
  // Represent as ISO dates; filter events by Dublin calendar day.
  const endDay = new Date(Date.UTC(y!, m! - 1, d! + daysUntilMon + 6, 23, 59, 59));
  return { start: startDay, end: endDay };
}

function goldNoteFor(title: string, impact: CalendarImpact): string {
  const t = title.toLowerCase();
  if (/fomc|fed rate|interest rate decision|powell/.test(t)) {
    return "Major gold mover — stand aside 30–60m around the print; trade the post-decision direction.";
  }
  if (/\bcpi\b|pce|inflation/.test(t)) {
    return "Inflation print — USD/yields swing gold; wait for the candle to settle before entry.";
  }
  if (/payroll|nfp|employment situation|adp|jolts|jobless|claims/.test(t)) {
    return "Jobs data — sharp XAUUSD spikes common; no new risk into the release.";
  }
  if (/gdp|retail sales|ppi|ism|pmi|sentiment|michigan/.test(t)) {
    return impact === "high"
      ? "Macro data — reduce size / widen SL if trading through."
      : "Secondary macro — watch for USD follow-through into gold.";
  }
  return "USD event — check alignment with live M1/M5 before any add.";
}

function normalizeImpact(raw: string | undefined): CalendarImpact | null {
  const v = (raw ?? "").toLowerCase();
  if (v === "high") return "high";
  if (v === "medium" || v === "med") return "medium";
  if (v === "low") return "low";
  return null;
}

function emptyToNull(v: string | null | undefined): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}

function toEvent(args: {
  id: string;
  title: string;
  currency: string;
  impact: CalendarImpact;
  timeUtc: string;
}): CalendarEvent {
  return {
    id: args.id,
    title: args.title,
    currency: args.currency,
    impact: args.impact,
    timeUtc: args.timeUtc,
    timeDublin: formatDublinLine(args.timeUtc),
    forecast: null,
    previous: null,
    actual: null,
    goldNote: goldNoteFor(args.title, args.impact),
  };
}

function isGoldRelevant(title: string): boolean {
  if (SKIP_TITLES.test(title)) return false;
  return GOLD_KEYWORDS.test(title);
}

function inWeek(isoUtc: string, start: Date, end: Date): boolean {
  const t = Date.parse(isoUtc);
  return !Number.isNaN(t) && t >= start.getTime() && t <= end.getTime();
}

async function fetchShowMyTrades(days = 14): Promise<CalendarEvent[]> {
  const url =
    `https://showmytrades.com/api/public/calendar/v1?currency=USD&impact=high,medium&days=${days}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "xauusd-bot/1.0 (paper week calendar)",
      Accept: "application/json",
    },
  });
  if (!res.ok) throw new Error(`ShowMyTrades calendar failed (${res.status})`);
  const body = (await res.json()) as { events?: ShowMyTradesEvent[] };
  const out: CalendarEvent[] = [];
  for (const e of body.events ?? []) {
    if (!e.title || !e.time) continue;
    if (!isGoldRelevant(e.title)) continue;
    const impact = normalizeImpact(e.impact);
    if (!impact || impact === "low") continue;
    const ev = toEvent({
      id: e.id ?? `${e.time}-${e.title}`,
      title: e.title,
      currency: e.currency ?? "USD",
      impact,
      timeUtc: e.time,
    });
    ev.forecast = emptyToNull(e.forecast);
    ev.previous = emptyToNull(e.previous);
    ev.actual = emptyToNull(e.actual);
    out.push(ev);
  }
  return out;
}

async function fetchXoomar(): Promise<CalendarEvent[]> {
  const res = await fetch("https://xoomar.com/api/markets/calendar?importance=high", {
    headers: {
      "User-Agent": "xauusd-bot/1.0 (paper week calendar)",
      Accept: "application/json",
    },
  });
  if (!res.ok) throw new Error(`Xoomar calendar failed (${res.status})`);
  const body = (await res.json()) as { data?: XoomarEvent[] };
  const out: CalendarEvent[] = [];
  for (const e of body.data ?? []) {
    if (!e.eventName || !e.scheduledAt) continue;
    if (!isGoldRelevant(e.eventName)) continue;
    const impact = normalizeImpact(e.importance) ?? "high";
    const ev = toEvent({
      id: `${e.scheduledAt}-${e.eventName}`,
      title: e.periodLabel ? `${e.eventName} (${e.periodLabel})` : e.eventName,
      currency: "USD",
      impact,
      timeUtc: e.scheduledAt,
    });
    ev.forecast = emptyToNull(e.forecast ?? undefined);
    ev.previous = emptyToNull(e.previous ?? undefined);
    ev.actual = emptyToNull(e.actual ?? undefined);
    out.push(ev);
  }
  return out;
}

function buildTradingPlan(events: CalendarEvent[]): string[] {
  const plan: string[] = [
    "No new entries inside ±30 min of HIGH impact (FOMC/CPI/NFP/PCE).",
    "Prefer manage existing risk through the print; re-enter only after M5 trigger + M1 confirm.",
    "If already long/short into a HIGH print: protect (BE or partial) before the release.",
  ];
  const highs = events.filter((e) => e.impact === "high");
  for (const e of highs.slice(0, 6)) {
    plan.push(`${e.timeDublin} — ${e.title}: ${e.goldNote}`);
  }
  if (highs.length === 0) {
    plan.push("No HIGH USD prints in this window — still respect medium data if M1/M5 are stretched.");
  }
  return plan;
}

function copyPasteBoard(
  weekStart: string,
  weekEnd: string,
  events: CalendarEvent[],
  plan: string[],
): string {
  const lines = [
    `XAUUSD WEEKLY NEWS — ${weekStart} → ${weekEnd} (Europe/Dublin)`,
    "",
  ];
  if (events.length === 0) {
    lines.push("No gold-relevant USD high/medium events found for this week.");
  } else {
    let day = "";
    for (const e of events) {
      const key = e.timeDublin.slice(0, 14);
      if (key !== day) {
        day = key;
        lines.push(`— ${e.timeDublin.split(" ").slice(0, 3).join(" ")} —`);
      }
      const vals = [
        e.forecast ? `f ${e.forecast}` : null,
        e.previous ? `p ${e.previous}` : null,
        e.actual ? `a ${e.actual}` : null,
      ]
        .filter(Boolean)
        .join(" | ");
      lines.push(
        `${e.timeDublin.slice(-12)}  [${e.impact.toUpperCase()}] ${e.title}` +
          (vals ? ` (${vals})` : ""),
      );
    }
  }
  lines.push("", "PLAN");
  for (const p of plan) lines.push(`• ${p}`);
  lines.push("", "Training/paper only — not financial advice.");
  return lines.join("\n");
}

const MAJOR_PRINT =
  /\b(fomc|fed interest|rate decision|cpi|pce|nfp|payroll|employment situation|nonfarm)\b/i;

/**
 * Stand aside ±windowMinutes around HIGH gold-moving prints (FOMC/CPI/NFP/PCE).
 * Used by the market brief to block official entries into the news spike.
 */
export async function highImpactStandAside(
  now = new Date(),
  windowMinutes = 45,
): Promise<{
  active: boolean;
  eventTitle: string | null;
  timeDublin: string | null;
  minutesTo: number | null;
  note: string | null;
}> {
  let events: CalendarEvent[] = [];
  try {
    events = await fetchShowMyTrades(3);
  } catch {
    try {
      events = await fetchXoomar();
    } catch {
      return {
        active: false,
        eventTitle: null,
        timeDublin: null,
        minutesTo: null,
        note: null,
      };
    }
  }

  const windowMs = windowMinutes * 60 * 1000;
  const nowMs = now.getTime();
  let best: { e: CalendarEvent; minutesTo: number; abs: number } | null = null;

  for (const e of events) {
    if (e.impact !== "high") continue;
    if (!MAJOR_PRINT.test(e.title)) continue;
    // Skip if already printed (actual filled) and more than 15m past.
    const t = Date.parse(e.timeUtc);
    if (Number.isNaN(t)) continue;
    const delta = t - nowMs;
    const abs = Math.abs(delta);
    if (abs > windowMs) continue;
    if (e.actual && delta < -15 * 60 * 1000) continue;
    if (!best || abs < best.abs) {
      best = { e, minutesTo: Math.round(delta / 60000), abs };
    }
  }

  if (!best) {
    return {
      active: false,
      eventTitle: null,
      timeDublin: null,
      minutesTo: null,
      note: null,
    };
  }

  const when =
    best.minutesTo === 0
      ? "now"
      : best.minutesTo > 0
        ? `in ${best.minutesTo}m`
        : `${Math.abs(best.minutesTo)}m ago`;

  return {
    active: true,
    eventTitle: best.e.title,
    timeDublin: best.e.timeDublin,
    minutesTo: best.minutesTo,
    note: `Calendar stand-aside: ${best.e.title} ${when} (${best.e.timeDublin}). No new entries ±${windowMinutes}m around HIGH prints.`,
  };
}

export async function buildWeekCalendar(opts?: {
  /** If true, use the upcoming Mon–Sun week; else rolling next 7 days from now. */
  nextFullWeek?: boolean;
}): Promise<WeekCalendar> {
  const nextFullWeek = opts?.nextFullWeek ?? true;
  let start: Date;
  let end: Date;
  if (nextFullWeek) {
    ({ start, end } = nextWeekBoundsDublin());
  } else {
    start = new Date();
    end = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  }

  const settled = await Promise.allSettled([fetchShowMyTrades(16), fetchXoomar()]);
  const events: CalendarEvent[] = [];
  const sources: string[] = [];
  if (settled[0]?.status === "fulfilled") {
    events.push(...settled[0].value);
    sources.push("showmytrades");
  }
  if (settled[1]?.status === "fulfilled") {
    events.push(...settled[1].value);
    sources.push("xoomar");
  }
  if (events.length === 0) {
    const errs = settled
      .map((s, i) =>
        s.status === "rejected"
          ? `${i === 0 ? "showmytrades" : "xoomar"}: ${s.reason instanceof Error ? s.reason.message : String(s.reason)}`
          : null,
      )
      .filter(Boolean);
    throw new Error(`No calendar data. ${errs.join("; ")}`);
  }
  const source = sources.join("+");

  const filtered = events
    .filter((e) => inWeek(e.timeUtc, start, end))
    .sort((a, b) => Date.parse(a.timeUtc) - Date.parse(b.timeUtc));

  // Drop noisy SEP sub-rows when we already have the main FOMC decision / projections.
  const cleaned = filtered.filter(
    (e) => !/^Interest Rate Projections\b/i.test(e.title),
  );

  // Dedupe by rough title family + hour (merge SMT + Xoomar duplicates).
  const seen = new Set<string>();
  const deduped: CalendarEvent[] = [];
  for (const e of cleaned) {
    const family = e.title
      .toLowerCase()
      .replace(/\([^)]*\)/g, "")
      .replace(/\b(consumer price index|cpi)\b/g, "cpi")
      .replace(/\b(nonfarm payrolls|employment situation|nfp)\b/g, "nfp")
      .replace(/\b(fed interest rate decision|fomc rate decision)\b/g, "fomc")
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .slice(0, 40);
    const key = `${e.timeUtc.slice(0, 13)}|${family}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(e);
  }

  const startLabel = formatDublinLine(start.toISOString()).replace(/ \d{2}:\d{2} Dublin$/, "");
  const endLabel = formatDublinLine(end.toISOString()).replace(/ \d{2}:\d{2} Dublin$/, "");
  const plan = buildTradingPlan(deduped);

  return {
    schema: "xauusd-bot.week-calendar.v1",
    asOf: new Date().toISOString(),
    weekStartDublin: startLabel,
    weekEndDublin: endLabel,
    timezone: "Europe/Dublin",
    source,
    events: deduped,
    copyPaste: copyPasteBoard(startLabel, endLabel, deduped, plan),
    tradingPlan: plan,
    disclaimer:
      "Economic calendar for training/paper planning. Times in Europe/Dublin. Verify against your broker calendar before live risk. Not financial advice.",
  };
}
