import type { ItemLocation, ItemSlot, ItemSource } from "@repo/shared";

import type { UUIDType } from "src/common";
import type { EnemyKind } from "src/dungeon/dungeon.types";

export interface UserItemEntity {
  id: UUIDType;
  userId: UUIDType;
  slot: ItemSlot;
  courseId: UUIDType;
  courseTitle?: string;
  resistancePercent: number;
  location: ItemLocation;
  source: ItemSource;
  dungeonRunId?: UUIDType | null;
  enemyId?: UUIDType | null;
  purchasePrice?: number | null;
  sellPrice?: number;
  acquiredAt: string;
  createdAt: string;
  updatedAt: string;
  equippedAt?: string | null;
}

export interface InventoryPayload {
  capacity: number;
  backpackCount: number;
  backpack: UserItemEntity[];
  equipped: Record<ItemSlot, UserItemEntity | null>;
}

export interface ResistanceBreakdown {
  total: number;
  courseId: UUIDType;
  items: UserItemEntity[];
}

export interface CreateItemPayload {
  userId: UUIDType;
  slot: ItemSlot;
  courseId: UUIDType;
  resistancePercent: number;
  location: ItemLocation;
  source: ItemSource;
  dungeonRunId?: UUIDType;
  enemyId?: UUIDType;
  purchasePrice?: number | null;
  sellPrice?: number;
}

export interface DropContext {
  userId: UUIDType;
  courseId: UUIDType;
  enemyKind: EnemyKind;
  dungeonRunId: UUIDType;
  enemyId: UUIDType;
}
