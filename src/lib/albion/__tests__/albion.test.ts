import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  AlbionUpstreamRateLimitError,
  fetchAlbionBatchPrices,
  fetchAlbionPrices,
  sanitizeBatchItemIds,
  type HttpTransport,
} from "../client";
import {
  computeWatchlistTotals,
  isTargetAlertTriggered,
  sanitizeWatchlistEntries,
} from "../watchlist";
import {
  ACCEPT_ENCODING_HEADER,
  AlbionRateLimitGuard,
} from "../rate-limiter";
import {
  buildItemIdWithModifiers,
  parseItemIdParts,
  resolveItemDisplay,
  searchCatalog,
} from "../catalog";
import {
  computeAllArbitrageOpportunities,
  computeMarketSummary,
  normalizePriceRecord,
} from "../types";

const SAMPLE_PAYLOAD = [
  {
    item_id: "T4_BAG",
    city: "Bridgewatch",
    quality: 1,
    sell_price_min: 3335,
    sell_price_min_date: "2026-12-06T11:45:00",
    sell_price_max: 3432,
    sell_price_max_date: "2026-12-06T11:45:00",
    buy_price_min: 1,
    buy_price_min_date: "2026-12-06T11:25:00",
    buy_price_max: 2109,
    buy_price_max_date: "2026-12-06T11:25:00",
  },
  {
    item_id: "T4_BAG",
    city: "Black Market",
    quality: 1,
    sell_price_min: 3866,
    sell_price_min_date: "2026-12-05T21:10:00",
    sell_price_max: 3893,
    sell_price_max_date: "2026-12-05T21:10:00",
    buy_price_min: 158,
    buy_price_min_date: "2026-12-05T22:00:00",
    buy_price_max: 3792,
    buy_price_max_date: "2026-12-05T22:00:00",
  },
  {
    item_id: "T4_BAG",
    city: "Caerleon",
    quality: 1,
    sell_price_min: 0,
    sell_price_min_date: "0001-01-01T00:00:00",
    sell_price_max: 0,
    sell_price_max_date: "0001-01-01T00:00:00",
    buy_price_min: 0,
    buy_price_min_date: "0001-01-01T00:00:00",
    buy_price_max: 0,
    buy_price_max_date: "0001-01-01T00:00:00",
  },
];

describe("Albion data normalization & summary", () => {
  it("converts zero prices and 0001-01-01 dates to null and calculates arbitrage", () => {
    const normalized = SAMPLE_PAYLOAD.map(normalizePriceRecord);
    const caerleon = normalized.find((r) => r.city === "Caerleon");
    expect(caerleon?.sellPriceMin).toBeNull();
    expect(caerleon?.sellPriceMinDate).toBeNull();
    expect(caerleon?.hasActiveOrders).toBe(false);

    const summary = computeMarketSummary(normalized);
    expect(summary.lowestSell?.city).toBe("Bridgewatch");
    expect(summary.lowestSell?.price).toBe(3335);
    expect(summary.highestBuy?.city).toBe("Black Market");
    expect(summary.highestBuy?.price).toBe(3792);
    expect(summary.bestCrossCitySpread).toMatchObject({
      buyCity: "Bridgewatch",
      buyQuality: 1,
      buyCost: 3335,
      sellCity: "Black Market",
      sellQuality: 1,
      sellPrice: 3792,
      grossSpread: 457,
      marginPct: 13.7,
    });
  });
});

