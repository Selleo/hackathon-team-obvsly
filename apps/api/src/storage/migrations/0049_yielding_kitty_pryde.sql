DO $$ BEGIN
 CREATE TYPE "public"."encounter_state" AS ENUM('pending', 'in_progress', 'defeated', 'player_defeated');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."enemy_kind" AS ENUM('mob', 'boss');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."gold_source" AS ENUM('drop', 'quest', 'purchase', 'admin', 'refund', 'other');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."question_difficulty" AS ENUM('easy', 'medium', 'hard');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."run_status" AS ENUM('in_progress', 'won', 'lost', 'abandoned');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."xp_source" AS ENUM('first_defeat', 'quest', 'admin', 'other');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "daily_dungeons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"user_id" uuid NOT NULL,
	"for_date" date NOT NULL,
	"status" text DEFAULT 'generated' NOT NULL,
	"max_hp" smallint DEFAULT 5 NOT NULL,
	"generation_meta" jsonb
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "dungeon_enemies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dungeon_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"kind" "enemy_kind" NOT NULL,
	"template_id" uuid,
	"category_id" uuid NOT NULL,
	"damage_on_fail" smallint DEFAULT 1 NOT NULL,
	"xp_reward" integer DEFAULT 10 NOT NULL,
	"meta" jsonb
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "dungeon_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dungeon_id" uuid NOT NULL,
	"attempt" smallint DEFAULT 1 NOT NULL,
	"status" "run_status" DEFAULT 'in_progress' NOT NULL,
	"starting_hp" smallint NOT NULL,
	"current_hp" smallint NOT NULL,
	"started_at" timestamp (3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"finished_at" timestamp (3) with time zone,
	"meta" jsonb
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "enemy_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dungeon_enemy_id" uuid NOT NULL,
	"content" text NOT NULL,
	"explanation" text,
	"difficulty" "question_difficulty",
	"origin" jsonb,
	"lms_ref" jsonb,
	"created_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "enemy_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"name" text NOT NULL,
	"kind" "enemy_kind" NOT NULL,
	"category_id" uuid NOT NULL,
	"base_damage_on_fail" smallint DEFAULT 1 NOT NULL,
	"base_xp_reward" integer DEFAULT 10 NOT NULL,
	"meta" jsonb
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "game_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"user_id" uuid NOT NULL,
	"xp" integer DEFAULT 0 NOT NULL,
	"gold" integer DEFAULT 0 NOT NULL,
	"level" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "gold_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"source" "gold_source" NOT NULL,
	"amount" integer NOT NULL,
	"dungeon_run_id" uuid,
	"meta" jsonb,
	"created_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "question_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question_id" uuid NOT NULL,
	"label" char(1) NOT NULL,
	"content" text NOT NULL,
	"is_correct" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "run_answers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"encounter_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"chosen_option_id" uuid NOT NULL,
	"is_correct" boolean NOT NULL,
	"response_time_ms" integer,
	"answered_at" timestamp (3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"hp_before" smallint,
	"hp_after" smallint
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "run_encounters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"dungeon_enemy_id" uuid NOT NULL,
	"order" smallint NOT NULL,
	"state" "encounter_state" DEFAULT 'pending' NOT NULL,
	"correct_count" smallint DEFAULT 0 NOT NULL,
	"wrong_count" smallint DEFAULT 0 NOT NULL,
	"damage_taken" smallint DEFAULT 0 NOT NULL,
	"started_at" timestamp (3) with time zone,
	"finished_at" timestamp (3) with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_enemy_first_defeats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"enemy_template_id" uuid NOT NULL,
	"first_defeated_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"dungeon_run_id" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "xp_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"source" "xp_source" NOT NULL,
	"amount" integer NOT NULL,
	"enemy_template_id" uuid,
	"dungeon_run_id" uuid,
	"meta" jsonb,
	"created_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "daily_dungeons" ADD CONSTRAINT "daily_dungeons_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "dungeon_enemies" ADD CONSTRAINT "dungeon_enemies_dungeon_id_daily_dungeons_id_fk" FOREIGN KEY ("dungeon_id") REFERENCES "public"."daily_dungeons"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "dungeon_enemies" ADD CONSTRAINT "dungeon_enemies_template_id_enemy_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."enemy_templates"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "dungeon_enemies" ADD CONSTRAINT "dungeon_enemies_category_id_courses_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."courses"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "dungeon_runs" ADD CONSTRAINT "dungeon_runs_dungeon_id_daily_dungeons_id_fk" FOREIGN KEY ("dungeon_id") REFERENCES "public"."daily_dungeons"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "enemy_questions" ADD CONSTRAINT "enemy_questions_dungeon_enemy_id_dungeon_enemies_id_fk" FOREIGN KEY ("dungeon_enemy_id") REFERENCES "public"."dungeon_enemies"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "enemy_templates" ADD CONSTRAINT "enemy_templates_category_id_courses_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."courses"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "game_profiles" ADD CONSTRAINT "game_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "gold_transactions" ADD CONSTRAINT "gold_transactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "gold_transactions" ADD CONSTRAINT "gold_transactions_dungeon_run_id_dungeon_runs_id_fk" FOREIGN KEY ("dungeon_run_id") REFERENCES "public"."dungeon_runs"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "question_options" ADD CONSTRAINT "question_options_question_id_enemy_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."enemy_questions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "run_answers" ADD CONSTRAINT "run_answers_encounter_id_run_encounters_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "public"."run_encounters"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "run_answers" ADD CONSTRAINT "run_answers_question_id_enemy_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."enemy_questions"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "run_answers" ADD CONSTRAINT "run_answers_chosen_option_id_question_options_id_fk" FOREIGN KEY ("chosen_option_id") REFERENCES "public"."question_options"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "run_encounters" ADD CONSTRAINT "run_encounters_run_id_dungeon_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."dungeon_runs"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "run_encounters" ADD CONSTRAINT "run_encounters_dungeon_enemy_id_dungeon_enemies_id_fk" FOREIGN KEY ("dungeon_enemy_id") REFERENCES "public"."dungeon_enemies"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_enemy_first_defeats" ADD CONSTRAINT "user_enemy_first_defeats_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_enemy_first_defeats" ADD CONSTRAINT "user_enemy_first_defeats_enemy_template_id_enemy_templates_id_fk" FOREIGN KEY ("enemy_template_id") REFERENCES "public"."enemy_templates"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_enemy_first_defeats" ADD CONSTRAINT "user_enemy_first_defeats_dungeon_run_id_dungeon_runs_id_fk" FOREIGN KEY ("dungeon_run_id") REFERENCES "public"."dungeon_runs"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "xp_transactions" ADD CONSTRAINT "xp_transactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "xp_transactions" ADD CONSTRAINT "xp_transactions_enemy_template_id_enemy_templates_id_fk" FOREIGN KEY ("enemy_template_id") REFERENCES "public"."enemy_templates"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "xp_transactions" ADD CONSTRAINT "xp_transactions_dungeon_run_id_dungeon_runs_id_fk" FOREIGN KEY ("dungeon_run_id") REFERENCES "public"."dungeon_runs"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "daily_dungeons_user_day_unique" ON "daily_dungeons" USING btree ("user_id","for_date");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "daily_dungeons_user_idx" ON "daily_dungeons" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "dungeon_enemies_dungeon_idx" ON "dungeon_enemies" USING btree ("dungeon_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "dungeon_enemies_unique_position" ON "dungeon_enemies" USING btree ("dungeon_id","position");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "dungeon_runs_dungeon_idx" ON "dungeon_runs" USING btree ("dungeon_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "dungeon_runs_unique_attempt" ON "dungeon_runs" USING btree ("dungeon_id","attempt");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "enemy_questions_enemy_idx" ON "enemy_questions" USING btree ("dungeon_enemy_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "enemy_templates_category_idx" ON "enemy_templates" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "enemy_templates_kind_idx" ON "enemy_templates" USING btree ("kind");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "game_profiles_user_unique" ON "game_profiles" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "game_profiles_user_idx" ON "game_profiles" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gold_tx_user_idx" ON "gold_transactions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "question_options_question_idx" ON "question_options" USING btree ("question_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "question_options_unique_label" ON "question_options" USING btree ("question_id","label");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "run_answers_unique_q" ON "run_answers" USING btree ("encounter_id","question_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "run_answers_encounter_idx" ON "run_answers" USING btree ("encounter_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "run_encounters_run_idx" ON "run_encounters" USING btree ("run_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "run_encounters_unique_order" ON "run_encounters" USING btree ("run_id","order");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "run_encounters_unique_enemy" ON "run_encounters" USING btree ("run_id","dungeon_enemy_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "user_enemy_first_defeats_unique" ON "user_enemy_first_defeats" USING btree ("user_id","enemy_template_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_enemy_first_defeats_user_idx" ON "user_enemy_first_defeats" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "xp_tx_user_idx" ON "xp_transactions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "xp_tx_enemy_idx" ON "xp_transactions" USING btree ("enemy_template_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "xp_tx_first_defeat_once" ON "xp_transactions" USING btree ("user_id","source","enemy_template_id") WHERE "xp_transactions"."source" = 'first_defeat';