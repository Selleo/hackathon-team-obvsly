import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { BACKPACK_CAPACITY, ITEM_SLOTS } from "@repo/shared";
import { addHours, startOfDay } from "date-fns";

import { DatabasePg, type UUIDType } from "src/common";
import { EquipmentRepository } from "src/equipment/equipment.repository";

import { ShopRepository } from "./shop.repository";

import type { ShopOfferEntity, ShopState } from "./shop.types";

@Injectable()
export class ShopService {
  constructor(
    private readonly shopRepository: ShopRepository,
    private readonly equipmentRepository: EquipmentRepository,
    @Inject("DB") private readonly db: DatabasePg,
  ) {}

  async getState(userId: UUIDType): Promise<ShopState> {
    return this.composeState(userId);
  }

  async purchaseItem(userId: UUIDType, offerId: UUIDType): Promise<ShopState> {
    return this.db.transaction(async (trx) => {
      const forDate = this.getForDate();
      await this.ensureDailyOffers(userId, forDate, null, trx);

      const offer = await this.shopRepository.findUserOfferById(userId, offerId, trx);
      if (!offer) {
        throw new NotFoundException("Nie znaleziono wskazanej oferty");
      }

      const profile = await this.shopRepository.getOrCreateProfile(userId, trx);
      if (profile.gold < offer.price) {
        throw new BadRequestException("Brak wystarczającej ilości złota");
      }

      const backpackCount = await this.equipmentRepository.countItemsInLocation(userId, "backpack", trx);
      if (backpackCount >= BACKPACK_CAPACITY) {
        throw new BadRequestException("Brak miejsca w plecaku");
      }

      const hasEnrollment = await this.equipmentRepository.isUserEnrolledInCourse(userId, offer.courseId, trx);
      if (!hasEnrollment) {
        throw new ForbiddenException("Musisz być zapisany na kurs powiązany z tym przedmiotem");
      }

      const updatedGold = await this.shopRepository.updateGold(userId, -offer.price, trx);
      if (!updatedGold || updatedGold.gold < 0) {
        throw new BadRequestException("Nie udało się zaktualizować stanu złota");
      }

      await this.shopRepository.insertGoldTransaction(
        {
          userId,
          amount: -offer.price,
          source: "purchase",
          meta: { offerId: offer.id },
        },
        trx,
      );

      const sellPrice = this.computeSellPriceFromPurchase(offer.price, offer.resistancePercent);

      await this.equipmentRepository.insertItem(
        {
          userId,
          slot: offer.slot,
          courseId: offer.courseId,
          resistancePercent: offer.resistancePercent,
          location: "backpack",
          source: "shop",
          purchasePrice: offer.price,
          sellPrice,
        },
        trx,
      );

      await this.shopRepository.deleteUserOffer(offer.userOfferId, trx);

      return this.composeState(userId, trx);
    });
  }

  async sellItem(userId: UUIDType, itemId: UUIDType): Promise<ShopState> {
    return this.db.transaction(async (trx) => {
      const item = await this.equipmentRepository.getItemById(itemId, userId, trx);
      if (!item) {
        throw new NotFoundException("Nie znaleziono wskazanego przedmiotu");
      }

      if (item.location !== "backpack") {
        throw new BadRequestException("Najpierw zdejmij przedmiot, aby go sprzedać");
      }

      const salePrice = item.sellPrice ?? this.computeDefaultSellPrice(item.resistancePercent);
      if (salePrice <= 0) {
        throw new BadRequestException("Tego przedmiotu nie można sprzedać");
      }

      await this.equipmentRepository.deleteItems([item.id], userId, trx);

      const updatedGold = await this.shopRepository.updateGold(userId, salePrice, trx);
      if (!updatedGold) {
        throw new BadRequestException("Nie udało się zaktualizować stanu złota");
      }

      await this.shopRepository.insertGoldTransaction(
        {
          userId,
          amount: salePrice,
          source: "refund",
          meta: { itemId: item.id },
        },
        trx,
      );

      const expiresAt = addHours(new Date(), 24);
      await this.shopRepository.insertBuyback(
        {
          userId,
          slot: item.slot,
          courseId: item.courseId,
          resistancePercent: item.resistancePercent,
          price: salePrice,
          expiresAt,
        },
        trx,
      );

      return this.composeState(userId, trx);
    });
  }

