ALTER TABLE "user_shop_offers" ADD COLUMN IF NOT EXISTS "slot" item_slot;
ALTER TABLE "user_shop_offers" ADD COLUMN IF NOT EXISTS "course_id" uuid;
ALTER TABLE "user_shop_offers" ADD COLUMN IF NOT EXISTS "resistance_percent" smallint;
ALTER TABLE "user_shop_offers" ADD COLUMN IF NOT EXISTS "price" integer;

UPDATE "user_shop_offers" uso
SET
  slot = so.slot,
  course_id = so.course_id,
  resistance_percent = COALESCE(so.resistance_percent, 15),
  price = 3
FROM "shop_offers" so
WHERE uso.shop_offer_id = so.id;

ALTER TABLE "user_shop_offers" ALTER COLUMN "slot" SET NOT NULL;
ALTER TABLE "user_shop_offers" ALTER COLUMN "course_id" SET NOT NULL;
ALTER TABLE "user_shop_offers" ALTER COLUMN "resistance_percent" SET NOT NULL;
ALTER TABLE "user_shop_offers" ALTER COLUMN "price" SET NOT NULL;

ALTER TABLE "user_shop_offers" DROP CONSTRAINT IF EXISTS "user_shop_offers_shop_offer_id_shop_offers_id_fk";
ALTER TABLE "user_shop_offers" ADD CONSTRAINT "user_shop_offers_course_id_courses_id_fk"
  FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE restrict ON UPDATE no action;

DROP INDEX IF EXISTS "user_shop_offers_unique";
CREATE UNIQUE INDEX "user_shop_offers_unique" ON "user_shop_offers" ("user_id", "slot", "for_date");

ALTER TABLE "user_shop_offers" DROP COLUMN IF EXISTS "shop_offer_id";
DROP TABLE IF EXISTS "shop_offers";
