import { Inject, Injectable } from "@nestjs/common";
import { and, asc, eq, sql } from "drizzle-orm";

import { DatabasePg, type UUIDType } from "src/common";
import {
  gameProfiles,
  passiveSkillEdges,
  passiveSkillNodes,
  userPassiveSkillNodes,
} from "src/storage/schema";

import type { PassiveSkillEdgeEntity, PassiveSkillNodeEntity } from "./passive-skills.types";

type DBInstance = DatabasePg;

@Injectable()
export class PassiveSkillsRepository {
  constructor(@Inject("DB") private readonly db: DatabasePg) {}

  async getAllNodes(dbInstance: DBInstance = this.db): Promise<PassiveSkillNodeEntity[]> {
    const rows = await dbInstance
      .select({
        id: passiveSkillNodes.id,
        slug: passiveSkillNodes.slug,
        name: passiveSkillNodes.name,
        description: passiveSkillNodes.description,
        tier: passiveSkillNodes.tier,
        positionX: passiveSkillNodes.positionX,
        positionY: passiveSkillNodes.positionY,
        icon: passiveSkillNodes.icon,
        cost: passiveSkillNodes.cost,
        effectData: passiveSkillNodes.effectData,
      })
      .from(passiveSkillNodes)
      .orderBy(asc(passiveSkillNodes.tier), asc(passiveSkillNodes.name));

    return rows.map((row) => this.mapNode(row));
  }

  async getAllEdges(dbInstance: DBInstance = this.db): Promise<PassiveSkillEdgeEntity[]> {
    return dbInstance
      .select({
        id: passiveSkillEdges.id,
        parentId: passiveSkillEdges.parentId,
        childId: passiveSkillEdges.childId,
      })
      .from(passiveSkillEdges);
  }

  async getNodeById(nodeId: UUIDType, dbInstance: DBInstance = this.db) {
    const [node] = await dbInstance
      .select({
        id: passiveSkillNodes.id,
        slug: passiveSkillNodes.slug,
        name: passiveSkillNodes.name,
        description: passiveSkillNodes.description,
        tier: passiveSkillNodes.tier,
        positionX: passiveSkillNodes.positionX,
        positionY: passiveSkillNodes.positionY,
        icon: passiveSkillNodes.icon,
        cost: passiveSkillNodes.cost,
        effectData: passiveSkillNodes.effectData,
      })
      .from(passiveSkillNodes)
      .where(eq(passiveSkillNodes.id, nodeId));

    return node ? this.mapNode(node) : null;
  }

  async getParentIds(nodeId: UUIDType, dbInstance: DBInstance = this.db): Promise<UUIDType[]> {
    const rows = await dbInstance
      .select({ parentId: passiveSkillEdges.parentId })
      .from(passiveSkillEdges)
      .where(eq(passiveSkillEdges.childId, nodeId));

    return rows.map((row) => row.parentId);
  }

  async getOrCreateProfile(userId: UUIDType, dbInstance: DBInstance = this.db) {
    const [existing] = await dbInstance
      .select({
        id: gameProfiles.id,
        userId: gameProfiles.userId,
        xp: gameProfiles.xp,
        gold: gameProfiles.gold,
        level: gameProfiles.level,
        skillPoints: gameProfiles.skillPoints,
      })
      .from(gameProfiles)
      .where(eq(gameProfiles.userId, userId));

    if (existing) return existing;

    const [created] = await dbInstance
      .insert(gameProfiles)
      .values({ userId })
      .returning({
        id: gameProfiles.id,
        userId: gameProfiles.userId,
        xp: gameProfiles.xp,
        gold: gameProfiles.gold,
        level: gameProfiles.level,
        skillPoints: gameProfiles.skillPoints,
      });

    return created;
  }

  async getUserUnlockedNodeIds(userId: UUIDType, dbInstance: DBInstance = this.db): Promise<UUIDType[]> {
    const rows = await dbInstance
      .select({
        nodeId: userPassiveSkillNodes.nodeId,
      })
      .from(userPassiveSkillNodes)
      .where(eq(userPassiveSkillNodes.userId, userId));

    return rows.map((row) => row.nodeId);
  }

  async getUserUnlockedNodesWithCost(
    userId: UUIDType,
    dbInstance: DBInstance = this.db,
  ): Promise<Array<{ nodeId: UUIDType; cost: number }>> {
    return dbInstance
      .select({
        nodeId: userPassiveSkillNodes.nodeId,
        cost: passiveSkillNodes.cost,
      })
      .from(userPassiveSkillNodes)
      .innerJoin(passiveSkillNodes, eq(passiveSkillNodes.id, userPassiveSkillNodes.nodeId))
      .where(eq(userPassiveSkillNodes.userId, userId));
  }

  async insertUserNode(userId: UUIDType, nodeId: UUIDType, dbInstance: DBInstance = this.db) {
    await dbInstance
      .insert(userPassiveSkillNodes)
      .values({
        userId,
        nodeId,
      });
  }

  async deleteUserNodes(userId: UUIDType, dbInstance: DBInstance = this.db) {
    await dbInstance.delete(userPassiveSkillNodes).where(eq(userPassiveSkillNodes.userId, userId));
  }

  async adjustSkillPoints(
    userId: UUIDType,
    delta: number,
    dbInstance: DBInstance = this.db,
  ): Promise<{ skillPoints: number } | null> {
    const condition =
      delta < 0
        ? and(eq(gameProfiles.userId, userId), sql`${gameProfiles.skillPoints} >= ${Math.abs(delta)}`)
        : eq(gameProfiles.userId, userId);

    const [updated] = await dbInstance
      .update(gameProfiles)
      .set({
        skillPoints: sql`${gameProfiles.skillPoints} + ${delta}`,
      })
      .where(condition)
      .returning({
        skillPoints: gameProfiles.skillPoints,
      });

    return updated ?? null;
  }

  private mapNode(row: {
    id: UUIDType;
    slug: string;
    name: string;
    description: string;
    tier: number;
    positionX: number;
    positionY: number;
    icon: string | null;
    cost: number;
    effectData: unknown;
  }): PassiveSkillNodeEntity {
    return {
      ...row,
      icon: row.icon ?? undefined,
      effectData: (row.effectData ?? {}) as Record<string, unknown>,
    };
  }
}
