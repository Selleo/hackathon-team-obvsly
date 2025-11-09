import { Inject, Injectable } from "@nestjs/common";
import { and, count, desc, eq, inArray, sql } from "drizzle-orm";

import { DatabasePg, type UUIDType } from "src/common";
import { courses, studentCourses, userItems } from "src/storage/schema";

import type { CreateItemPayload, ResistanceBreakdown, UserItemEntity } from "./equipment.types";
import type { ItemLocation, ItemSlot } from "@repo/shared";

type DBInstance = DatabasePg;

@Injectable()
export class EquipmentRepository {
  constructor(@Inject("DB") private readonly db: DatabasePg) {}

  private readonly selectFields = {
    id: userItems.id,
    userId: userItems.userId,
    slot: userItems.slot,
    courseId: userItems.courseId,
    resistancePercent: userItems.resistancePercent,
    location: userItems.location,
    source: userItems.source,
    dungeonRunId: userItems.dungeonRunId,
    enemyId: userItems.enemyId,
    acquiredAt: userItems.acquiredAt,
    createdAt: userItems.createdAt,
    updatedAt: userItems.updatedAt,
    equippedAt: userItems.equippedAt,
    purchasePrice: userItems.purchasePrice,
    sellPrice: userItems.sellPrice,
    courseTitle: courses.title,
  } as const;

  async listUserItems(userId: UUIDType, dbInstance: DBInstance = this.db): Promise<UserItemEntity[]> {
    const rows = await dbInstance
      .select(this.selectFields)
      .from(userItems)
      .innerJoin(courses, eq(courses.id, userItems.courseId))
      .where(eq(userItems.userId, userId))
      .orderBy(desc(userItems.location), desc(userItems.createdAt));

    return rows.map((row) => this.mapRow(row));
  }

  async getItemById(
    itemId: UUIDType,
    userId: UUIDType,
    dbInstance: DBInstance = this.db,
  ): Promise<UserItemEntity | null> {
    const [row] = await dbInstance
      .select(this.selectFields)
      .from(userItems)
      .innerJoin(courses, eq(courses.id, userItems.courseId))
      .where(and(eq(userItems.id, itemId), eq(userItems.userId, userId)));

    return row ? this.mapRow(row) : null;
  }

  async insertItem(payload: CreateItemPayload, dbInstance: DBInstance = this.db): Promise<UserItemEntity> {
    const [row] = await dbInstance
      .insert(userItems)
      .values({
        userId: payload.userId,
        slot: payload.slot,
        courseId: payload.courseId,
        resistancePercent: payload.resistancePercent,
        location: payload.location,
        source: payload.source,
        dungeonRunId: payload.dungeonRunId,
        enemyId: payload.enemyId,
        purchasePrice: payload.purchasePrice ?? null,
        sellPrice: payload.sellPrice ?? 0,
      })
      .returning({ id: userItems.id });

    if (!row) {
      throw new Error("Nie udało się dodać przedmiotu");
    }

    const inserted = await this.getItemById(row.id, payload.userId, dbInstance);
    if (!inserted) {
      throw new Error("Nie udało się pobrać dodanego przedmiotu");
    }
    return inserted;
  }

  async updateItemLocation(
    itemId: UUIDType,
    userId: UUIDType,
    location: ItemLocation,
    dbInstance: DBInstance = this.db,
  ): Promise<UserItemEntity | null> {
    const [row] = await dbInstance
      .update(userItems)
      .set({
        location,
        equippedAt: location === "equipped" ? sql`CURRENT_TIMESTAMP` : null,
        updatedAt: sql`CURRENT_TIMESTAMP`,
      })
      .where(and(eq(userItems.id, itemId), eq(userItems.userId, userId)))
      .returning({ id: userItems.id });

    if (!row) return null;
    return this.getItemById(row.id, userId, dbInstance);
  }

  async findEquippedBySlot(
    userId: UUIDType,
    slot: ItemSlot,
    dbInstance: DBInstance = this.db,
  ): Promise<UserItemEntity | null> {
    const [row] = await dbInstance
      .select(this.selectFields)
      .from(userItems)
      .innerJoin(courses, eq(courses.id, userItems.courseId))
      .where(and(eq(userItems.userId, userId), eq(userItems.slot, slot), eq(userItems.location, "equipped")));

    return row ? this.mapRow(row) : null;
  }

