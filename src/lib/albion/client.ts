import https from "node:https";
import zlib from "node:zlib";
import {
  ACCEPT_ENCODING_HEADER,
  AlbionRateLimitGuard,
  getGlobalRateLimitGuard,
  type CachedMarketEntry,
  type UpstreamHeaderSnapshot,
} from "./rate-limiter";
import {
  ALBION_SERVERS,
  AlbionRawPriceArraySchema,
  computeMarketSummary,
  normalizePriceRecord,
  type AlbionServerId,
  type BatchPriceFeedResponse,
  type MarketSummary,
  type NormalizedPriceRecord,
  type PriceFeedResponse,
  type RateLimitTelemetry,
} from "./types";

export interface RawHttpResponse {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: Buffer;
}

export type HttpTransport = (
  url: string,
  headers: Record<string, string>
) => Promise<RawHttpResponse>;

const SINGLE_ITEM_ID_REGEX = /^[A-Z0-9_@-]{2,64}$/;
const MAX_BATCH_ITEMS = 15;

export function sanitizeItemId(raw: string | null | undefined): string {
  const cleaned = (raw ?? "T4_BAG").trim().toUpperCase();
  if (!SINGLE_ITEM_ID_REGEX.test(cleaned)) {
    throw new Error(
      "Invalid item ID. Use uppercase letters, numbers, underscores, or @ (e.g., T4_BAG or T4_BAG@1)."
    );
  }
  return cleaned;
}

export function sanitizeBatchItemIds(raw: string | string[] | null | undefined): string[] {
  const parts = Array.isArray(raw)
    ? raw
    : (raw ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const clean = sanitizeItemId(part);
    if (!seen.has(clean)) {
      seen.add(clean);
      unique.push(clean);
    }
    if (unique.length >= MAX_BATCH_ITEMS) break;
  }

  if (unique.length === 0) {
    throw new Error("Provide at least one valid Albion item ID.");
  }
  return unique;
}

export function sanitizeServer(raw: string | null | undefined): AlbionServerId {
  const cleaned = (raw ?? "west").trim().toLowerCase();
  if (cleaned === "west" || cleaned === "europe" || cleaned === "east") {
    return cleaned;
  }
  return "west";
}

function getHeaderSingle(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | null {
  const value = headers[name.toLowerCase()];
  if (Array.isArray(value)) return value[0] ?? null;
  return typeof value === "string" ? value : null;
}

function parseIntHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): number | null {
  const raw = getHeaderSingle(headers, name);
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseFloatHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): number | null {
  const raw = getHeaderSingle(headers, name);
  if (!raw) return null;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export function decompressBody(body: Buffer, contentEncoding: string | null): Buffer {
  if (!contentEncoding || body.length === 0) return body;

  const encodings = contentEncoding
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);

  let current = body;
  for (let i = encodings.length - 1; i >= 0; i -= 1) {
    const enc = encodings[i];
    if (enc === "gzip" || enc === "x-gzip") {
      current = zlib.gunzipSync(current);
    } else if (enc === "deflate") {
      current = zlib.inflateSync(current);
    } else if (enc === "br") {
      current = zlib.brotliDecompressSync(current);
    } else if (enc === "zstd") {
      const maybeZstd = (
        zlib as unknown as { zstdDecompressSync?: (buf: Buffer) => Buffer }
      ).zstdDecompressSync;
      if (typeof maybeZstd !== "function") {
        throw new Error("zstd Content-Encoding received but runtime lacks zstdDecompressSync");
      }
      current = maybeZstd(current);
    }
  }
  return current;
}

export const defaultHttpsTransport: HttpTransport = (url, headers) =>
  new Promise<RawHttpResponse>((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: "GET",
        headers,
        timeout: 10_000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer | string) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        res.on("end", () => {
          const normalizedHeaders: Record<string, string | string[] | undefined> = {};
          for (const [k, v] of Object.entries(res.headers)) {
            normalizedHeaders[k.toLowerCase()] = v;
          }
          resolve({
            status: res.statusCode ?? 500,
            headers: normalizedHeaders,
            body: Buffer.concat(chunks),
          });
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("Upstream Albion API request timed out after 10s"));
    });
    req.on("error", reject);
    req.end();
  });

