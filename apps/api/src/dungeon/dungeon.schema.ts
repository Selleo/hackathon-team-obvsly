import { Type } from "@sinclair/typebox";

import { baseResponse, UUIDSchema } from "src/common";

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
