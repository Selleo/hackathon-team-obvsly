import { Inject, Injectable } from "@nestjs/common";
import { and, asc, desc, eq, inArray, isNotNull, or, sql } from "drizzle-orm";

import { DatabasePg, type UUIDType } from "src/common";
import {
  chapters,
  courses,
  dailyDungeons,
  dungeonEnemies,
  dungeonRuns,
  enemyQuestions,
  enemyTemplates,
  gameProfiles,
  questionOptions,
  runAnswers,
  runEncounters,
  studentCourses,
  studentLessonProgress,
  lessons,
  xpTransactions,
  userEnemyFirstDefeats,
} from "src/storage/schema";

import type {
  CourseEnrollmentSummary,
  DungeonEnemyResponse,
  DungeonQuestionResponse,
  DungeonReviewData,
  DungeonReviewLesson,
  DungeonReviewTopic,
  EncounterState,
  EnemyKind,
  EnemyPlan,
  EnemyQuestionInsertPayload,
  GeneratedQuestionOption,
  LessonProgressContext,
  QuestionDifficulty,
  RunStatus,
} from "./dungeon.types";

type RunEncounterRecord = {
  id: UUIDType;
  runId: UUIDType;
  dungeonEnemyId: UUIDType;
  order: number;
  state: EncounterState;
  correctCount: number;
  wrongCount: number;
  damageTaken: number;
  startedAt: Date | null;
  finishedAt: Date | null;
};

@Injectable()
export class DungeonRepository {
  constructor(@Inject("DB") private readonly db: DatabasePg) {}

  private parseJsonValue<T>(value: unknown): T | null {
    if (!value) return null;
    if (typeof value === "string") {
      try {
        return JSON.parse(value) as T;
      } catch {
        return null;
      }
    }
    return value as T;
  }

  async getUserEnrollments(
    userId: UUIDType,
    dbInstance: DatabasePg = this.db,
  ): Promise<CourseEnrollmentSummary[]> {
    return dbInstance
      .select({
        courseId: courses.id,
        title: courses.title,
        description: sql<string | null>`${courses.description}`,
        finishedChapterCount: studentCourses.finishedChapterCount,
        chapterCount: courses.chapterCount,
        progress: sql<string | null>`${studentCourses.progress}`,
        updatedAt: studentCourses.updatedAt,
      })
      .from(studentCourses)
      .innerJoin(courses, eq(courses.id, studentCourses.courseId))
      .where(eq(studentCourses.studentId, userId));
  }

  async getLessonProgressForCourses(
    userId: UUIDType,
    courseIds: UUIDType[],
    dbInstance: DatabasePg = this.db,
  ): Promise<LessonProgressContext[]> {
    if (!courseIds.length) return [];

    const rows = await dbInstance
      .select({
        lessonId: lessons.id,
        courseId: chapters.courseId,
        chapterId: chapters.id,
        chapterTitle: chapters.title,
        lessonTitle: lessons.title,
        lessonDescription: sql<string | null>`${lessons.description}`,
        completedAt: studentLessonProgress.completedAt,
        updatedAt: studentLessonProgress.updatedAt,
        isStarted: studentLessonProgress.isStarted,
      })
      .from(studentLessonProgress)
      .innerJoin(lessons, eq(lessons.id, studentLessonProgress.lessonId))
      .innerJoin(chapters, eq(chapters.id, lessons.chapterId))
      .where(
        and(
          eq(studentLessonProgress.studentId, userId),
          inArray(chapters.courseId, courseIds),
          or(isNotNull(studentLessonProgress.completedAt), eq(studentLessonProgress.isStarted, true)),
        ),
      );

    return rows.map((row) => ({
      lessonId: row.lessonId,
      courseId: row.courseId,
      chapterId: row.chapterId,
      chapterTitle: row.chapterTitle,
      lessonTitle: row.lessonTitle,
      lessonDescription: row.lessonDescription,
      status: row.completedAt ? "completed" : "in_progress",
      lastInteractionAt: row.updatedAt ?? row.completedAt ?? new Date().toISOString(),
    }));
  }

  async findEnemyTemplate(
    courseId: UUIDType,
    kind: EnemyKind,
    dbInstance: DatabasePg = this.db,
  ) {
    const [template] = await dbInstance
      .select({
        id: enemyTemplates.id,
        kind: enemyTemplates.kind,
        baseDamageOnFail: enemyTemplates.baseDamageOnFail,
        baseXpReward: enemyTemplates.baseXpReward,
      })
      .from(enemyTemplates)
      .where(and(eq(enemyTemplates.categoryId, courseId), eq(enemyTemplates.kind, kind)));

    return template;
  }

