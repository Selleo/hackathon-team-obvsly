import { Body, Controller, Get, Post } from "@nestjs/common";
import { Validate } from "nestjs-typebox";

import { UUIDType } from "src/common";
import { CurrentUser } from "src/common/decorators/user.decorator";

import { ShopService } from "./shop.service";
import {
  shopBuyBodySchema,
  shopBuybackBodySchema,
  shopSellBodySchema,
  shopStateSchema,
} from "./shop.schema";

import type { Static } from "@sinclair/typebox";

type BuyBody = Static<typeof shopBuyBodySchema>;
type SellBody = Static<typeof shopSellBodySchema>;
type BuybackBody = Static<typeof shopBuybackBodySchema>;

@Controller("shop")
export class ShopController {
  constructor(private readonly shopService: ShopService) {}

  @Get()
  @Validate({ response: shopStateSchema })
  async getState(@CurrentUser("userId") userId: UUIDType) {
    const data = await this.shopService.getState(userId);
    return { data };
  }

  @Post("buy")
  @Validate({
    request: [{ type: "body", schema: shopBuyBodySchema }],
    response: shopStateSchema,
  })
  async buy(@Body() body: BuyBody, @CurrentUser("userId") userId: UUIDType) {
    const data = await this.shopService.purchaseItem(userId, body.offerId);
    return { data };
  }

  @Post("sell")
  @Validate({
    request: [{ type: "body", schema: shopSellBodySchema }],
    response: shopStateSchema,
  })
  async sell(@Body() body: SellBody, @CurrentUser("userId") userId: UUIDType) {
    const data = await this.shopService.sellItem(userId, body.itemId);
    return { data };
  }

  @Post("buyback")
  @Validate({
    request: [{ type: "body", schema: shopBuybackBodySchema }],
    response: shopStateSchema,
  })
  async buyback(@Body() body: BuybackBody, @CurrentUser("userId") userId: UUIDType) {
    const data = await this.shopService.buyBackItem(userId, body.buybackId);
    return { data };
  }
}