describe("AlbionRateLimitGuard sliding windows & 429 circuit breaker", () => {
  it("enforces 100 req/min and 300 req/5min local safety caps", () => {
    let nowMs = 1_700_000_000_000;
    const guard = new AlbionRateLimitGuard(() => nowMs);

    for (let i = 0; i < 100; i += 1) {
      expect(guard.canCallUpstream().allowed).toBe(true);
      guard.recordUpstreamAttempt();
    }

    // 101st request within 1m must be blocked locally
    const cap1m = guard.canCallUpstream();
    expect(cap1m.allowed).toBe(false);
    expect(cap1m.telemetry.blockReason).toBe("local_1m_cap");

    // Advance 61s -> 1m window clears, 5m window has 100 used
    nowMs += 61_000;
    expect(guard.canCallUpstream().allowed).toBe(true);

    // Fill 100 in minute 2, then 100 in minute 3 -> 300 total in <5m
    for (let i = 0; i < 100; i += 1) guard.recordUpstreamAttempt();
    nowMs += 61_000;
    for (let i = 0; i < 100; i += 1) guard.recordUpstreamAttempt();
    nowMs += 61_000;

    const cap5m = guard.canCallUpstream();
    expect(cap5m.allowed).toBe(false);
    expect(cap5m.telemetry.blockReason).toBe("local_5m_cap");
    expect(cap5m.telemetry.window5mUsed).toBe(300);
  });

  it("blocks upstream calls until RateLimit-Reset epoch seconds on HTTP 429 and serves stale cache", async () => {
    let nowMs = 1_700_000_000_000;
    const guard = new AlbionRateLimitGuard(() => nowMs);
    let upstreamCalls = 0;
    let return429 = false;

    const transport: HttpTransport = async (_url, headers) => {
      upstreamCalls += 1;
      expect(headers["Accept-Encoding"]).toBe(ACCEPT_ENCODING_HEADER);

      if (return429) {
        const resetEpochSec = Math.floor(nowMs / 1000) + 45;
        return {
          status: 429,
          headers: {
            "ratelimit-limit": "100",
            "ratelimit-remaining": "0",
            "ratelimit-reset": String(resetEpochSec),
          },
          body: Buffer.from("Too Many Requests"),
        };
      }

      const gzipped = zlib.gzipSync(Buffer.from(JSON.stringify(SAMPLE_PAYLOAD)));
      return {
        status: 200,
        headers: {
          "content-encoding": "gzip",
          etag: 'W/"abc123"',
          "x-runtime": "0.012",
        },
        body: gzipped,
      };
    };

    // 1. Initial successful gzipped fetch populates cache
    const first = await fetchAlbionPrices({ itemId: "T4_BAG", guard, transport });
    expect(first.stale).toBe(false);
    expect(first.rateLimit.upstreamContentEncoding).toBe("gzip");
    expect(upstreamCalls).toBe(1);

    // 2. Advance past cache TTL and force a 429 from upstream
    nowMs += 15_000;
    return429 = true;
    const throttled = await fetchAlbionPrices({
      itemId: "T4_BAG",
      force: true,
      guard,
      transport,
    });
    expect(upstreamCalls).toBe(2);
    expect(throttled.stale).toBe(true);
    expect(throttled.rateLimit.isBlocked).toBe(true);
    expect(throttled.rateLimit.blockReason).toBe("upstream_429");

    // 3. Subsequent request during backoff MUST NOT hit upstream (prevents 5-min IP ban)
    nowMs += 10_000;
    const duringBackoff = await fetchAlbionPrices({
      itemId: "T4_BAG",
      force: true,
      guard,
      transport,
    });
    expect(upstreamCalls).toBe(2);
    expect(duringBackoff.stale).toBe(true);
    expect(duringBackoff.rateLimit.isBlocked).toBe(true);

    // 4. Different item with no cache during backoff fails fast locally without touching upstream
    await expect(
      fetchAlbionPrices({ itemId: "T5_BAG", guard, transport })
    ).rejects.toBeInstanceOf(AlbionUpstreamRateLimitError);
    expect(upstreamCalls).toBe(2);

    // 5. After RateLimit-Reset (+1s safety buffer), upstream calls resume cleanly
    nowMs += 40_000;
    return429 = false;
    const recovered = await fetchAlbionPrices({
      itemId: "T4_BAG",
      force: true,
      guard,
      transport,
    });
    expect(upstreamCalls).toBe(3);
    expect(recovered.stale).toBe(false);
    expect(recovered.rateLimit.isBlocked).toBe(false);
  });

  it("coalesces concurrent requests and supports brotli + 304 ETag revalidation", async () => {
    const guard = new AlbionRateLimitGuard();
    let upstreamCalls = 0;

    const transport: HttpTransport = async (_url, headers) => {
      upstreamCalls += 1;
      if (headers["If-None-Match"] === 'W/"etag-v1"') {
        return {
          status: 304,
          headers: { etag: 'W/"etag-v1"', "content-encoding": "br" },
          body: Buffer.alloc(0),
        };
      }
      const compressed = zlib.brotliCompressSync(
        Buffer.from(JSON.stringify(SAMPLE_PAYLOAD))
      );
      return {
        status: 200,
        headers: {
          "content-encoding": "br",
          etag: 'W/"etag-v1"',
        },
        body: compressed,
      };
    };

    // Fire 8 parallel calls -> only 1 upstream call should happen
    const batch = await Promise.all(
      Array.from({ length: 8 }, () =>
        fetchAlbionPrices({ itemId: "T4_BAG", guard, transport })
      )
    );
    expect(upstreamCalls).toBe(1);
    expect(batch.every((r) => r.records.length === 3)).toBe(true);
    expect(batch[0].rateLimit.upstreamContentEncoding).toBe("br");
  });
});

