import { Inject, Injectable } from "@nestjs/common";
import { and, asc, eq, inArray, isNotNull, or, sql } from "drizzle-orm";

import { DatabasePg, type UUIDType } from "src/common";
import {
  chapters,
  courses,
  dailyDungeons,
  dungeonEnemies,
  enemyQuestions,
  enemyTemplates,
  questionOptions,
  studentCourses,
  studentLessonProgress,
  lessons,
} from "src/storage/schema";

import type {
  CourseEnrollmentSummary,
  DungeonEnemyResponse,
  DungeonQuestionResponse,
  EnemyKind,
  EnemyPlan,
  EnemyQuestionInsertPayload,
  GeneratedQuestionOption,
  LessonProgressContext,
  QuestionDifficulty,
} from "./dungeon.types";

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
}
