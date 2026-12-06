"use client";

import * as React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QUALITY_LEVELS, type NormalizedPriceRecord, type QualityLevel } from "@/lib/albion/types";
import { formatRelativeAge, formatSilver } from "@/lib/utils";

interface CitySpreadChartProps {
  records: NormalizedPriceRecord[];
  selectedQuality: QualityLevel;
  onSelectQuality: (q: QualityLevel) => void;
  nowMs: number;
}

export function CitySpreadChart({
  records,
  selectedQuality,
  onSelectQuality,
  nowMs,
}: CitySpreadChartProps) {
  const qualityRows = React.useMemo(() => {
    return records
      .filter((r) => r.quality === selectedQuality)
      .sort((a, b) => {
        if (a.sellPriceMin !== null && b.sellPriceMin !== null) {
          return a.sellPriceMin - b.sellPriceMin;
        }
        if (a.sellPriceMin !== null) return -1;
        if (b.sellPriceMin !== null) return 1;
        return a.city.localeCompare(b.city);
      });
  }, [records, selectedQuality]);

  const maxPrice = React.useMemo(() => {
    let max = 0;
    for (const row of qualityRows) {
      if (row.sellPriceMin && row.sellPriceMin > max) max = row.sellPriceMin;
      if (row.buyPriceMax && row.buyPriceMax > max) max = row.buyPriceMax;
    }
    return max > 0 ? max : 1;
  }, [qualityRows]);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-3">
        <div>
          <CardTitle>Regional Price Matrix</CardTitle>
          <CardDescription>
            Lowest Sell Order vs. Highest Buy Order per Royal City & Black Market
          </CardDescription>
        </div>

        <Tabs
          value={String(selectedQuality)}
          onValueChange={(v) => onSelectQuality(Number(v) as QualityLevel)}
        >
          <TabsList>
            {(Object.keys(QUALITY_LEVELS) as unknown as QualityLevel[]).map((q) => {
              const info = QUALITY_LEVELS[q];
              return (
                <TabsTrigger key={info.level} value={String(info.level)} className="font-mono">
                  <span className="hidden sm:inline">{info.name}</span>
                  <span className="sm:hidden">Q{info.level}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent className="pt-4">
        <div className="mb-4 flex flex-wrap items-center gap-5 text-[11px] font-mono text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-4 rounded-[2px] bg-foreground" />
            <span>Sell Min (Ask)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-4 rounded-[2px] border border-foreground bg-foreground/20" />
            <span>Buy Max (Bid)</span>
          </div>
        </div>

        {qualityRows.length === 0 ? (
          <div className="flex h-40 items-center justify-center text-xs font-mono text-muted-foreground">
            No records for {QUALITY_LEVELS[selectedQuality].name} quality.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {qualityRows.map((row) => {
              const sellPct = row.sellPriceMin
                ? Math.max(2, Math.round((row.sellPriceMin / maxPrice) * 100))
                : 0;
              const buyPct = row.buyPriceMax
                ? Math.max(2, Math.round((row.buyPriceMax / maxPrice) * 100))
                : 0;

              return (
                <div
                  key={`${row.city}-${row.quality}`}
                  className="group grid grid-cols-1 gap-1.5 sm:grid-cols-[135px_1fr_140px] sm:items-center sm:gap-4"
                >
                  <div className="flex items-center justify-between sm:block">
                    <span className="text-xs font-medium tracking-tight">{row.city}</span>
                    <span className="block text-[10px] font-mono text-muted-foreground">
                      {formatRelativeAge(row.latestActivityAt, nowMs)}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <div className="h-2.5 flex-1 rounded-[2px] bg-secondary overflow-hidden">
                        {sellPct > 0 && (
                          <div
                            className="h-full bg-foreground transition-all duration-500"
                            style={{ width: `${sellPct}%` }}
                          />
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 rounded-[2px] bg-secondary overflow-hidden">
                        {buyPct > 0 && (
                          <div
                            className="h-full border-r border-foreground bg-foreground/30 transition-all duration-500"
                            style={{ width: `${buyPct}%` }}
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:flex-col sm:items-end font-mono text-xs tabular-nums">
                    <span className="font-semibold text-foreground">
                      {row.sellPriceMin ? `${formatSilver(row.sellPriceMin)} Ag` : "No Ask"}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {row.buyPriceMax ? `Bid ${formatSilver(row.buyPriceMax)}` : "No Bid"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
