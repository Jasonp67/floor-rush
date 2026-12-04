/** Fetch and classify headlines that can move XAUUSD / gold. */

export type GoldBias = "bullish" | "bearish" | "mixed" | "unclear";

export type NewsItem = {
  title: string;
  link: string;
  publishedAt: string | null;
  source: string;
  topics: string[];
  bias: GoldBias;
  relevance: number;
};

export type NewsBrief = {
  asOf: string;
  query: string;
  items: NewsItem[];
  drivers: string[];
  overallBias: GoldBias;
  caution: string | null;
};

type FeedSpec = {
  id: string;
  url: string;
};

const FEEDS: FeedSpec[] = [
  {
    id: "google-gold",
    url:
      "https://news.google.com/rss/search?q=" +
      encodeURIComponent(
        '(gold price OR XAUUSD OR "spot gold" OR COMEX gold) (Fed OR FOMC OR yields OR dollar OR inflation OR CPI OR geopolitics OR war OR ETF OR "central bank")',
      ) +
      "&hl=en-US&gl=US&ceid=US:en",
  },
  {
    id: "google-macro",
    url:
      "https://news.google.com/rss/search?q=" +
      encodeURIComponent(
        "(Federal Reserve OR FOMC OR \"US dollar\" OR DXY OR CPI OR PCE OR \"Treasury yields\") (gold OR markets)",
      ) +
      "&hl=en-US&gl=US&ceid=US:en",
  },
];

const TOPIC_RULES: Array<{ topic: string; pattern: RegExp }> = [
  { topic: "fed_rates", pattern: /\b(fed|fomc|powell|rate cut|rate hike|interest rate|federal reserve)\b/i },
  { topic: "usd", pattern: /\b(usd|u\.?s\.? dollar|dxy|greenback)\b/i },
  { topic: "yields", pattern: /\b(yield|treasury|bond|10-year|10 year)\b/i },
  { topic: "inflation", pattern: /\b(inflation|cpi|pce|consumer price|hot print|cool print)\b/i },
  { topic: "geopolitics", pattern: /\b(war|geopolit|conflict|missile|sanction|taiwan|israel|ukraine|iran|middle east)\b/i },
  { topic: "central_banks", pattern: /\b(central bank|reserve bank|gold buying|gold purchase|imf)\b/i },
  { topic: "etf_flows", pattern: /\b(etf|gld|iau|inflow|outflow)\b/i },
  { topic: "employment", pattern: /\b(payroll|nfp|employment|jobs report|unemployment|jobless)\b/i },
  { topic: "gold_price", pattern: /\b(gold price|xauusd|spot gold|bullion|comex)\b/i },
];

const BULLISH_PATTERNS: RegExp[] = [
  /\b(rate cut|dovish|safe[- ]haven|risk[- ]off|geopolitical (risk|tensions?)|war|conflict|weak(er)? dollar|usd soft|inflation (hot|reaccelerat)|central bank (buy|buying|purchase)|etf inflow|gold (rall|surge|jump|soar|hit|record|rise|climb))\b/i,
];

const BEARISH_PATTERNS: RegExp[] = [
  /\b(rate hike|hawkish|strong(er)? dollar|usd firm|risk[- ]on|yields? (rise|climb|surge)|hot(ter)? growth|etf outflow|gold (fall|drop|slide|slump|plunge|sell|weaken)|bullion (fall|drop|slide))\b/i,
];

/** Explicit gold price direction in the headline — overrides soft geopolitics defaults. */
const GOLD_PRICE_BULLISH =
  /\bgold\b.{0,40}\b(rall(?:y|ies|ied)?|surge[sd]?|jump(?:s|ed)?|soar(?:s|ed)?|record|rise[sd]?|climb(?:s|ed)?|opens? higher|gains?)\b/i;
const GOLD_PRICE_BEARISH =
  /\bgold\b.{0,40}\b(fall(?:s|en)?|drop(?:s|ped)?|slide[sd]?|slump(?:s|ed)?|plunge[sd]?|sell(?:s|off)?|weaken(?:s|ed)?|opens? lower|hits? .{0,20}low)\b|\bbullion\b.{0,20}\b(fall|drop|slide)/i;

function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

