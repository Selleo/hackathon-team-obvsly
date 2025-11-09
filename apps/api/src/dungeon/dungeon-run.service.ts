import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { DUNGEON_COMBAT, computeDamageAfterResistance, computeDungeonEnemyHp } from "@repo/shared";
import { startOfDay } from "date-fns";

import { DungeonRepository } from "./dungeon.repository";

import type {
  AnswerQuestionOutcome,
  AnswerQuestionPayload,
  AnswerQuestionResult,
  DungeonReviewResponse,
  DungeonRunState,
  RunStatus,
} from "./dungeon.types";
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
import type { DatabasePg, UUIDType } from "src/common";
import { EquipmentService } from "src/equipment/equipment.service";

@Injectable()
export class DungeonRunService {
  private readonly logger = new Logger(DungeonRunService.name);

  constructor(
    private readonly dungeonRepository: DungeonRepository,
    private readonly equipmentService: EquipmentService,
    @Inject("DB") private readonly db: DatabasePg,
  ) {}

  async getRunForToday(userId: UUIDType): Promise<DungeonRunState> {
    const forDate = startOfDay(new Date());
    const dungeon = await this.dungeonRepository.findDungeonForDate(userId, forDate);
    if (!dungeon) {
      throw new BadRequestException("Dungeon nie został jeszcze wygenerowany");
    }

    let run = await this.dungeonRepository.findLatestRunForDungeon(dungeon.id);

    if (!run) {
      run = await this.db.transaction(async (trx) => {
        const enemies = await this.dungeonRepository.listDungeonEnemies(dungeon.id, trx);
        if (!enemies.length) {
          throw new InternalServerErrorException("Brak przeciwników przypisanych do dungeonu");
        }

        const createdRun = await this.dungeonRepository.createDungeonRun(
          dungeon.id,
          1,
          dungeon.maxHp,
          trx,
        );
        await this.dungeonRepository.createRunEncounters(createdRun.id, enemies, trx);
        return createdRun;
      });
    }

    const state = await this.dungeonRepository.getRunState(run.id);
    if (!state) {
      throw new InternalServerErrorException("Nie udało się pobrać stanu rozgrywki");
    }
    return this.serializeRunState(state as unknown as DungeonRunState);
  }

  async resetRunForToday(userId: UUIDType): Promise<DungeonRunState> {
    const forDate = startOfDay(new Date());
    return this.db.transaction(async (trx) => {
      const dungeon = await this.dungeonRepository.findDungeonForDate(userId, forDate, trx);
      if (!dungeon) {
        throw new BadRequestException("Dungeon nie został jeszcze wygenerowany");
      }

      const latestRun = await this.dungeonRepository.findLatestRunForDungeon(dungeon.id, trx);
      if (!latestRun) {
        const initial = await this.createRunWithEncounters(dungeon.id, dungeon.maxHp, 1, trx);
        const initialState = await this.dungeonRepository.getRunState(initial.id, trx);
        if (!initialState) {
          throw new InternalServerErrorException("Nie udało się pobrać stanu rozgrywki");
        }
        return this.serializeRunState(initialState as unknown as DungeonRunState);
      }

      if (latestRun.status === "in_progress") {
        await this.dungeonRepository.updateRun(latestRun.id, {
          status: "abandoned",
          finishedAt: new Date(),
        }, trx);
      }

      const nextAttempt = latestRun.attempt + 1;
      const newRun = await this.createRunWithEncounters(dungeon.id, dungeon.maxHp, nextAttempt, trx);
      const stateRaw = await this.dungeonRepository.getRunState(newRun.id, trx);
      if (!stateRaw) {
        throw new InternalServerErrorException("Nie udało się pobrać stanu rozgrywki");
      }

      return this.serializeRunState(stateRaw as unknown as DungeonRunState);
    });
  }