  async buyBackItem(userId: UUIDType, buybackId: UUIDType): Promise<ShopState> {
    return this.db.transaction(async (trx) => {
      const now = new Date();
      const buyback = await this.shopRepository.findBuybackById(userId, buybackId, now, trx);
      if (!buyback) {
        throw new NotFoundException("Nie znaleziono przedmiotu do odkupienia");
      }

      const profile = await this.shopRepository.getOrCreateProfile(userId, trx);
      if (profile.gold < buyback.price) {
        throw new BadRequestException("Brak wystarczającej ilości złota");
      }

      const backpackCount = await this.equipmentRepository.countItemsInLocation(userId, "backpack", trx);
      if (backpackCount >= BACKPACK_CAPACITY) {
        throw new BadRequestException("Brak miejsca w plecaku");
      }

      const updatedGold = await this.shopRepository.updateGold(userId, -buyback.price, trx);
      if (!updatedGold || updatedGold.gold < 0) {
        throw new BadRequestException("Nie udało się zaktualizować stanu złota");
      }

      await this.shopRepository.insertGoldTransaction(
        {
          userId,
          amount: -buyback.price,
          source: "purchase",
          meta: { buybackId },
        },
        trx,
      );

      await this.equipmentRepository.insertItem(
        {
          userId,
          slot: buyback.slot,
          courseId: buyback.courseId,
          resistancePercent: buyback.resistancePercent,
          location: "backpack",
          source: "shop",
          purchasePrice: buyback.price,
          sellPrice: this.computeDefaultSellPrice(buyback.resistancePercent),
        },
        trx,
      );

      await this.shopRepository.deleteBuyback(userId, buybackId, trx);

      return this.composeState(userId, trx);
    });
  }

  private async composeState(userId: UUIDType, dbInstance: DatabasePg = this.db): Promise<ShopState> {
    const forDate = this.getForDate();
    let offers = await this.shopRepository.listUserOffersForDate(userId, forDate, dbInstance);
    const availableCount = offers.filter((offer) => !offer.isPurchased).length;
    if (availableCount < 4) {
      await this.ensureDailyOffers(userId, forDate, offers, dbInstance);
      offers = await this.shopRepository.listUserOffersForDate(userId, forDate, dbInstance);
    }

    const [profile, backpack, buybacks] = await Promise.all([
      this.shopRepository.getOrCreateProfile(userId, dbInstance),
      this.equipmentRepository.listBackpackItems(userId, dbInstance),
      this.shopRepository.listBuybacks(userId, new Date(), dbInstance),
    ]);

    return {
      gold: profile.gold,
      offers: offers
        .filter((offer) => !offer.isPurchased)
        .map(({ isPurchased, ...rest }) => rest),
      buybacks,
      backpack,
    };
  }

  private async ensureDailyOffers(
    userId: UUIDType,
    forDate: string,
    existing: Array<ShopOfferEntity & { userOfferId: UUIDType; isPurchased: boolean }> | null,
    dbInstance: DatabasePg = this.db,
  ) {
    const current =
      existing ?? (await this.shopRepository.listUserOffersForDate(userId, forDate, dbInstance));

    const available = current.filter((offer) => !offer.isPurchased);
    if (available.length >= 4) return;

    const needed = 4 - available.length;
    const courseIds = await this.shopRepository.listUserCourseIds(userId, dbInstance);
    if (!courseIds.length) return;

    const usedSlots = new Set(current.map((offer) => offer.slot));
    const availableSlots = ITEM_SLOTS.filter((slot) => !usedSlots.has(slot));

    if (!availableSlots.length) return;

    const shuffledSlots = [...availableSlots].sort(() => Math.random() - 0.5);
    const generated = [];
    for (let i = 0; i < needed && i < shuffledSlots.length; i += 1) {
      const courseId = courseIds[Math.floor(Math.random() * courseIds.length)]!;
      generated.push({
        courseId,
        slot: shuffledSlots[i]!,
        resistancePercent: this.rollResistance(),
        price: 3,
      });
    }

    await this.shopRepository.insertUserOffersForDate(userId, forDate, generated, dbInstance);
  }

  private getForDate(date = new Date()) {
    return startOfDay(date).toISOString().split("T")[0]!;
  }

  private rollResistance() {
    return Math.floor(Math.random() * 21) + 10; // 10-30
  }

  private computeSellPriceFromPurchase(price: number, resistance: number) {
    const baseline = Math.floor(price * 0.6);
    const resistanceBonus = resistance * 2;
    return Math.max(5, baseline + resistanceBonus);
  }

  private computeDefaultSellPrice(resistance: number) {
    return Math.max(5, resistance * 5);
  }
}