export interface FetchPricesOptions {
  itemId?: string;
  server?: AlbionServerId;
  force?: boolean;
  guard?: AlbionRateLimitGuard;
  transport?: HttpTransport;
}

export interface FetchBatchPricesOptions {
  itemIds: string[];
  server?: AlbionServerId;
  force?: boolean;
  guard?: AlbionRateLimitGuard;
  transport?: HttpTransport;
}

export class AlbionUpstreamRateLimitError extends Error {
  public readonly status = 429;
  public readonly resetAtMs: number | null;
  public readonly feed: PriceFeedResponse | null;

  constructor(message: string, resetAtMs: number | null, feed: PriceFeedResponse | null = null) {
    super(message);
    this.name = "AlbionUpstreamRateLimitError";
    this.resetAtMs = resetAtMs;
    this.feed = feed;
  }
}

interface RawFetchResult {
  entry: CachedMarketEntry;
  stale: boolean;
  cacheHit: boolean;
  rateLimit: RateLimitTelemetry;
  warning: string | null;
}

async function fetchWithGuard(params: {
  cacheKey: string;
  endpointUrl: string;
  force: boolean;
  guard: AlbionRateLimitGuard;
  transport: HttpTransport;
  onFreshRecords?: (entry: CachedMarketEntry) => void;
}): Promise<RawFetchResult> {
  const { cacheKey, endpointUrl, force, guard, transport, onFreshRecords } = params;

  const cached = guard.getCached(cacheKey);
  if (cached.entry) {
    const shouldServeCache =
      (!force && cached.isFresh) || (force && cached.withinForceCooldown);

    if (shouldServeCache) {
      return {
        entry: cached.entry,
        stale: false,
        cacheHit: true,
        rateLimit: guard.getTelemetry(),
        warning: null,
      };
    }
  }

  return guard.coalesce(cacheKey, async () => {
    const gate = guard.canCallUpstream();
    if (!gate.allowed) {
      const waitSeconds = gate.telemetry.blockedUntil
        ? Math.max(1, Math.ceil((gate.telemetry.blockedUntil - guard.currentTimeMs()) / 1000))
        : 60;
      const reasonText =
        gate.telemetry.blockReason === "upstream_429"
          ? `Upstream rate limit active (HTTP 429). Backing off for ${waitSeconds}s until RateLimit-Reset.`
          : `Local rate-limit safety cap reached. Backing off for ${waitSeconds}s to protect IP.`;

      const staleEntry = guard.getCached(cacheKey).entry;
      if (staleEntry) {
        return {
          entry: { ...staleEntry, upstreamStatus: 429 },
          stale: true,
          cacheHit: true,
          rateLimit: gate.telemetry,
          warning: reasonText,
        };
      }

      throw new AlbionUpstreamRateLimitError(reasonText, gate.telemetry.blockedUntil);
    }

    const requestHeaders: Record<string, string> = {
      Accept: "application/json",
      "Accept-Encoding": ACCEPT_ENCODING_HEADER,
      "User-Agent": "albion-live-terminal/1.0 (+nextjs-gzip)",
    };

    const existingCached = guard.getCached(cacheKey).entry;
    if (existingCached?.etag) {
      requestHeaders["If-None-Match"] = existingCached.etag;
    }

    guard.recordUpstreamAttempt();

    let rawResponse: RawHttpResponse;
    try {
      rawResponse = await transport(endpointUrl, requestHeaders);
    } catch (err) {
      const staleEntry = guard.getCached(cacheKey).entry;
      if (staleEntry) {
        return {
          entry: staleEntry,
          stale: true,
          cacheHit: true,
          rateLimit: guard.getTelemetry(),
          warning: `Upstream fetch error (${err instanceof Error ? err.message : "network error"}); serving last cached market snapshot.`,
        };
      }
      throw err;
    }

    const headerSnapshot: UpstreamHeaderSnapshot = {
      limit: parseIntHeader(rawResponse.headers, "ratelimit-limit"),
      remaining: parseIntHeader(rawResponse.headers, "ratelimit-remaining"),
      resetEpochSeconds: parseIntHeader(rawResponse.headers, "ratelimit-reset"),
      contentEncoding: getHeaderSingle(rawResponse.headers, "content-encoding"),
      etag: getHeaderSingle(rawResponse.headers, "etag"),
      runtimeMs: parseFloatHeader(rawResponse.headers, "x-runtime"),
    };

    guard.recordUpstreamResponse(rawResponse.status, headerSnapshot);
    const telemetry = guard.getTelemetry();

    if (rawResponse.status === 429) {
      const waitSeconds = telemetry.blockedUntil
        ? Math.max(1, Math.ceil((telemetry.blockedUntil - guard.currentTimeMs()) / 1000))
        : 60;
      const msg = `HTTP 429 received from Albion Data API. Polling paused for ${waitSeconds}s until RateLimit-Reset.`;

      const staleEntry = guard.getCached(cacheKey).entry;
      if (staleEntry) {
        return {
          entry: { ...staleEntry, upstreamStatus: 429 },
          stale: true,
          cacheHit: true,
          rateLimit: telemetry,
          warning: msg,
        };
      }

      throw new AlbionUpstreamRateLimitError(msg, telemetry.blockedUntil);
    }

    if (rawResponse.status === 304 && existingCached) {
      const touched = guard.touchCached(cacheKey, {
        upstreamStatus: 304,
        upstreamRuntimeMs:
          headerSnapshot.runtimeMs !== null
            ? Number((headerSnapshot.runtimeMs * 1000).toFixed(2))
            : existingCached.upstreamRuntimeMs,
        upstreamContentEncoding:
          headerSnapshot.contentEncoding ?? existingCached.upstreamContentEncoding,
        etag: headerSnapshot.etag ?? existingCached.etag,
      });
      const entry = touched ?? existingCached;
      onFreshRecords?.(entry);
      return {
        entry,
        stale: false,
        cacheHit: true,
        rateLimit: telemetry,
        warning: null,
      };
    }

    if (rawResponse.status < 200 || rawResponse.status >= 300) {
      const staleEntry = guard.getCached(cacheKey).entry;
      if (staleEntry) {
        return {
          entry: { ...staleEntry, upstreamStatus: rawResponse.status },
          stale: true,
          cacheHit: true,
          rateLimit: telemetry,
          warning: `Upstream returned HTTP ${rawResponse.status}; serving last cached market snapshot.`,
        };
      }
      throw new Error(`Albion Data API returned unexpected HTTP ${rawResponse.status}`);
    }

    const decompressed = decompressBody(rawResponse.body, headerSnapshot.contentEncoding);
    const jsonUnknown: unknown = JSON.parse(decompressed.toString("utf-8"));
    const parsed = AlbionRawPriceArraySchema.parse(jsonUnknown);
    const records = parsed.map(normalizePriceRecord);
    const runtimeMs =
      headerSnapshot.runtimeMs !== null
        ? Number((headerSnapshot.runtimeMs * 1000).toFixed(2))
        : null;

    const nowMs = guard.currentTimeMs();
    const entry: CachedMarketEntry = {
      key: cacheKey,
      records,
      etag: headerSnapshot.etag,
      fetchedAtMs: nowMs,
      upstreamStatus: rawResponse.status,
      upstreamRuntimeMs: runtimeMs,
      upstreamContentEncoding: headerSnapshot.contentEncoding,
    };
    guard.setCached(entry);
    onFreshRecords?.(entry);

    return {
      entry,
      stale: false,
      cacheHit: false,
      rateLimit: telemetry,
      warning: null,
    };
  });
}