  async countItemsInLocation(
    userId: UUIDType,
    location: ItemLocation,
    dbInstance: DBInstance = this.db,
  ): Promise<number> {
    const [row] = await dbInstance
      .select({ value: count() })
      .from(userItems)
      .where(and(eq(userItems.userId, userId), eq(userItems.location, location)));

    return Number(row?.value ?? 0);
  }

  async listEquippedForCourse(
    userId: UUIDType,
    courseId: UUIDType,
    dbInstance: DBInstance = this.db,
  ): Promise<UserItemEntity[]> {
    const rows = await dbInstance
      .select(this.selectFields)
      .from(userItems)
      .innerJoin(courses, eq(courses.id, userItems.courseId))
      .where(
        and(
          eq(userItems.userId, userId),
          eq(userItems.location, "equipped"),
          eq(userItems.courseId, courseId),
        ),
      );

    return rows.map((row) => this.mapRow(row));
  }

  async sumResistanceForCourse(
    userId: UUIDType,
    courseId: UUIDType,
    dbInstance: DBInstance = this.db,
  ): Promise<ResistanceBreakdown> {
    const items = await this.listEquippedForCourse(userId, courseId, dbInstance);
    const total = items.reduce((sum, item) => sum + item.resistancePercent, 0);
    return { total, courseId, items };
  }

  async unequipSlot(
    userId: UUIDType,
    slot: ItemSlot,
    dbInstance: DBInstance = this.db,
  ): Promise<UserItemEntity | null> {
    const [row] = await dbInstance
      .update(userItems)
      .set({
        location: "backpack",
        equippedAt: null,
        updatedAt: sql`CURRENT_TIMESTAMP`,
      })
      .where(and(eq(userItems.userId, userId), eq(userItems.slot, slot), eq(userItems.location, "equipped")))
      .returning({ id: userItems.id });

    if (!row) return null;
    return this.getItemById(row.id, userId, dbInstance);
  }

  async isUserEnrolledInCourse(
    userId: UUIDType,
    courseId: UUIDType,
    dbInstance: DBInstance = this.db,
  ): Promise<boolean> {
    const [row] = await dbInstance
      .select({ courseId: studentCourses.courseId })
      .from(studentCourses)
      .where(and(eq(studentCourses.studentId, userId), eq(studentCourses.courseId, courseId)))
      .limit(1);

    return !!row;
  }

  async deleteItems(itemIds: UUIDType[], userId: UUIDType, dbInstance: DBInstance = this.db) {
    if (!itemIds.length) return;
    await dbInstance.delete(userItems).where(and(eq(userItems.userId, userId), inArray(userItems.id, itemIds)));
  }

  async listBackpackItems(userId: UUIDType, dbInstance: DBInstance = this.db) {
    const rows = await dbInstance
      .select(this.selectFields)
      .from(userItems)
      .innerJoin(courses, eq(courses.id, userItems.courseId))
      .where(and(eq(userItems.userId, userId), eq(userItems.location, "backpack")))
      .orderBy(desc(userItems.createdAt));

    return rows.map((row) => this.mapRow(row));
  }

  private mapRow(row: {
    id: UUIDType;
    userId: UUIDType;
    slot: ItemSlot;
    courseId: UUIDType;
    courseTitle?: string | null;
    resistancePercent: number;
    location: ItemLocation;
    source: string;
    dungeonRunId: UUIDType | null;
    enemyId: UUIDType | null;
    acquiredAt: Date | string;
    createdAt: Date | string;
    updatedAt: Date | string;
    equippedAt: Date | string | null;
    purchasePrice: number | null;
    sellPrice: number;
  }): UserItemEntity {
    return {
      id: row.id,
      userId: row.userId,
      slot: row.slot,
      courseId: row.courseId,
      courseTitle: row.courseTitle ?? undefined,
      resistancePercent: row.resistancePercent,
      location: row.location,
      source: row.source as "drop" | "shop" | "admin",
      dungeonRunId: row.dungeonRunId ?? undefined,
      enemyId: row.enemyId ?? undefined,
      acquiredAt: this.asIso(row.acquiredAt),
      createdAt: this.asIso(row.createdAt),
      updatedAt: this.asIso(row.updatedAt),
      equippedAt: row.equippedAt ? this.asIso(row.equippedAt) : undefined,
      purchasePrice: row.purchasePrice ?? undefined,
      sellPrice: row.sellPrice,
    };
  }

  private asIso(value: Date | string | null | undefined) {
    if (!value) return new Date().toISOString();
    return value instanceof Date ? value.toISOString() : value;
  }
}
