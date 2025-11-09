import { Body, Controller, Get, Post } from "@nestjs/common";
import { Validate } from "nestjs-typebox";

import { UUIDType } from "src/common";
import { CurrentUser } from "src/common/decorators/user.decorator";

import {
  passiveSkillTreeResponseSchema,
  unlockPassiveSkillBodySchema,
} from "./passive-skills.schema";
import { PassiveSkillsService } from "./passive-skills.service";

import type { Static } from "@sinclair/typebox";

type UnlockPassiveSkillBody = Static<typeof unlockPassiveSkillBodySchema>;

@Controller("passive-skills")
export class PassiveSkillsController {
  constructor(private readonly passiveSkillsService: PassiveSkillsService) {}

  @Get("tree")
  @Validate({ response: passiveSkillTreeResponseSchema })
  async getTree(@CurrentUser("userId") userId: UUIDType) {
    const data = await this.passiveSkillsService.getSkillTree(userId);
    return { data };
  }

  @Post("unlock")
  @Validate({
    request: [{ type: "body", schema: unlockPassiveSkillBodySchema }],
    response: passiveSkillTreeResponseSchema,
  })
  async unlock(
    @Body() body: UnlockPassiveSkillBody,
    @CurrentUser("userId") userId: UUIDType,
  ) {
    const data = await this.passiveSkillsService.unlockNode(userId, body.nodeId as UUIDType);
    return { data };
  }

  @Post("reset")
  @Validate({ response: passiveSkillTreeResponseSchema })
  async reset(@CurrentUser("userId") userId: UUIDType) {
    const data = await this.passiveSkillsService.resetNodes(userId);
    return { data };
  }
}
