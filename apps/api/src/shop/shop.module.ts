import { Module } from "@nestjs/common";

import { EquipmentModule } from "src/equipment/equipment.module";

import { ShopController } from "./shop.controller";
import { ShopRepository } from "./shop.repository";
import { ShopService } from "./shop.service";

@Module({
  imports: [EquipmentModule],
  controllers: [ShopController],
  providers: [ShopRepository, ShopService],
  exports: [ShopService],
})
export class ShopModule {}
