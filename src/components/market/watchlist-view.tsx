"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BellRing,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Star,
  Trash2,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { resolveItemDisplay } from "@/lib/albion/catalog";
import { QUALITY_LEVELS, type BatchPriceFeedResponse } from "@/lib/albion/types";
import {
  WATCHLIST_PRESET_PACKS,
  computeWatchlistTotals,
  isTargetAlertTriggered,
  type WatchlistEntry,
  type WatchlistPresetPack,
} from "@/lib/albion/watchlist";
import { cn, formatRelativeAge, formatSilver } from "@/lib/utils";
import { ItemIcon } from "./item-icon";

interface WatchlistViewProps {
  entries: WatchlistEntry[];
  batchFeed: BatchPriceFeedResponse | null;
  previousPrices: Record<string, number | null>;
  isLoading: boolean;
  isBlocked: boolean;
  nowMs: number;
  onSelectItem: (itemId: string) => void;
  onRemoveItem: (itemId: string) => void;
  onMoveItem: (itemId: string, direction: "up" | "down") => void;
  onUpdateEntry: (itemId: string, patch: Partial<Pick<WatchlistEntry, "quantity" | "targetMaxBuy">>) => void;
  onApplyPresetPack: (pack: WatchlistPresetPack) => void;
  onResetDefault: () => void;
  onOpenSearch: () => void;
  onRefreshBatch: () => void;
}

