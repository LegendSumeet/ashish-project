"use client";

import * as React from "react";
import {
  Activity,
  ArrowRight,
  Clock,
  Layers,
  Menu,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  buildItemIdWithModifiers,
  resolveItemDisplay,
  type ItemCategory,
} from "@/lib/albion/catalog";
import {
  ALBION_SERVERS,
  QUALITY_LEVELS,
  computeAllArbitrageOpportunities,
  type AlbionServerId,
  type BatchPriceFeedResponse,
  type MarketSummary,
  type PriceFeedResponse,
  type QualityLevel,
} from "@/lib/albion/types";
import {
  DEFAULT_WATCHLIST_ENTRIES,
  isTargetAlertTriggered,
  sanitizeWatchlistEntries,
  type WatchlistEntry,
  type WatchlistPresetPack,
} from "@/lib/albion/watchlist";
import { useLocalStorageList, useLocalStorageState } from "@/lib/use-local-storage";
import { cn, formatRelativeAge, formatSilver } from "@/lib/utils";
import { AppSidebar, type DashboardView } from "./app-sidebar";
import { ArbitrageView } from "./arbitrage-view";
import { CitySpreadChart } from "./city-spread-chart";
import { ItemIcon } from "./item-icon";
import { ItemSearchDialog } from "./item-search-dialog";
import { OrderBookTable } from "./order-book-table";
import { TelemetryBar } from "./telemetry-bar";
import { TelemetryView } from "./telemetry-view";
import { ThemeToggle } from "./theme-toggle";
import { WatchlistView } from "./watchlist-view";

interface MarketDashboardProps {
  initialFeed: PriceFeedResponse | null;
  initialError?: string | null;
}

type PreviousPriceMap = Record<string, { sellPriceMin: number | null; buyPriceMax: number | null }>;

const DEFAULT_RECENT = ["T4_BAG"] as const;

