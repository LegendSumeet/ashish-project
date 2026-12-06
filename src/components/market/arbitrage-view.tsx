"use client";

import * as React from "react";
import { ArrowRight, Calculator, Info } from "lucide-react";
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
import {
  QUALITY_LEVELS,
  computeAllArbitrageOpportunities,
  type NormalizedPriceRecord,
} from "@/lib/albion/types";
import { formatRelativeAge, formatSilver } from "@/lib/utils";

interface ArbitrageViewProps {
  records: NormalizedPriceRecord[];
  itemName: string;
  nowMs: number;
}

export function ArbitrageView({ records, itemName, nowMs }: ArbitrageViewProps) {
  const [hasPremium, setHasPremium] = React.useState(true);
  const [includeBlackMarket, setIncludeBlackMarket] = React.useState(true);
  const [quantity, setQuantity] = React.useState(10);

  const taxRate = hasPremium ? 0.04 : 0.08;

  const opportunities = React.useMemo(
    () =>
      computeAllArbitrageOpportunities(records, {
        taxRate,
        includeBlackMarket,
      }),
    [records, taxRate, includeBlackMarket]
  );

  const profitableOnly = opportunities.filter((op) => op.netProfit > 0);
  const topFlip = profitableOnly[0] ?? null;

  return (
    <div className="flex flex-col gap-4">
      {/* Friendly Controls & Top Route Highlight */}
      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-border pb-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Calculator className="size-4" />
              Cross-City Flip Finder · {itemName}
            </CardTitle>
            <CardDescription>
              Buy from the lowest Sell Order in one city and sell instantly to the highest Buy Order in another
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 h-8 text-xs cursor-pointer select-none">
              <Switch checked={hasPremium} onCheckedChange={setHasPremium} />
              <span>Premium ({hasPremium ? "4%" : "8%"} tax)</span>
            </label>

            <label className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 h-8 text-xs cursor-pointer select-none">
              <Switch checked={includeBlackMarket} onCheckedChange={setIncludeBlackMarket} />
              <span>Black Market</span>
            </label>

            <Select value={String(quantity)} onValueChange={(v) => setQuantity(Number(v))}>
              <SelectTrigger className="w-[105px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Qty: 1</SelectItem>
                <SelectItem value="10">Qty: 10</SelectItem>
                <SelectItem value="50">Qty: 50</SelectItem>
                <SelectItem value="100">Qty: 100</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          {topFlip ? (
            <div className="flex flex-col gap-3 rounded-lg border border-foreground/30 bg-secondary/40 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  Top Net Profit Route (After {hasPremium ? "4%" : "8%"} Tax)
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  <span>Buy in {topFlip.buyCity}</span>
                  <span className="font-mono text-muted-foreground">
                    ({formatSilver(topFlip.buyCost)} Ag)
                  </span>
                  <ArrowRight className="size-4" />
                  <span>Sell in {topFlip.sellCity}</span>
                  <span className="font-mono text-muted-foreground">
                    ({formatSilver(topFlip.sellPrice)} Ag)
                  </span>
                  <Badge variant="outline">
                    Q{topFlip.buyQuality} · {QUALITY_LEVELS[topFlip.buyQuality].name}
                  </Badge>
                </div>
              </div>

              <div className="flex items-baseline gap-3 font-mono sm:text-right">
                <div>
                  <div className="text-xl font-bold tabular-nums">
                    +{formatSilver(topFlip.netProfit * quantity)} Ag
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    for {quantity}x ({formatSilver(topFlip.netProfit)}/unit · +{topFlip.netMarginPct}%)
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-lg border border-border bg-secondary/30 p-4 text-xs text-muted-foreground">
              <Info className="size-4 shrink-0" />
              <span>
                No positive instant-flip routes exist after {hasPremium ? "4%" : "8%"} market tax
                {includeBlackMarket ? "." : " with Black Market excluded."}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Routes Table */}
      <Card>
        <CardHeader className="border-b border-border pb-3">
          <CardTitle>All Positive Spread Routes ({profitableOnly.length})</CardTitle>
          <CardDescription>
            Always verify the &ldquo;Updated&rdquo; age before hauling through lethal zones (Caerleon / Black Market)
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Route</TableHead>
                <TableHead>Quality</TableHead>
                <TableHead className="text-right">Buy Cost</TableHead>
                <TableHead className="text-right">Sell Bid</TableHead>
                <TableHead className="text-right hidden sm:table-cell">Tax ({hasPremium ? "4%" : "8%"})</TableHead>
                <TableHead className="text-right">Net / Unit</TableHead>
                <TableHead className="text-right">Total ({quantity}x)</TableHead>
                <TableHead className="text-right hidden md:table-cell">Freshness</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {profitableOnly.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-28 text-center font-mono text-muted-foreground">
                    No profitable instant flips available right now for this item.
                  </TableCell>
                </TableRow>
              ) : (
                profitableOnly.map((op) => (
                  <TableRow key={`${op.buyCity}-${op.sellCity}-${op.buyQuality}`}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-1.5">
                        <span>{op.buyCity}</span>
                        <ArrowRight className="size-3 text-muted-foreground" />
                        <span>{op.sellCity}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono">
                        Q{op.buyQuality} · {QUALITY_LEVELS[op.buyQuality].name}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatSilver(op.buyCost)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatSilver(op.sellPrice)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-muted-foreground hidden sm:table-cell">
                      -{formatSilver(op.taxPaid)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-semibold">
                      +{formatSilver(op.netProfit)}{" "}
                      <span className="text-[10px] font-normal text-muted-foreground">
                        ({op.netMarginPct}%)
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-semibold">
                      +{formatSilver(op.netProfit * quantity)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-muted-foreground hidden md:table-cell">
                      {formatRelativeAge(op.buyUpdatedAt, nowMs)} /{" "}
                      {formatRelativeAge(op.sellUpdatedAt, nowMs)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
