export type ItemCategory =
  | "Bag"
  | "Cape"
  | "Mount"
  | "Weapon"
  | "Armor"
  | "Resource"
  | "Consumable";

export interface CatalogItem {
  id: string;
  name: string;
  tier: number;
  category: ItemCategory;
  supportsEnchant?: boolean;
  keywords?: string[];
}

export const ITEM_CATEGORIES: ItemCategory[] = [
  "Bag",
  "Cape",
  "Mount",
  "Weapon",
  "Armor",
  "Resource",
  "Consumable",
];

export const ALBION_CATALOG: CatalogItem[] = [
  // Bags
  { id: "T4_BAG", name: "Adept's Bag", tier: 4, category: "Bag", supportsEnchant: true, keywords: ["carry", "weight", "backpack"] },
  { id: "T5_BAG", name: "Expert's Bag", tier: 5, category: "Bag", supportsEnchant: true, keywords: ["carry", "weight", "backpack"] },
  { id: "T6_BAG", name: "Master's Bag", tier: 6, category: "Bag", supportsEnchant: true, keywords: ["carry", "weight", "backpack"] },
  { id: "T7_BAG", name: "Grandmaster's Bag", tier: 7, category: "Bag", supportsEnchant: true, keywords: ["carry", "weight", "backpack"] },
  { id: "T8_BAG", name: "Elder's Bag", tier: 8, category: "Bag", supportsEnchant: true, keywords: ["carry", "weight", "backpack"] },
  { id: "T4_BAG_INSIGHT", name: "Adept's Satchel of Insight", tier: 4, category: "Bag", supportsEnchant: true, keywords: ["fame", "satchel"] },
  { id: "T6_BAG_INSIGHT", name: "Master's Satchel of Insight", tier: 6, category: "Bag", supportsEnchant: true, keywords: ["fame", "satchel"] },

  // Capes
  { id: "T4_CAPE", name: "Adept's Cape", tier: 4, category: "Cape", supportsEnchant: true },
  { id: "T5_CAPE", name: "Expert's Cape", tier: 5, category: "Cape", supportsEnchant: true },
  { id: "T6_CAPE", name: "Master's Cape", tier: 6, category: "Cape", supportsEnchant: true },
  { id: "T4_CAPEITEM_FW_BRIDGEWATCH", name: "Adept's Bridgewatch Cape", tier: 4, category: "Cape", supportsEnchant: true, keywords: ["faction", "sand"] },
  { id: "T4_CAPEITEM_FW_MARTLOCK", name: "Adept's Martlock Cape", tier: 4, category: "Cape", supportsEnchant: true, keywords: ["faction", "defense"] },
  { id: "T4_CAPEITEM_FW_LYMHURST", name: "Adept's Lymhurst Cape", tier: 4, category: "Cape", supportsEnchant: true, keywords: ["faction", "energy"] },
  { id: "T4_CAPEITEM_FW_FORTSTERLING", name: "Adept's Fort Sterling Cape", tier: 4, category: "Cape", supportsEnchant: true, keywords: ["faction", "cleanse"] },
  { id: "T4_CAPEITEM_FW_THETFORD", name: "Adept's Thetford Cape", tier: 4, category: "Cape", supportsEnchant: true, keywords: ["faction", "lightning"] },
  { id: "T4_CAPEITEM_UNDEAD", name: "Adept's Undead Cape", tier: 4, category: "Cape", supportsEnchant: true, keywords: ["invis", "escape"] },

  // Mounts
  { id: "T3_MOUNT_HORSE", name: "Journeyman's Riding Horse", tier: 3, category: "Mount", keywords: ["fast", "travel"] },
  { id: "T4_MOUNT_HORSE", name: "Adept's Riding Horse", tier: 4, category: "Mount", keywords: ["fast", "travel"] },
  { id: "T5_MOUNT_HORSE", name: "Expert's Riding Horse", tier: 5, category: "Mount", keywords: ["fast", "travel"] },
  { id: "T6_MOUNT_HORSE", name: "Master's Riding Horse", tier: 6, category: "Mount", keywords: ["fast", "travel"] },
  { id: "T5_MOUNT_ARMORED_HORSE", name: "Expert's Armored Horse", tier: 5, category: "Mount", keywords: ["tank", "pvp"] },
  { id: "T4_MOUNT_OX", name: "Adept's Transport Ox", tier: 4, category: "Mount", keywords: ["carry", "trade", "hauling"] },
  { id: "T5_MOUNT_OX", name: "Expert's Transport Ox", tier: 5, category: "Mount", keywords: ["carry", "trade", "hauling"] },
  { id: "T6_MOUNT_OX", name: "Master's Transport Ox", tier: 6, category: "Mount", keywords: ["carry", "trade", "hauling"] },
  { id: "T5_MOUNT_COUGAR_KEEPER", name: "Swiftclaw", tier: 5, category: "Mount", keywords: ["gank", "fast", "cat"] },

  // Weapons
  { id: "T4_2H_BOW", name: "Adept's Bow", tier: 4, category: "Weapon", supportsEnchant: true, keywords: ["ranged", "archer"] },
  { id: "T4_2H_WARBOW", name: "Adept's Warbow", tier: 4, category: "Weapon", supportsEnchant: true },
  { id: "T4_MAIN_AXE", name: "Adept's Battleaxe", tier: 4, category: "Weapon", supportsEnchant: true, keywords: ["pve", "solo"] },
  { id: "T4_2H_AXE", name: "Adept's Greataxe", tier: 4, category: "Weapon", supportsEnchant: true },
  { id: "T4_MAIN_SWORD", name: "Adept's Broadsword", tier: 4, category: "Weapon", supportsEnchant: true },
  { id: "T4_2H_DUALSWORD", name: "Adept's Dual Swords", tier: 4, category: "Weapon", supportsEnchant: true },
  { id: "T4_2H_CLEAVER_HELL", name: "Adept's Carving Sword", tier: 4, category: "Weapon", supportsEnchant: true },
  { id: "T4_MAIN_DAGGER", name: "Adept's Dagger", tier: 4, category: "Weapon", supportsEnchant: true },
  { id: "T4_MAIN_RAPIER_MORGANA", name: "Adept's Bloodletter", tier: 4, category: "Weapon", supportsEnchant: true, keywords: ["escape", "execute"] },
  { id: "T4_MAIN_SPEAR", name: "Adept's Spear", tier: 4, category: "Weapon", supportsEnchant: true },
  { id: "T4_2H_FIRESTAFF", name: "Adept's Great Fire Staff", tier: 4, category: "Weapon", supportsEnchant: true, keywords: ["mage", "dps"] },
  { id: "T4_MAIN_HOLYSTAFF", name: "Adept's Holy Staff", tier: 4, category: "Weapon", supportsEnchant: true, keywords: ["healer"] },
  { id: "T4_MAIN_NATURESTAFF", name: "Adept's Nature Staff", tier: 4, category: "Weapon", supportsEnchant: true, keywords: ["healer", "solo"] },

  // Armor
  { id: "T4_HEAD_LEATHER_SET1", name: "Adept's Mercenary Hood", tier: 4, category: "Armor", supportsEnchant: true },
  { id: "T4_ARMOR_LEATHER_SET1", name: "Adept's Mercenary Jacket", tier: 4, category: "Armor", supportsEnchant: true, keywords: ["heal", "pve"] },
  { id: "T4_SHOES_LEATHER_SET1", name: "Adept's Mercenary Shoes", tier: 4, category: "Armor", supportsEnchant: true },
  { id: "T4_HEAD_CLOTH_SET2", name: "Adept's Cleric Cowl", tier: 4, category: "Armor", supportsEnchant: true },
  { id: "T4_ARMOR_CLOTH_SET2", name: "Adept's Cleric Robe", tier: 4, category: "Armor", supportsEnchant: true },
  { id: "T4_SHOES_CLOTH_SET2", name: "Adept's Cleric Sandals", tier: 4, category: "Armor", supportsEnchant: true },
  { id: "T4_HEAD_PLATE_SET1", name: "Adept's Soldier Helmet", tier: 4, category: "Armor", supportsEnchant: true },
  { id: "T4_ARMOR_PLATE_SET1", name: "Adept's Soldier Armor", tier: 4, category: "Armor", supportsEnchant: true },
  { id: "T4_SHOES_PLATE_SET1", name: "Adept's Soldier Boots", tier: 4, category: "Armor", supportsEnchant: true, keywords: ["wanderlust", "run"] },

  // Resources
  { id: "T4_ORE", name: "Iron Ore", tier: 4, category: "Resource", supportsEnchant: true, keywords: ["mining", "raw"] },
  { id: "T5_ORE", name: "Titanium Ore", tier: 5, category: "Resource", supportsEnchant: true, keywords: ["mining", "raw"] },
  { id: "T6_ORE", name: "Runite Ore", tier: 6, category: "Resource", supportsEnchant: true, keywords: ["mining", "raw"] },
  { id: "T4_METALBAR", name: "Steel Bar", tier: 4, category: "Resource", supportsEnchant: true, keywords: ["smelting", "refined"] },
  { id: "T5_METALBAR", name: "Titanium Steel Bar", tier: 5, category: "Resource", supportsEnchant: true, keywords: ["smelting", "refined"] },
  { id: "T4_HIDE", name: "Medium Hide", tier: 4, category: "Resource", supportsEnchant: true, keywords: ["skinning", "raw"] },
  { id: "T4_LEATHER", name: "Worked Leather", tier: 4, category: "Resource", supportsEnchant: true, keywords: ["tanning", "refined"] },
  { id: "T5_LEATHER", name: "Cured Leather", tier: 5, category: "Resource", supportsEnchant: true, keywords: ["tanning", "refined"] },
  { id: "T4_FIBER", name: "Hemp", tier: 4, category: "Resource", supportsEnchant: true, keywords: ["harvesting", "raw"] },
  { id: "T4_CLOTH", name: "Neat Cloth", tier: 4, category: "Resource", supportsEnchant: true, keywords: ["weaving", "refined"] },
  { id: "T4_WOOD", name: "Pine Logs", tier: 4, category: "Resource", supportsEnchant: true, keywords: ["logging", "raw"] },
  { id: "T4_PLANKS", name: "Pine Planks", tier: 4, category: "Resource", supportsEnchant: true, keywords: ["lumber", "refined"] },

  // Consumables
  { id: "T4_POTION_HEAL", name: "Healing Potion (T4)", tier: 4, category: "Consumable", keywords: ["potion", "hp"] },
  { id: "T6_POTION_HEAL", name: "Major Healing Potion (T6)", tier: 6, category: "Consumable", keywords: ["potion", "hp"] },
  { id: "T4_POTION_ENERGY", name: "Energy Potion (T4)", tier: 4, category: "Consumable", keywords: ["mana", "potion"] },
  { id: "T7_MEAL_OMELETTE", name: "Pork Omelette (T7)", tier: 7, category: "Consumable", keywords: ["food", "cooldown"] },
  { id: "T8_MEAL_STEW", name: "Beef Stew (T8)", tier: 8, category: "Consumable", keywords: ["food", "damage"] },
  { id: "T7_MEAL_ROAST", name: "Roast Pork (T7)", tier: 7, category: "Consumable", keywords: ["food", "lifesteal"] },
];

