export const DUNGEON_COMBAT = {
  questionDamage: 12,
  minEnemyHp: 40,
  questionsPerEnemy: 10,
} as const;

export const computeDungeonEnemyHp = (questionCount: number) =>
  Math.max(DUNGEON_COMBAT.minEnemyHp, questionCount * DUNGEON_COMBAT.questionDamage);
