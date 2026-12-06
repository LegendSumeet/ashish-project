import type { MarketSummary } from "./types";

export interface WatchlistEntry {
  id: string;
  /** Optional target buy price alert: triggers when lowest sell <= targetMaxBuy */
  targetMaxBuy: number | null;
  /** Quantity for loadout / haul cost calculation */
  quantity: number;
}

export interface WatchlistPresetPack {
  key: string;
  name: string;
  description: string;
  items: WatchlistEntry[];
}

export const DEFAULT_WATCHLIST_ENTRIES: readonly WatchlistEntry[] = [
  { id: "T4_BAG", targetMaxBuy: 3500, quantity: 1 },
  { id: "T4_MOUNT_HORSE", targetMaxBuy: null, quantity: 1 },
  { id: "T4_CAPE", targetMaxBuy: null, quantity: 1 },
  { id: "T4_LEATHER", targetMaxBuy: null, quantity: 10 },
];

export const WATCHLIST_PRESET_PACKS: readonly WatchlistPresetPack[] = [
  {
    key: "starter",
    name: "Carry & Travel",
    description: "Everyday bag, cape, horse & ox",
    items: [
      { id: "T4_BAG", targetMaxBuy: 3500, quantity: 1 },
      { id: "T4_CAPE", targetMaxBuy: null, quantity: 1 },
      { id: "T4_MOUNT_HORSE", targetMaxBuy: null, quantity: 1 },
      { id: "T4_MOUNT_OX", targetMaxBuy: null, quantity: 1 },
    ],
  },
  {
    key: "pve_41",
    name: "4.1 Solo PvE Set",
    description: "Battleaxe, Mercenary set, Bag & Cape (.1)",
    items: [
      { id: "T4_MAIN_AXE@1", targetMaxBuy: null, quantity: 1 },
      { id: "T4_HEAD_LEATHER_SET1@1", targetMaxBuy: null, quantity: 1 },
      { id: "T4_ARMOR_LEATHER_SET1@1", targetMaxBuy: null, quantity: 1 },
      { id: "T4_SHOES_LEATHER_SET1@1", targetMaxBuy: null, quantity: 1 },
      { id: "T4_BAG@1", targetMaxBuy: null, quantity: 1 },
      { id: "T4_CAPE@1", targetMaxBuy: null, quantity: 1 },
    ],
  },
  {
    key: "refined_t4",
    name: "Refined Materials",
    description: "T4 Steel, Leather, Cloth & Planks",
    items: [
      { id: "T4_METALBAR", targetMaxBuy: null, quantity: 20 },
      { id: "T4_LEATHER", targetMaxBuy: null, quantity: 20 },
      { id: "T4_CLOTH", targetMaxBuy: null, quantity: 20 },
      { id: "T4_PLANKS", targetMaxBuy: null, quantity: 20 },
    ],
  },
  {
    key: "consumables",
    name: "Food & Potions",
    description: "Healing potions, Pork Omelette & Beef Stew",
    items: [
      { id: "T4_POTION_HEAL", targetMaxBuy: null, quantity: 10 },
      { id: "T6_POTION_HEAL", targetMaxBuy: null, quantity: 10 },
      { id: "T7_MEAL_OMELETTE", targetMaxBuy: null, quantity: 5 },
      { id: "T8_MEAL_STEW", targetMaxBuy: null, quantity: 5 },
    ],
  },
];

export function isTargetAlertTriggered(
  entry: WatchlistEntry,
  summary: MarketSummary | undefined
): boolean {
  if (entry.targetMaxBuy === null || entry.targetMaxBuy <= 0) return false;
  if (!summary?.lowestSell) return false;
  return summary.lowestSell.price <= entry.targetMaxBuy;
}

export interface WatchlistTotals {
  totalLoadoutCost: number;
  pricedItemsCount: number;
  triggeredAlertsCount: number;
  bestFlipItemId: string | null;
  bestFlipSpread: number;
}

export function computeWatchlistTotals(
  entries: readonly WatchlistEntry[],
  summaries: Record<string, MarketSummary | undefined>
): WatchlistTotals {
  let totalLoadoutCost = 0;
  let pricedItemsCount = 0;
  let triggeredAlertsCount = 0;
  let bestFlipItemId: string | null = null;
  let bestFlipSpread = 0;

  for (const entry of entries) {
    const summary = summaries[entry.id];
    if (!summary) continue;

    if (summary.lowestSell) {
      totalLoadoutCost += summary.lowestSell.price * Math.max(1, entry.quantity);
      pricedItemsCount += 1;
    }

    if (isTargetAlertTriggered(entry, summary)) {
      triggeredAlertsCount += 1;
    }

    if (
      summary.bestCrossCitySpread &&
      summary.bestCrossCitySpread.grossSpread > bestFlipSpread
    ) {
      bestFlipSpread = summary.bestCrossCitySpread.grossSpread;
      bestFlipItemId = entry.id;
    }
  }

  return {
    totalLoadoutCost,
    pricedItemsCount,
    triggeredAlertsCount,
    bestFlipItemId,
    bestFlipSpread,
  };
}

export function sanitizeWatchlistEntries(raw: unknown): WatchlistEntry[] {
  if (!Array.isArray(raw)) return [...DEFAULT_WATCHLIST_ENTRIES];

  const seen = new Set<string>();
  const cleaned: WatchlistEntry[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.id !== "string") continue;
    const id = obj.id.trim().toUpperCase();
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const targetRaw = obj.targetMaxBuy;
    const targetMaxBuy =
      typeof targetRaw === "number" && Number.isFinite(targetRaw) && targetRaw > 0
        ? Math.round(targetRaw)
        : null;

    const qtyRaw = obj.quantity;
    const quantity =
      typeof qtyRaw === "number" && Number.isFinite(qtyRaw) && qtyRaw >= 1
        ? Math.min(9999, Math.round(qtyRaw))
        : 1;

    cleaned.push({ id, targetMaxBuy, quantity });
    if (cleaned.length >= 15) break;
  }

  return cleaned;
}
