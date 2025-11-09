import { Type } from "@sinclair/typebox";

import { baseResponse, UUIDSchema } from "src/common";

import type { Static } from "@sinclair/typebox";

const questionOptionSchema = Type.Object({
  label: Type.String(),
  content: Type.String(),
  isCorrect: Type.Boolean(),
});

const questionSchema = Type.Object({
  id: UUIDSchema,
  lessonId: UUIDSchema,
  question: Type.String(),
  explanation: Type.Optional(Type.String()),
  difficulty: Type.Union([Type.Literal("easy"), Type.Literal("medium"), Type.Literal("hard")]),
  answers: Type.Array(questionOptionSchema),
});

const enemySchema = Type.Object({
  id: UUIDSchema,
  position: Type.Number(),
  kind: Type.Union([Type.Literal("mob"), Type.Literal("boss")]),
  courseId: UUIDSchema,
  courseTitle: Type.Optional(Type.String()),
  xpReward: Type.Number(),
  damageOnFail: Type.Number(),
  questions: Type.Array(questionSchema),
});

export const dungeonResponseSchema = baseResponse(
  Type.Object({
    id: UUIDSchema,
    userId: UUIDSchema,
    forDate: Type.String(),
    status: Type.String(),
    maxHp: Type.Number(),
    enemies: Type.Array(enemySchema),
  }),
);

const encounterStateSchema = Type.Union([
  Type.Literal("pending"),
  Type.Literal("in_progress"),
  Type.Literal("defeated"),
  Type.Literal("player_defeated"),
]);

const runStatusSchema = Type.Union([
  Type.Literal("in_progress"),
  Type.Literal("won"),
  Type.Literal("lost"),
  Type.Literal("abandoned"),
]);

const nullableString = Type.Union([Type.String(), Type.Null()]);

const reviewLessonSchema = Type.Object({
  lessonId: UUIDSchema,
  lessonTitle: Type.Optional(Type.String()),
  wrongAnswerCount: Type.Number(),
  questionIds: Type.Array(UUIDSchema),
  lastAnsweredAt: Type.String(),
});

const reviewChapterSchema = Type.Object({
  chapterId: UUIDSchema,
  chapterTitle: Type.Optional(Type.String()),
  lessons: Type.Array(reviewLessonSchema),
});

const reviewTopicSchema = Type.Object({
  courseId: UUIDSchema,
  courseTitle: Type.Optional(Type.String()),
  chapters: Type.Array(reviewChapterSchema),
});

const dungeonRunEncounterSchema = Type.Object({
  id: UUIDSchema,
  runId: UUIDSchema,
  dungeonEnemyId: UUIDSchema,
  order: Type.Number(),
  state: encounterStateSchema,
  correctCount: Type.Number(),
  wrongCount: Type.Number(),
  damageTaken: Type.Number(),
  startedAt: Type.Optional(nullableString),
  finishedAt: Type.Optional(nullableString),
});

const dungeonRunSchema = Type.Object({
  id: UUIDSchema,
  dungeonId: UUIDSchema,
  userId: UUIDSchema,
  attempt: Type.Number(),
  status: runStatusSchema,
  startingHp: Type.Number(),
  currentHp: Type.Number(),
  startedAt: Type.String(),
  finishedAt: Type.Optional(nullableString),
  encounters: Type.Array(dungeonRunEncounterSchema),
});

export const dungeonRunResponseSchema = baseResponse(dungeonRunSchema);

export const answerQuestionBodySchema = Type.Object({
  runId: UUIDSchema,
  encounterId: UUIDSchema,
  enemyId: UUIDSchema,
  questionId: UUIDSchema,
  answerLabel: Type.Union([
    Type.Literal("A"),
    Type.Literal("B"),
    Type.Literal("C"),
    Type.Literal("D"),
  ]),
  responseTimeMs: Type.Optional(Type.Number()),
});

const answerQuestionOutcomeSchema = Type.Object({
  encounterId: UUIDSchema,
  enemyId: UUIDSchema,
  questionId: UUIDSchema,
  isCorrect: Type.Boolean(),
  playerHp: Type.Number(),
  enemyHp: Type.Number(),
  enemyMaxHp: Type.Number(),
  runStatus: runStatusSchema,
  enemyState: encounterStateSchema,
  explanation: Type.Optional(Type.String()),
  xpAwarded: Type.Optional(Type.Number()),
  totalXp: Type.Optional(Type.Number()),
  firstDefeatBonus: Type.Optional(Type.Boolean()),
  resistanceApplied: Type.Optional(
    Type.Object({
      courseId: UUIDSchema,
      percent: Type.Number(),
      itemIds: Type.Array(UUIDSchema),
    }),
  ),
  itemDrop: Type.Optional(
    Type.Object({
      id: UUIDSchema,
      slot: Type.Union([
        Type.Literal("helm"),
        Type.Literal("chest"),
        Type.Literal("legs"),
        Type.Literal("boots"),
        Type.Literal("shield"),
      ]),
      courseId: UUIDSchema,
      resistancePercent: Type.Number(),
      location: Type.Union([Type.Literal("backpack"), Type.Literal("equipped"), Type.Literal("sold")]),
    }),
  ),
});

export const answerQuestionResponseSchema = baseResponse(
  Type.Object({
    state: dungeonRunSchema,
    outcome: answerQuestionOutcomeSchema,
  }),
);

export type AnswerQuestionBody = Static<typeof answerQuestionBodySchema>;

export const dungeonReviewResponseSchema = baseResponse(
  Type.Object({
    runId: UUIDSchema,
    status: runStatusSchema,
    totalWrongAnswers: Type.Number(),
    topics: Type.Array(reviewTopicSchema),
  }),
);
