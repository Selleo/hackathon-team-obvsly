import { Type } from "@sinclair/typebox";

import { baseResponse, UUIDSchema } from "src/common";

const shopOfferSchema = Type.Object({
  id: UUIDSchema,
  userOfferId: UUIDSchema,
  name: Type.String(),
  description: Type.Optional(Type.String()),
  slot: Type.Union([
    Type.Literal("helm"),
    Type.Literal("chest"),
    Type.Literal("legs"),
    Type.Literal("boots"),
    Type.Literal("shield"),
  ]),
  courseId: UUIDSchema,
  courseTitle: Type.Optional(Type.String()),
  price: Type.Number(),
  resistancePercent: Type.Number(),
});

const shopItemSchema = Type.Object({
  id: UUIDSchema,
  userId: UUIDSchema,
  slot: shopOfferSchema.properties.slot,
  courseId: UUIDSchema,
  courseTitle: Type.Optional(Type.String()),
  resistancePercent: Type.Number(),
  location: Type.Literal("backpack"),
  source: Type.Union([Type.Literal("drop"), Type.Literal("shop"), Type.Literal("admin")]),
  dungeonRunId: Type.Optional(UUIDSchema),
  enemyId: Type.Optional(UUIDSchema),
  purchasePrice: Type.Optional(Type.Number()),
  sellPrice: Type.Optional(Type.Number()),
  acquiredAt: Type.String(),
  createdAt: Type.String(),
  updatedAt: Type.String(),
  equippedAt: Type.Optional(Type.String()),
});

const buybackSchema = Type.Object({
  id: UUIDSchema,
  slot: shopOfferSchema.properties.slot,
  courseId: UUIDSchema,
  courseTitle: Type.Optional(Type.String()),
  resistancePercent: Type.Number(),
  price: Type.Number(),
});

export const shopStateSchema = baseResponse(
  Type.Object({
    gold: Type.Number(),
    offers: Type.Array(shopOfferSchema),
    buybacks: Type.Array(buybackSchema),
    backpack: Type.Array(shopItemSchema),
  }),
);

export const shopBuyBodySchema = Type.Object({
  offerId: UUIDSchema,
});

export const shopSellBodySchema = Type.Object({
  itemId: UUIDSchema,
});

export const shopBuybackBodySchema = Type.Object({
  buybackId: UUIDSchema,
});
