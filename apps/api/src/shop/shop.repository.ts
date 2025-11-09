import { Inject, Injectable } from "@nestjs/common";
import { and, asc, count, eq, gt, inArray, sql } from "drizzle-orm";

import { DatabasePg, type UUIDType } from "src/common";
import {
  courses,
  gameProfiles,
  goldTransactions,
  studentCourses,
  userShopBuybacks,
  userShopOffers,
} from "src/storage/schema";

import type { ShopOfferEntity } from "./shop.types";

type DBInstance = DatabasePg;

@Injectable()
export class ShopRepository {
  constructor(@Inject("DB") private readonly db: DatabasePg) {}

  async listUserOffersForDate(
    userId: UUIDType,
    forDate: string,
    dbInstance: DBInstance = this.db,
  ): Promise<Array<ShopOfferEntity & { userOfferId: UUIDType; isPurchased: boolean }>> {
    const rows = await dbInstance
      .select({
        userOfferId: userShopOffers.id,
        isPurchased: userShopOffers.isPurchased,
        slot: userShopOffers.slot,
        courseId: userShopOffers.courseId,
        courseTitle: courses.title,
        resistancePercent: userShopOffers.resistancePercent,
        price: userShopOffers.price,
      })
      .from(userShopOffers)
      .innerJoin(courses, eq(courses.id, userShopOffers.courseId))
      .where(and(eq(userShopOffers.userId, userId), eq(userShopOffers.forDate, forDate)))
      .orderBy(asc(userShopOffers.createdAt));

    return rows.map((row) => ({
      userOfferId: row.userOfferId,
      isPurchased: row.isPurchased,
      id: row.userOfferId,
      name: `${row.courseTitle ?? "Kurs"} ${row.slot}`,
      description: row.courseTitle ?? undefined,
      slot: row.slot,
      courseId: row.courseId,
      courseTitle: row.courseTitle ?? undefined,
      price: row.price,
      resistancePercent: row.resistancePercent,
    }));
  }

  async insertUserOffersForDate(
    userId: UUIDType,
    forDate: string,
    offers: Array<{ courseId: UUIDType; slot: ShopOfferEntity["slot"]; resistancePercent: number; price: number }>,
    dbInstance: DBInstance = this.db,
  ) {
    if (!offers.length) return;
    await dbInstance.insert(userShopOffers).values(
      offers.map((offer) => ({
        userId,
        courseId: offer.courseId,
        slot: offer.slot,
        resistancePercent: offer.resistancePercent,
        price: offer.price,
        forDate,
      })),
    );
  }

  async listUserCourseIds(userId: UUIDType, dbInstance: DBInstance = this.db): Promise<UUIDType[]> {
    const rows = await dbInstance
      .select({ courseId: studentCourses.courseId })
      .from(studentCourses)
      .where(eq(studentCourses.studentId, userId));

    return Array.from(new Set(rows.map((row) => row.courseId)));
  }

  async findUserOfferById(
    userOfferId: UUIDType,
    userId: UUIDType,
    dbInstance: DBInstance = this.db,
  ): Promise<(ShopOfferEntity & { userOfferId: UUIDType }) | null> {
    const [row] = await dbInstance
      .select({
        userOfferId: userShopOffers.id,
        isPurchased: userShopOffers.isPurchased,
        slot: userShopOffers.slot,
        courseId: userShopOffers.courseId,
        courseTitle: courses.title,
        resistancePercent: userShopOffers.resistancePercent,
        price: userShopOffers.price,
      })
      .from(userShopOffers)
      .innerJoin(courses, eq(courses.id, userShopOffers.courseId))
      .where(and(eq(userShopOffers.userId, userId), eq(userShopOffers.id, userOfferId)))
      .limit(1);

    if (!row || row.isPurchased) return null;

    return {
      userOfferId: row.userOfferId,
      id: row.userOfferId,
      name: `${row.courseTitle ?? "Kurs"} ${row.slot}`,
      description: row.courseTitle ?? undefined,
      slot: row.slot,
      courseId: row.courseId,
      courseTitle: row.courseTitle ?? undefined,
      price: row.price,
      resistancePercent: row.resistancePercent,
    };
  }

  async deleteUserOffer(userOfferId: UUIDType, dbInstance: DBInstance = this.db) {
    await dbInstance.delete(userShopOffers).where(eq(userShopOffers.id, userOfferId));
  }

