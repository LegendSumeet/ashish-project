"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, PauseCircle, ShieldCheck, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { PriceFeedResponse } from "@/lib/albion/types";
import { formatRelativeAge } from "@/lib/utils";

interface TelemetryBarProps {
  feed: PriceFeedResponse | null;
  liveEnabled: boolean;
  secondsToNextPoll: number;
  nowMs: number;
  errorMessage: string | null;
}

export function TelemetryBar({
  feed,
  liveEnabled,
  secondsToNextPoll,
  nowMs,
  errorMessage,
}: TelemetryBarProps) {
  const rl = feed?.rateLimit;
  const blockedSeconds =
    rl?.isBlocked && rl.blockedUntil
      ? Math.max(0, Math.ceil((rl.blockedUntil - nowMs) / 1000))
      : 0;

  const pct1m = rl ? Math.min(100, Math.round((rl.window1mUsed / rl.window1mLimit) * 100)) : 0;
  const pct5m = rl ? Math.min(100, Math.round((rl.window5mUsed / rl.window5mLimit) * 100)) : 0;

  return (
    <div className="flex flex-col gap-2.5">
      {rl?.isBlocked && (
        <Card className="border-foreground bg-foreground text-background px-4 py-3">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="size-4 shrink-0" />
              <div className="text-xs font-medium">
                Rate-Limit Circuit Breaker Active —{" "}
                <span className="font-mono">
                  {rl.blockReason === "upstream_429"
                    ? "HTTP 429 received from upstream"
                    : "Local safety cap reached"}
                </span>
              </div>
            </div>
            <div className="font-mono text-xs font-semibold tabular-nums" suppressHydrationWarning>
              Resuming upstream in {blockedSeconds}s
              {rl.blockedUntil
                ? ` (${new Date(rl.blockedUntil).toLocaleTimeString()})`
                : ""}
            </div>
          </div>
          {feed?.warning && (
            <p className="mt-1 text-[11px] opacity-80 font-mono">{feed.warning}</p>
          )}
        </Card>
      )}

      {!rl?.isBlocked && errorMessage && (
        <Card className="border-foreground/70 bg-secondary px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-mono">
            <AlertTriangle className="size-3.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2.5">
          {rl?.isBlocked ? (
            <Badge variant="default" className="gap-1.5">
              <AlertTriangle className="size-3" />
              BACKOFF {blockedSeconds}s
            </Badge>
          ) : liveEnabled ? (
            <Badge variant="default" className="gap-1.5">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary-foreground opacity-75" />
                <span className="relative inline-flex size-1.5 rounded-full bg-primary-foreground" />
              </span>
              LIVE · {secondsToNextPoll}s
            </Badge>
          ) : (
            <Badge variant="secondary" className="gap-1.5">
              <PauseCircle className="size-3" />
              PAUSED
            </Badge>
          )}

          <div className="flex items-center gap-1.5 font-mono text-muted-foreground">
            <ShieldCheck className="size-3.5 text-foreground" />
            <span>
              Encoding:{" "}
              <strong className="text-foreground">
                {rl?.upstreamContentEncoding ?? "gzip/br/zstd"}
              </strong>
            </span>
          </div>

          {feed && (
            <>
              <Separator orientation="vertical" className="h-3.5 hidden sm:block" />
              <div className="flex items-center gap-1.5 font-mono text-muted-foreground">
                {feed.cacheHit ? (
                  <Zap className="size-3 text-foreground" />
                ) : (
                  <CheckCircle2 className="size-3 text-foreground" />
                )}
                <span>
                  {feed.cacheHit ? (feed.stale ? "STALE CACHE" : "CACHE HIT") : "UPSTREAM LIVE"}
                  {feed.upstreamRuntimeMs !== null ? ` · ${feed.upstreamRuntimeMs}ms` : ""}
                </span>
              </div>
              <Separator orientation="vertical" className="h-3.5 hidden md:block" />
              <span className="font-mono text-muted-foreground hidden md:inline">
                Synced {formatRelativeAge(feed.fetchedAt, nowMs)}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">1M</span>
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-secondary border border-border/60">
              <div
                className="h-full bg-foreground transition-all duration-300"
                style={{ width: `${pct1m}%` }}
              />
            </div>
            <span className="tabular-nums text-foreground font-medium">
              {rl ? `${rl.window1mUsed}/${rl.window1mLimit}` : "0/100"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">5M</span>
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-secondary border border-border/60">
              <div
                className="h-full bg-foreground transition-all duration-300"
                style={{ width: `${pct5m}%` }}
              />
            </div>
            <span className="tabular-nums text-foreground font-medium">
              {rl ? `${rl.window5mUsed}/${rl.window5mLimit}` : "0/300"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
