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