  async createEnemyTemplate(
    courseId: UUIDType,
    kind: EnemyKind,
    meta: Record<string, unknown>,
    dbInstance: DatabasePg = this.db,
  ) {
    const baseDamageOnFail = kind === "boss" ? 2 : 1;
    const baseXpReward = kind === "boss" ? 50 : 20;

    const [template] = await dbInstance
      .insert(enemyTemplates)
      .values({
        categoryId: courseId,
        name: `${kind === "boss" ? "Boss" : "Mob"} template for ${courseId}`,
        kind,
        baseDamageOnFail,
        baseXpReward,
        meta,
      })
      .returning({
        id: enemyTemplates.id,
        baseDamageOnFail: enemyTemplates.baseDamageOnFail,
        baseXpReward: enemyTemplates.baseXpReward,
      });

    return template;
  }

  async findDungeonForDate(userId: UUIDType, forDate: Date, dbInstance: DatabasePg = this.db) {
    const forDateValue = forDate.toISOString().split("T")[0]!;
    const [dungeon] = await dbInstance
      .select({
        id: dailyDungeons.id,
        userId: dailyDungeons.userId,
        forDate: dailyDungeons.forDate,
        status: dailyDungeons.status,
        maxHp: dailyDungeons.maxHp,
      })
      .from(dailyDungeons)
      .where(and(eq(dailyDungeons.userId, userId), eq(dailyDungeons.forDate, forDateValue)));

    return dungeon;
  }

  async createDungeon(
    userId: UUIDType,
    forDate: Date,
    maxHp: number,
    dbInstance: DatabasePg = this.db,
  ) {
    const forDateValue = forDate.toISOString().split("T")[0]!;
    const [dungeon] = await dbInstance
      .insert(dailyDungeons)
      .values({
        userId,
        forDate: forDateValue,
        maxHp,
      })
      .returning({
        id: dailyDungeons.id,
        userId: dailyDungeons.userId,
        forDate: dailyDungeons.forDate,
        status: dailyDungeons.status,
        maxHp: dailyDungeons.maxHp,
      });

    return dungeon;
  }

  async deleteDungeonForDate(
    userId: UUIDType,
    forDate: Date,
    dbInstance: DatabasePg = this.db,
  ): Promise<void> {
    const forDateValue = forDate.toISOString().split("T")[0]!;

    await dbInstance
      .delete(dailyDungeons)
      .where(and(eq(dailyDungeons.userId, userId), eq(dailyDungeons.forDate, forDateValue)));
  }

  async insertDungeonEnemies(
    dungeonId: UUIDType,
    enemies: EnemyPlan[],
    dbInstance: DatabasePg = this.db,
  ) {
    if (!enemies.length) return [];

    const rows = enemies.map((enemy, index) => ({
      dungeonId,
      position: index + 1,
      kind: enemy.kind,
      templateId: enemy.templateId,
      categoryId: enemy.courseId,
      damageOnFail: enemy.damageOnFail,
      xpReward: enemy.xpReward,
      meta: {
        courseTitle: enemy.courseTitle,
        description: enemy.description,
      },
    }));

    const inserted = await dbInstance
      .insert(dungeonEnemies)
      .values(rows)
      .returning({
        id: dungeonEnemies.id,
        position: dungeonEnemies.position,
        kind: dungeonEnemies.kind,
        categoryId: dungeonEnemies.categoryId,
      });

    return inserted;
  }

  async insertEnemyQuestions(
    enemyId: UUIDType,
    questions: EnemyQuestionInsertPayload[],
    dbInstance: DatabasePg = this.db,
  ) {
    for (const question of questions) {
      const [createdQuestion] = await dbInstance
        .insert(enemyQuestions)
        .values({
          dungeonEnemyId: enemyId,
          content: question.question,
          explanation: question.explanation,
          difficulty: question.difficulty,
          origin: {
            generator: "dungeon-service@v1",
            status: question.status,
            lessonTitle: question.lessonTitle,
            chapterTitle: question.chapterTitle,
          },
          lmsRef: {
            lessonId: question.lessonId,
            chapterId: question.chapterId,
          },
        })
        .returning({ id: enemyQuestions.id });

      await dbInstance.insert(questionOptions).values(
        question.answers.map((answer) => ({
          questionId: createdQuestion.id,
          label: answer.label,
          content: answer.content,
          isCorrect: answer.isCorrect,
        })),
      );
    }
  }

