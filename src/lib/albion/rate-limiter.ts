import type { NormalizedPriceRecord, RateLimitTelemetry } from "./types";

export const WINDOW_1M_MS = 60_000;
export const WINDOW_5M_MS = 300_000;
export const MAX_REQUESTS_1M = 100;
export const MAX_REQUESTS_5M = 300;
export const DEFAULT_CACHE_TTL_MS = 10_000;
export const MIN_FORCE_INTERVAL_MS = 3_000;
export const MAX_STALE_AGE_MS = 3_600_000;
export const ACCEPT_ENCODING_HEADER = "gzip, deflate, br, zstd";

export interface CachedMarketEntry {
  key: string;
  records: NormalizedPriceRecord[];
  etag: string | null;
  fetchedAtMs: number;
  upstreamStatus: number;
  upstreamRuntimeMs: number | null;
  upstreamContentEncoding: string | null;
}

export interface UpstreamHeaderSnapshot {
  limit: number | null;
  remaining: number | null;
  /** Epoch seconds from RateLimit-Reset header */
  resetEpochSeconds: number | null;
  contentEncoding: string | null;
  etag: string | null;
  runtimeMs: number | null;
}

export class AlbionRateLimitGuard {
  private timestamps: number[] = [];
  private blockedUntilMs: number | null = null;
  private blockReason: RateLimitTelemetry["blockReason"] = null;
  private consecutive429s = 0;

  private upstreamLimit: number | null = null;
  private upstreamRemaining: number | null = null;
  private upstreamResetAtMs: number | null = null;
  private lastContentEncoding: string | null = null;

  private readonly cache = new Map<string, CachedMarketEntry>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly now: () => number;

  constructor(now: () => number = () => Date.now()) {
    this.now = now;
  }

  public currentTimeMs(): number {
    return this.now();
  }

  private pruneOldTimestamps(currentMs: number): void {
    const cutoff5m = currentMs - WINDOW_5M_MS;
    while (this.timestamps.length > 0 && this.timestamps[0] <= cutoff5m) {
      this.timestamps.shift();
    }
  }

  private count1m(currentMs: number): number {
    const cutoff1m = currentMs - WINDOW_1M_MS;
    let count = 0;
    for (let i = this.timestamps.length - 1; i >= 0; i -= 1) {
      if (this.timestamps[i] > cutoff1m) {
        count += 1;
      } else {
        break;
      }
    }
    return count;
  }

  private clearExpiredBlock(currentMs: number): void {
    if (this.blockedUntilMs !== null && currentMs >= this.blockedUntilMs) {
      this.blockedUntilMs = null;
      this.blockReason = null;
    }
  }

  public getTelemetry(): RateLimitTelemetry {
    const currentMs = this.now();
    this.pruneOldTimestamps(currentMs);
    this.clearExpiredBlock(currentMs);

    const used1m = this.count1m(currentMs);
    const used5m = this.timestamps.length;

    return {
      window1mLimit: MAX_REQUESTS_1M,
      window1mUsed: used1m,
      window1mRemaining: Math.max(0, MAX_REQUESTS_1M - used1m),
      window5mLimit: MAX_REQUESTS_5M,
      window5mUsed: used5m,
      window5mRemaining: Math.max(0, MAX_REQUESTS_5M - used5m),
      upstreamLimit: this.upstreamLimit,
      upstreamRemaining: this.upstreamRemaining,
      upstreamResetAt: this.upstreamResetAtMs,
      isBlocked: this.blockedUntilMs !== null && currentMs < this.blockedUntilMs,
      blockedUntil: this.blockedUntilMs,
      blockReason: this.blockReason,
      acceptEncodingSent: ACCEPT_ENCODING_HEADER,
      upstreamContentEncoding: this.lastContentEncoding,
    };
  }

