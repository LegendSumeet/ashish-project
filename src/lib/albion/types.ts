import { z } from "zod";

export const ALBION_SERVERS = {
  west: {
    id: "west",
    label: "Americas (West)",
    host: "west.albion-online-data.com",
  },
  europe: {
    id: "europe",
    label: "Europe",
    host: "europe.albion-online-data.com",
  },
  east: {
    id: "east",
    label: "Asia (East)",
    host: "east.albion-online-data.com",
  },
} as const;

export type AlbionServerId = keyof typeof ALBION_SERVERS;

export const QUALITY_LEVELS = {
  1: { level: 1, name: "Normal", short: "N" },
  2: { level: 2, name: "Good", short: "G" },
  3: { level: 3, name: "Outstanding", short: "O" },
  4: { level: 4, name: "Excellent", short: "E" },
  5: { level: 5, name: "Masterpiece", short: "M" },
} as const;

export type QualityLevel = keyof typeof QUALITY_LEVELS;

export const PRESET_ITEMS = [
  { id: "T4_BAG", name: "Adept's Bag", tier: "T4", category: "Bag" },
  { id: "T5_BAG", name: "Expert's Bag", tier: "T5", category: "Bag" },
  { id: "T6_BAG", name: "Master's Bag", tier: "T6", category: "Bag" },
  { id: "T4_CAPE", name: "Adept's Cape", tier: "T4", category: "Cape" },
  { id: "T4_MOUNT_HORSE", name: "Adept's Riding Horse", tier: "T4", category: "Mount" },
  { id: "T4_2H_BOW", name: "Adept's Bow", tier: "T4", category: "Weapon" },
  { id: "T4_ORE", name: "Iron Ore", tier: "T4", category: "Resource" },
  { id: "T4_LEATHER", name: "Worked Leather", tier: "T4", category: "Resource" },
] as const;

export const AlbionRawPriceRecordSchema = z.object({
  item_id: z.string(),
  city: z.string(),
  quality: z.number().int().min(1).max(5),
  sell_price_min: z.number().nonnegative(),
  sell_price_min_date: z.string(),
  sell_price_max: z.number().nonnegative(),
  sell_price_max_date: z.string(),
  buy_price_min: z.number().nonnegative(),
  buy_price_min_date: z.string(),
  buy_price_max: z.number().nonnegative(),
  buy_price_max_date: z.string(),
});

export const AlbionRawPriceArraySchema = z.array(AlbionRawPriceRecordSchema);

export type AlbionRawPriceRecord = z.infer<typeof AlbionRawPriceRecordSchema>;

export interface NormalizedPriceRecord {
  itemId: string;
  city: string;
  quality: QualityLevel;
  qualityName: string;
  sellPriceMin: number | null;
  sellPriceMinDate: string | null;
  sellPriceMax: number | null;
  sellPriceMaxDate: string | null;
  buyPriceMin: number | null;
  buyPriceMinDate: string | null;
  buyPriceMax: number | null;
  buyPriceMaxDate: string | null;
  /** Profit per unit buying at buyPriceMax? No: instant flip spread = best sell minus instant buy, or order spread = sellPriceMin - buyPriceMax */
  orderSpread: number | null;
  orderSpreadPct: number | null;
  latestActivityAt: string | null;
  hasActiveOrders: boolean;
}

export interface ArbitrageOpportunity {
  buyCity: string;
  buyQuality: QualityLevel;
  buyCost: number;
  sellCity: string;
  sellQuality: QualityLevel;
  sellPrice: number;
  grossSpread: number;
  marginPct: number;
}

export interface MarketSummary {
  lowestSell: {
    price: number;
    city: string;
    quality: QualityLevel;
    updatedAt: string | null;
  } | null;
  highestBuy: {
    price: number;
    city: string;
    quality: QualityLevel;
    updatedAt: string | null;
  } | null;
  bestCrossCitySpread: ArbitrageOpportunity | null;
  activeListingsCount: number;
  totalRows: number;
  citiesCovered: string[];
  freshestUpdateAt: string | null;
}