  async getDungeonPayload(dungeonId: UUIDType, dbInstance: DatabasePg = this.db) {
    const [dungeon] = await dbInstance
      .select({
        id: dailyDungeons.id,
        userId: dailyDungeons.userId,
        forDate: dailyDungeons.forDate,
        status: dailyDungeons.status,
        maxHp: dailyDungeons.maxHp,
      })
      .from(dailyDungeons)
      .where(eq(dailyDungeons.id, dungeonId));

    if (!dungeon) return null;

    const enemies = await dbInstance
      .select({
        id: dungeonEnemies.id,
        position: dungeonEnemies.position,
        kind: sql<EnemyKind>`${dungeonEnemies.kind}`,
        courseId: dungeonEnemies.categoryId,
        xpReward: dungeonEnemies.xpReward,
        damageOnFail: dungeonEnemies.damageOnFail,
        courseTitle: courses.title,
      })
      .from(dungeonEnemies)
      .leftJoin(courses, eq(courses.id, dungeonEnemies.categoryId))
      .where(eq(dungeonEnemies.dungeonId, dungeonId))
      .orderBy(asc(dungeonEnemies.position));

    const enemyIds = enemies.map((enemy) => enemy.id);
    if (!enemyIds.length) {
      return { ...dungeon, enemies: [] };
    }

    const questions = await dbInstance
      .select({
        id: enemyQuestions.id,
        enemyId: enemyQuestions.dungeonEnemyId,
        question: enemyQuestions.content,
        explanation: enemyQuestions.explanation,
        difficulty: sql<string>`${enemyQuestions.difficulty}`,
        lmsRef: sql<Record<string, unknown> | null>`${enemyQuestions.lmsRef}`,
      })
      .from(enemyQuestions)
      .where(inArray(enemyQuestions.dungeonEnemyId, enemyIds))
      .orderBy(asc(enemyQuestions.createdAt));

    const questionIds = questions.map((question) => question.id);

    const optionRows: Array<{
      questionId: UUIDType;
      label: string;
      content: string;
      isCorrect: boolean;
    }> = questionIds.length
      ? await dbInstance
          .select({
            questionId: questionOptions.questionId,
            label: questionOptions.label,
            content: questionOptions.content,
            isCorrect: questionOptions.isCorrect,
          })
          .from(questionOptions)
          .where(inArray(questionOptions.questionId, questionIds))
          .orderBy(asc(questionOptions.label))
      : [];

    const optionMap = optionRows.reduce<Record<string, GeneratedQuestionOption[]>>((acc, option) => {
      const normalized: GeneratedQuestionOption = {
        label: option.label as GeneratedQuestionOption["label"],
        content: option.content,
        isCorrect: option.isCorrect,
      };
      acc[option.questionId] = acc[option.questionId] ? [...acc[option.questionId], normalized] : [normalized];
      return acc;
    }, {});

    const questionMap = questions.reduce<Record<string, DungeonQuestionResponse[]>>((acc, question) => {
      const lmsRef = this.parseJsonValue<{ lessonId?: UUIDType }>(question.lmsRef);
      const lessonId = lmsRef?.lessonId;
      if (!lessonId) {
        return acc;
      }

      const optionsForQuestion = optionMap[question.id] ?? [];
      const enriched: DungeonQuestionResponse = {
        id: question.id,
        lessonId,
        question: question.question,
        explanation: question.explanation ?? undefined,
        difficulty: question.difficulty as QuestionDifficulty,
        answers: optionsForQuestion,
        options: optionsForQuestion,
      };

      acc[question.enemyId] = acc[question.enemyId] ? [...acc[question.enemyId], enriched] : [enriched];
      return acc;
    }, {});

    const normalizedEnemies: DungeonEnemyResponse[] = enemies.map((enemy) => ({
      id: enemy.id,
      position: enemy.position,
      kind: enemy.kind,
      courseId: enemy.courseId,
      courseTitle: enemy.courseTitle ?? undefined,
      xpReward: enemy.xpReward,
      damageOnFail: enemy.damageOnFail,
      questions: questionMap[enemy.id] ?? [],
    }));

    return {
      ...dungeon,
      enemies: normalizedEnemies,
    };
  }

