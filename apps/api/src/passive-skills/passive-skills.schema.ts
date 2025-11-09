import { Type } from "@sinclair/typebox";

import { baseResponse, UUIDSchema } from "src/common";

export const passiveSkillNodeSchema = Type.Object({
  id: UUIDSchema,
  slug: Type.String(),
  name: Type.String(),
  description: Type.String(),
  tier: Type.Number(),
  positionX: Type.Number(),
  positionY: Type.Number(),
  icon: Type.Optional(Type.String()),
  cost: Type.Number(),
  effectData: Type.Record(Type.String(), Type.Any()),
});

export const passiveSkillEdgeSchema = Type.Object({
  id: UUIDSchema,
  parentId: UUIDSchema,
  childId: UUIDSchema,
});

export const skillTreeSchema = Type.Object({
  nodes: Type.Array(passiveSkillNodeSchema),
  edges: Type.Array(passiveSkillEdgeSchema),
  unlockedNodeIds: Type.Array(UUIDSchema),
  skillPoints: Type.Number(),
});

export const passiveSkillTreeResponseSchema = baseResponse(skillTreeSchema);

export const unlockPassiveSkillBodySchema = Type.Object({
  nodeId: UUIDSchema,
});
