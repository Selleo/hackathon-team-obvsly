export const DUNGEON_COMBAT = {
  questionDamage: 12,
  minEnemyHp: 40,
  questionsPerEnemy: 10,
} as const;

export const computeDungeonEnemyHp = (kind: "mob" | "boss") => {
  return kind === "boss" ? 36 : 24;
};