  async listDungeonEnemies(
    dungeonId: UUIDType,
    dbInstance: DatabasePg = this.db,
  ): Promise<
    Array<{
      id: UUIDType;
      position: number;
      kind: EnemyKind;
      templateId: UUIDType | null;
      courseId: UUIDType;
      xpReward: number;
      damageOnFail: number;
    }>
  > {
    return dbInstance
      .select({
        id: dungeonEnemies.id,
        position: dungeonEnemies.position,
        kind: sql<EnemyKind>`${dungeonEnemies.kind}`,
        templateId: dungeonEnemies.templateId,
        courseId: dungeonEnemies.categoryId,
        xpReward: dungeonEnemies.xpReward,
        damageOnFail: dungeonEnemies.damageOnFail,
      })
      .from(dungeonEnemies)
      .where(eq(dungeonEnemies.dungeonId, dungeonId))
      .orderBy(asc(dungeonEnemies.position));
  }

  async findDungeonEnemyById(
    enemyId: UUIDType,
    dbInstance: DatabasePg = this.db,
  ): Promise<
    | {
        id: UUIDType;
        dungeonId: UUIDType;
        position: number;
        kind: EnemyKind;
        templateId: UUIDType | null;
        courseId: UUIDType;
        xpReward: number;
        damageOnFail: number;
      }
    | null
  > {
    const [enemy] = await dbInstance
      .select({
        id: dungeonEnemies.id,
        dungeonId: dungeonEnemies.dungeonId,
        position: dungeonEnemies.position,
        kind: sql<EnemyKind>`${dungeonEnemies.kind}`,
        templateId: dungeonEnemies.templateId,
        courseId: dungeonEnemies.categoryId,
        xpReward: dungeonEnemies.xpReward,
        damageOnFail: dungeonEnemies.damageOnFail,
      })
      .from(dungeonEnemies)
      .where(eq(dungeonEnemies.id, enemyId));

    return enemy ?? null;
  }

  async findLatestRunForDungeon(dungeonId: UUIDType, dbInstance: DatabasePg = this.db) {
    const [run] = await dbInstance
      .select({
        id: dungeonRuns.id,
        dungeonId: dungeonRuns.dungeonId,
        attempt: dungeonRuns.attempt,
        status: dungeonRuns.status,
        startingHp: dungeonRuns.startingHp,
        currentHp: dungeonRuns.currentHp,
        startedAt: dungeonRuns.startedAt,
        finishedAt: dungeonRuns.finishedAt,
      })
      .from(dungeonRuns)
      .where(eq(dungeonRuns.dungeonId, dungeonId))
      .orderBy(desc(dungeonRuns.attempt))
      .limit(1);

    return run ?? null;
  }

  async createDungeonRun(
    dungeonId: UUIDType,
    attempt: number,
    startingHp: number,
    dbInstance: DatabasePg = this.db,
  ) {
    const [run] = await dbInstance
      .insert(dungeonRuns)
      .values({
        dungeonId,
        attempt,
        status: "in_progress",
        startingHp,
        currentHp: startingHp,
      })
      .returning({
        id: dungeonRuns.id,
        dungeonId: dungeonRuns.dungeonId,
        attempt: dungeonRuns.attempt,
        status: dungeonRuns.status,
        startingHp: dungeonRuns.startingHp,
        currentHp: dungeonRuns.currentHp,
        startedAt: dungeonRuns.startedAt,
        finishedAt: dungeonRuns.finishedAt,
      });

    return run;
  }

  async findRunContext(runId: UUIDType, dbInstance: DatabasePg = this.db) {
    const [run] = await dbInstance
      .select({
        id: dungeonRuns.id,
        dungeonId: dungeonRuns.dungeonId,
        attempt: dungeonRuns.attempt,
        status: dungeonRuns.status,
        startingHp: dungeonRuns.startingHp,
        currentHp: dungeonRuns.currentHp,
        startedAt: dungeonRuns.startedAt,
        finishedAt: dungeonRuns.finishedAt,
        userId: dailyDungeons.userId,
        maxHp: dailyDungeons.maxHp,
        forDate: dailyDungeons.forDate,
      })
      .from(dungeonRuns)
      .innerJoin(dailyDungeons, eq(dailyDungeons.id, dungeonRuns.dungeonId))
      .where(eq(dungeonRuns.id, runId));

    return run ?? null;
  }

  async createRunEncounters(
    runId: UUIDType,
    enemies: Array<{ id: UUIDType; position: number }>,
    dbInstance: DatabasePg = this.db,
  ) {
    if (!enemies.length) return [];

    const now = new Date();
    return dbInstance
      .insert(runEncounters)
      .values(
        enemies.map((enemy, index) => ({
          runId,
          dungeonEnemyId: enemy.id,
          order: enemy.position,
          state: (index === 0 ? "in_progress" : "pending") as EncounterState,
          startedAt: index === 0 ? now : null,
        })),
      )
      .returning({
        id: runEncounters.id,
        dungeonEnemyId: runEncounters.dungeonEnemyId,
        order: runEncounters.order,
        state: runEncounters.state,
      });
  }

