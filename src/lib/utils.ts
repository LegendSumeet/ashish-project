import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatSilver(value: number | null | undefined): string {
  if (value === null || value === undefined || value <= 0) return "—";
  return new Intl.NumberFormat("en-US").format(Math.round(value));
}

export function formatRelativeAge(isoDate: string | null | undefined, nowMs = Date.now()): string {
  if (!isoDate || nowMs <= 0) return "No data";
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return "No data";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}
