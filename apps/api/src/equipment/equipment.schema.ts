import { Type } from "@sinclair/typebox";
import type { Static } from "@sinclair/typebox";

import { baseResponse, UUIDSchema } from "src/common";

const itemSlotSchema = Type.Union([
  Type.Literal("helm"),
  Type.Literal("chest"),
  Type.Literal("legs"),
  Type.Literal("boots"),
  Type.Literal("shield"),
]);

const itemLocationSchema = Type.Union([
  Type.Literal("backpack"),
  Type.Literal("equipped"),
  Type.Literal("sold"),
]);

const itemSourceSchema = Type.Union([
  Type.Literal("drop"),
  Type.Literal("shop"),
  Type.Literal("admin"),
]);

export const userItemSchema = Type.Object({
  id: UUIDSchema,
  userId: UUIDSchema,
  slot: itemSlotSchema,
  courseId: UUIDSchema,
  courseTitle: Type.Optional(Type.String()),
  resistancePercent: Type.Number(),
  location: itemLocationSchema,
  source: itemSourceSchema,
  dungeonRunId: Type.Optional(UUIDSchema),
  enemyId: Type.Optional(UUIDSchema),
  purchasePrice: Type.Optional(Type.Number()),
  sellPrice: Type.Optional(Type.Number()),
  acquiredAt: Type.String(),
  createdAt: Type.String(),
  updatedAt: Type.String(),
  equippedAt: Type.Optional(Type.String()),
});

const equippedSchema = Type.Object({
  helm: Type.Union([userItemSchema, Type.Null()]),
  chest: Type.Union([userItemSchema, Type.Null()]),
  legs: Type.Union([userItemSchema, Type.Null()]),
  boots: Type.Union([userItemSchema, Type.Null()]),
  shield: Type.Union([userItemSchema, Type.Null()]),
});

export const inventorySchema = Type.Object({
  capacity: Type.Number(),
  backpackCount: Type.Number(),
  backpack: Type.Array(userItemSchema),
  equipped: equippedSchema,
});

export const inventoryResponseSchema = baseResponse(inventorySchema);

export const modifyItemBodySchema = Type.Object({
  itemId: UUIDSchema,
});

export type ModifyItemBody = Static<typeof modifyItemBodySchema>;
