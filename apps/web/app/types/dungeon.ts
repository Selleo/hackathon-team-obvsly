import type { ItemSlot } from "@repo/shared";

export type DungeonQuestionOption = {
  label: "A" | "B" | "C" | "D";
  content: string;
  isCorrect: boolean;
};

export type DungeonQuestion = {
  id: string;
  lessonId: string;
  question: string;
  explanation?: string;
  difficulty: "easy" | "medium" | "hard";
  answers: DungeonQuestionOption[];
};

export type DungeonEnemy = {
  id: string;
  position: number;
  kind: "mob" | "boss";
  courseId: string;
  courseTitle?: string;
  xpReward: number;
  damageOnFail: number;
  questions: DungeonQuestion[];
};

export type DungeonData = {
  id: string;
  userId: string;
  forDate: string;
  status: string;
  maxHp: number;
  enemies: DungeonEnemy[];
};

export type DungeonRunStatus = "in_progress" | "won" | "lost" | "abandoned";
export type DungeonEncounterState = "pending" | "in_progress" | "defeated" | "player_defeated";

export type DungeonRunEncounter = {
  id: string;
  runId: string;
  dungeonEnemyId: string;
  order: number;
  state: DungeonEncounterState;
  correctCount: number;
  wrongCount: number;
  damageTaken: number;
  startedAt?: string;
  finishedAt?: string;
};

export type DungeonRunState = {
  id: string;
  dungeonId: string;
  userId: string;
  attempt: number;
  status: DungeonRunStatus;
  startingHp: number;
  currentHp: number;
  startedAt: string;
  finishedAt?: string;
  encounters: DungeonRunEncounter[];
};

export type AnswerQuestionOutcome = {
  encounterId: string;
  enemyId: string;
  questionId: string;
  isCorrect: boolean;
  playerHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  runStatus: DungeonRunStatus;
  enemyState: DungeonEncounterState;
  explanation?: string;
  xpAwarded?: number;
  totalXp?: number;
  firstDefeatBonus?: boolean;
  resistanceApplied?: {
    courseId: string;
    percent: number;
    itemIds: string[];
  };
  itemDrop?: {
    id: string;
    slot: ItemSlot;
    courseId: string;
    resistancePercent: number;
    location: "backpack" | "equipped" | "sold";
  };
};

export type AnswerQuestionResponse = {
  state: DungeonRunState;
  outcome: AnswerQuestionOutcome;
};
