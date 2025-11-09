import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";

import { DungeonRunService } from "../dungeon-run.service";
import type { EquipmentService } from "src/equipment/equipment.service";

import type { DungeonRepository } from "../dungeon.repository";
import type { DatabasePg, UUIDType } from "src/common";

interface RunContext {
  id: UUIDType;
  dungeonId: UUIDType;
  attempt: number;
  status: "in_progress" | "won" | "lost" | "abandoned";
  startingHp: number;
  currentHp: number;
  startedAt: Date;
  finishedAt: Date | null;
  userId: UUIDType;
  maxHp: number;
  forDate: string;
}

describe("DungeonRunService#getRunReviewTopics", () => {
  const userId = "user-1" as UUIDType;
  const runId = "run-1" as UUIDType;

  let service: DungeonRunService;
  let repository: {
    findRunContext: jest.Mock<Promise<RunContext | null>, [UUIDType, DatabasePg?]>;
    listRunReviewTopics: jest.Mock<Promise<{ totalWrongAnswers: number; topics: unknown[] }>, [UUIDType]>;
  };
  let equipmentService: {
    getResistanceForCourse: jest.Mock;
    handleEnemyDefeat: jest.Mock;
  };

  const createRun = (overrides: Partial<RunContext> = {}): RunContext => ({
    id: runId,
    dungeonId: "dungeon-1" as UUIDType,
    attempt: 1,
    status: "lost",
    startingHp: 5,
    currentHp: 0,
    startedAt: new Date(),
    finishedAt: new Date(),
    userId,
    maxHp: 5,
    forDate: new Date().toISOString(),
    ...overrides,
  });

  beforeEach(() => {
    repository = {
      findRunContext: jest.fn(),
      listRunReviewTopics: jest.fn(),
    };

    equipmentService = {
      getResistanceForCourse: jest.fn(),
      handleEnemyDefeat: jest.fn(),
    };

    service = new DungeonRunService(
      repository as unknown as DungeonRepository,
      equipmentService as unknown as EquipmentService,
      {} as DatabasePg,
    );
  });

  it("returns review topics for a finished run", async () => {
    repository.findRunContext.mockResolvedValue(createRun());
    const reviewPayload = {
      totalWrongAnswers: 2,
      topics: [
        {
          courseId: "course-1" as UUIDType,
          courseTitle: "Administracja Linux",
          chapters: [
            {
              chapterId: "chapter-1" as UUIDType,
              chapterTitle: "Sieci",
              lessons: [
                {
                  lessonId: "lesson-1" as UUIDType,
                  lessonTitle: "Routing statyczny",
                  wrongAnswerCount: 2,
                  questionIds: ["q1" as UUIDType, "q2" as UUIDType],
                  lastAnsweredAt: new Date().toISOString(),
                },
              ],
            },
          ],
        },
      ],
    };
    repository.listRunReviewTopics.mockResolvedValue(reviewPayload);

    const result = await service.getRunReviewTopics(userId, runId);

    expect(result).toEqual({
      runId,
      status: "lost",
      totalWrongAnswers: reviewPayload.totalWrongAnswers,
      topics: reviewPayload.topics,
    });
    expect(repository.listRunReviewTopics).toHaveBeenCalledWith(runId);
  });

  it("throws NotFound when the run does not exist", async () => {
    repository.findRunContext.mockResolvedValue(null);

    await expect(service.getRunReviewTopics(userId, runId)).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.listRunReviewTopics).not.toHaveBeenCalled();
  });

  it("throws Forbidden when the run belongs to another user", async () => {
    repository.findRunContext.mockResolvedValue(createRun({ userId: "another-user" as UUIDType }));

    await expect(service.getRunReviewTopics(userId, runId)).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.listRunReviewTopics).not.toHaveBeenCalled();
  });

  it("throws BadRequest when the run is not finished", async () => {
    repository.findRunContext.mockResolvedValue(createRun({ status: "in_progress" }));

    await expect(service.getRunReviewTopics(userId, runId)).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.listRunReviewTopics).not.toHaveBeenCalled();
  });
});