  async getRunState(runId: UUIDType, dbInstance: DatabasePg = this.db) {
    const [run] = await dbInstance
      .select({
        id: dungeonRuns.id,
        dungeonId: dungeonRuns.dungeonId,
        attempt: dungeonRuns.attempt,
        status: dungeonRuns.status,
        startingHp: dungeonRuns.startingHp,
        currentHp: dungeonRuns.currentHp,
        startedAt: dungeonRuns.startedAt,
        finishedAt: dungeonRuns.finishedAt,
        userId: dailyDungeons.userId,
      })
      .from(dungeonRuns)
      .innerJoin(dailyDungeons, eq(dailyDungeons.id, dungeonRuns.dungeonId))
      .where(eq(dungeonRuns.id, runId));

    if (!run) return null;

    const encounters = await dbInstance
      .select({
        id: runEncounters.id,
        runId: runEncounters.runId,
        dungeonEnemyId: runEncounters.dungeonEnemyId,
        order: runEncounters.order,
        state: runEncounters.state,
        correctCount: runEncounters.correctCount,
        wrongCount: runEncounters.wrongCount,
        damageTaken: runEncounters.damageTaken,
        startedAt: runEncounters.startedAt,
        finishedAt: runEncounters.finishedAt,
      })
      .from(runEncounters)
      .where(eq(runEncounters.runId, runId))
      .orderBy(asc(runEncounters.order));

    return {
      ...run,
      encounters,
    };
  }

  async updateRun(
    runId: UUIDType,
    patch: Partial<{
      status: RunStatus;
      currentHp: number;
      finishedAt: Date | null;
      meta: Record<string, unknown>;
    }>,
    dbInstance: DatabasePg = this.db,
  ) {
    const [updated] = await dbInstance
      .update(dungeonRuns)
      .set(patch)
      .where(eq(dungeonRuns.id, runId))
      .returning({
        id: dungeonRuns.id,
        status: dungeonRuns.status,
        currentHp: dungeonRuns.currentHp,
        finishedAt: dungeonRuns.finishedAt,
      });

    return updated;
  }

  async updateEncounter(
    encounterId: UUIDType,
    patch: Partial<{
      state: EncounterState;
      correctCount: number;
      wrongCount: number;
      damageTaken: number;
      startedAt: Date | null;
      finishedAt: Date | null;
    }>,
    dbInstance: DatabasePg = this.db,
  ) {
    const [updated] = await dbInstance
      .update(runEncounters)
      .set(patch)
      .where(eq(runEncounters.id, encounterId))
      .returning({
        id: runEncounters.id,
        runId: runEncounters.runId,
        dungeonEnemyId: runEncounters.dungeonEnemyId,
        order: runEncounters.order,
        state: runEncounters.state,
        correctCount: runEncounters.correctCount,
        wrongCount: runEncounters.wrongCount,
        damageTaken: runEncounters.damageTaken,
      });

    return updated;
  }

  async findEncounterById(
    encounterId: UUIDType,
    dbInstance: DatabasePg = this.db,
  ) {
    const [encounter] = await dbInstance
      .select({
        id: runEncounters.id,
        runId: runEncounters.runId,
        dungeonEnemyId: runEncounters.dungeonEnemyId,
        order: runEncounters.order,
        state: runEncounters.state,
        correctCount: runEncounters.correctCount,
        wrongCount: runEncounters.wrongCount,
        damageTaken: runEncounters.damageTaken,
        startedAt: runEncounters.startedAt,
        finishedAt: runEncounters.finishedAt,
      })
      .from(runEncounters)
      .where(eq(runEncounters.id, encounterId));

    return encounter ?? null;
  }