export interface RateLimitTelemetry {
  window1mLimit: number;
  window1mUsed: number;
  window1mRemaining: number;
  window5mLimit: number;
  window5mUsed: number;
  window5mRemaining: number;
  upstreamLimit: number | null;
  upstreamRemaining: number | null;
  /** Epoch milliseconds when upstream rate-limit resets, if provided */
  upstreamResetAt: number | null;
  /** True when the server-side circuit breaker is actively blocking upstream requests */
  isBlocked: boolean;
  /** Epoch milliseconds until which upstream requests are paused */
  blockedUntil: number | null;
  blockReason: "upstream_429" | "local_1m_cap" | "local_5m_cap" | null;
  acceptEncodingSent: string;
  upstreamContentEncoding: string | null;
}

export interface PriceFeedResponse {
  itemId: string;
  server: AlbionServerId;
  endpointUrl: string;
  fetchedAt: string;
  stale: boolean;
  cacheHit: boolean;
  upstreamStatus: number | null;
  upstreamRuntimeMs: number | null;
  etag: string | null;
  records: NormalizedPriceRecord[];
  summary: MarketSummary;
  rateLimit: RateLimitTelemetry;
  warning: string | null;
}

export interface BatchPriceFeedResponse {
  itemIds: string[];
  server: AlbionServerId;
  endpointUrl: string;
  fetchedAt: string;
  stale: boolean;
  cacheHit: boolean;
  upstreamStatus: number | null;
  upstreamRuntimeMs: number | null;
  etag: string | null;
  summaries: Record<string, MarketSummary>;
  rateLimit: RateLimitTelemetry;
  warning: string | null;
}

export const NULL_ALBION_DATE = "0001-01-01T00:00:00";

