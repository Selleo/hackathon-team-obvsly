import type { ItemSlot } from "@repo/shared";

export type EquipmentLocation = "backpack" | "equipped" | "sold";
export type EquipmentSource = "drop" | "shop" | "admin";

export type EquipmentItem = {
  id: string;
  userId: string;
  slot: ItemSlot;
  courseId: string;
  courseTitle?: string;
  resistancePercent: number;
  location: EquipmentLocation;
  source: EquipmentSource;
  dungeonRunId?: string;
  enemyId?: string;
  acquiredAt: string;
  createdAt: string;
  updatedAt: string;
  equippedAt?: string;
};

export type EquippedSlots = Record<ItemSlot, EquipmentItem | null>;

export type InventoryPayload = {
  capacity: number;
  backpackCount: number;
  backpack: EquipmentItem[];
  equipped: EquippedSlots;
};