  async findEncounterByIdForUpdate(
    encounterId: UUIDType,
    dbInstance: DatabasePg = this.db,
  ) {
    const rows = (await dbInstance.execute(sql`
      SELECT
        ${runEncounters.id} AS "id",
        ${runEncounters.runId} AS "runId",
        ${runEncounters.dungeonEnemyId} AS "dungeonEnemyId",
        ${runEncounters.order} AS "order",
        ${runEncounters.state} AS "state",
        ${runEncounters.correctCount} AS "correctCount",
        ${runEncounters.wrongCount} AS "wrongCount",
        ${runEncounters.damageTaken} AS "damageTaken",
        ${runEncounters.startedAt} AS "startedAt",
        ${runEncounters.finishedAt} AS "finishedAt"
      FROM ${runEncounters}
      WHERE ${runEncounters.id} = ${encounterId}
      FOR UPDATE
    `)) as RunEncounterRecord[] | undefined;

    if (!rows?.length) {
      return null;
    }

    const [encounter] = rows;
    return {
      id: encounter.id,
      runId: encounter.runId,
      dungeonEnemyId: encounter.dungeonEnemyId,
      order: encounter.order,
      state: encounter.state,
      correctCount: encounter.correctCount,
      wrongCount: encounter.wrongCount,
      damageTaken: encounter.damageTaken,
      startedAt: encounter.startedAt,
      finishedAt: encounter.finishedAt,
    };
  }

  async findNextEncounter(
    runId: UUIDType,
    currentOrder: number,
    dbInstance: DatabasePg = this.db,
  ) {
    const [encounter] = await dbInstance
      .select({
        id: runEncounters.id,
        runId: runEncounters.runId,
        dungeonEnemyId: runEncounters.dungeonEnemyId,
        order: runEncounters.order,
        state: runEncounters.state,
      })
      .from(runEncounters)
      .where(and(eq(runEncounters.runId, runId), sql`${runEncounters.order} > ${currentOrder}`))
      .orderBy(asc(runEncounters.order))
      .limit(1);

    return encounter ?? null;
  }

  async findActiveEncounter(runId: UUIDType, dbInstance: DatabasePg = this.db) {
    const [encounter] = await dbInstance
      .select({
        id: runEncounters.id,
        runId: runEncounters.runId,
        dungeonEnemyId: runEncounters.dungeonEnemyId,
        order: runEncounters.order,
        state: runEncounters.state,
        correctCount: runEncounters.correctCount,
        wrongCount: runEncounters.wrongCount,
      })
      .from(runEncounters)
      .where(and(eq(runEncounters.runId, runId), eq(runEncounters.state, "in_progress")))
      .orderBy(asc(runEncounters.order))
      .limit(1);

    return encounter ?? null;
  }

  async insertRunAnswer(
    payload: {
      encounterId: UUIDType;
      questionId: UUIDType;
      chosenOptionId: UUIDType;
      isCorrect: boolean;
      responseTimeMs?: number | null;
      hpBefore?: number | null;
      hpAfter?: number | null;
    },
    dbInstance: DatabasePg = this.db,
  ) {
    await dbInstance.insert(runAnswers).values(payload);
  }

  async hasEncounterAnswerForQuestion(
    encounterId: UUIDType,
    questionId: UUIDType,
    dbInstance: DatabasePg = this.db,
  ): Promise<boolean> {
    const [answer] = await dbInstance
      .select({ id: runAnswers.id })
      .from(runAnswers)
      .where(and(eq(runAnswers.encounterId, encounterId), eq(runAnswers.questionId, questionId)))
      .limit(1);

    return Boolean(answer);
  }

  async listEnemyQuestionIds(
    enemyId: UUIDType,
    dbInstance: DatabasePg = this.db,
  ): Promise<UUIDType[]> {
    const rows = await dbInstance
      .select({ id: enemyQuestions.id })
      .from(enemyQuestions)
      .where(eq(enemyQuestions.dungeonEnemyId, enemyId))
      .orderBy(asc(enemyQuestions.createdAt));

    return rows.map((row) => row.id);
  }

  async findEnemyQuestion(questionId: UUIDType, dbInstance: DatabasePg = this.db) {
    const [question] = await dbInstance
      .select({
        id: enemyQuestions.id,
        dungeonEnemyId: enemyQuestions.dungeonEnemyId,
        explanation: enemyQuestions.explanation,
        lmsRef: sql<Record<string, UUIDType> | null>`${enemyQuestions.lmsRef}`,
      })
      .from(enemyQuestions)
      .where(eq(enemyQuestions.id, questionId));

    return question ?? null;
  }