export function MarketDashboard({ initialFeed, initialError = null }: MarketDashboardProps) {
  const [feed, setFeed] = React.useState<PriceFeedResponse | null>(initialFeed);
  const [batchFeed, setBatchFeed] = React.useState<BatchPriceFeedResponse | null>(null);
  const [previousPrices, setPreviousPrices] = React.useState<PreviousPriceMap>({});
  const [previousWatchlistPrices, setPreviousWatchlistPrices] = React.useState<
    Record<string, number | null>
  >({});
  const [itemId, setItemId] = React.useState<string>(initialFeed?.itemId ?? "T4_BAG");
  const [server, setServer] = React.useState<AlbionServerId>(initialFeed?.server ?? "west");
  const [selectedQuality, setSelectedQuality] = React.useState<QualityLevel>(1);

  const [activeView, setActiveView] = React.useState<DashboardView>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchInitialCategory, setSearchInitialCategory] = React.useState<ItemCategory | "ALL">(
    "ALL"
  );

  const [watchlistEntries, setWatchlistEntries] = useLocalStorageState<WatchlistEntry[]>(
    "albion_watchlist_v2",
    DEFAULT_WATCHLIST_ENTRIES as WatchlistEntry[],
    sanitizeWatchlistEntries
  );
  const [recentItems, setRecentItems] = useLocalStorageList("albion_recent_v1", DEFAULT_RECENT);

  const [liveEnabled, setLiveEnabled] = React.useState<boolean>(true);
  const [pollIntervalSec, setPollIntervalSec] = React.useState<number>(15);
  const [secondsToNextPoll, setSecondsToNextPoll] = React.useState<number>(15);
  const [nowMs, setNowMs] = React.useState<number>(() =>
    initialFeed ? Date.parse(initialFeed.fetchedAt) : 0
  );
  const [isLoading, setIsLoading] = React.useState<boolean>(!initialFeed && !initialError);
  const [isBatchLoading, setIsBatchLoading] = React.useState<boolean>(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(initialError);

  const latestFeedRef = React.useRef<PriceFeedResponse | null>(initialFeed);
  const latestBatchRef = React.useRef<BatchPriceFeedResponse | null>(null);
  React.useEffect(() => {
    latestFeedRef.current = feed;
  }, [feed]);
  React.useEffect(() => {
    latestBatchRef.current = batchFeed;
  }, [batchFeed]);

  // Global Cmd+K / Ctrl+K shortcut to open search
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchInitialCategory("ALL");
        setSearchOpen((prev) => !prev);
      } else if (
        e.key === "/" &&
        !searchOpen &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        setSearchInitialCategory("ALL");
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen]);

  const loadMarket = React.useCallback(
    async (targetItem: string, targetServer: AlbionServerId, force = false) => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          item: targetItem,
          server: targetServer,
        });
        if (force) params.set("force", "1");

        const res = await fetch(`/api/prices?${params.toString()}`, {
          cache: "no-store",
        });

        const payload = (await res.json()) as PriceFeedResponse & {
          error?: string;
          resetAt?: number | null;
        };

        if (!res.ok) {
          setErrorMessage(payload.error ?? `Request failed with HTTP ${res.status}`);
          if (res.status === 429 && latestFeedRef.current) {
            setFeed((prev) =>
              prev
                ? {
                    ...prev,
                    stale: true,
                    warning: payload.error ?? "HTTP 429 Rate limit reached.",
                    rateLimit: {
                      ...prev.rateLimit,
                      isBlocked: true,
                      blockedUntil: payload.resetAt ?? Date.now() + 60_000,
                      blockReason: "upstream_429",
                    },
                  }
                : prev
            );
          }
          return;
        }

        const prevSnapshot: PreviousPriceMap = {};
        if (latestFeedRef.current && latestFeedRef.current.itemId === payload.itemId) {
          for (const row of latestFeedRef.current.records) {
            prevSnapshot[`${row.city}:${row.quality}`] = {
              sellPriceMin: row.sellPriceMin,
              buyPriceMax: row.buyPriceMax,
            };
          }
        }

        setPreviousPrices(prevSnapshot);
        setFeed(payload);
        setErrorMessage(null);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Network error communicating with market API."
        );
      } finally {
        setIsLoading(false);
        setSecondsToNextPoll(pollIntervalSec);
      }
    },
    [pollIntervalSec]
  );

  const fetchWatchlistBatch = React.useCallback(
    async (ids: string[], targetServer: AlbionServerId, force = false) => {
      if (ids.length === 0) return;
      try {
        const params = new URLSearchParams({
          items: ids.join(","),
          server: targetServer,
        });
        if (force) params.set("force", "1");

        const res = await fetch(`/api/prices/batch?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;

        const payload = (await res.json()) as BatchPriceFeedResponse;
        const prevMap: Record<string, number | null> = {};
        if (latestBatchRef.current) {
          for (const [id, summary] of Object.entries(latestBatchRef.current.summaries)) {
            prevMap[id] = summary.lowestSell?.price ?? null;
          }
        }
        setPreviousWatchlistPrices(prevMap);
        setBatchFeed(payload);
      } catch {
        // Non-fatal: individual item feed remains primary
      }
    },
    []
  );

  const watchlistIdsKey = React.useMemo(
    () => watchlistEntries.map((e) => e.id).join(","),
    [watchlistEntries]
  );

  React.useEffect(() => {
    if (!watchlistIdsKey) return;
    let cancelled = false;
    const params = new URLSearchParams({
      items: watchlistIdsKey,
      server,
    });
    fetch(`/api/prices/batch?${params.toString()}`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<BatchPriceFeedResponse>) : null))
      .then((payload) => {
        if (!payload || cancelled) return;
        const prevMap: Record<string, number | null> = {};
        if (latestBatchRef.current) {
          for (const [id, summary] of Object.entries(latestBatchRef.current.summaries)) {
            prevMap[id] = summary.lowestSell?.price ?? null;
          }
        }
        setPreviousWatchlistPrices(prevMap);
        setBatchFeed(payload);
      })
      .catch(() => {
        // Non-fatal: individual item feed remains primary
      });

    return () => {
      cancelled = true;
    };
  }, [watchlistIdsKey, server]);

  // 1-second heartbeat for live countdowns, relative timestamps, and auto-polling
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);

      const blockedUntil = latestFeedRef.current?.rateLimit.blockedUntil;
      const isBlocked = Boolean(
        latestFeedRef.current?.rateLimit.isBlocked && blockedUntil && current < blockedUntil
      );

      if (!liveEnabled || isBlocked || document.visibilityState === "hidden") {
        return;
      }

      setSecondsToNextPoll((prev) => {
        if (prev <= 1) {
          void loadMarket(itemId, server, false);
          if (watchlistIdsKey) {
            void fetchWatchlistBatch(watchlistIdsKey.split(","), server, false);
          }
          return pollIntervalSec;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [liveEnabled, pollIntervalSec, itemId, server, loadMarket, watchlistIdsKey, fetchWatchlistBatch]);

  const handleSelectInterval = (nextSec: number) => {
    setPollIntervalSec(nextSec);
    setSecondsToNextPoll(nextSec);
  };

  const handleSelectItem = (nextItem: string) => {
    const cleaned = nextItem.trim().toUpperCase();
    if (!cleaned) return;
    setItemId(cleaned);
    setSecondsToNextPoll(pollIntervalSec);
    setRecentItems((prev) => [cleaned, ...prev.filter((id) => id !== cleaned)].slice(0, 8));
    void loadMarket(cleaned, server, false);
  };

  const handleInspectFromWatchlist = (nextItem: string) => {
    handleSelectItem(nextItem);
    setActiveView("overview");
  };

  const handleSelectServer = (nextServer: AlbionServerId) => {
    setServer(nextServer);
    setSecondsToNextPoll(pollIntervalSec);
    void loadMarket(itemId, nextServer, false);
  };

  const handleToggleWatchlist = (targetId: string) => {
    setWatchlistEntries((prev) => {
      if (prev.some((e) => e.id === targetId)) {
        return prev.filter((e) => e.id !== targetId);
      }
      return [{ id: targetId, targetMaxBuy: null, quantity: 1 }, ...prev].slice(0, 15);
    });
  };

  const handleMoveWatchlistItem = (targetId: string, direction: "up" | "down") => {
    setWatchlistEntries((prev) => {
      const idx = prev.findIndex((e) => e.id === targetId);
      if (idx === -1) return prev;
      const swapIdx = direction === "up" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(swapIdx, 0, moved);
      return copy;
    });
  };

  const handleUpdateWatchlistEntry = (
    targetId: string,
    patch: Partial<Pick<WatchlistEntry, "quantity" | "targetMaxBuy">>
  ) => {
    setWatchlistEntries((prev) =>
      prev.map((e) => (e.id === targetId ? { ...e, ...patch } : e))
    );
  };

  const handleApplyPresetPack = (pack: WatchlistPresetPack) => {
    setWatchlistEntries(() => pack.items.map((item) => ({ ...item })));
  };

  const handleResetWatchlist = () => {
    setWatchlistEntries(() => DEFAULT_WATCHLIST_ENTRIES.map((item) => ({ ...item })));
  };

  const handleRefreshBatch = async () => {
    if (watchlistEntries.length === 0) return;
    setIsBatchLoading(true);
    try {
      await fetchWatchlistBatch(
        watchlistEntries.map((e) => e.id),
        server,
        true
      );
    } finally {
      setIsBatchLoading(false);
    }
  };

  const openSearch = (category: ItemCategory | "ALL" = "ALL") => {
    setSearchInitialCategory(category);
    setSearchOpen(true);
  };

  const isBlocked = Boolean(
    feed?.rateLimit.isBlocked && feed.rateLimit.blockedUntil && nowMs < feed.rateLimit.blockedUntil
  );

  const itemInfo = React.useMemo(() => resolveItemDisplay(itemId), [itemId]);
  const watchlistIds = React.useMemo(
    () => watchlistEntries.map((e) => e.id),
    [watchlistEntries]
  );
  const isStarred = watchlistIds.includes(itemId);
  const summary = feed?.summary;

  const watchlistSummaries = React.useMemo(() => {
    const merged: Record<string, MarketSummary | undefined> = {
      ...(batchFeed?.summaries ?? {}),
    };
    if (feed?.summary) {
      merged[feed.itemId] = feed.summary;
    }
    return merged;
  }, [batchFeed, feed]);

  const triggeredAlertsCount = React.useMemo(() => {
    return watchlistEntries.filter((entry) =>
      isTargetAlertTriggered(entry, watchlistSummaries[entry.id])
    ).length;
  }, [watchlistEntries, watchlistSummaries]);

  const arbitrageCount = React.useMemo(() => {
    if (!feed) return 0;
    return computeAllArbitrageOpportunities(feed.records, {
      taxRate: 0.04,
      includeBlackMarket: true,
    }).filter((op) => op.netProfit > 0).length;
  }, [feed]);

  const quickTopOrders = React.useMemo(() => {
    if (!feed) return [];
    return feed.records
      .filter((r) => r.sellPriceMin !== null)
      .sort((a, b) => (a.sellPriceMin ?? 0) - (b.sellPriceMin ?? 0))
      .slice(0, 5);
  }, [feed]);

  return (
    <TooltipProvider>
      <div className="min-h-screen flex bg-background text-foreground">
        {/* Sidebar Shell */}
        <AppSidebar
          activeView={activeView}
          onSelectView={setActiveView}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          currentItemId={itemId}
          watchlistEntries={watchlistEntries}
          watchlistSummaries={watchlistSummaries}
          triggeredAlertsCount={triggeredAlertsCount}
          onSelectItem={handleSelectItem}
          onRemoveWatchlist={(id) =>
            setWatchlistEntries((prev) => prev.filter((entry) => entry.id !== id))
          }
          onOpenSearch={openSearch}
          server={server}
          onSelectServer={handleSelectServer}
          rateLimit={batchFeed?.rateLimit ?? feed?.rateLimit ?? null}
          arbitrageCount={arbitrageCount}
          activeListingsCount={summary?.activeListingsCount ?? 0}
        />

        {/* Main Workspace Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
            <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2.5 px-4 sm:px-6">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="lg:hidden shrink-0"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open menu"
                >
                  <Menu className="size-4" />
                </Button>

                {/* Prominent Command Search Trigger */}
                <button
                  type="button"
                  onClick={() => openSearch("ALL")}
                  className="flex h-8 w-full max-w-md items-center justify-between gap-2 rounded-md border border-input bg-card px-3 text-xs text-muted-foreground transition-colors hover:border-foreground/50 hover:text-foreground cursor-pointer"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Search className="size-3.5 shrink-0" />
                    <span className="truncate">
                      Search items (e.g. Adept&apos;s Bag, Horse, Iron Ore, T4_BAG)...
                    </span>
                  </span>
                  <kbd className="hidden sm:inline-flex rounded-xs border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] shrink-0">
                    ⌘K
                  </kbd>
                </button>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="hidden sm:flex items-center gap-2 rounded-md border border-border bg-card px-2.5 h-8">
                  <Switch
                    checked={liveEnabled}
                    onCheckedChange={setLiveEnabled}
                    aria-label="Toggle live auto-polling"
                  />
                  <span className="text-xs font-mono">Live</span>
                  <Select
                    value={String(pollIntervalSec)}
                    onValueChange={(v) => handleSelectInterval(Number(v))}
                    disabled={!liveEnabled}
                  >
                    <SelectTrigger className="h-6 border-0 bg-transparent px-1 shadow-none font-mono text-[11px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="15">15s</SelectItem>
                      <SelectItem value="30">30s</SelectItem>
                      <SelectItem value="60">60s</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  type="button"
                  variant="default"
                  size="default"
                  disabled={isLoading || isBlocked}
                  onClick={() => void loadMarket(itemId, server, true)}
                >
                  <RefreshCw className={cn("size-3.5", isLoading && "animate-spin")} />
                  <span className="hidden sm:inline">Refresh</span>
                </Button>

                <ThemeToggle />
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-5 sm:px-6">
            <TelemetryBar
              feed={feed}
              liveEnabled={liveEnabled}
              secondsToNextPoll={secondsToNextPoll}
              nowMs={nowMs}
              errorMessage={errorMessage}
            />

            {/* Active Item Header + Tier/Enchant Quick Modifiers */}
            <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5 min-w-0">
                <ItemIcon
                  category={itemInfo.category}
                  tier={itemInfo.tier}
                  enchant={itemInfo.enchant}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-bold tracking-tight sm:text-2xl truncate">
                      {itemInfo.name}
                    </h1>
                    <Badge variant="outline" className="font-mono">
                      {itemId}
                    </Badge>
                    <Badge variant="secondary" className="font-mono">
                      {itemInfo.category}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Live prices across Royal Cities &amp; Black Market ·{" "}
                    <span className="font-medium text-foreground">
                      {ALBION_SERVERS[server].label}
                    </span>
                    {feed && (
                      <>
                        {" · Synced "}
                        <span className="font-mono" suppressHydrationWarning>
                          {new Date(feed.fetchedAt).toLocaleTimeString()}
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Tier / Enchant / Watchlist Actions */}
              <div className="flex flex-wrap items-center gap-2">
                {itemInfo.tier !== null && itemInfo.tier >= 4 && itemInfo.tier <= 8 && (
                  <div className="flex items-center rounded-md border border-border bg-background p-0.5">
                    {[4, 5, 6, 7, 8].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() =>
                          handleSelectItem(
                            buildItemIdWithModifiers(itemId, t, itemInfo.enchant)
                          )
                        }
                        className={cn(
                          "rounded-xs px-2 py-1 font-mono text-[11px] transition-colors cursor-pointer",
                          itemInfo.tier === t
                            ? "bg-foreground text-background font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        T{t}
                      </button>
                    ))}
                  </div>
                )}

                {itemInfo.supportsEnchant && (
                  <div className="flex items-center rounded-md border border-border bg-background p-0.5">
                    {[0, 1, 2, 3, 4].map((enc) => (
                      <button
                        key={enc}
                        type="button"
                        onClick={() =>
                          handleSelectItem(
                            buildItemIdWithModifiers(itemId, itemInfo.tier, enc)
                          )
                        }
                        className={cn(
                          "rounded-xs px-2 py-1 font-mono text-[11px] transition-colors cursor-pointer",
                          itemInfo.enchant === enc
                            ? "bg-foreground text-background font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        .{enc}
                      </button>
                    ))}
                  </div>
                )}

                <Button
                  type="button"
                  variant={isStarred ? "default" : "outline"}
                  size="default"
                  onClick={() => handleToggleWatchlist(itemId)}
                >
                  <Star className={cn("size-3.5", isStarred && "fill-current")} />
                  <span>{isStarred ? "Pinned" : "Pin"}</span>
                </Button>
              </div>
            </div>

            {/* View Switcher Content */}
            {activeView === "overview" && (
              <>
                {/* Plain-English Best Deal Summary Banner for Everyday Players */}
                {summary?.lowestSell && (
                  <Card className="border-foreground/25 bg-secondary/35">
                    <CardContent className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start sm:items-center gap-2.5 text-xs">
                        <Sparkles className="size-4 shrink-0 mt-0.5 sm:mt-0" />
                        <span>
                          <strong>Cheapest place to buy:</strong>{" "}
                          <span className="font-semibold">{summary.lowestSell.city}</span> at{" "}
                          <span className="font-mono font-bold">
                            {formatSilver(summary.lowestSell.price)} Silver
                          </span>{" "}
                          ({QUALITY_LEVELS[summary.lowestSell.quality].name})
                          {summary.highestBuy && (
                            <>
                              {" · "}
                              <strong>Highest instant buyer:</strong>{" "}
                              <span className="font-semibold">{summary.highestBuy.city}</span> at{" "}
                              <span className="font-mono font-bold">
                                {formatSilver(summary.highestBuy.price)} Silver
                              </span>
                            </>
                          )}
                        </span>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setActiveView("arbitrage")}
                        className="shrink-0 self-start sm:self-auto"
                      >
                        <span>Check Flips</span>
                        <ArrowRight className="size-3" />
                      </Button>
                    </CardContent>
                  </Card>
                )}

                {/* 4 KPI Summary Cards */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Card className="bg-terminal-grid">
                    <CardHeader className="flex flex-row items-center justify-between pb-1">
                      <CardDescription className="font-mono text-[10px] uppercase tracking-wider">
                        Buy Instantly For
                      </CardDescription>
                      <TrendingDown className="size-3.5 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                      {!feed && isLoading ? (
                        <Skeleton className="h-8 w-28" />
                      ) : summary?.lowestSell ? (
                        <>
                          <div className="text-2xl font-bold font-mono tabular-nums tracking-tight">
                            {formatSilver(summary.lowestSell.price)}{" "}
                            <span className="text-xs font-normal text-muted-foreground">Ag</span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <Badge variant="outline" className="font-mono">
                              {summary.lowestSell.city}
                            </Badge>
                            <span>
                              Q{summary.lowestSell.quality} ·{" "}
                              {QUALITY_LEVELS[summary.lowestSell.quality].name}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="text-lg font-mono text-muted-foreground">
                          No active asks
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between pb-1">
                      <CardDescription className="font-mono text-[10px] uppercase tracking-wider">
                        Sell Instantly For
                      </CardDescription>
                      <TrendingUp className="size-3.5 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                      {!feed && isLoading ? (
                        <Skeleton className="h-8 w-28" />
                      ) : summary?.highestBuy ? (
                        <>
                          <div className="text-2xl font-bold font-mono tabular-nums tracking-tight">
                            {formatSilver(summary.highestBuy.price)}{" "}
                            <span className="text-xs font-normal text-muted-foreground">Ag</span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <Badge variant="outline" className="font-mono">
                              {summary.highestBuy.city}
                            </Badge>
                            <span>
                              Q{summary.highestBuy.quality} ·{" "}
                              {QUALITY_LEVELS[summary.highestBuy.quality].name}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="text-lg font-mono text-muted-foreground">
                          No active bids
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between pb-1">
                      <CardDescription className="font-mono text-[10px] uppercase tracking-wider">
                        Top Cross-City Flip
                      </CardDescription>
                      <Activity className="size-3.5 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                      {!feed && isLoading ? (
                        <Skeleton className="h-8 w-32" />
                      ) : summary?.bestCrossCitySpread ? (
                        <>
                          <div className="text-2xl font-bold font-mono tabular-nums tracking-tight">
                            +{formatSilver(summary.bestCrossCitySpread.grossSpread)}{" "}
                            <span className="text-xs font-normal text-muted-foreground">
                              (+{summary.bestCrossCitySpread.marginPct}%)
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1 text-[11px] font-mono text-muted-foreground truncate">
                            <span>{summary.bestCrossCitySpread.buyCity}</span>
                            <ArrowRight className="size-3 shrink-0" />
                            <span>{summary.bestCrossCitySpread.sellCity}</span>
                            <Badge variant="secondary" className="ml-auto">
                              Q{summary.bestCrossCitySpread.buyQuality}
                            </Badge>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-2xl font-bold font-mono text-muted-foreground">
                            0 Ag
                          </div>
                          <div className="mt-1.5 text-[11px] text-muted-foreground">
                            No instant-bid spread right now
                          </div>
                        </>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between pb-1">
                      <CardDescription className="font-mono text-[10px] uppercase tracking-wider">
                        Market Coverage
                      </CardDescription>
                      <Layers className="size-3.5 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                      {!feed && isLoading ? (
                        <Skeleton className="h-8 w-24" />
                      ) : summary ? (
                        <>
                          <div className="text-2xl font-bold font-mono tabular-nums tracking-tight">
                            {summary.activeListingsCount}
                            <span className="text-sm font-normal text-muted-foreground">
                              /{summary.totalRows}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground font-mono">
                            <Clock className="size-3" />
                            <span>
                              {summary.citiesCovered.length} cities ·{" "}
                              {formatRelativeAge(summary.freshestUpdateAt, nowMs)}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="text-lg font-mono text-muted-foreground">—</div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {feed ? (
                  <>
                    <CitySpreadChart
                      records={feed.records}
                      selectedQuality={selectedQuality}
                      onSelectQuality={setSelectedQuality}
                      nowMs={nowMs}
                    />

                    {/* Compact Top 5 Cheapest Listings Preview */}
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-3">
                        <div>
                          <CardTitle>Cheapest Active Listings</CardTitle>
                          <CardDescription>
                            Top 5 lowest sell prices across all cities and qualities
                          </CardDescription>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setActiveView("orderbook")}
                        >
                          <span>Full Order Book</span>
                          <ArrowRight className="size-3" />
                        </Button>
                      </CardHeader>
                      <CardContent className="divide-y divide-border p-0">
                        {quickTopOrders.length === 0 ? (
                          <div className="p-6 text-center text-xs font-mono text-muted-foreground">
                            No active sell orders reported for {itemId}.
                          </div>
                        ) : (
                          quickTopOrders.map((row) => (
                            <div
                              key={`${row.city}-${row.quality}`}
                              className="flex items-center justify-between px-4 py-2.5 text-xs hover:bg-accent/50 transition-colors"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="font-medium w-28">{row.city}</span>
                                <Badge variant="outline" className="font-mono">
                                  Q{row.quality} · {row.qualityName}
                                </Badge>
                              </div>
                              <div className="flex items-center gap-4 font-mono tabular-nums">
                                <span className="text-[11px] text-muted-foreground hidden sm:inline">
                                  {formatRelativeAge(row.latestActivityAt, nowMs)}
                                </span>
                                <span className="font-semibold">
                                  {formatSilver(row.sellPriceMin)} Ag
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </CardContent>
                    </Card>
                  </>
                ) : (
                  <Card>
                    <CardHeader>
                      <CardTitle>Loading Market Matrix...</CardTitle>
                      <CardDescription>
                        Requesting compressed JSON feed from Albion Online Data API
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-2">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </CardContent>
                  </Card>
                )}
              </>
            )}

            {activeView === "orderbook" && feed && (
              <OrderBookTable
                records={feed.records}
                previousPrices={previousPrices}
                nowMs={nowMs}
              />
            )}

            {activeView === "arbitrage" && feed && (
              <ArbitrageView
                records={feed.records}
                itemName={itemInfo.name}
                nowMs={nowMs}
              />
            )}

            {activeView === "watchlist" && (
              <WatchlistView
                entries={watchlistEntries}
                batchFeed={
                  batchFeed
                    ? { ...batchFeed, summaries: watchlistSummaries as Record<string, MarketSummary> }
                    : null
                }
                previousPrices={previousWatchlistPrices}
                isLoading={isBatchLoading}
                isBlocked={isBlocked}
                nowMs={nowMs}
                onSelectItem={handleInspectFromWatchlist}
                onRemoveItem={(id) =>
                  setWatchlistEntries((prev) => prev.filter((entry) => entry.id !== id))
                }
                onMoveItem={handleMoveWatchlistItem}
                onUpdateEntry={handleUpdateWatchlistEntry}
                onApplyPresetPack={handleApplyPresetPack}
                onResetDefault={handleResetWatchlist}
                onOpenSearch={() => openSearch("ALL")}
                onRefreshBatch={() => void handleRefreshBatch()}
              />
            )}

            {activeView === "telemetry" && <TelemetryView feed={feed} nowMs={nowMs} />}
          </main>

          <footer className="border-t border-border bg-card/50">
            <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-4 text-[11px] font-mono text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                Guardrails: <span className="text-foreground">100 req/min</span> ·{" "}
                <span className="text-foreground">300 req/5min</span> ·{" "}
                <span className="text-foreground">gzip/br/zstd</span> ·{" "}
                <span className="text-foreground">429 RateLimit-Reset</span>
              </div>
              <div>{feed?.etag ? `ETag ${feed.etag}` : "Albion Online Data Project v2"}</div>
            </div>
          </footer>
        </div>

        {/* Command Search Dialog */}
        {searchOpen && (
          <ItemSearchDialog
            open={searchOpen}
            onOpenChange={setSearchOpen}
            initialCategory={searchInitialCategory}
            currentItemId={itemId}
            watchlist={watchlistIds}
            recentItems={recentItems}
            onSelectItem={handleSelectItem}
            onToggleWatchlist={handleToggleWatchlist}
          />
        )}
      </div>
    </TooltipProvider>
  );
}
