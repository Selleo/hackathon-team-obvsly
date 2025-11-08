import { Controller, Get, Post } from "@nestjs/common";
import { Validate } from "nestjs-typebox";

import { UUIDType } from "src/common";
import { CurrentUser } from "src/common/decorators/user.decorator";

import { dungeonResponseSchema } from "./dungeon.schema";
import { DungeonService } from "./dungeon.service";

@Controller("dungeons")
export class DungeonController {
  constructor(private readonly dungeonService: DungeonService) {}

  @Get("today")
  @Validate({ response: dungeonResponseSchema })
  async getToday(@CurrentUser("userId") userId: UUIDType) {
    const data = await this.dungeonService.getToday(userId);
    return { data };
  }

  @Post("generate")
  @Validate({ response: dungeonResponseSchema })
  async generateDungeon(@CurrentUser("userId") userId: UUIDType) {
    const data = await this.dungeonService.generateForUser(userId);
    return { data };
  }

  @Post("regenerate")
  @Validate({ response: dungeonResponseSchema })
  async regenerateDungeon(@CurrentUser("userId") userId: UUIDType) {
    const data = await this.dungeonService.regenerateForUser(userId);
    return { data };
  }
}
