import {
  Backpack,
  Box,
  Compass,
  FlaskConical,
  Pickaxe,
  Shield,
  Sword,
} from "lucide-react";
import type { ItemCategory } from "@/lib/albion/catalog";
import { cn } from "@/lib/utils";

interface ItemIconProps {
  category: ItemCategory | "Custom";
  tier: number | null;
  enchant?: number;
  size?: "sm" | "md" | "lg";
}

function getCategoryIcon(category: ItemCategory | "Custom", className: string) {
  switch (category) {
    case "Bag":
      return <Backpack className={className} />;
    case "Cape":
      return <Shield className={className} />;
    case "Mount":
      return <Compass className={className} />;
    case "Weapon":
      return <Sword className={className} />;
    case "Armor":
      return <Shield className={className} />;
    case "Resource":
      return <Pickaxe className={className} />;
    case "Consumable":
      return <FlaskConical className={className} />;
    default:
      return <Box className={className} />;
  }
}

export function ItemIcon({
  category,
  tier,
  enchant = 0,
  size = "md",
}: ItemIconProps) {
  const dims =
    size === "sm"
      ? "size-7 rounded-md"
      : size === "lg"
      ? "size-11 rounded-lg"
      : "size-9 rounded-md";

  const iconDims =
    size === "sm" ? "size-3.5" : size === "lg" ? "size-5" : "size-4";

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center border border-border bg-secondary/70 text-foreground",
        dims
      )}
    >
      {getCategoryIcon(category, iconDims)}
      {tier !== null && (
        <span className="absolute -bottom-1 -right-1 rounded-xs border border-border bg-background px-1 font-mono text-[9px] font-semibold leading-tight text-foreground">
          T{tier}
          {enchant > 0 ? `.${enchant}` : ""}
        </span>
      )}
    </div>
  );
}
