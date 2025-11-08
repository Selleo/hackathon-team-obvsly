import { Module } from "@nestjs/common";

import { AiModule } from "src/ai/ai.module";

import { DungeonQuestionFactory } from "./dungeon-question.factory";
import { DungeonController } from "./dungeon.controller";
import { DungeonRepository } from "./dungeon.repository";
import { DungeonService } from "./dungeon.service";

@Module({
  imports: [AiModule],
  controllers: [DungeonController],
  providers: [DungeonService, DungeonRepository, DungeonQuestionFactory],
  exports: [DungeonService],
})
export class DungeonModule {}