  /**
   * Checks whether an upstream HTTP call is allowed right now.
   * Does NOT record the call yet; call `recordUpstreamAttempt` right before dispatching.
   */
  public canCallUpstream(): { allowed: boolean; telemetry: RateLimitTelemetry } {
    const currentMs = this.now();
    this.pruneOldTimestamps(currentMs);
    this.clearExpiredBlock(currentMs);

    if (this.blockedUntilMs !== null && currentMs < this.blockedUntilMs) {
      return { allowed: false, telemetry: this.getTelemetry() };
    }

    const used1m = this.count1m(currentMs);
    if (used1m >= MAX_REQUESTS_1M) {
      const oldest1m = this.timestamps[this.timestamps.length - MAX_REQUESTS_1M];
      this.blockedUntilMs = oldest1m + WINDOW_1M_MS + 250;
      this.blockReason = "local_1m_cap";
      return { allowed: false, telemetry: this.getTelemetry() };
    }

    if (this.timestamps.length >= MAX_REQUESTS_5M) {
      const oldest5m = this.timestamps[0];
      this.blockedUntilMs = oldest5m + WINDOW_5M_MS + 250;
      this.blockReason = "local_5m_cap";
      return { allowed: false, telemetry: this.getTelemetry() };
    }

    return { allowed: true, telemetry: this.getTelemetry() };
  }

  public recordUpstreamAttempt(): void {
    const currentMs = this.now();
    this.pruneOldTimestamps(currentMs);
    this.timestamps.push(currentMs);
  }

  public recordUpstreamResponse(status: number, headers: UpstreamHeaderSnapshot): void {
    const currentMs = this.now();

    if (headers.limit !== null) this.upstreamLimit = headers.limit;
    if (headers.remaining !== null) this.upstreamRemaining = headers.remaining;
    if (headers.resetEpochSeconds !== null) {
      this.upstreamResetAtMs = headers.resetEpochSeconds * 1000;
    }
    if (headers.contentEncoding !== null) {
      this.lastContentEncoding = headers.contentEncoding;
    }

    if (status === 429) {
      this.consecutive429s += 1;
      let retryAtMs: number;

      if (headers.resetEpochSeconds !== null && headers.resetEpochSeconds * 1000 > currentMs) {
        // Honor RateLimit-Reset (epoch seconds) + 1s buffer to avoid edge-of-window bans.
        retryAtMs = headers.resetEpochSeconds * 1000 + 1_000;
      } else {
        // Fallback exponential backoff capped at 5 minutes.
        const backoffMs = Math.min(300_000, 30_000 * Math.pow(2, this.consecutive429s - 1));
        retryAtMs = currentMs + backoffMs;
      }

      this.blockedUntilMs = Math.max(this.blockedUntilMs ?? 0, retryAtMs);
      this.blockReason = "upstream_429";
      return;
    }

    if (status >= 200 && status < 400) {
      this.consecutive429s = 0;
    }
  }

  public getCached(key: string): {
    entry: CachedMarketEntry | null;
    isFresh: boolean;
    withinForceCooldown: boolean;
  } {
    const entry = this.cache.get(key) ?? null;
    if (!entry) {
      return { entry: null, isFresh: false, withinForceCooldown: false };
    }

    const age = this.now() - entry.fetchedAtMs;
    if (age > MAX_STALE_AGE_MS) {
      this.cache.delete(key);
      return { entry: null, isFresh: false, withinForceCooldown: false };
    }

    return {
      entry,
      isFresh: age < DEFAULT_CACHE_TTL_MS,
      withinForceCooldown: age < MIN_FORCE_INTERVAL_MS,
    };
  }

  public setCached(entry: CachedMarketEntry): void {
    this.cache.set(entry.key, entry);
  }

  public touchCached(key: string, updates: Partial<CachedMarketEntry>): CachedMarketEntry | null {
    const existing = this.cache.get(key);
    if (!existing) return null;
    const updated: CachedMarketEntry = {
      ...existing,
      ...updates,
      fetchedAtMs: this.now(),
    };
    this.cache.set(key, updated);
    return updated;
  }

  public async coalesce<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key) as Promise<T> | undefined;
    if (existing) {
      return existing;
    }

    const promise = fn().finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, promise);
    return promise;
  }
}

const GLOBAL_GUARD_KEY = "__albionRateLimitGuard__";

export function getGlobalRateLimitGuard(): AlbionRateLimitGuard {
  const g = globalThis as unknown as Record<string, AlbionRateLimitGuard | undefined>;
  if (!g[GLOBAL_GUARD_KEY]) {
    g[GLOBAL_GUARD_KEY] = new AlbionRateLimitGuard();
  }
  return g[GLOBAL_GUARD_KEY];
}
