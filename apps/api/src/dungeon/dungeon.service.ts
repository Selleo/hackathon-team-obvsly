import { BadRequestException, Injectable, InternalServerErrorException, Logger } from "@nestjs/common";
import { DUNGEON_COMBAT } from "@repo/shared";
import { startOfDay } from "date-fns";

import { DungeonQuestionFactory } from "./dungeon-question.factory";
import { DungeonRepository } from "./dungeon.repository";

import type {
  CourseEnrollmentSummary,
  DungeonResponse,
  EnemyKind,
  EnemyPlan,
  EnemyQuestionInsertPayload,
  LessonProgressContext,
} from "./dungeon.types";
import type { UUIDType } from "src/common";

const REQUIRED_ENEMY_COUNT = 4;
const MOB_COUNT = 3;
const QUESTION_COUNT_PER_ENEMY = DUNGEON_COMBAT.questionsPerEnemy;

@Injectable()
export class DungeonService {
  private readonly logger = new Logger(DungeonService.name);

  constructor(
    private readonly dungeonRepository: DungeonRepository,
    private readonly dungeonQuestionFactory: DungeonQuestionFactory,
  ) {}

  async getToday(userId: UUIDType, referenceDate = new Date()) {
    const forDate = startOfDay(referenceDate);
    const existingDungeon = await this.dungeonRepository.findDungeonForDate(userId, forDate);
    if (!existingDungeon) {
      throw new BadRequestException("Dungeon nie został jeszcze wygenerowany");
    }

    const payload = await this.dungeonRepository.getDungeonPayload(existingDungeon.id);
    if (!payload) {
      throw new InternalServerErrorException("Nie udało się pobrać danych dungeonu");
    }

    return payload;
  }

  async generateForUser(
    userId: UUIDType,
    referenceDate = new Date(),
    options?: { force?: boolean },
  ): Promise<DungeonResponse> {
    const forDate = startOfDay(referenceDate);

    if (!options?.force) {
      const existingDungeon = await this.dungeonRepository.findDungeonForDate(userId, forDate);
      if (existingDungeon) {
        const payload = await this.dungeonRepository.getDungeonPayload(existingDungeon.id);
        if (payload) return payload;
      }
    }

    return this.createDungeonForUser(userId, forDate);
  }

  async regenerateForUser(userId: UUIDType, referenceDate = new Date()) {
    const forDate = startOfDay(referenceDate);
    await this.dungeonRepository.deleteDungeonForDate(userId, forDate);
    return this.generateForUser(userId, referenceDate, { force: true });
  }

  private async createDungeonForUser(userId: UUIDType, forDate: Date) {
    const enrollments = await this.dungeonRepository.getUserEnrollments(userId);
    if (!enrollments.length) {
      throw new BadRequestException("Użytkownik nie jest zapisany na żaden kurs");
    }

    const lessons = await this.dungeonRepository.getLessonProgressForCourses(
      userId,
      enrollments.map((course) => course.courseId),
    );

    const lessonMap = this.groupLessonsByCourse(lessons);
    const viableCourses = enrollments.filter((course) => (lessonMap.get(course.courseId) ?? []).length);

    if (!viableCourses.length) {
      throw new BadRequestException(
        "Brak rozpoczętych lub ukończonych lekcji. Przejdź najpierw materiał, aby odblokować dungeon.",
      );
    }

    const templateMap = await this.ensureTemplates(viableCourses);
    const enemyPlan = this.buildEnemyPlan(viableCourses, templateMap);

    if (enemyPlan.length !== REQUIRED_ENEMY_COUNT) {
      throw new InternalServerErrorException("Nie udało się przygotować pełnego zestawu przeciwników");
    }

    const enemyQuestionPayloads = await this.generateQuestionsForEnemies(enemyPlan, lessonMap);

    const dungeon = await this.dungeonRepository.createDungeon(userId, forDate, 5);
    const insertedEnemies = await this.dungeonRepository.insertDungeonEnemies(dungeon.id, enemyPlan);

    for (let index = 0; index < insertedEnemies.length; index += 1) {
      const enemy = insertedEnemies[index];
      const payload = enemyQuestionPayloads[index];
      if (!enemy || !payload) continue;

      await this.dungeonRepository.insertEnemyQuestions(enemy.id, payload);
    }

    const payload = await this.dungeonRepository.getDungeonPayload(dungeon.id);
    if (!payload) {
      throw new InternalServerErrorException("Nie udało się pobrać danych wygenerowanego dungeonu");
    }
    return payload;
  }

  private groupLessonsByCourse(lessons: LessonProgressContext[]) {
    return lessons.reduce<Map<UUIDType, LessonProgressContext[]>>((acc, lesson) => {
      acc.set(lesson.courseId, [...(acc.get(lesson.courseId) ?? []), lesson]);
      return acc;
    }, new Map());
  }