  async submitAnswer(userId: UUIDType, payload: AnswerQuestionPayload): Promise<AnswerQuestionResult> {
    return this.db.transaction(async (trx) => {
      const run = await this.dungeonRepository.findRunContext(payload.runId, trx);
      if (!run) {
        throw new NotFoundException("Nie znaleziono bieżącego podejścia");
      }
      if (run.userId !== userId) {
        throw new ForbiddenException("To podejście nie należy do zalogowanego użytkownika");
      }
      if (run.status !== "in_progress") {
        throw new BadRequestException("To podejście zostało już zakończone");
      }

      const encounter = await this.dungeonRepository.findEncounterByIdForUpdate(payload.encounterId, trx);
      if (!encounter || encounter.runId !== run.id) {
        throw new BadRequestException("Nieprawidłowe starcie");
      }

      if (encounter.state !== "in_progress") {
        throw new BadRequestException("To starcie nie jest aktywne");
      }

      if (encounter.dungeonEnemyId !== payload.enemyId) {
        throw new BadRequestException("Niepoprawny przeciwnik");
      }

      const enemy = await this.dungeonRepository.findDungeonEnemyById(encounter.dungeonEnemyId, trx);
      if (!enemy) {
        throw new InternalServerErrorException("Nie znaleziono przeciwnika powiązanego ze starciem");
      }

      const questionOrder = await this.dungeonRepository.listEnemyQuestionIds(enemy.id, trx);
      if (!questionOrder.length) {
        throw new InternalServerErrorException("Brak pytań przypisanych do przeciwnika");
      }

      const answeredCount = encounter.correctCount + encounter.wrongCount;
      const expectedQuestionId = questionOrder[answeredCount % questionOrder.length];

      if (expectedQuestionId !== payload.questionId) {
        throw new BadRequestException("Niepoprawna kolejność pytań");
      }

      const question = await this.dungeonRepository.findEnemyQuestion(payload.questionId, trx);
      if (!question || question.dungeonEnemyId !== enemy.id) {
        throw new BadRequestException("Nie znaleziono wskazanego pytania");
      }

      const option = await this.dungeonRepository.findQuestionOptionByLabel(
        payload.questionId,
        payload.answerLabel,
        trx,
      );

      if (!option) {
        throw new BadRequestException("Nie znaleziono wskazanej odpowiedzi");
      }

      // const alreadyAnswered = await this.dungeonRepository.hasEncounterAnswerForQuestion(
      //   encounter.id,
      //   payload.questionId,
      //   trx,
      // );

      // if (alreadyAnswered) {
      //   throw new BadRequestException("Odpowiedź na to pytanie została już przesłana");
      // }

      const isCorrect = option.isCorrect;
      const resistanceBreakdown = await this.equipmentService.getResistanceForCourse(
        run.userId,
        enemy.courseId,
        trx,
      );
      const baseDamage = isCorrect ? 0 : enemy.damageOnFail;
      const damageToPlayer = computeDamageAfterResistance(baseDamage, resistanceBreakdown.total);
      const hpBefore = run.currentHp;
      const hpAfter = Math.max(0, hpBefore - damageToPlayer);
      const resistanceApplied =
        resistanceBreakdown.total > 0
          ? {
              courseId: enemy.courseId,
              percent: Math.min(100, resistanceBreakdown.total),
              itemIds: resistanceBreakdown.items.map((item) => item.id),
            }
          : undefined;

      await this.dungeonRepository.insertRunAnswer(
        {
          encounterId: encounter.id,
          questionId: payload.questionId,
          chosenOptionId: option.id,
          isCorrect,
          responseTimeMs: payload.responseTimeMs,
          hpBefore,
          hpAfter,
        },
        trx,
      );

      const updatedCorrect = encounter.correctCount + (isCorrect ? 1 : 0);
      const updatedWrong = encounter.wrongCount + (isCorrect ? 0 : 1);
      const updatedDamageTaken = encounter.damageTaken + damageToPlayer;

      const enemyMaxHp = computeDungeonEnemyHp(enemy.kind as "mob" | "boss");
      const enemyHpAfter = Math.max(
        0,
        enemyMaxHp - updatedCorrect * DUNGEON_COMBAT.questionDamage,
      );

      const enemyDefeated = isCorrect && enemyHpAfter <= 0;
      const playerDefeated = hpAfter <= 0;

      const encounterPatch: Record<string, unknown> = {
        correctCount: updatedCorrect,
        wrongCount: updatedWrong,
        damageTaken: updatedDamageTaken,
      };

      if (playerDefeated) {
        encounterPatch.state = "player_defeated";
        encounterPatch.finishedAt = new Date();
      } else if (enemyDefeated) {
        encounterPatch.state = "defeated";
        encounterPatch.finishedAt = new Date();
      }

      await this.dungeonRepository.updateEncounter(encounter.id, encounterPatch, trx);

      let runStatus: RunStatus = run.status as RunStatus;
      const runPatch: {
        currentHp: number;
        status?: RunStatus;
        finishedAt?: Date;
      } = {
        currentHp: hpAfter,
      };

      if (playerDefeated) {
        runStatus = "lost";
        runPatch.status = "lost";
        runPatch.finishedAt = new Date();
      }

      let xpAwarded = 0;
      let firstDefeatBonus = false;
      let awardedDrop: AnswerQuestionOutcome["itemDrop"];

      if (!playerDefeated && enemyDefeated) {
        const nextEncounter = await this.dungeonRepository.findNextEncounter(
          run.id,
          encounter.order,
          trx,
        );

        if (nextEncounter) {
          await this.dungeonRepository.updateEncounter(nextEncounter.id, {
            state: "in_progress",
            startedAt: new Date(),
          }, trx);
        } else {
          runStatus = "won";
          runPatch.status = "won";
          runPatch.finishedAt = new Date();
        }

        if (enemy.xpReward > 0) {
          await this.dungeonRepository.ensureGameProfile(run.userId, trx);
          await this.dungeonRepository.addXpTransaction(
            {
              userId: run.userId,
              amount: enemy.xpReward,
              source: "quest",
              enemyTemplateId: enemy.templateId ?? undefined,
              dungeonRunId: run.id,
              meta: { enemyId: enemy.id, encounterId: encounter.id },
            },
            trx,
          );
          xpAwarded += enemy.xpReward;

          if (enemy.templateId) {
            const wasFirst = await this.dungeonRepository.recordFirstDefeat(
              {
                userId: run.userId,
                enemyTemplateId: enemy.templateId,
                dungeonRunId: run.id,
              },
              trx,
            );

            if (wasFirst) {
              const bonus = Math.max(1, Math.floor(enemy.xpReward * 0.25));
              await this.dungeonRepository.addXpTransaction(
                {
                  userId: run.userId,
                  amount: bonus,
                  source: "first_defeat",
                  enemyTemplateId: enemy.templateId,
                  dungeonRunId: run.id,
                  meta: { enemyId: enemy.id, encounterId: encounter.id },
                },
                trx,
              );
              xpAwarded += bonus;
              firstDefeatBonus = true;
            }
          }
        }

        const drop = await this.equipmentService.handleEnemyDefeat(
          {
            userId: run.userId,
            courseId: enemy.courseId,
            enemyKind: enemy.kind,
            dungeonRunId: run.id,
            enemyId: enemy.id,
          },
          trx,
        );

        if (drop) {
          awardedDrop = {
            id: drop.id,
            slot: drop.slot,
            courseId: drop.courseId,
            resistancePercent: drop.resistancePercent,
            location: drop.location,
          };
        }
      }

      await this.dungeonRepository.updateRun(run.id, runPatch, trx);

      const refreshedStateRaw = await this.dungeonRepository.getRunState(run.id, trx);
      if (!refreshedStateRaw) {
        throw new InternalServerErrorException("Nie udało się odświeżyć stanu rozgrywki");
      }
      const refreshedState = this.serializeRunState(refreshedStateRaw as unknown as DungeonRunState);

      let totalXp: number | undefined;
      if (xpAwarded > 0) {
        const profile = await this.dungeonRepository.getGameProfile(run.userId, trx);
        totalXp = profile?.xp;
      }

      const outcome: AnswerQuestionOutcome = {
        encounterId: encounter.id,
        enemyId: enemy.id,
        questionId: payload.questionId,
        isCorrect,
        playerHp: hpAfter,
        enemyHp: enemyHpAfter,
        enemyMaxHp,
        runStatus,
        enemyState:
          playerDefeated ? "player_defeated" : enemyDefeated ? "defeated" : "in_progress",
        explanation: question.explanation ?? undefined,
        xpAwarded: xpAwarded || undefined,
        totalXp,
        firstDefeatBonus: firstDefeatBonus || undefined,
        resistanceApplied,
        itemDrop: awardedDrop,
      };

      return {
        state: refreshedState,
        outcome,
      };
    });
  }

