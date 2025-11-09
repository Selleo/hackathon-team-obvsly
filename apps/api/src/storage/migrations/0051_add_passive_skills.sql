ALTER TABLE "game_profiles" ADD COLUMN IF NOT EXISTS "skill_points" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "passive_skill_nodes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"slug" varchar(100) NOT NULL,
	"name" varchar(150) NOT NULL,
	"description" text NOT NULL,
	"tier" smallint DEFAULT 1 NOT NULL,
	"position_x" smallint DEFAULT 0 NOT NULL,
	"position_y" smallint DEFAULT 0 NOT NULL,
	"icon" varchar(100),
	"cost" smallint DEFAULT 1 NOT NULL,
	"effect_data" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "passive_skill_nodes_slug_unique" ON "passive_skill_nodes" USING btree ("slug");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "passive_skill_nodes_tier_idx" ON "passive_skill_nodes" USING btree ("tier");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "passive_skill_edges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"parent_id" uuid NOT NULL,
	"child_id" uuid NOT NULL,
	CONSTRAINT "passive_skill_edges_parent_id_passive_skill_nodes_id_fk" FOREIGN KEY ("parent_id") REFERENCES "passive_skill_nodes"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "passive_skill_edges_child_id_passive_skill_nodes_id_fk" FOREIGN KEY ("child_id") REFERENCES "passive_skill_nodes"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "passive_skill_edges_unique" ON "passive_skill_edges" USING btree ("parent_id","child_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "passive_skill_edges_parent_idx" ON "passive_skill_edges" USING btree ("parent_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "passive_skill_edges_child_idx" ON "passive_skill_edges" USING btree ("child_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_passive_skill_nodes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"user_id" uuid NOT NULL,
	"node_id" uuid NOT NULL,
	CONSTRAINT "user_passive_skill_nodes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "user_passive_skill_nodes_node_id_passive_skill_nodes_id_fk" FOREIGN KEY ("node_id") REFERENCES "passive_skill_nodes"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "user_passive_skill_nodes_unique" ON "user_passive_skill_nodes" USING btree ("user_id","node_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_passive_skill_nodes_user_idx" ON "user_passive_skill_nodes" USING btree ("user_id");
