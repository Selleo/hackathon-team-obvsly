import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { DatabasePg, type UUIDType } from "src/common";

import { PassiveSkillsRepository } from "./passive-skills.repository";

import type { SkillTreePayload } from "./passive-skills.types";

@Injectable()
export class PassiveSkillsService {
  constructor(
    private readonly passiveSkillsRepository: PassiveSkillsRepository,
    @Inject("DB") private readonly db: DatabasePg,
  ) {}

  async getSkillTree(userId: UUIDType): Promise<SkillTreePayload> {
    const [nodes, edges, unlockedNodeIds, profile] = await Promise.all([
      this.passiveSkillsRepository.getAllNodes(),
      this.passiveSkillsRepository.getAllEdges(),
      this.passiveSkillsRepository.getUserUnlockedNodeIds(userId),
      this.passiveSkillsRepository.getOrCreateProfile(userId),
    ]);

    return {
      nodes,
      edges,
      unlockedNodeIds,
      skillPoints: profile.skillPoints,
    };
  }

  async unlockNode(userId: UUIDType, nodeId: UUIDType): Promise<SkillTreePayload> {
    const node = await this.passiveSkillsRepository.getNodeById(nodeId);
    if (!node) {
      throw new NotFoundException("Nie znaleziono wskazanego węzła umiejętności");
    }

    const unlockedNodeIds = await this.passiveSkillsRepository.getUserUnlockedNodeIds(userId);
    if (unlockedNodeIds.includes(nodeId)) {
      throw new BadRequestException("Ten węzeł został już odblokowany");
    }

    const parentIds = await this.passiveSkillsRepository.getParentIds(nodeId);
    if (parentIds.length > 0) {
      const hasAllParents = parentIds.every((parentId) => unlockedNodeIds.includes(parentId));
      if (!hasAllParents) {
        throw new ForbiddenException("Najpierw odblokuj wymagane węzły nadrzędne");
      }
    }

    await this.db.transaction(async (trx) => {
      await this.passiveSkillsRepository.getOrCreateProfile(userId, trx);

      const updatedProfile = await this.passiveSkillsRepository.adjustSkillPoints(userId, -node.cost, trx);
      if (!updatedProfile) {
        throw new BadRequestException("Brakuje punktów umiejętności");
      }

      await this.passiveSkillsRepository.insertUserNode(userId, nodeId, trx);
    });

    return this.getSkillTree(userId);
  }

  async resetNodes(userId: UUIDType): Promise<SkillTreePayload> {
    await this.db.transaction(async (trx) => {
      const unlocked = await this.passiveSkillsRepository.getUserUnlockedNodesWithCost(userId, trx);
      if (!unlocked.length) {
        return;
      }

      const refund = unlocked.reduce((sum, item) => sum + item.cost, 0);
      await this.passiveSkillsRepository.deleteUserNodes(userId, trx);
      const updatedProfile = await this.passiveSkillsRepository.adjustSkillPoints(userId, refund, trx);
      if (!updatedProfile) {
        throw new BadRequestException("Nie udało się przywrócić punktów umiejętności");
      }
    });

    return this.getSkillTree(userId);
  }
}
