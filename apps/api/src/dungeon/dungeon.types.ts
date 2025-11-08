import type { UUIDType } from "src/common";

export type EnemyKind = "mob" | "boss";
export type QuestionDifficulty = "easy" | "medium" | "hard";

export interface CourseEnrollmentSummary {
  courseId: UUIDType;
  title: string;
  description?: string | null;
  finishedChapterCount: number;
  chapterCount: number;
  progress?: string | null;
  updatedAt?: string | null;
}

export interface LessonProgressContext {
  lessonId: UUIDType;
  courseId: UUIDType;
  chapterId: UUIDType;
  chapterTitle: string;
  lessonTitle: string;
  lessonDescription?: string | null;
  status: "completed" | "in_progress";
  lastInteractionAt: string;
}

export interface LessonPlanEntry {
  lessonId: UUIDType;
}

export interface GeneratedQuestionOption {
  label: "A" | "B" | "C" | "D";
  content: string;
  isCorrect: boolean;
}

export interface GeneratedEnemyQuestion {
  lessonId: UUIDType;
  question: string;
  explanation?: string;
  difficulty: QuestionDifficulty;
  answers: GeneratedQuestionOption[];
}

export interface EnemyQuestionInsertPayload extends GeneratedEnemyQuestion {
  chapterId: UUIDType;
  lessonTitle: string;
  chapterTitle: string;
  status: "completed" | "in_progress";
}

export interface EnemyPlan {
  courseId: UUIDType;
  courseTitle: string;
  description?: string | null;
  kind: EnemyKind;
  templateId?: UUIDType;
  xpReward: number;
  damageOnFail: number;
}

export interface DungeonQuestionResponse extends GeneratedEnemyQuestion {
  id: UUIDType;
  options: GeneratedQuestionOption[];
}

export interface DungeonEnemyResponse {
  id: UUIDType;
  position: number;
  kind: EnemyKind;
  courseId: UUIDType;
  courseTitle?: string;
  xpReward: number;
  damageOnFail: number;
  questions: DungeonQuestionResponse[];
}

export interface DungeonResponse {
  id: UUIDType;
  userId: UUIDType;
  forDate: string;
  status: string;
  maxHp: number;
  enemies: DungeonEnemyResponse[];
}
