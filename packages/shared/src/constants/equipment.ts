export const ITEM_SLOTS = ["helm", "chest", "legs", "boots", "shield"] as const;
export type ItemSlot = (typeof ITEM_SLOTS)[number];

export const ITEM_LOCATIONS = ["backpack", "equipped", "sold"] as const;
export type ItemLocation = (typeof ITEM_LOCATIONS)[number];

export const ITEM_SOURCES = ["drop", "shop", "admin"] as const;
export type ItemSource = (typeof ITEM_SOURCES)[number];

export const BACKPACK_CAPACITY = 6;

export const DROP_CHANCE: Record<"mob" | "boss", number> = {
  mob: 0.1,
  boss: 0.5,
};

export const RESISTANCE_ROLL: Record<"mob" | "boss", { min: number; max: number }> = {
  mob: { min: 8, max: 18 },
  boss: { min: 20, max: 35 },
};

export function computeDamageAfterResistance(baseDamage: number, resistancePercent: number) {
  if (baseDamage <= 0) {
    return 0;
  }
  const clampedResistance = Math.max(0, Math.min(100, resistancePercent));
  const mitigated = Math.floor((baseDamage * clampedResistance) / 100);
  return Math.max(0, baseDamage - mitigated);
}