  private async ensureTemplates(courses: CourseEnrollmentSummary[]) {
    const templateMap = new Map<UUIDType, Record<EnemyKind, { id: UUIDType; damage: number; xp: number }>>();

    for (const course of courses) {
      const mobTemplate =
        (await this.dungeonRepository.findEnemyTemplate(course.courseId, "mob")) ??
        (await this.dungeonRepository.createEnemyTemplate(course.courseId, "mob", {
          courseTitle: course.title,
        }));

      const bossTemplate =
        (await this.dungeonRepository.findEnemyTemplate(course.courseId, "boss")) ??
        (await this.dungeonRepository.createEnemyTemplate(course.courseId, "boss", {
          courseTitle: course.title,
        }));

      templateMap.set(course.courseId, {
        mob: {
          id: mobTemplate.id,
          damage: mobTemplate.baseDamageOnFail,
          xp: mobTemplate.baseXpReward,
        },
        boss: {
          id: bossTemplate.id,
          damage: bossTemplate.baseDamageOnFail,
          xp: bossTemplate.baseXpReward,
        },
      } as Record<EnemyKind, { id: UUIDType; damage: number; xp: number }>);
    }

    return templateMap;
  }

  private buildEnemyPlan(
    courses: CourseEnrollmentSummary[],
    templateMap: Map<UUIDType, Record<EnemyKind, { id: UUIDType; damage: number; xp: number }>>,
  ) {
    const sortedCourses = [...courses].sort((a, b) => {
      const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      return bTime - aTime;
    });

    const mobSources: CourseEnrollmentSummary[] = [];
    for (let i = 0; i < MOB_COUNT; i += 1) {
      mobSources.push(sortedCourses[i % sortedCourses.length]);
    }

    const bossSource = sortedCourses[0];

    const plan: EnemyPlan[] = [];

    mobSources.forEach((course) => plan.push(this.createEnemyPlanEntry(course, "mob", templateMap)));
    plan.push(this.createEnemyPlanEntry(bossSource, "boss", templateMap));

    return plan;
  }

  private createEnemyPlanEntry(
    course: CourseEnrollmentSummary,
    kind: EnemyKind,
    templateMap: Map<UUIDType, Record<EnemyKind, { id: UUIDType; damage: number; xp: number }>>,
  ): EnemyPlan {
    const templates = templateMap.get(course.courseId);
    if (!templates) {
      throw new InternalServerErrorException("Brak szablonu przeciwnika dla kursu");
    }

    const template = templates[kind];
    if (!template) {
      throw new InternalServerErrorException("Nie udało się pobrać danych szablonu przeciwnika");
    }

    return {
      courseId: course.courseId,
      courseTitle: course.title,
      description: course.description,
      kind,
      templateId: template.id,
      damageOnFail: template.damage,
      xpReward: template.xp,
    };
  }

  private async generateQuestionsForEnemies(
    enemyPlan: EnemyPlan[],
    lessonMap: Map<UUIDType, LessonProgressContext[]>,
  ) {
    const payloads: EnemyQuestionInsertPayload[][] = [];

    for (const plan of enemyPlan) {
      const lessons = lessonMap.get(plan.courseId) ?? [];
      if (!lessons.length) {
        throw new BadRequestException("Brak materiałów do wygenerowania pytań dla wybranego kursu");
      }

      try {
        const generatedQuestions = await this.dungeonQuestionFactory.generateQuestions({
          enemyKind: plan.kind,
          courseTitle: plan.courseTitle,
          lessons,
        });

        if (generatedQuestions.length !== QUESTION_COUNT_PER_ENEMY) {
          throw new Error("Niepoprawna liczba pytań zwrócona przez model AI");
        }

        const contextMap = lessons.reduce<Record<string, LessonProgressContext>>((acc, lesson) => {
          acc[lesson.lessonId] = lesson;
          return acc;
        }, {});

        const insertPayload: EnemyQuestionInsertPayload[] = generatedQuestions.map((question) => {
          const context = contextMap[question.lessonId];
          if (!context) {
            throw new Error("AI zwróciła lessonId spoza dostępnego kontekstu");
          }

          return {
            ...question,
            chapterId: context.chapterId,
            chapterTitle: context.chapterTitle,
            lessonTitle: context.lessonTitle,
            status: context.status,
          };
        });

        payloads.push(insertPayload);
      } catch (error) {
        this.logger.error(
          `Nie udało się wygenerować pytań dla kursu ${plan.courseId}`,
          error instanceof Error ? error.stack : undefined,
        );
        throw new InternalServerErrorException("Generowanie pytań dla dungeonu nie powiodło się");
      }
    }

    return payloads;
  }
}