  async getRunReviewTopics(userId: UUIDType, runId: UUIDType): Promise<DungeonReviewResponse> {
    const run = await this.dungeonRepository.findRunContext(runId);
    if (!run) {
      throw new NotFoundException("Nie znaleziono wskazanego podejścia");
    }
    if (run.userId !== userId) {
      throw new ForbiddenException("To podejście nie należy do zalogowanego użytkownika");
    }
    if (run.status !== "won" && run.status !== "lost") {
      throw new BadRequestException("To podejście nie zostało jeszcze zakończone");
    }

    const reviewData = await this.dungeonRepository.listRunReviewTopics(runId);

    return {
      runId,
      status: run.status as RunStatus,
      totalWrongAnswers: reviewData.totalWrongAnswers,
      topics: reviewData.topics,
    };
  }

  private async createRunWithEncounters(
    dungeonId: UUIDType,
    startingHp: number,
    attempt: number,
    dbInstance: DatabasePg,
  ) {
    const enemies = await this.dungeonRepository.listDungeonEnemies(dungeonId, dbInstance);
    if (!enemies.length) {
      throw new InternalServerErrorException("Brak przeciwników przypisanych do dungeonu");
    }

    const run = await this.dungeonRepository.createDungeonRun(
      dungeonId,
      attempt,
      startingHp,
      dbInstance,
    );
    await this.dungeonRepository.createRunEncounters(run.id, enemies, dbInstance);
    return run;
  }

  private serializeRunState(state: DungeonRunState): DungeonRunState {
    return {
      ...state,
      startedAt: state.startedAt ? new Date(state.startedAt).toISOString() : new Date().toISOString(),
      finishedAt: state.finishedAt ? new Date(state.finishedAt).toISOString() : null,
      encounters: state.encounters.map((encounter) => ({
        ...encounter,
        startedAt: encounter.startedAt ? new Date(encounter.startedAt).toISOString() : null,
        finishedAt: encounter.finishedAt ? new Date(encounter.finishedAt).toISOString() : null,
      })),
    };
  }
}