function stripTags(html: string): string {
  return decodeXmlEntities(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function tag(block: string, name: string): string | null {
  const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, "i");
  const m = block.match(re);
  return m ? decodeXmlEntities(m[1]!.trim()) : null;
}

function parseRssItems(xml: string, feedId: string): NewsItem[] {
  const items: NewsItem[] = [];
  const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  for (const block of blocks) {
    const titleRaw = tag(block, "title");
    if (!titleRaw) continue;
    const title = stripTags(titleRaw);
    const link = tag(block, "link") ?? tag(block, "guid") ?? "";
    const pub = tag(block, "pubDate");
    let publishedAt: string | null = null;
    if (pub) {
      const d = new Date(pub);
      if (!Number.isNaN(d.getTime())) publishedAt = d.toISOString();
    }
    const sourceMatch = title.match(/\s-\s([^-]+)$/);
    const source = sourceMatch?.[1]?.trim() || feedId;
    const cleanTitle = sourceMatch ? title.slice(0, sourceMatch.index).trim() : title;
    const classified = classifyHeadline(cleanTitle);
    items.push({
      title: cleanTitle,
      link,
      publishedAt,
      source,
      topics: classified.topics,
      bias: classified.bias,
      relevance: classified.relevance,
    });
  }
  return items;
}

export function classifyHeadline(title: string): {
  topics: string[];
  bias: GoldBias;
  relevance: number;
} {
  const topics = TOPIC_RULES.filter((r) => r.pattern.test(title)).map((r) => r.topic);
  let relevance = topics.length === 0 ? 0.2 : Math.min(1, 0.35 + topics.length * 0.15);
  if (topics.includes("gold_price")) relevance = Math.min(1, relevance + 0.2);
  if (topics.includes("fed_rates") || topics.includes("geopolitics")) {
    relevance = Math.min(1, relevance + 0.1);
  }

  const bull = BULLISH_PATTERNS.some((p) => p.test(title));
  const bear = BEARISH_PATTERNS.some((p) => p.test(title));
  const priceBull = GOLD_PRICE_BULLISH.test(title);
  const priceBear = GOLD_PRICE_BEARISH.test(title);

  let bias: GoldBias = "unclear";
  // Price verbs in the title win over soft topic defaults (e.g. "gold weakens … Iran risks").
  if (priceBull && !priceBear) bias = "bullish";
  else if (priceBear && !priceBull) bias = "bearish";
  else if (bull && bear) bias = "mixed";
  else if (bull) bias = "bullish";
  else if (bear) bias = "bearish";
  else if (topics.includes("geopolitics")) bias = "bullish";
  else if (topics.includes("fed_rates") || topics.includes("usd") || topics.includes("yields")) {
    bias = "mixed";
  }

  return {
    topics,
    bias,
    relevance: Math.round(relevance * 100) / 100,
  };
}

async function fetchFeed(feed: FeedSpec): Promise<NewsItem[]> {
  const res = await fetch(feed.url, {
    headers: {
      "User-Agent": "xauusd-bot/1.0 (paper-trading news check)",
      Accept: "application/rss+xml, application/xml, text/xml, */*",
    },
  });
  if (!res.ok) {
    throw new Error(`News feed ${feed.id} failed (${res.status})`);
  }
  const xml = await res.text();
  return parseRssItems(xml, feed.id);
}

function dedupe(items: NewsItem[]): NewsItem[] {
  const seen = new Set<string>();
  const out: NewsItem[] = [];
  for (const item of items) {
    const key = item.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function overallBias(items: NewsItem[]): GoldBias {
  let bull = 0;
  let bear = 0;
  for (const item of items.slice(0, 8)) {
    const w = item.relevance;
    if (item.bias === "bullish") bull += w;
    if (item.bias === "bearish") bear += w;
  }
  if (bull === 0 && bear === 0) return "unclear";
  if (Math.abs(bull - bear) < 0.35) return "mixed";
  return bull > bear ? "bullish" : "bearish";
}

function collectDrivers(items: NewsItem[]): string[] {
  const counts = new Map<string, number>();
  for (const item of items.slice(0, 12)) {
    for (const topic of item.topics) {
      counts.set(topic, (counts.get(topic) ?? 0) + item.relevance);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([topic]) => topic);
}

function highImpactCaution(items: NewsItem[]): string | null {
  const hot = items.filter(
    (i) =>
      i.relevance >= 0.7 &&
      (i.topics.includes("fed_rates") ||
        i.topics.includes("employment") ||
        i.topics.includes("inflation") ||
        i.topics.includes("geopolitics")),
  );
  if (hot.length === 0) return null;
  return (
    "Elevated headline risk (Fed/inflation/jobs/geopolitics). Prefer smaller size or wait for the print to clear before adding paper risk."
  );
}

export async function fetchGoldNews(limit = 8): Promise<NewsBrief> {
  const settled = await Promise.allSettled(FEEDS.map((f) => fetchFeed(f)));
  const collected: NewsItem[] = [];
  const errors: string[] = [];
  for (let i = 0; i < settled.length; i++) {
    const result = settled[i]!;
    if (result.status === "fulfilled") collected.push(...result.value);
    else errors.push(`${FEEDS[i]!.id}: ${result.reason instanceof Error ? result.reason.message : String(result.reason)}`);
  }
  if (collected.length === 0) {
    throw new Error(`No news available. ${errors.join("; ") || "All feeds empty."}`);
  }

  const ranked = dedupe(collected)
    .sort((a, b) => {
      if (b.relevance !== a.relevance) return b.relevance - a.relevance;
      const at = a.publishedAt ? Date.parse(a.publishedAt) : 0;
      const bt = b.publishedAt ? Date.parse(b.publishedAt) : 0;
      return bt - at;
    })
    .slice(0, Math.max(3, Math.min(limit, 15)));

  return {
    asOf: new Date().toISOString(),
    query: "gold / XAUUSD + Fed, USD, inflation, geopolitics, ETF, central banks",
    items: ranked,
    drivers: collectDrivers(ranked),
    overallBias: overallBias(ranked),
    caution: highImpactCaution(ranked),
  };
}