  async listRunReviewTopics(
    runId: UUIDType,
    dbInstance: DatabasePg = this.db,
  ): Promise<DungeonReviewData> {
    const rows = await dbInstance
      .select({
        questionId: runAnswers.questionId,
        answeredAt: runAnswers.answeredAt,
        lmsRef: sql<Record<string, UUIDType> | null>`${enemyQuestions.lmsRef}`,
        origin: sql<Record<string, unknown> | null>`${enemyQuestions.origin}`,
        courseId: dungeonEnemies.categoryId,
        courseTitle: sql<string | null>`${courses.title}`,
      })
      .from(runAnswers)
      .innerJoin(runEncounters, eq(runEncounters.id, runAnswers.encounterId))
      .innerJoin(enemyQuestions, eq(enemyQuestions.id, runAnswers.questionId))
      .innerJoin(dungeonEnemies, eq(dungeonEnemies.id, runEncounters.dungeonEnemyId))
      .leftJoin(courses, eq(courses.id, dungeonEnemies.categoryId))
      .where(and(eq(runEncounters.runId, runId), eq(runAnswers.isCorrect, false)))
      .orderBy(desc(runAnswers.answeredAt));

    type ChapterAccumulator = {
      chapterId: UUIDType;
      chapterTitle?: string;
      lessons: Map<UUIDType, DungeonReviewLesson>;
    };

    type CourseAccumulator = {
      courseId: UUIDType;
      courseTitle?: string;
      chapters: Map<UUIDType, ChapterAccumulator>;
    };

    const courseMap = new Map<UUIDType, CourseAccumulator>();
    let totalWrongAnswers = 0;

    for (const row of rows) {
      if (!row.courseId) continue;
      const lmsRef = this.parseJsonValue<{ lessonId?: UUIDType; chapterId?: UUIDType }>(row.lmsRef);
      if (!lmsRef?.lessonId || !lmsRef?.chapterId) {
        continue;
      }

      totalWrongAnswers += 1;
      const origin = this.parseJsonValue<{ lessonTitle?: string; chapterTitle?: string }>(row.origin);

      let courseEntry = courseMap.get(row.courseId);
      if (!courseEntry) {
        courseEntry = {
          courseId: row.courseId,
          courseTitle: row.courseTitle ?? undefined,
          chapters: new Map(),
        };
        courseMap.set(row.courseId, courseEntry);
      } else if (!courseEntry.courseTitle && row.courseTitle) {
        courseEntry.courseTitle = row.courseTitle;
      }

      let chapterEntry = courseEntry.chapters.get(lmsRef.chapterId);
      if (!chapterEntry) {
        chapterEntry = {
          chapterId: lmsRef.chapterId,
          chapterTitle: origin?.chapterTitle ?? undefined,
          lessons: new Map(),
        };
        courseEntry.chapters.set(lmsRef.chapterId, chapterEntry);
      } else if (!chapterEntry.chapterTitle && origin?.chapterTitle) {
        chapterEntry.chapterTitle = origin.chapterTitle;
      }

      let lessonEntry = chapterEntry.lessons.get(lmsRef.lessonId);
      if (!lessonEntry) {
        lessonEntry = {
          lessonId: lmsRef.lessonId,
          lessonTitle: origin?.lessonTitle ?? undefined,
          wrongAnswerCount: 0,
          questionIds: [],
          lastAnsweredAt: "",
        };
        chapterEntry.lessons.set(lmsRef.lessonId, lessonEntry);
      } else if (!lessonEntry.lessonTitle && origin?.lessonTitle) {
        lessonEntry.lessonTitle = origin.lessonTitle;
      }

      lessonEntry.wrongAnswerCount += 1;
      lessonEntry.questionIds.push(row.questionId);

      const answeredAtIso = row.answeredAt
        ? row.answeredAt instanceof Date
          ? row.answeredAt.toISOString()
          : new Date(row.answeredAt).toISOString()
        : new Date().toISOString();

      if (!lessonEntry.lastAnsweredAt || lessonEntry.lastAnsweredAt < answeredAtIso) {
        lessonEntry.lastAnsweredAt = answeredAtIso;
      }
    }

    const sortLessons = (lessons: DungeonReviewLesson[]) =>
      lessons.sort((a, b) => {
        if (b.wrongAnswerCount !== a.wrongAnswerCount) {
          return b.wrongAnswerCount - a.wrongAnswerCount;
        }
        return b.lastAnsweredAt.localeCompare(a.lastAnsweredAt);
      });

    const sumLessonCount = (lessons: DungeonReviewLesson[]) =>
      lessons.reduce((sum, lesson) => sum + lesson.wrongAnswerCount, 0);

    const topics: DungeonReviewTopic[] = Array.from(courseMap.values())
      .map((course) => {
        const chapters = Array.from(course.chapters.values()).map((chapter) => {
          const lessons = sortLessons(Array.from(chapter.lessons.values()));
          return {
            chapterId: chapter.chapterId,
            chapterTitle: chapter.chapterTitle,
            lessons,
          };
        });

        chapters.sort((a, b) => {
          const bCount = sumLessonCount(b.lessons);
          const aCount = sumLessonCount(a.lessons);
          if (bCount !== aCount) {
            return bCount - aCount;
          }
          const aTitle = a.chapterTitle ?? "";
          const bTitle = b.chapterTitle ?? "";
          return aTitle.localeCompare(bTitle);
        });

        return {
          courseId: course.courseId,
          courseTitle: course.courseTitle,
          chapters,
        };
      })
      .sort((a, b) => {
        const bCount = b.chapters.reduce((sum, chapter) => sum + sumLessonCount(chapter.lessons), 0);
        const aCount = a.chapters.reduce((sum, chapter) => sum + sumLessonCount(chapter.lessons), 0);
        if (bCount !== aCount) {
          return bCount - aCount;
        }
        const aTitle = a.courseTitle ?? "";
        const bTitle = b.courseTitle ?? "";
        return aTitle.localeCompare(bTitle);
      });

    return {
      totalWrongAnswers,
      topics,
    };
  }

