import type { ItemSlot } from "@repo/shared";
import type { UUIDType } from "src/common";

export type EnemyKind = "mob" | "boss";
export type QuestionDifficulty = "easy" | "medium" | "hard";
export type RunStatus = "in_progress" | "won" | "lost" | "abandoned";
export type EncounterState = "pending" | "in_progress" | "defeated" | "player_defeated";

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

export interface DungeonRunEncounter {
  id: UUIDType;
  runId: UUIDType;
  dungeonEnemyId: UUIDType;
  order: number;
  state: EncounterState;
  correctCount: number;
  wrongCount: number;
  damageTaken: number;
  startedAt?: string | null;
  finishedAt?: string | null;
}

export interface DungeonRunState {
  id: UUIDType;
  dungeonId: UUIDType;
  userId: UUIDType;
  attempt: number;
  status: RunStatus;
  startingHp: number;
  currentHp: number;
  startedAt: string;
  finishedAt?: string | null;
  encounters: DungeonRunEncounter[];
}

export interface AnswerQuestionPayload {
  runId: UUIDType;
  encounterId: UUIDType;
  enemyId: UUIDType;
  questionId: UUIDType;
  answerLabel: GeneratedQuestionOption["label"];
  responseTimeMs?: number;
}

export interface AnswerQuestionOutcome {
  encounterId: UUIDType;
  enemyId: UUIDType;
  questionId: UUIDType;
  isCorrect: boolean;
  playerHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  runStatus: RunStatus;
  enemyState: EncounterState;
  explanation?: string;
  xpAwarded?: number;
  totalXp?: number;
  firstDefeatBonus?: boolean;
  resistanceApplied?: {
    courseId: UUIDType;
    percent: number;
    itemIds: UUIDType[];
  };
  itemDrop?: {
    id: UUIDType;
    slot: ItemSlot;
    courseId: UUIDType;
    resistancePercent: number;
    location: "backpack" | "equipped" | "sold";
  };
}

export interface AnswerQuestionResult {
  state: DungeonRunState;
  outcome: AnswerQuestionOutcome;
}

export interface DungeonReviewLesson {
  lessonId: UUIDType;
  lessonTitle?: string;
  wrongAnswerCount: number;
  questionIds: UUIDType[];
  lastAnsweredAt: string;
}

export interface DungeonReviewChapter {
  chapterId: UUIDType;
  chapterTitle?: string;
  lessons: DungeonReviewLesson[];
}

export interface DungeonReviewTopic {
  courseId: UUIDType;
  courseTitle?: string;
  chapters: DungeonReviewChapter[];
}

export interface DungeonReviewData {
  totalWrongAnswers: number;
  topics: DungeonReviewTopic[];
}

export interface DungeonReviewResponse extends DungeonReviewData {
  runId: UUIDType;
  status: RunStatus;
}