export interface ParsedItemParts {
  baseId: string;
  tier: number | null;
  enchant: number;
}

export function parseItemIdParts(itemId: string): ParsedItemParts {
  const upper = itemId.trim().toUpperCase();
  const [baseId, enchantStr] = upper.split("@");
  const tierMatch = /^T(\d+)_/.exec(baseId);
  const tier = tierMatch ? Number.parseInt(tierMatch[1], 10) : null;
  const enchantParsed = enchantStr ? Number.parseInt(enchantStr, 10) : 0;
  const enchant =
    Number.isFinite(enchantParsed) && enchantParsed >= 0 && enchantParsed <= 4
      ? enchantParsed
      : 0;
  return { baseId, tier, enchant };
}

export function buildItemIdWithModifiers(
  itemId: string,
  tier: number | null,
  enchant: number
): string {
  const { baseId } = parseItemIdParts(itemId);
  const updatedBase =
    tier !== null && /^T\d+_/.test(baseId)
      ? baseId.replace(/^T\d+_/, `T${tier}_`)
      : baseId;
  return enchant > 0 ? `${updatedBase}@${enchant}` : updatedBase;
}

export interface ResolvedItemDisplay {
  id: string;
  baseId: string;
  name: string;
  tier: number | null;
  enchant: number;
  category: ItemCategory | "Custom";
  supportsEnchant: boolean;
}