export function normalizeAlbionTimestamp(raw: string | null | undefined): string | null {
  if (!raw || raw.startsWith("0001-01-01")) {
    return null;
  }
  // Albion timestamps are UTC without a trailing 'Z'. Append 'Z' when missing offset.
  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(raw);
  const isoCandidate = hasTimezone ? raw : `${raw}Z`;
  const parsed = Date.parse(isoCandidate);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

export function normalizePriceRecord(raw: AlbionRawPriceRecord): NormalizedPriceRecord {
  const quality = (raw.quality >= 1 && raw.quality <= 5 ? raw.quality : 1) as QualityLevel;
  const sellPriceMin = raw.sell_price_min > 0 ? raw.sell_price_min : null;
  const sellPriceMax = raw.sell_price_max > 0 ? raw.sell_price_max : null;
  const buyPriceMin = raw.buy_price_min > 0 ? raw.buy_price_min : null;
  const buyPriceMax = raw.buy_price_max > 0 ? raw.buy_price_max : null;

  const sellPriceMinDate = sellPriceMin ? normalizeAlbionTimestamp(raw.sell_price_min_date) : null;
  const sellPriceMaxDate = sellPriceMax ? normalizeAlbionTimestamp(raw.sell_price_max_date) : null;
  const buyPriceMinDate = buyPriceMin ? normalizeAlbionTimestamp(raw.buy_price_min_date) : null;
  const buyPriceMaxDate = buyPriceMax ? normalizeAlbionTimestamp(raw.buy_price_max_date) : null;

  const orderSpread =
    sellPriceMin !== null && buyPriceMax !== null ? sellPriceMin - buyPriceMax : null;
  const orderSpreadPct =
    orderSpread !== null && buyPriceMax !== null && buyPriceMax > 0
      ? Number(((orderSpread / buyPriceMax) * 100).toFixed(2))
      : null;

  const dates = [sellPriceMinDate, sellPriceMaxDate, buyPriceMinDate, buyPriceMaxDate]
    .filter((d): d is string => d !== null)
    .sort((a, b) => Date.parse(b) - Date.parse(a));

  return {
    itemId: raw.item_id,
    city: raw.city,
    quality,
    qualityName: QUALITY_LEVELS[quality].name,
    sellPriceMin,
    sellPriceMinDate,
    sellPriceMax,
    sellPriceMaxDate,
    buyPriceMin,
    buyPriceMinDate,
    buyPriceMax,
    buyPriceMaxDate,
    orderSpread,
    orderSpreadPct,
    latestActivityAt: dates[0] ?? null,
    hasActiveOrders: sellPriceMin !== null || buyPriceMax !== null,
  };
}

export interface DetailedArbitrageOpportunity extends ArbitrageOpportunity {
  taxPaid: number;
  netProfit: number;
  netMarginPct: number;
  buyUpdatedAt: string | null;
  sellUpdatedAt: string | null;
}

export function computeAllArbitrageOpportunities(
  records: NormalizedPriceRecord[],
  options: { taxRate?: number; includeBlackMarket?: boolean } = {}
): DetailedArbitrageOpportunity[] {
  const taxRate = options.taxRate ?? 0.04;
  const includeBlackMarket = options.includeBlackMarket ?? true;
  const results: DetailedArbitrageOpportunity[] = [];

  for (const buyRow of records) {
    if (buyRow.sellPriceMin === null) continue;
    if (!includeBlackMarket && buyRow.city === "Black Market") continue;

    for (const sellRow of records) {
      if (sellRow.buyPriceMax === null) continue;
      if (!includeBlackMarket && sellRow.city === "Black Market") continue;
      if (sellRow.quality !== buyRow.quality) continue;
      if (sellRow.city === buyRow.city) continue;

      const grossSpread = sellRow.buyPriceMax - buyRow.sellPriceMin;
      if (grossSpread <= 0) continue;

      const taxPaid = Math.round(sellRow.buyPriceMax * taxRate);
      const netProfit = grossSpread - taxPaid;
      results.push({
        buyCity: buyRow.city,
        buyQuality: buyRow.quality,
        buyCost: buyRow.sellPriceMin,
        sellCity: sellRow.city,
        sellQuality: sellRow.quality,
        sellPrice: sellRow.buyPriceMax,
        grossSpread,
        marginPct: Number(((grossSpread / buyRow.sellPriceMin) * 100).toFixed(2)),
        taxPaid,
        netProfit,
        netMarginPct: Number(((netProfit / buyRow.sellPriceMin) * 100).toFixed(2)),
        buyUpdatedAt: buyRow.sellPriceMinDate,
        sellUpdatedAt: sellRow.buyPriceMaxDate,
      });
    }
  }

  return results.sort((a, b) => b.netProfit - a.netProfit || b.grossSpread - a.grossSpread);
}

export function computeMarketSummary(records: NormalizedPriceRecord[]): MarketSummary {
  let lowestSell: MarketSummary["lowestSell"] = null;
  let highestBuy: MarketSummary["highestBuy"] = null;
  let activeListingsCount = 0;
  let freshestMs = 0;
  let freshestUpdateAt: string | null = null;
  const citiesSet = new Set<string>();

  for (const row of records) {
    if (row.hasActiveOrders) {
      activeListingsCount += 1;
      citiesSet.add(row.city);
    }

    if (row.sellPriceMin !== null) {
      if (!lowestSell || row.sellPriceMin < lowestSell.price) {
        lowestSell = {
          price: row.sellPriceMin,
          city: row.city,
          quality: row.quality,
          updatedAt: row.sellPriceMinDate,
        };
      }
    }

    if (row.buyPriceMax !== null) {
      if (!highestBuy || row.buyPriceMax > highestBuy.price) {
        highestBuy = {
          price: row.buyPriceMax,
          city: row.city,
          quality: row.quality,
          updatedAt: row.buyPriceMaxDate,
        };
      }
    }

    if (row.latestActivityAt) {
      const ms = Date.parse(row.latestActivityAt);
      if (!Number.isNaN(ms) && ms > freshestMs) {
        freshestMs = ms;
        freshestUpdateAt = row.latestActivityAt;
      }
    }
  }

  const allOpportunities = computeAllArbitrageOpportunities(records, {
    taxRate: 0,
    includeBlackMarket: true,
  });

  return {
    lowestSell,
    highestBuy,
    bestCrossCitySpread: allOpportunities[0] ?? null,
    activeListingsCount,
    totalRows: records.length,
    citiesCovered: Array.from(citiesSet).sort(),
    freshestUpdateAt,
  };
}
