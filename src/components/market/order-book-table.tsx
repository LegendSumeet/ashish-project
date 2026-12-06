"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { QUALITY_LEVELS, type NormalizedPriceRecord } from "@/lib/albion/types";
import { cn, formatRelativeAge, formatSilver } from "@/lib/utils";

type SortKey = "city" | "quality" | "sellPriceMin" | "sellPriceMax" | "buyPriceMax" | "orderSpread" | "latestActivityAt";
type SortDir = "asc" | "desc";

interface OrderBookTableProps {
  records: NormalizedPriceRecord[];
  previousPrices: Record<string, { sellPriceMin: number | null; buyPriceMax: number | null }>;
  nowMs: number;
}

export function OrderBookTable({ records, previousPrices, nowMs }: OrderBookTableProps) {
  const [cityFilter, setCityFilter] = React.useState<string>("ALL");
  const [qualityFilter, setQualityFilter] = React.useState<string>("ALL");
  const [hideEmpty, setHideEmpty] = React.useState<boolean>(true);
  const [sortKey, setSortKey] = React.useState<SortKey>("sellPriceMin");
  const [sortDir, setSortDir] = React.useState<SortDir>("asc");

  const cities = React.useMemo(() => {
    const set = new Set<string>();
    for (const r of records) set.add(r.city);
    return Array.from(set).sort();
  }, [records]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "buyPriceMax" || key === "orderSpread" || key === "latestActivityAt" ? "desc" : "asc");
    }
  };

  const filteredAndSorted = React.useMemo(() => {
    const filtered = records.filter((r) => {
      if (cityFilter !== "ALL" && r.city !== cityFilter) return false;
      if (qualityFilter !== "ALL" && String(r.quality) !== qualityFilter) return false;
      if (hideEmpty && !r.hasActiveOrders) return false;
      return true;
    });

    return filtered.sort((a, b) => {
      const mul = sortDir === "asc" ? 1 : -1;
      switch (sortKey) {
        case "city":
          return a.city.localeCompare(b.city) * mul;
        case "quality":
          return (a.quality - b.quality) * mul;
        case "sellPriceMin":
        case "sellPriceMax":
        case "buyPriceMax":
        case "orderSpread": {
          const va = a[sortKey];
          const vb = b[sortKey];
          if (va === null && vb === null) return 0;
          if (va === null) return 1;
          if (vb === null) return -1;
          return (va - vb) * mul;
        }
        case "latestActivityAt": {
          const ta = a.latestActivityAt ? Date.parse(a.latestActivityAt) : 0;
          const tb = b.latestActivityAt ? Date.parse(b.latestActivityAt) : 0;
          if (ta === 0 && tb === 0) return 0;
          if (ta === 0) return 1;
          if (tb === 0) return -1;
          return (ta - tb) * mul;
        }
      }
    });
  }, [records, cityFilter, qualityFilter, hideEmpty, sortKey, sortDir]);

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="size-3 opacity-40" />;
    return sortDir === "asc" ? (
      <ArrowUp className="size-3 text-foreground" />
    ) : (
      <ArrowDown className="size-3 text-foreground" />
    );
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 border-b border-border pb-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <CardTitle>Order Book Matrix</CardTitle>
          <CardDescription>
            Showing {filteredAndSorted.length} of {records.length} market slots across Royal Cities & Black Market
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select value={cityFilter} onValueChange={setCityFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="All Cities" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Cities</SelectItem>
              {cities.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={qualityFilter} onValueChange={setQualityFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="All Qualities" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Qualities</SelectItem>
              {(Object.keys(QUALITY_LEVELS) as unknown as (keyof typeof QUALITY_LEVELS)[]).map((q) => (
                <SelectItem key={q} value={String(q)}>
                  Q{q} · {QUALITY_LEVELS[q].name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <label className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 h-8 text-xs cursor-pointer select-none">
            <Switch checked={hideEmpty} onCheckedChange={setHideEmpty} />
            <span className="text-muted-foreground">Active only</span>
          </label>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>
                <button
                  type="button"
                  onClick={() => toggleSort("city")}
                  className="inline-flex items-center gap-1 cursor-pointer hover:text-foreground"
                >
                  City {renderSortIcon("city")}
                </button>
              </TableHead>
              <TableHead>
                <button
                  type="button"
                  onClick={() => toggleSort("quality")}
                  className="inline-flex items-center gap-1 cursor-pointer hover:text-foreground"
                >
                  Quality {renderSortIcon("quality")}
                </button>
              </TableHead>
              <TableHead className="text-right">
                <button
                  type="button"
                  onClick={() => toggleSort("sellPriceMin")}
                  className="inline-flex items-center justify-end gap-1 cursor-pointer hover:text-foreground ml-auto"
                >
                  Sell Min {renderSortIcon("sellPriceMin")}
                </button>
              </TableHead>
              <TableHead className="text-right hidden sm:table-cell">
                <button
                  type="button"
                  onClick={() => toggleSort("sellPriceMax")}
                  className="inline-flex items-center justify-end gap-1 cursor-pointer hover:text-foreground ml-auto"
                >
                  Sell Max {renderSortIcon("sellPriceMax")}
                </button>
              </TableHead>
              <TableHead className="text-right">
                <button
                  type="button"
                  onClick={() => toggleSort("buyPriceMax")}
                  className="inline-flex items-center justify-end gap-1 cursor-pointer hover:text-foreground ml-auto"
                >
                  Buy Max {renderSortIcon("buyPriceMax")}
                </button>
              </TableHead>
              <TableHead className="text-right hidden md:table-cell">
                <button
                  type="button"
                  onClick={() => toggleSort("orderSpread")}
                  className="inline-flex items-center justify-end gap-1 cursor-pointer hover:text-foreground ml-auto"
                >
                  Spread {renderSortIcon("orderSpread")}
                </button>
              </TableHead>
              <TableHead className="text-right">
                <button
                  type="button"
                  onClick={() => toggleSort("latestActivityAt")}
                  className="inline-flex items-center justify-end gap-1 cursor-pointer hover:text-foreground ml-auto"
                >
                  Updated {renderSortIcon("latestActivityAt")}
                </button>
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {filteredAndSorted.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-28 text-center font-mono text-muted-foreground">
                  No matching order book entries. Try toggling &ldquo;Active only&rdquo; off.
                </TableCell>
              </TableRow>
            ) : (
              filteredAndSorted.map((row) => {
                const rowKey = `${row.city}:${row.quality}`;
                const prev = previousPrices[rowKey];
                const sellDelta =
                  prev && prev.sellPriceMin !== null && row.sellPriceMin !== null
                    ? row.sellPriceMin - prev.sellPriceMin
                    : 0;
                const buyDelta =
                  prev && prev.buyPriceMax !== null && row.buyPriceMax !== null
                    ? row.buyPriceMax - prev.buyPriceMax
                    : 0;
                const changed = sellDelta !== 0 || buyDelta !== 0;

                return (
                  <TableRow
                    key={`${rowKey}-${row.sellPriceMin ?? 0}-${row.buyPriceMax ?? 0}`}
                    className={cn(changed && "animate-price-flash")}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <span>{row.city}</span>
                        {row.city === "Black Market" && (
                          <Badge variant="default" className="text-[9px] px-1 py-0">
                            BM
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={row.quality >= 4 ? "default" : "outline"}
                        className="font-mono"
                      >
                        Q{row.quality} · {row.qualityName}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-semibold">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {sellDelta !== 0 && (
                          <span className="rounded-xs border border-border bg-secondary px-1 text-[10px] font-normal">
                            {sellDelta > 0 ? `+${sellDelta}` : sellDelta}
                          </span>
                        )}
                        <span>{formatSilver(row.sellPriceMin)}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-muted-foreground hidden sm:table-cell">
                      {formatSilver(row.sellPriceMax)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {buyDelta !== 0 && (
                          <span className="rounded-xs border border-border bg-secondary px-1 text-[10px]">
                            {buyDelta > 0 ? `+${buyDelta}` : buyDelta}
                          </span>
                        )}
                        <span>{formatSilver(row.buyPriceMax)}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-muted-foreground hidden md:table-cell">
                      {row.orderSpread !== null ? (
                        <span>
                          {formatSilver(row.orderSpread)}
                          {row.orderSpreadPct !== null ? ` (${row.orderSpreadPct}%)` : ""}
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-muted-foreground">
                      {formatRelativeAge(row.latestActivityAt, nowMs)}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
