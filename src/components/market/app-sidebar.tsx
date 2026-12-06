"use client";

import * as React from "react";
import {
  Activity,
  ArrowLeftRight,
  Compass,
  LayoutDashboard,
  ListOrdered,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  ITEM_CATEGORIES,
  resolveItemDisplay,
  type ItemCategory,
} from "@/lib/albion/catalog";
import {
  ALBION_SERVERS,
  type AlbionServerId,
  type MarketSummary,
  type RateLimitTelemetry,
} from "@/lib/albion/types";
import { isTargetAlertTriggered, type WatchlistEntry } from "@/lib/albion/watchlist";
import { cn, formatSilver } from "@/lib/utils";

export type DashboardView = "overview" | "orderbook" | "arbitrage" | "watchlist" | "telemetry";

interface AppSidebarProps {
  activeView: DashboardView;
  onSelectView: (view: DashboardView) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  currentItemId: string;
  watchlistEntries: WatchlistEntry[];
  watchlistSummaries: Record<string, MarketSummary | undefined>;
  triggeredAlertsCount: number;
  onSelectItem: (itemId: string) => void;
  onRemoveWatchlist: (itemId: string) => void;
  onOpenSearch: (category?: ItemCategory | "ALL") => void;
  server: AlbionServerId;
  onSelectServer: (server: AlbionServerId) => void;
  rateLimit: RateLimitTelemetry | null;
  arbitrageCount: number;
  activeListingsCount: number;
}

const NAV_ITEMS: Array<{
  id: DashboardView;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "overview",
    label: "Overview",
    description: "Best prices & city comparison",
    icon: LayoutDashboard,
  },
  {
    id: "watchlist",
    label: "Watchlist",
    description: "Pinned items, alerts & loadout cost",
    icon: Star,
  },
  {
    id: "orderbook",
    label: "Order Book",
    description: "All cities & quality tiers",
    icon: ListOrdered,
  },
  {
    id: "arbitrage",
    label: "Flip Finder",
    description: "Cross-city profit & tax",
    icon: ArrowLeftRight,
  },
  {
    id: "telemetry",
    label: "API Guard",
    description: "Rate limits & compression",
    icon: ShieldCheck,
  },
];

