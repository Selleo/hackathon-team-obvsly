export type PassiveSkillNode = {
  id: string;
  slug: string;
  name: string;
  description: string;
  tier: number;
  positionX: number;
  positionY: number;
  icon?: string;
  cost: number;
  effectData: Record<string, unknown>;
};

export type PassiveSkillEdge = {
  id: string;
  parentId: string;
  childId: string;
};

export type PassiveSkillTree = {
  nodes: PassiveSkillNode[];
  edges: PassiveSkillEdge[];
  unlockedNodeIds: string[];
  skillPoints: number;
};
