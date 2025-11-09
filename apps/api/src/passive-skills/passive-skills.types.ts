import type { UUIDType } from "src/common";

export interface PassiveSkillNodeEntity {
  id: UUIDType;
  slug: string;
  name: string;
  description: string;
  tier: number;
  positionX: number;
  positionY: number;
  icon?: string | null;
  cost: number;
  effectData: Record<string, unknown>;
}

export interface PassiveSkillEdgeEntity {
  id: UUIDType;
  parentId: UUIDType;
  childId: UUIDType;
}

export interface SkillTreePayload {
  nodes: PassiveSkillNodeEntity[];
  edges: PassiveSkillEdgeEntity[];
  unlockedNodeIds: UUIDType[];
  skillPoints: number;
}