  async findQuestionOptionByLabel(
    questionId: UUIDType,
    label: string,
    dbInstance: DatabasePg = this.db,
  ) {
    const [option] = await dbInstance
      .select({
        id: questionOptions.id,
        questionId: questionOptions.questionId,
        label: questionOptions.label,
        isCorrect: questionOptions.isCorrect,
      })
      .from(questionOptions)
      .where(and(eq(questionOptions.questionId, questionId), eq(questionOptions.label, label)));

    return option ?? null;
  }

  async ensureGameProfile(userId: UUIDType, dbInstance: DatabasePg = this.db) {
    const [existing] = await dbInstance
      .select({
        id: gameProfiles.id,
        userId: gameProfiles.userId,
        xp: gameProfiles.xp,
        gold: gameProfiles.gold,
        level: gameProfiles.level,
        skillPoints: gameProfiles.skillPoints,
      })
      .from(gameProfiles)
      .where(eq(gameProfiles.userId, userId));

    if (existing) return existing;

    const [created] = await dbInstance
      .insert(gameProfiles)
      .values({
        userId,
        xp: 0,
        gold: 0,
        level: 1,
        skillPoints: 0,
      })
      .returning({
        id: gameProfiles.id,
        userId: gameProfiles.userId,
        xp: gameProfiles.xp,
        gold: gameProfiles.gold,
        level: gameProfiles.level,
        skillPoints: gameProfiles.skillPoints,
      });

    return created;
  }

  async getGameProfile(userId: UUIDType, dbInstance: DatabasePg = this.db) {
    const [profile] = await dbInstance
      .select({
        id: gameProfiles.id,
        userId: gameProfiles.userId,
        xp: gameProfiles.xp,
        gold: gameProfiles.gold,
        level: gameProfiles.level,
        skillPoints: gameProfiles.skillPoints,
      })
      .from(gameProfiles)
      .where(eq(gameProfiles.userId, userId));

    return profile ?? null;
  }

  async addXpTransaction(
    payload: {
      userId: UUIDType;
      amount: number;
      source: "quest" | "first_defeat" | "admin" | "other";
      enemyTemplateId?: UUIDType | null;
      dungeonRunId?: UUIDType | null;
      meta?: Record<string, unknown>;
    },
    dbInstance: DatabasePg = this.db,
  ) {
    await dbInstance
      .update(gameProfiles)
      .set({ xp: sql`${gameProfiles.xp} + ${payload.amount}` })
      .where(eq(gameProfiles.userId, payload.userId));

    const [transaction] = await dbInstance
      .insert(xpTransactions)
      .values({
        userId: payload.userId,
        amount: payload.amount,
        source: payload.source,
        enemyTemplateId: payload.enemyTemplateId,
        dungeonRunId: payload.dungeonRunId,
        meta: payload.meta,
      })
      .returning({
        id: xpTransactions.id,
        amount: xpTransactions.amount,
        source: xpTransactions.source,
      });

    return transaction;
  }

  async recordFirstDefeat(
    payload: { userId: UUIDType; enemyTemplateId: UUIDType; dungeonRunId: UUIDType },
    dbInstance: DatabasePg = this.db,
  ) {
    const [record] = await dbInstance
      .insert(userEnemyFirstDefeats)
      .values({
        userId: payload.userId,
        enemyTemplateId: payload.enemyTemplateId,
        dungeonRunId: payload.dungeonRunId,
      })
      .onConflictDoNothing()
      .returning({
        id: userEnemyFirstDefeats.id,
      });

    return record ?? null;
  }
}
