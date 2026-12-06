"use client";

import { Activity, CheckCircle2, Gauge, Lock, ShieldCheck, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PriceFeedResponse } from "@/lib/albion/types";

interface TelemetryViewProps {
  feed: PriceFeedResponse | null;
  nowMs: number;
}

export function TelemetryView({ feed, nowMs }: TelemetryViewProps) {
  const rl = feed?.rateLimit;
  const pct1m = rl ? Math.min(100, Math.round((rl.window1mUsed / rl.window1mLimit) * 100)) : 0;
  const pct5m = rl ? Math.min(100, Math.round((rl.window5mUsed / rl.window5mLimit) * 100)) : 0;
  const blockedSeconds =
    rl?.isBlocked && rl.blockedUntil
      ? Math.max(0, Math.ceil((rl.blockedUntil - nowMs) / 1000))
      : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Gauge className="size-4" />
                1-Minute Sliding Window
              </CardTitle>
              <CardDescription>Hard IP ceiling: 100 requests per 60 seconds</CardDescription>
            </div>
            <Badge variant="outline" className="font-mono">
              {rl ? `${rl.window1mRemaining} left` : "100 left"}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-baseline justify-between font-mono">
              <span className="text-2xl font-bold tabular-nums">
                {rl?.window1mUsed ?? 0}{" "}
                <span className="text-xs font-normal text-muted-foreground">/ 100</span>
              </span>
              <span className="text-xs text-muted-foreground">{pct1m}% used</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full border border-border bg-secondary">
              <div
                className="h-full bg-foreground transition-all duration-300"
                style={{ width: `${pct1m}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="size-4" />
                5-Minute Sliding Window
              </CardTitle>
              <CardDescription>Hard IP ceiling: 300 requests per 5 minutes</CardDescription>
            </div>
            <Badge variant="outline" className="font-mono">
              {rl ? `${rl.window5mRemaining} left` : "300 left"}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-baseline justify-between font-mono">
              <span className="text-2xl font-bold tabular-nums">
                {rl?.window5mUsed ?? 0}{" "}
                <span className="text-xs font-normal text-muted-foreground">/ 300</span>
              </span>
              <span className="text-xs text-muted-foreground">{pct5m}% used</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full border border-border bg-secondary">
              <div
                className="h-full bg-foreground transition-all duration-300"
                style={{ width: `${pct5m}%` }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="border-b border-border pb-3">
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4" />
            Upstream Compliance &amp; Compression Inspector
          </CardTitle>
          <CardDescription>
            Server-side guardrails protecting your IP from 429 bans and uncompressed 1-req/5m penalties
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-3 font-mono text-xs">
          <div className="rounded-md border border-border p-3 space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Accept-Encoding Sent
            </div>
            <div className="font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 shrink-0" />
              <span>{rl?.acceptEncodingSent ?? "gzip, deflate, br, zstd"}</span>
            </div>
          </div>

          <div className="rounded-md border border-border p-3 space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Upstream Content-Encoding
            </div>
            <div className="font-semibold">
              {rl?.upstreamContentEncoding ?? "Waiting for upstream"}
            </div>
          </div>

          <div className="rounded-md border border-border p-3 space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              429 Circuit Breaker
            </div>
            <div className="font-semibold flex items-center gap-1.5">
              <Lock className="size-3.5 shrink-0" />
              <span>
                {rl?.isBlocked
                  ? `LOCKED (${blockedSeconds}s remaining)`
                  : "ARMED · Ready"}
              </span>
            </div>
          </div>

          <div className="rounded-md border border-border p-3 space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Cache &amp; Coalescing
            </div>
            <div className="font-semibold flex items-center gap-1.5">
              <Zap className="size-3.5 shrink-0" />
              <span>
                {feed?.cacheHit ? (feed.stale ? "Stale Fallback" : "Fresh Cache Hit") : "Live Upstream"}
              </span>
            </div>
          </div>

          <div className="rounded-md border border-border p-3 space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Upstream ETag / Runtime
            </div>
            <div className="font-semibold truncate">
              {feed?.etag ?? "—"} {feed?.upstreamRuntimeMs ? `(${feed.upstreamRuntimeMs}ms)` : ""}
            </div>
          </div>

          <div className="rounded-md border border-border p-3 space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Active Upstream URL
            </div>
            <div className="font-semibold truncate" title={feed?.endpointUrl}>
              {feed?.endpointUrl ?? "https://west.albion-online-data.com/api/v2/stats/prices/T4_BAG"}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