export function WatchlistView({
  entries,
  batchFeed,
  previousPrices,
  isLoading,
  isBlocked,
  nowMs,
  onSelectItem,
  onRemoveItem,
  onMoveItem,
  onUpdateEntry,
  onApplyPresetPack,
  onResetDefault,
  onOpenSearch,
  onRefreshBatch,
}: WatchlistViewProps) {
  const summaries = React.useMemo(
    () => batchFeed?.summaries ?? {},
    [batchFeed?.summaries]
  );
  const totals = React.useMemo(
    () => computeWatchlistTotals(entries, summaries),
    [entries, summaries]
  );

  return (
    <div className="flex flex-col gap-4">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-terminal-grid">
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardDescription className="font-mono text-[10px] uppercase tracking-wider">
              Loadout Total Cost
            </CardDescription>
            <Package className="size-3.5 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {!batchFeed && isLoading ? (
              <Skeleton className="h-8 w-28" />
            ) : (
              <>
                <div className="text-2xl font-bold font-mono tabular-nums tracking-tight">
                  {formatSilver(totals.totalLoadoutCost)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">Ag</span>
                </div>
                <div className="mt-1 text-[11px] text-muted-foreground font-mono">
                  Across {totals.pricedItemsCount}/{entries.length} priced items (min ask × qty)
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardDescription className="font-mono text-[10px] uppercase tracking-wider">
              Price Alerts Hit
            </CardDescription>
            <BellRing className="size-3.5 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight">
              {totals.triggeredAlertsCount}
              <span className="text-xs font-normal text-muted-foreground ml-1.5">
                {totals.triggeredAlertsCount === 1 ? "alert" : "alerts"}
              </span>
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              {totals.triggeredAlertsCount > 0
                ? "Target buy price reached right now"
                : "Set a Max Buy target below to watch dips"}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardDescription className="font-mono text-[10px] uppercase tracking-wider">
              Best Watchlist Flip
            </CardDescription>
            <Zap className="size-3.5 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {totals.bestFlipItemId ? (
              <>
                <div className="text-2xl font-bold font-mono tabular-nums tracking-tight">
                  +{formatSilver(totals.bestFlipSpread)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">Ag</span>
                </div>
                <div className="mt-1 text-[11px] font-mono text-muted-foreground truncate">
                  {resolveItemDisplay(totals.bestFlipItemId).name}
                </div>
              </>
            ) : (
              <>
                <div className="text-2xl font-bold font-mono text-muted-foreground">0 Ag</div>
                <div className="mt-1 text-[11px] text-muted-foreground">
                  No positive spread across pinned items
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardDescription className="font-mono text-[10px] uppercase tracking-wider">
              Batch Sync Efficiency
            </CardDescription>
            <Star className="size-3.5 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight">
              1 <span className="text-xs font-normal text-muted-foreground">req / tick</span>
            </div>
            <div className="mt-1 text-[11px] font-mono text-muted-foreground">
              {batchFeed
                ? `${batchFeed.rateLimit.upstreamContentEncoding ?? "gzip"} · Synced ${formatRelativeAge(batchFeed.fetchedAt, nowMs)}`
                : "Up to 15 items per compressed call"}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Starter Packs & Actions Bar */}
      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-border pb-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle>Loadout Packs &amp; Watchlist Controls</CardTitle>
            <CardDescription>
              Load an everyday Albion preset pack or pin custom items (max 15 items per batch)
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="default" size="sm" onClick={onOpenSearch}>
              <Plus className="size-3.5" />
              <span>Add Item</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading || isBlocked || entries.length === 0}
              onClick={onRefreshBatch}
            >
              <RefreshCw className={cn("size-3.5", isLoading && "animate-spin")} />
              <span>Sync All</span>
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onResetDefault}>
              <RotateCcw className="size-3.5" />
              <span>Reset</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {WATCHLIST_PRESET_PACKS.map((pack) => (
              <button
                key={pack.key}
                type="button"
                onClick={() => onApplyPresetPack(pack)}
                className="flex flex-col items-start gap-1 rounded-lg border border-border bg-background p-3 text-left transition-colors hover:border-foreground/60 hover:bg-accent/50 cursor-pointer"
              >
                <div className="flex w-full items-center justify-between">
                  <span className="text-xs font-semibold">{pack.name}</span>
                  <Badge variant="outline" className="font-mono text-[9px]">
                    {pack.items.length} items
                  </Badge>
                </div>
                <span className="text-[11px] text-muted-foreground">{pack.description}</span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Live Watchlist Comparison Table */}
      <Card>
        <CardHeader className="border-b border-border pb-3">
          <CardTitle>Live Pinned Market Board ({entries.length}/15)</CardTitle>
          <CardDescription>
            Compare real-time cheapest cities, set target buy alerts, and calculate total haul cost
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Item</TableHead>
                <TableHead className="w-[84px]">Qty</TableHead>
                <TableHead className="w-[140px]">Alert Below (Ag)</TableHead>
                <TableHead className="text-right">Cheapest Sell</TableHead>
                <TableHead className="text-right hidden md:table-cell">Subtotal</TableHead>
                <TableHead className="text-right hidden sm:table-cell">Best Instant Bid</TableHead>
                <TableHead className="text-right hidden lg:table-cell">Top Flip</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {entries.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-32 text-center font-mono text-muted-foreground">
                    Your watchlist is empty. Click &ldquo;Add Item&rdquo; or pick a Loadout Pack above.
                  </TableCell>
                </TableRow>
              ) : (
                entries.map((entry, idx) => {
                  const info = resolveItemDisplay(entry.id);
                  const summary = summaries[entry.id];
                  const lowestSell = summary?.lowestSell;
                  const highestBuy = summary?.highestBuy;
                  const topFlip = summary?.bestCrossCitySpread;
                  const alertHit = isTargetAlertTriggered(entry, summary);

                  const prevSell = previousPrices[entry.id];
                  const sellDelta =
                    prevSell !== undefined &&
                    prevSell !== null &&
                    lowestSell
                      ? lowestSell.price - prevSell
                      : 0;

                  return (
                    <TableRow
                      key={entry.id}
                      className={cn(
                        alertHit && "bg-foreground/[0.06]",
                        sellDelta !== 0 && "animate-price-flash"
                      )}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <div className="flex flex-col">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => onMoveItem(entry.id, "up")}
                              className="text-muted-foreground hover:text-foreground disabled:opacity-20 cursor-pointer"
                              aria-label={`Move ${info.name} up`}
                            >
                              <ArrowUp className="size-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === entries.length - 1}
                              onClick={() => onMoveItem(entry.id, "down")}
                              className="text-muted-foreground hover:text-foreground disabled:opacity-20 cursor-pointer"
                              aria-label={`Move ${info.name} down`}
                            >
                              <ArrowDown className="size-3" />
                            </button>
                          </div>

                          <ItemIcon
                            category={info.category}
                            tier={info.tier}
                            enchant={info.enchant}
                            size="sm"
                          />

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onSelectItem(entry.id)}
                                className="font-medium hover:underline text-left cursor-pointer truncate max-w-[180px]"
                              >
                                {info.name}
                              </button>
                              {alertHit && (
                                <Badge variant="default" className="text-[9px] px-1 py-0 gap-1">
                                  <BellRing className="size-2.5" />
                                  HIT
                                </Badge>
                              )}
                            </div>
                            <div className="font-mono text-[10px] text-muted-foreground">
                              {entry.id}
                            </div>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <Input
                          type="number"
                          min={1}
                          max={9999}
                          value={entry.quantity}
                          aria-label={`Quantity for ${info.name}`}
                          onChange={(e) => {
                            const next = Number.parseInt(e.target.value, 10);
                            onUpdateEntry(entry.id, {
                              quantity: Number.isFinite(next) && next >= 1 ? next : 1,
                            });
                          }}
                          className="h-7 w-16 px-2 text-xs tabular-nums"
                        />
                      </TableCell>

                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          placeholder="Target..."
                          value={entry.targetMaxBuy ?? ""}
                          aria-label={`Target alert price for ${info.name}`}
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            if (!raw) {
                              onUpdateEntry(entry.id, { targetMaxBuy: null });
                              return;
                            }
                            const next = Number.parseInt(raw, 10);
                            onUpdateEntry(entry.id, {
                              targetMaxBuy: Number.isFinite(next) && next > 0 ? next : null,
                            });
                          }}
                          className="h-7 w-28 px-2 text-xs tabular-nums"
                        />
                      </TableCell>

                      <TableCell className="text-right font-mono tabular-nums">
                        {!batchFeed && isLoading ? (
                          <Skeleton className="h-5 w-20 ml-auto" />
                        ) : lowestSell ? (
                          <div className="flex flex-col items-end">
                            <div className="inline-flex items-center gap-1.5 font-semibold">
                              {sellDelta !== 0 && (
                                <span className="rounded-xs border border-border bg-secondary px-1 text-[10px] font-normal">
                                  {sellDelta > 0 ? `+${sellDelta}` : sellDelta}
                                </span>
                              )}
                              <span>{formatSilver(lowestSell.price)} Ag</span>
                            </div>
                            <span className="text-[10px] text-muted-foreground">
                              {lowestSell.city} · Q{lowestSell.quality}{" "}
                              {QUALITY_LEVELS[lowestSell.quality].short}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">No asks</span>
                        )}
                      </TableCell>

                      <TableCell className="text-right font-mono tabular-nums hidden md:table-cell">
                        {lowestSell ? (
                          <span className="font-medium">
                            {formatSilver(lowestSell.price * entry.quantity)} Ag
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>

                      <TableCell className="text-right font-mono tabular-nums hidden sm:table-cell">
                        {highestBuy ? (
                          <div className="flex flex-col items-end">
                            <span>{formatSilver(highestBuy.price)} Ag</span>
                            <span className="text-[10px] text-muted-foreground">
                              {highestBuy.city}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>

                      <TableCell className="text-right font-mono tabular-nums hidden lg:table-cell">
                        {topFlip ? (
                          <div className="flex flex-col items-end">
                            <span className="font-semibold">
                              +{formatSilver(topFlip.grossSpread)}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {topFlip.buyCity} → {topFlip.sellCity}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>

                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => onSelectItem(entry.id)}
                          >
                            <span>Inspect</span>
                            <ArrowRight className="size-3" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7 text-muted-foreground hover:text-foreground"
                            onClick={() => onRemoveItem(entry.id)}
                            aria-label={`Remove ${info.name}`}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