export function AppSidebar({
  activeView,
  onSelectView,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  currentItemId,
  watchlistEntries,
  watchlistSummaries,
  triggeredAlertsCount,
  onSelectItem,
  onRemoveWatchlist,
  onOpenSearch,
  server,
  onSelectServer,
  rateLimit,
  arbitrageCount,
  activeListingsCount,
}: AppSidebarProps) {
  const renderNavButton = (item: (typeof NAV_ITEMS)[number], isMobileDrawer = false) => {
    const Icon = item.icon;
    const isActive = activeView === item.id;
    const showCompact = collapsed && !isMobileDrawer;

    const badgeText =
      item.id === "watchlist"
        ? triggeredAlertsCount > 0
          ? `${triggeredAlertsCount} HIT`
          : watchlistEntries.length > 0
          ? String(watchlistEntries.length)
          : null
        : item.id === "arbitrage" && arbitrageCount > 0
        ? String(arbitrageCount)
        : item.id === "orderbook" && activeListingsCount > 0
        ? String(activeListingsCount)
        : null;

    const button = (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onSelectView(item.id);
          if (isMobileDrawer) onCloseMobile();
        }}
        className={cn(
          "group flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
          isActive
            ? "bg-foreground text-background font-medium"
            : "text-muted-foreground hover:bg-accent hover:text-foreground",
          showCompact && "justify-center px-0"
        )}
      >
        <Icon className="size-4 shrink-0" />
        {!showCompact && (
          <>
            <span className="flex-1 truncate">{item.label}</span>
            {badgeText && (
              <span
                className={cn(
                  "rounded-sm px-1.5 py-0.5 font-mono text-[10px] tabular-nums",
                  isActive
                    ? "bg-background/20 text-background"
                    : "bg-secondary text-muted-foreground"
                )}
              >
                {badgeText}
              </span>
            )}
          </>
        )}
      </button>
    );

    if (showCompact) {
      return (
        <Tooltip key={item.id}>
          <TooltipTrigger asChild>{button}</TooltipTrigger>
          <TooltipContent side="right">
            <div className="font-medium">{item.label}</div>
            <div className="text-[10px] text-muted-foreground">{item.description}</div>
          </TooltipContent>
        </Tooltip>
      );
    }

    return button;
  };

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const showCompact = collapsed && !isMobileDrawer;

    return (
      <div className="flex h-full flex-col bg-card text-card-foreground">
        {/* Brand Row */}
        <div
          className={cn(
            "flex h-14 items-center border-b border-border px-3",
            showCompact ? "justify-center" : "justify-between"
          )}
        >
          {!showCompact && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-md border border-foreground bg-foreground text-background font-mono text-[11px] font-bold">
                AO
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold tracking-tight truncate">
                  ALBION // LIVE
                </div>
                <div className="text-[10px] font-mono text-muted-foreground truncate">
                  Market Terminal
                </div>
              </div>
            </div>
          )}

          {isMobileDrawer ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
            >
              <X className="size-4" />
            </Button>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={onToggleCollapse}
                  aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                >
                  {collapsed ? (
                    <PanelLeftOpen className="size-4" />
                  ) : (
                    <PanelLeftClose className="size-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">
                {collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* Search Trigger */}
        <div className="p-3 pb-2">
          {showCompact ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="w-full"
                  onClick={() => onOpenSearch("ALL")}
                  aria-label="Search items"
                >
                  <Search className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">Search Items (⌘K)</TooltipContent>
            </Tooltip>
          ) : (
            <button
              type="button"
              onClick={() => {
                onOpenSearch("ALL");
                if (isMobileDrawer) onCloseMobile();
              }}
              className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-2.5 text-xs text-muted-foreground transition-colors hover:border-foreground/50 hover:text-foreground cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="size-3.5 shrink-0" />
                <span>Search items...</span>
              </span>
              <kbd className="rounded-xs border border-border bg-secondary px-1 py-0.5 font-mono text-[9px]">
                ⌘K
              </kbd>
            </button>
          )}
        </div>

        {/* Main Navigation & Watchlist Scroll Area */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-5">
          <div className="space-y-1">
            {!showCompact && (
              <div className="px-2 pb-1 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                Workspace
              </div>
            )}
            {NAV_ITEMS.map((item) => renderNavButton(item, isMobileDrawer))}
          </div>

          {!showCompact && (
            <>
              <Separator />

              {/* Watchlist */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-2">
                  <span className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                    <Star className="size-3" />
                    Watchlist
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectView("watchlist");
                      if (isMobileDrawer) onCloseMobile();
                    }}
                    className="font-mono text-[10px] text-muted-foreground hover:text-foreground underline-offset-2 hover:underline cursor-pointer"
                  >
                    Manage ({watchlistEntries.length})
                  </button>
                </div>

                {watchlistEntries.length === 0 ? (
                  <p className="px-2 py-1 text-[11px] text-muted-foreground">
                    Star items in search to pin them here.
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    {watchlistEntries.map((entry) => {
                      const info = resolveItemDisplay(entry.id);
                      const isCurrent = entry.id === currentItemId;
                      const summary = watchlistSummaries[entry.id];
                      const lowestSell = summary?.lowestSell;
                      const alertHit = isTargetAlertTriggered(entry, summary);

                      return (
                        <div
                          key={entry.id}
                          className={cn(
                            "group flex items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors",
                            isCurrent
                              ? "bg-secondary text-foreground font-medium border border-border"
                              : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectItem(entry.id);
                              if (isMobileDrawer) onCloseMobile();
                            }}
                            className="flex flex-1 flex-col items-start min-w-0 text-left cursor-pointer"
                          >
                            <div className="flex w-full items-center justify-between gap-1.5">
                              <span className="truncate">{info.name}</span>
                              {alertHit && (
                                <span className="size-1.5 rounded-full bg-foreground shrink-0" title="Target price hit!" />
                              )}
                            </div>
                            <div className="flex w-full items-center justify-between gap-1 font-mono text-[10px] opacity-75">
                              <span className="truncate">
                                {lowestSell ? `${lowestSell.city}` : entry.id}
                              </span>
                              <span className="tabular-nums shrink-0 font-semibold">
                                {lowestSell ? `${formatSilver(lowestSell.price)} Ag` : "—"}
                              </span>
                            </div>
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${info.name} from watchlist`}
                            onClick={() => onRemoveWatchlist(entry.id)}
                            className="ml-1 opacity-0 group-hover:opacity-100 rounded-sm p-0.5 text-muted-foreground hover:text-foreground transition-opacity cursor-pointer"
                          >
                            <X className="size-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <Separator />

              {/* Browse by Category */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 px-2 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  <Compass className="size-3" />
                  <span>Browse Categories</span>
                </div>
                <div className="flex flex-wrap gap-1 px-1">
                  {ITEM_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        onOpenSearch(cat);
                        if (isMobileDrawer) onCloseMobile();
                      }}
                      className="rounded-sm border border-border bg-background px-2 py-1 text-[11px] font-mono text-muted-foreground hover:border-foreground/50 hover:text-foreground transition-colors cursor-pointer"
                    >
                      {cat}s
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer: Server & Rate Limit Pill */}
        <div className="border-t border-border p-3 space-y-2.5">
          {!showCompact ? (
            <>
              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  Realm Server
                </label>
                <Select
                  value={server}
                  onValueChange={(v) => onSelectServer(v as AlbionServerId)}
                >
                  <SelectTrigger className="w-full h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(ALBION_SERVERS).map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between rounded-md border border-border bg-secondary/40 px-2.5 py-1.5 text-[10px] font-mono">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Activity className="size-3 text-foreground" />
                  API Quota
                </span>
                <Badge variant={rateLimit?.isBlocked ? "default" : "outline"}>
                  {rateLimit?.isBlocked
                    ? "429 BACKOFF"
                    : `${rateLimit?.window1mUsed ?? 0}/100 · 1m`}
                </Badge>
              </div>
            </>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => onSelectView("telemetry")}
                  className="flex w-full items-center justify-center rounded-md border border-border py-1.5 font-mono text-[10px] cursor-pointer hover:bg-accent"
                >
                  {rateLimit?.window1mUsed ?? 0}
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">
                {ALBION_SERVERS[server].label} · {rateLimit?.window1mUsed ?? 0}/100 req/min
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 border-r border-border transition-all duration-200 sticky top-0 h-screen",
          collapsed ? "w-[68px]" : "w-64"
        )}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-background/80 backdrop-blur-xs"
          onClick={onCloseMobile}
        >
          <aside
            className="w-72 max-w-[85vw] h-full border-r border-border shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
