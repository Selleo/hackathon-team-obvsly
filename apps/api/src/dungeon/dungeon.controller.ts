import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { Validate } from "nestjs-typebox";

import { UUIDType } from "src/common";
import { CurrentUser } from "src/common/decorators/user.decorator";

import { DungeonRunService } from "./dungeon-run.service";
import {
  AnswerQuestionBody,
  answerQuestionBodySchema,
  answerQuestionResponseSchema,
  dungeonResponseSchema,
  dungeonRunResponseSchema,
  dungeonReviewResponseSchema,
} from "./dungeon.schema";
import { DungeonService } from "./dungeon.service";

@Controller("dungeons")
export class DungeonController {
  constructor(
    private readonly dungeonService: DungeonService,
    private readonly dungeonRunService: DungeonRunService,
  ) {}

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

  @Get("run/today")
  @Validate({ response: dungeonRunResponseSchema })
  async getRunForToday(@CurrentUser("userId") userId: UUIDType) {
    const data = await this.dungeonRunService.getRunForToday(userId);
    return { data };
  }

  @Post("run/reset")
  @Validate({ response: dungeonRunResponseSchema })
  async resetRun(@CurrentUser("userId") userId: UUIDType) {
    const data = await this.dungeonRunService.resetRunForToday(userId);
    return { data };
  }

  @Post("run/answer")
  @Validate({
    request: [{ type: "body", schema: answerQuestionBodySchema }],
    response: answerQuestionResponseSchema,
  })
  async answerQuestion(
    @Body() body: AnswerQuestionBody,
    @CurrentUser("userId") userId: UUIDType,
  ) {
    const data = await this.dungeonRunService.submitAnswer(userId, body);
    return { data };
  }

  @Get("run/:runId/review-topics")
  @Validate({ response: dungeonReviewResponseSchema })
  async getRunReviewTopics(@Param("runId") runId: UUIDType, @CurrentUser("userId") userId: UUIDType) {
    const data = await this.dungeonRunService.getRunReviewTopics(userId, runId);
    return { data };
  }
}