const TIER_NAMES: Record<number, string> = {
  1: "Beginner's",
  2: "Novice's",
  3: "Journeyman's",
  4: "Adept's",
  5: "Expert's",
  6: "Master's",
  7: "Grandmaster's",
  8: "Elder's",
};

export function resolveItemDisplay(itemId: string): ResolvedItemDisplay {
  const upper = itemId.trim().toUpperCase();
  const { baseId, tier, enchant } = parseItemIdParts(upper);
  const exact = ALBION_CATALOG.find((item) => item.id === baseId);

  if (exact) {
    return {
      id: upper,
      baseId,
      name: enchant > 0 ? `${exact.name} (.${enchant})` : exact.name,
      tier: tier ?? exact.tier,
      enchant,
      category: exact.category,
      supportsEnchant: Boolean(exact.supportsEnchant),
    };
  }

  // Fallback: match same suffix with different tier (e.g. T8_2H_BOW -> Adept's Bow swapped to Elder's)
  const baseSuffix = baseId.replace(/^T\d+_/, "");
  const sibling = ALBION_CATALOG.find(
    (item) => item.id.replace(/^T\d+_/, "") === baseSuffix
  );

  if (sibling && tier !== null) {
    const replacedName = sibling.name.replace(
      /^(Beginner's|Novice's|Journeyman's|Adept's|Expert's|Master's|Grandmaster's|Elder's)/,
      TIER_NAMES[tier] ?? `T${tier}`
    );
    return {
      id: upper,
      baseId,
      name: enchant > 0 ? `${replacedName} (.${enchant})` : replacedName,
      tier,
      enchant,
      category: sibling.category,
      supportsEnchant: Boolean(sibling.supportsEnchant),
    };
  }

  return {
    id: upper,
    baseId,
    name: upper,
    tier,
    enchant,
    category: "Custom",
    supportsEnchant: /^T[4-8]_/.test(baseId),
  };
}

export function searchCatalog(
  query: string,
  categoryFilter: ItemCategory | "ALL" = "ALL"
): CatalogItem[] {
  const q = query.trim().toLowerCase();
  const baseList =
    categoryFilter === "ALL"
      ? ALBION_CATALOG
      : ALBION_CATALOG.filter((item) => item.category === categoryFilter);

  if (!q) return baseList;

  const tokens = q.split(/\s+/).filter(Boolean);

  return baseList
    .map((item) => {
      const haystack = [
        item.id.toLowerCase(),
        item.name.toLowerCase(),
        `t${item.tier}`,
        item.category.toLowerCase(),
        ...(item.keywords ?? []),
      ].join(" ");

      let score = 0;
      for (const token of tokens) {
        if (item.id.toLowerCase() === token) score += 100;
        else if (item.id.toLowerCase().includes(token)) score += 45;
        else if (item.name.toLowerCase().startsWith(token)) score += 40;
        else if (haystack.includes(token)) score += 20;
        else return { item, score: 0 };
      }
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.item.tier - b.item.tier)
    .map((entry) => entry.item);
}