describe("Albion catalog search, modifiers & tax arbitrage", () => {
  it("searches by human-readable name, category, and resolves enchanted/tier variants", () => {
    const bagMatches = searchCatalog("adept bag");
    expect(bagMatches[0]?.id).toBe("T4_BAG");

    const mountMatches = searchCatalog("horse", "Mount");
    expect(mountMatches.some((m) => m.id === "T4_MOUNT_HORSE")).toBe(true);

    expect(parseItemIdParts("T5_BAG@2")).toEqual({
      baseId: "T5_BAG",
      tier: 5,
      enchant: 2,
    });

    expect(buildItemIdWithModifiers("T4_BAG@1", 6, 3)).toBe("T6_BAG@3");
    expect(buildItemIdWithModifiers("T6_BAG@3", 4, 0)).toBe("T4_BAG");

    const display = resolveItemDisplay("T8_2H_BOW@2");
    expect(display.name).toBe("Elder's Bow (.2)");
    expect(display.category).toBe("Weapon");
  });

  it("computes net arbitrage profit after 4% / 8% market tax and filters Black Market", () => {
    const normalized = SAMPLE_PAYLOAD.map(normalizePriceRecord);
    const withBm = computeAllArbitrageOpportunities(normalized, {
      taxRate: 0.04,
      includeBlackMarket: true,
    });
    expect(withBm).toHaveLength(1);
    expect(withBm[0].sellCity).toBe("Black Market");
    // Sell 3792 * 0.04 = 152 tax; gross 457 - 152 = 305 net profit
    expect(withBm[0].taxPaid).toBe(152);
    expect(withBm[0].netProfit).toBe(305);

    const noBm = computeAllArbitrageOpportunities(normalized, {
      taxRate: 0.08,
      includeBlackMarket: false,
    });
    expect(noBm).toHaveLength(0);
  });
});

describe("Batch watchlist fetching, cache warming & alerts", () => {
  it("fetches multiple items in 1 compressed upstream request and warms single-item caches", async () => {
    const guard = new AlbionRateLimitGuard();
    let upstreamCalls = 0;

    const batchPayload = [
      ...SAMPLE_PAYLOAD,
      {
        item_id: "T4_CAPE",
        city: "Lymhurst",
        quality: 1,
        sell_price_min: 1850,
        sell_price_min_date: "2026-12-06T12:00:00",
        sell_price_max: 1920,
        sell_price_max_date: "2026-12-06T12:00:00",
        buy_price_min: 1200,
        buy_price_min_date: "2026-12-06T12:00:00",
        buy_price_max: 1400,
        buy_price_max_date: "2026-12-06T12:00:00",
      },
    ];

    const transport: HttpTransport = async (url, headers) => {
      upstreamCalls += 1;
      expect(url).toContain("T4_BAG,T4_CAPE");
      expect(headers["Accept-Encoding"]).toBe(ACCEPT_ENCODING_HEADER);
      return {
        status: 200,
        headers: { "content-encoding": "gzip" },
        body: zlib.gzipSync(Buffer.from(JSON.stringify(batchPayload))),
      };
    };

    expect(sanitizeBatchItemIds("T4_CAPE, t4_bag, T4_CAPE")).toEqual(["T4_CAPE", "T4_BAG"]);

    const batch = await fetchAlbionBatchPrices({
      itemIds: ["T4_BAG", "T4_CAPE"],
      guard,
      transport,
    });
    expect(upstreamCalls).toBe(1);
    expect(batch.summaries.T4_BAG?.lowestSell?.price).toBe(3335);
    expect(batch.summaries.T4_CAPE?.lowestSell?.price).toBe(1850);

    // Clicking T4_CAPE next should hit warmed cache with zero extra upstream calls
    const singleCape = await fetchAlbionPrices({ itemId: "T4_CAPE", guard, transport });
    expect(upstreamCalls).toBe(1);
    expect(singleCape.cacheHit).toBe(true);
    expect(singleCape.summary.lowestSell?.price).toBe(1850);
  });

  it("evaluates watchlist target alerts, loadout totals, and sanitization", () => {
    const bagSummary = computeMarketSummary(SAMPLE_PAYLOAD.map(normalizePriceRecord));
    const entries = sanitizeWatchlistEntries([
      { id: "t4_bag", targetMaxBuy: 3400, quantity: 3 },
      { id: "t4_bag", targetMaxBuy: 1000, quantity: 99 }, // duplicate ignored
      { id: "T4_CAPE", targetMaxBuy: 1500, quantity: 2 },
    ]);

    expect(entries).toHaveLength(2);
    expect(entries[0]).toEqual({ id: "T4_BAG", targetMaxBuy: 3400, quantity: 3 });

    expect(isTargetAlertTriggered(entries[0], bagSummary)).toBe(true);
    expect(isTargetAlertTriggered({ id: "T4_BAG", targetMaxBuy: 3000, quantity: 1 }, bagSummary)).toBe(false);

    const totals = computeWatchlistTotals(entries, { T4_BAG: bagSummary });
    expect(totals.totalLoadoutCost).toBe(3335 * 3);
    expect(totals.triggeredAlertsCount).toBe(1);
    expect(totals.bestFlipItemId).toBe("T4_BAG");
  });
});
