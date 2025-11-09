import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import {
  BACKPACK_CAPACITY,
  DROP_CHANCE,
  ITEM_SLOTS,
  RESISTANCE_ROLL,
  type ItemSlot,
} from "@repo/shared";

import { DatabasePg, type UUIDType } from "src/common";

import { EquipmentRepository } from "./equipment.repository";

import type { DropContext, InventoryPayload, ResistanceBreakdown, UserItemEntity } from "./equipment.types";

@Injectable()
export class EquipmentService {
  constructor(
    private readonly equipmentRepository: EquipmentRepository,
    @Inject("DB") private readonly db: DatabasePg,
  ) {}

  async getInventory(userId: UUIDType): Promise<InventoryPayload> {
    const items = await this.equipmentRepository.listUserItems(userId);
    const equipped = ITEM_SLOTS.reduce<Record<ItemSlot, UserItemEntity | null>>((acc, slot) => {
      acc[slot] = null;
      return acc;
    }, {} as Record<ItemSlot, UserItemEntity | null>);

    const backpack: UserItemEntity[] = [];

    for (const item of items) {
      if (item.location === "equipped") {
        equipped[item.slot] = item;
      } else if (item.location === "backpack") {
        backpack.push(item);
      }
    }

    return {
      capacity: BACKPACK_CAPACITY,
      backpackCount: backpack.length,
      backpack,
      equipped,
    };
  }

  async equipItem(userId: UUIDType, itemId: UUIDType): Promise<InventoryPayload> {
    await this.db.transaction(async (trx) => {
      const item = await this.equipmentRepository.getItemById(itemId, userId, trx);
      if (!item) {
        throw new NotFoundException("Nie znaleziono wskazanego przedmiotu");
      }

      if (item.location !== "backpack") {
        throw new BadRequestException("Przedmiot musi znajdować się w plecaku, aby go założyć");
      }

      const currentlyEquipped = await this.equipmentRepository.findEquippedBySlot(userId, item.slot, trx);

      const updated = await this.equipmentRepository.updateItemLocation(item.id, userId, "equipped", trx);
      if (!updated) {
        throw new InternalServerErrorException("Nie udało się zaktualizować przedmiotu");
      }

      if (currentlyEquipped) {
        await this.equipmentRepository.updateItemLocation(currentlyEquipped.id, userId, "backpack", trx);
      }
    });

    return this.getInventory(userId);
  }

  async unequipItem(userId: UUIDType, itemId: UUIDType): Promise<InventoryPayload> {
    await this.db.transaction(async (trx) => {
      const item = await this.equipmentRepository.getItemById(itemId, userId, trx);
      if (!item) {
        throw new NotFoundException("Nie znaleziono wskazanego przedmiotu");
      }

      if (item.location !== "equipped") {
        throw new BadRequestException("Przedmiot nie jest aktualnie założony");
      }

      await this.ensureBackpackSpace(userId, 1, trx);
      const updated = await this.equipmentRepository.updateItemLocation(item.id, userId, "backpack", trx);
      if (!updated) {
        throw new InternalServerErrorException("Nie udało się zaktualizować przedmiotu");
      }
    });

    return this.getInventory(userId);
  }

  async getResistanceForCourse(
    userId: UUIDType,
    courseId: UUIDType,
    dbInstance: DatabasePg = this.db,
  ): Promise<ResistanceBreakdown> {
    return this.equipmentRepository.sumResistanceForCourse(userId, courseId, dbInstance);
  }

  async handleEnemyDefeat(
    context: DropContext,
    dbInstance: DatabasePg = this.db,
  ): Promise<UserItemEntity | null> {
    const chance = DROP_CHANCE[context.enemyKind];
    if (!chance) return null;

    const roll = Math.random();
    if (roll > chance) {
      return null;
    }

    const hasEnrollment = await this.equipmentRepository.isUserEnrolledInCourse(
      context.userId,
      context.courseId,
      dbInstance,
    );
    if (!hasEnrollment) {
      return null;
    }

    const backpackCount = await this.equipmentRepository.countItemsInLocation(
      context.userId,
      "backpack",
      dbInstance,
    );
    if (backpackCount >= BACKPACK_CAPACITY) {
      return null;
    }

    const slot = this.pickSlot();
    const resistancePercent = this.rollResistance(context.enemyKind);
    const sellPrice = this.computeSellPrice(resistancePercent);

    return this.equipmentRepository.insertItem(
      {
        userId: context.userId,
        slot,
        courseId: context.courseId,
        resistancePercent,
        location: "backpack",
        source: "drop",
        dungeonRunId: context.dungeonRunId,
        enemyId: context.enemyId,
        sellPrice,
      },
      dbInstance,
    );
  }

  private async ensureBackpackSpace(
    userId: UUIDType,
    requiredSlots: number,
    dbInstance: DatabasePg = this.db,
  ) {
    const count = await this.equipmentRepository.countItemsInLocation(userId, "backpack", dbInstance);
    if (count + requiredSlots > BACKPACK_CAPACITY) {
      throw new BadRequestException("Brak miejsca w plecaku");
    }
  }

  private pickSlot(): ItemSlot {
    const index = Math.floor(Math.random() * ITEM_SLOTS.length);
    return ITEM_SLOTS[Math.max(0, Math.min(ITEM_SLOTS.length - 1, index))];
  }

  private rollResistance(kind: keyof typeof RESISTANCE_ROLL) {
    const range = RESISTANCE_ROLL[kind] ?? { min: 5, max: 10 };
    const min = Math.max(1, range.min);
    const max = Math.max(min, range.max);
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  private computeSellPrice(resistance: number) {
    return Math.max(5, resistance * 5);
  }
}
