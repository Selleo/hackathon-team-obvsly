import { Module } from "@nestjs/common";

import { AiModule } from "src/ai/ai.module";
import { EquipmentModule } from "src/equipment/equipment.module";

import { DungeonQuestionFactory } from "./dungeon-question.factory";
import { DungeonRunService } from "./dungeon-run.service";
import { DungeonController } from "./dungeon.controller";
import { DungeonRepository } from "./dungeon.repository";
import { DungeonService } from "./dungeon.service";

@Module({
  imports: [AiModule, EquipmentModule],
  controllers: [DungeonController],
  providers: [DungeonService, DungeonRunService, DungeonRepository, DungeonQuestionFactory],
  exports: [DungeonService, DungeonRunService],
})
export class DungeonModule {}
