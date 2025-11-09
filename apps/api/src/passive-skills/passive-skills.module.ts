import { Module } from "@nestjs/common";

import { PassiveSkillsController } from "./passive-skills.controller";
import { PassiveSkillsRepository } from "./passive-skills.repository";
import { PassiveSkillsService } from "./passive-skills.service";

@Module({
  controllers: [PassiveSkillsController],
  providers: [PassiveSkillsService, PassiveSkillsRepository],
  exports: [PassiveSkillsService],
})
export class PassiveSkillsModule {}
