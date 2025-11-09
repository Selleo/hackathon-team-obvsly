import type { ItemSlot } from "@repo/shared";

import type { UUIDType } from "src/common";
import type { UserItemEntity } from "src/equipment/equipment.types";

export interface ShopOfferEntity {
  id: UUIDType;
  name: string;
  description?: string | null;
  slot: ItemSlot;
  courseId: UUIDType;
  courseTitle?: string;
  price: number;
  resistancePercent: number;
}

export interface ShopState {
  gold: number;
  offers: Array<ShopOfferEntity & { userOfferId: UUIDType }>;
  buybacks: Array<{
    id: UUIDType;
    slot: ShopOfferEntity["slot"];
    courseId: UUIDType;
    courseTitle?: string;
    resistancePercent: number;
    price: number;
  }>;
  backpack: UserItemEntity[];
}
