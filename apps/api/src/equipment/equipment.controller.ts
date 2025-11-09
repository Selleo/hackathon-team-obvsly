import { Body, Controller, Get, Post } from "@nestjs/common";
import { Validate } from "nestjs-typebox";

import { UUIDType } from "src/common";
import { CurrentUser } from "src/common/decorators/user.decorator";

import { EquipmentService } from "./equipment.service";
import {
  inventoryResponseSchema,
  modifyItemBodySchema,
  type ModifyItemBody,
} from "./equipment.schema";

@Controller("equipment")
export class EquipmentController {
  constructor(private readonly equipmentService: EquipmentService) {}

  @Get()
  @Validate({ response: inventoryResponseSchema })
  async getInventory(@CurrentUser("userId") userId: UUIDType) {
    const data = await this.equipmentService.getInventory(userId);
    return { data };
  }

  @Post("equip")
  @Validate({
    request: [{ type: "body", schema: modifyItemBodySchema }],
    response: inventoryResponseSchema,
  })
  async equipItem(@Body() body: ModifyItemBody, @CurrentUser("userId") userId: UUIDType) {
    const data = await this.equipmentService.equipItem(userId, body.itemId);
    return { data };
  }

  @Post("unequip")
  @Validate({
    request: [{ type: "body", schema: modifyItemBodySchema }],
    response: inventoryResponseSchema,
  })
  async unequipItem(@Body() body: ModifyItemBody, @CurrentUser("userId") userId: UUIDType) {
    const data = await this.equipmentService.unequipItem(userId, body.itemId);
    return { data };
  }
}