  async listBuybacks(
    userId: UUIDType,
    now: Date,
    dbInstance: DBInstance = this.db,
  ) {
    const rows = await dbInstance
      .select({
        id: userShopBuybacks.id,
        slot: userShopBuybacks.slot,
        courseId: userShopBuybacks.courseId,
        courseTitle: courses.title,
        resistancePercent: userShopBuybacks.resistancePercent,
        price: userShopBuybacks.price,
        expiresAt: userShopBuybacks.expiresAt,
      })
      .from(userShopBuybacks)
      .innerJoin(courses, eq(courses.id, userShopBuybacks.courseId))
      .where(and(eq(userShopBuybacks.userId, userId), gt(userShopBuybacks.expiresAt, now)))
      .orderBy(asc(userShopBuybacks.expiresAt));

    return rows.map((row) => ({
      id: row.id,
      slot: row.slot,
      courseId: row.courseId,
      courseTitle: row.courseTitle ?? undefined,
      resistancePercent: row.resistancePercent,
      price: row.price,
    }));
  }

  async insertBuyback(
    payload: {
      userId: UUIDType;
      slot: ShopOfferEntity["slot"];
      courseId: UUIDType;
      resistancePercent: number;
      price: number;
      expiresAt: Date;
    },
    dbInstance: DBInstance = this.db,
  ) {
    await dbInstance.insert(userShopBuybacks).values({
      userId: payload.userId,
      slot: payload.slot,
      courseId: payload.courseId,
      resistancePercent: payload.resistancePercent,
      price: payload.price,
      expiresAt: payload.expiresAt,
    });
  }

  async deleteBuyback(userId: UUIDType, buybackId: UUIDType, dbInstance: DBInstance = this.db) {
    await dbInstance
      .delete(userShopBuybacks)
      .where(and(eq(userShopBuybacks.id, buybackId), eq(userShopBuybacks.userId, userId)));
  }

  async findBuybackById(
    userId: UUIDType,
    buybackId: UUIDType,
    now: Date,
    dbInstance: DBInstance = this.db,
  ) {
    const [row] = await dbInstance
      .select({
        id: userShopBuybacks.id,
        slot: userShopBuybacks.slot,
        courseId: userShopBuybacks.courseId,
        courseTitle: courses.title,
        resistancePercent: userShopBuybacks.resistancePercent,
        price: userShopBuybacks.price,
        expiresAt: userShopBuybacks.expiresAt,
      })
      .from(userShopBuybacks)
      .innerJoin(courses, eq(courses.id, userShopBuybacks.courseId))
      .where(and(eq(userShopBuybacks.userId, userId), eq(userShopBuybacks.id, buybackId)))
      .limit(1);

    if (!row || row.expiresAt <= now) {
      return null;
    }

    return {
      id: row.id,
      slot: row.slot,
      courseId: row.courseId,
      courseTitle: row.courseTitle ?? undefined,
      resistancePercent: row.resistancePercent,
      price: row.price,
    };
  }

  async getOrCreateProfile(userId: UUIDType, dbInstance: DBInstance = this.db) {
    const [profile] = await dbInstance
      .select({
        id: gameProfiles.id,
        userId: gameProfiles.userId,
        gold: gameProfiles.gold,
      })
      .from(gameProfiles)
      .where(eq(gameProfiles.userId, userId));

    if (profile) return profile;

    const [created] = await dbInstance
      .insert(gameProfiles)
      .values({
        userId,
        xp: 0,
        gold: 0,
        level: 1,
        skillPoints: 0,
      })
      .returning({
        id: gameProfiles.id,
        userId: gameProfiles.userId,
        gold: gameProfiles.gold,
      });

    return created;
  }

  async updateGold(userId: UUIDType, delta: number, dbInstance: DBInstance = this.db) {
    const [updated] = await dbInstance
      .update(gameProfiles)
      .set({ gold: sql`${gameProfiles.gold} + ${delta}` })
      .where(eq(gameProfiles.userId, userId))
      .returning({ gold: gameProfiles.gold });

    return updated ?? null;
  }

  async insertGoldTransaction(
    payload: {
      userId: UUIDType;
      amount: number;
      source: "purchase" | "drop" | "quest" | "admin" | "refund" | "other";
      dungeonRunId?: UUIDType;
      meta?: Record<string, unknown>;
    },
    dbInstance: DBInstance = this.db,
  ) {
    await dbInstance.insert(goldTransactions).values({
      userId: payload.userId,
      amount: payload.amount,
      source: payload.source,
      dungeonRunId: payload.dungeonRunId,
      meta: payload.meta,
    });
  }
}
