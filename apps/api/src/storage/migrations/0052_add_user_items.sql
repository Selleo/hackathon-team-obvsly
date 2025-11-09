CREATE TYPE "public"."item_slot" AS ENUM('helm', 'chest', 'legs', 'boots', 'shield');
--> statement-breakpoint
CREATE TYPE "public"."item_location" AS ENUM('backpack', 'equipped', 'sold');
--> statement-breakpoint
CREATE TYPE "public"."item_source" AS ENUM('drop', 'shop', 'admin');
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"user_id" uuid NOT NULL,
	"slot" item_slot NOT NULL,
	"course_id" uuid NOT NULL,
	"resistance_percent" smallint NOT NULL,
	"location" item_location DEFAULT 'backpack' NOT NULL,
	"source" item_source DEFAULT 'drop' NOT NULL,
	"dungeon_run_id" uuid,
	"enemy_id" uuid,
	"acquired_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"equipped_at" timestamp(3) with time zone,
	CONSTRAINT "user_items_resistance_range" CHECK (("resistance_percent" >= 0) AND ("resistance_percent" <= 100)),
	CONSTRAINT "user_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "user_items_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE restrict ON UPDATE no action,
	CONSTRAINT "user_items_dungeon_run_id_dungeon_runs_id_fk" FOREIGN KEY ("dungeon_run_id") REFERENCES "dungeon_runs"("id") ON DELETE set null ON UPDATE no action,
	CONSTRAINT "user_items_enemy_id_dungeon_enemies_id_fk" FOREIGN KEY ("enemy_id") REFERENCES "dungeon_enemies"("id") ON DELETE set null ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_items_user_idx" ON "user_items" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_items_course_idx" ON "user_items" USING btree ("course_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "user_items_equipped_slot_unique" ON "user_items" USING btree ("user_id","slot") WHERE "location" = 'equipped';