export async function fetchAlbionPrices(
  options: FetchPricesOptions = {}
): Promise<PriceFeedResponse> {
  const itemId = sanitizeItemId(options.itemId);
  const server = sanitizeServer(options.server);
  const guard = options.guard ?? getGlobalRateLimitGuard();
  const transport = options.transport ?? defaultHttpsTransport;

  const host = ALBION_SERVERS[server].host;
  const endpointUrl = `https://${host}/api/v2/stats/prices/${encodeURIComponent(itemId)}`;
  const cacheKey = `${server}:${itemId}`;

  const result = await fetchWithGuard({
    cacheKey,
    endpointUrl,
    force: Boolean(options.force),
    guard,
    transport,
  });

  return {
    itemId,
    server,
    endpointUrl,
    fetchedAt: new Date(result.entry.fetchedAtMs).toISOString(),
    stale: result.stale,
    cacheHit: result.cacheHit,
    upstreamStatus: result.entry.upstreamStatus,
    upstreamRuntimeMs: result.entry.upstreamRuntimeMs,
    etag: result.entry.etag,
    records: result.entry.records,
    summary: computeMarketSummary(result.entry.records),
    rateLimit: result.rateLimit,
    warning: result.warning,
  };
}

export async function fetchAlbionBatchPrices(
  options: FetchBatchPricesOptions
): Promise<BatchPriceFeedResponse> {
  const itemIds = sanitizeBatchItemIds(options.itemIds);
  const server = sanitizeServer(options.server);
  const guard = options.guard ?? getGlobalRateLimitGuard();
  const transport = options.transport ?? defaultHttpsTransport;

  const canonicalIds = [...itemIds].sort();
  const host = ALBION_SERVERS[server].host;
  const encodedList = canonicalIds.map((id) => encodeURIComponent(id)).join(",");
  const endpointUrl = `https://${host}/api/v2/stats/prices/${encodedList}`;
  const cacheKey = `batch:${server}:${canonicalIds.join(",")}`;

  const result = await fetchWithGuard({
    cacheKey,
    endpointUrl,
    force: Boolean(options.force),
    guard,
    transport,
    onFreshRecords: (batchEntry) => {
      // Warm single-item caches so clicking any Watchlist item loads instantaneously.
      const grouped = new Map<string, NormalizedPriceRecord[]>();
      for (const id of canonicalIds) grouped.set(id, []);
      for (const rec of batchEntry.records) {
        const list = grouped.get(rec.itemId);
        if (list) list.push(rec);
      }
      for (const [id, itemRecords] of grouped.entries()) {
        if (itemRecords.length > 0) {
          guard.setCached({
            key: `${server}:${id}`,
            records: itemRecords,
            etag: null,
            fetchedAtMs: batchEntry.fetchedAtMs,
            upstreamStatus: batchEntry.upstreamStatus,
            upstreamRuntimeMs: batchEntry.upstreamRuntimeMs,
            upstreamContentEncoding: batchEntry.upstreamContentEncoding,
          });
        }
      }
    },
  });

  const grouped = new Map<string, NormalizedPriceRecord[]>();
  for (const id of itemIds) grouped.set(id, []);
  for (const rec of result.entry.records) {
    const list = grouped.get(rec.itemId);
    if (list) list.push(rec);
  }

  const summaries: Record<string, MarketSummary> = {};
  for (const id of itemIds) {
    summaries[id] = computeMarketSummary(grouped.get(id) ?? []);
  }

  return {
    itemIds,
    server,
    endpointUrl,
    fetchedAt: new Date(result.entry.fetchedAtMs).toISOString(),
    stale: result.stale,
    cacheHit: result.cacheHit,
    upstreamStatus: result.entry.upstreamStatus,
    upstreamRuntimeMs: result.entry.upstreamRuntimeMs,
    etag: result.entry.etag,
    summaries,
    rateLimit: result.rateLimit,
    warning: result.warning,
  };
}
