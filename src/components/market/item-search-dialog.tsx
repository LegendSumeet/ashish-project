"use client";

import * as React from "react";
import { ArrowRight, Clock, Search, Star, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ITEM_CATEGORIES,
  resolveItemDisplay,
  searchCatalog,
  type CatalogItem,
  type ItemCategory,
} from "@/lib/albion/catalog";
import { cn } from "@/lib/utils";
import { ItemIcon } from "./item-icon";

interface ItemSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialCategory?: ItemCategory | "ALL";
  currentItemId: string;
  watchlist: string[];
  recentItems: string[];
  onSelectItem: (itemId: string) => void;
  onToggleWatchlist: (itemId: string) => void;
}

const CUSTOM_ID_PATTERN = /^[A-Z0-9_@,-]{2,120}$/;

export function ItemSearchDialog({
  open,
  onOpenChange,
  initialCategory = "ALL",
  currentItemId,
  watchlist,
  recentItems,
  onSelectItem,
  onToggleWatchlist,
}: ItemSearchDialogProps) {
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<ItemCategory | "ALL">(initialCategory);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onOpenChange]);

  const results = React.useMemo(
    () => searchCatalog(query, category).slice(0, 24),
    [query, category]
  );

  const normalizedCustomCandidate = query.trim().toUpperCase();
  const showCustomFallback =
    normalizedCustomCandidate.length >= 3 &&
    CUSTOM_ID_PATTERN.test(normalizedCustomCandidate) &&
    !results.some((r) => r.id === normalizedCustomCandidate);

  const selectableIds = React.useMemo(() => {
    const ids = results.map((r) => r.id);
    if (showCustomFallback) ids.push(normalizedCustomCandidate);
    return ids;
  }, [results, showCustomFallback, normalizedCustomCandidate]);

  const pickItem = (itemId: string) => {
    onSelectItem(itemId);
    onOpenChange(false);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (selectableIds.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % selectableIds.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + selectableIds.length) % selectableIds.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = selectableIds[activeIndex] ?? selectableIds[0];
      if (target) pickItem(target);
    }
  };

  if (!open) return null;

  const renderItemRow = (item: CatalogItem, idx: number) => {
    const isStarred = watchlist.includes(item.id);
    const isCurrent = currentItemId === item.id;
    const isFocused = idx === activeIndex;

    return (
      <div
        key={item.id}
        onMouseEnter={() => setActiveIndex(idx)}
        className={cn(
          "flex items-center justify-between gap-3 rounded-md px-3 py-2 transition-colors cursor-pointer",
          isFocused ? "bg-accent text-accent-foreground" : "hover:bg-accent/50"
        )}
        onClick={() => pickItem(item.id)}
      >
        <div className="flex items-center gap-3 min-w-0">
          <ItemIcon category={item.category} tier={item.tier} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium truncate">{item.name}</span>
              {isCurrent && (
                <Badge variant="default" className="text-[9px] px-1 py-0">
                  ACTIVE
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2 text-[10px] font-mono text-muted-foreground">
              <span>{item.id}</span>
              <span>·</span>
              <span>{item.category}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-label={isStarred ? `Remove ${item.name} from watchlist` : `Pin ${item.name} to watchlist`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleWatchlist(item.id);
            }}
            className={cn(
              "flex size-7 items-center justify-center rounded-md border transition-colors cursor-pointer",
              isStarred
                ? "border-foreground bg-foreground text-background"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
            )}
          >
            <Star className={cn("size-3.5", isStarred && "fill-current")} />
          </button>
          <ArrowRight className="size-3.5 text-muted-foreground" />
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-background/80 backdrop-blur-xs px-4 pt-[10vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Search Albion items"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <Search className="size-4 text-muted-foreground shrink-0" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Search by item name, tier, or ID (e.g. Bag, Horse, Iron Ore, T4_BAG@1)..."
            className="h-7 border-0 bg-transparent px-0 text-sm font-sans shadow-none focus-visible:ring-0"
          />
          {query && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              onClick={() => setQuery("")}
              aria-label="Clear search"
            >
              <X className="size-3.5" />
            </Button>
          )}
          <kbd className="hidden sm:inline-flex items-center rounded-sm border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ESC
          </kbd>
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border bg-secondary/30 px-4 py-2">
          <button
            type="button"
            onClick={() => {
              setCategory("ALL");
              setActiveIndex(0);
            }}
            className={cn(
              "rounded-sm border px-2 py-0.5 text-[11px] font-mono transition-colors cursor-pointer shrink-0",
              category === "ALL"
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            )}
          >
            All Items
          </button>
          {ITEM_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setActiveIndex(0);
              }}
              className={cn(
                "rounded-sm border px-2 py-0.5 text-[11px] font-mono transition-colors cursor-pointer shrink-0",
                category === cat
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              )}
            >
              {cat}s
            </button>
          ))}
        </div>

        {/* Results Body */}
        <div className="max-h-[55vh] overflow-y-auto p-2">
          {!query && recentItems.length > 0 && (
            <div className="mb-2 px-2 pt-1">
              <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                <Clock className="size-3" />
                <span>Recent</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recentItems.slice(0, 5).map((id) => {
                  const info = resolveItemDisplay(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => pickItem(id)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs hover:bg-accent cursor-pointer"
                    >
                      <span className="font-medium">{info.name}</span>
                      <span className="font-mono text-[10px] text-muted-foreground">{id}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {results.length === 0 && !showCustomFallback ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium">No matching catalog items</p>
              <p className="mt-1 text-xs text-muted-foreground font-mono">
                Enter any valid Albion Item ID like T7_MAIN_AXE@1 to fetch live prices directly.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-0.5">
              {results.map((item, idx) => renderItemRow(item, idx))}

              {showCustomFallback && (
                <div
                  onClick={() => pickItem(normalizedCustomCandidate)}
                  onMouseEnter={() => setActiveIndex(results.length)}
                  className={cn(
                    "mt-1 flex items-center justify-between rounded-md border border-dashed border-border px-3 py-2.5 cursor-pointer",
                    activeIndex === results.length ? "bg-accent" : "hover:bg-accent/50"
                  )}
                >
                  <div>
                    <div className="text-xs font-medium">
                      Fetch custom Albion ID:{" "}
                      <span className="font-mono font-bold">{normalizedCustomCandidate}</span>
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      Query West/EU/East API directly for this item ID
                    </div>
                  </div>
                  <Badge variant="default">LOOKUP</Badge>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Keyboard Hints Footer */}
        <div className="flex items-center justify-between border-t border-border bg-secondary/30 px-4 py-2 text-[10px] font-mono text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Select</span>
            <span>★ Pin to Sidebar</span>
          </div>
          <span>{results.length} catalog matches</span>
        </div>
      </div>
    </div>
  );
}
