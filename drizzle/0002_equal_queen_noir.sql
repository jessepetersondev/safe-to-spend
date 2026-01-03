CREATE TABLE "balance_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bank_account_id" uuid NOT NULL,
	"balance" numeric(12, 2) NOT NULL,
	"available_balance" numeric(12, 2),
	"snapshot_date" date NOT NULL,
	"snapshot_time" timestamp DEFAULT now() NOT NULL,
	"sync_source" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "balance_snapshots_unique" UNIQUE("bank_account_id","snapshot_date","sync_source")
);
--> statement-breakpoint
CREATE TABLE "bank_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"plaid_access_token" text,
	"plaid_item_id" text,
	"plaid_account_id" text,
	"account_name" text NOT NULL,
	"account_type" text,
	"account_mask" text,
	"institution_name" text,
	"is_primary" boolean DEFAULT false NOT NULL,
	"is_manual" boolean DEFAULT false NOT NULL,
	"manual_balance" numeric(12, 2),
	"last_synced_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "bank_accounts_plaid_item_id_unique" UNIQUE("plaid_item_id")
);
--> statement-breakpoint
CREATE TABLE "daily_allocations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"weekly_budget_id" uuid NOT NULL,
	"allocation_date" date NOT NULL,
	"allocated_amount" numeric(12, 2) NOT NULL,
	"spent_amount" numeric(12, 2) DEFAULT '0',
	"rollover_from_previous" numeric(12, 2) DEFAULT '0',
	"is_reconciled" boolean DEFAULT false NOT NULL,
	"reconciled_at" timestamp,
	"actual_balance_eod" numeric(12, 2),
	"expected_balance_eod" numeric(12, 2),
	"variance" numeric(12, 2),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "daily_allocations_budget_date_unique" UNIQUE("weekly_budget_id","allocation_date")
);
--> statement-breakpoint
CREATE TABLE "plaid_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"plaid_item_id" text NOT NULL,
	"plaid_access_token" text NOT NULL,
	"institution_id" text,
	"institution_name" text,
	"status" text DEFAULT 'active' NOT NULL,
	"error_code" text,
	"error_message" text,
	"last_successful_update" timestamp,
	"webhook_url" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "plaid_items_item_id_unique" UNIQUE("plaid_item_id")
);
--> statement-breakpoint
CREATE TABLE "savings_bucket" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"current_balance" numeric(12, 2) DEFAULT '0' NOT NULL,
	"total_deposited" numeric(12, 2) DEFAULT '0' NOT NULL,
	"total_withdrawn" numeric(12, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "savings_bucket_user_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "savings_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"savings_bucket_id" uuid NOT NULL,
	"transaction_type" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"source" text NOT NULL,
	"daily_allocation_id" uuid,
	"description" text,
	"transaction_date" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"week_start_day" text DEFAULT 'monday' NOT NULL,
	"auto_sync_enabled" boolean DEFAULT true NOT NULL,
	"sync_frequency_hours" integer DEFAULT 6 NOT NULL,
	"enable_notifications" boolean DEFAULT true NOT NULL,
	"notify_approaching_limit" boolean DEFAULT true NOT NULL,
	"approaching_limit_threshold" integer DEFAULT 80 NOT NULL,
	"notify_exceeded_budget" boolean DEFAULT true NOT NULL,
	"notify_daily_summary" boolean DEFAULT true NOT NULL,
	"daily_summary_time" time DEFAULT '20:00:00',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_preferences_user_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "weekly_budgets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"bank_account_id" uuid NOT NULL,
	"week_start_date" date NOT NULL,
	"week_end_date" date NOT NULL,
	"starting_balance" numeric(12, 2) NOT NULL,
	"total_allocated" numeric(12, 2) NOT NULL,
	"unallocated_amount" numeric(12, 2) DEFAULT '0',
	"is_active" boolean DEFAULT true NOT NULL,
	"rollover_preference" text NOT NULL,
	"rollover_split_percentage" integer DEFAULT 50,
	"auto_rollover" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "weekly_budgets_user_week_unique" UNIQUE("user_id","week_start_date")
);
--> statement-breakpoint
ALTER TABLE "balance_snapshots" ADD CONSTRAINT "balance_snapshots_bank_account_id_bank_accounts_id_fk" FOREIGN KEY ("bank_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_allocations" ADD CONSTRAINT "daily_allocations_weekly_budget_id_weekly_budgets_id_fk" FOREIGN KEY ("weekly_budget_id") REFERENCES "public"."weekly_budgets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plaid_items" ADD CONSTRAINT "plaid_items_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "savings_bucket" ADD CONSTRAINT "savings_bucket_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "savings_transactions" ADD CONSTRAINT "savings_transactions_savings_bucket_id_savings_bucket_id_fk" FOREIGN KEY ("savings_bucket_id") REFERENCES "public"."savings_bucket"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "savings_transactions" ADD CONSTRAINT "savings_transactions_daily_allocation_id_daily_allocations_id_fk" FOREIGN KEY ("daily_allocation_id") REFERENCES "public"."daily_allocations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_budgets" ADD CONSTRAINT "weekly_budgets_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_budgets" ADD CONSTRAINT "weekly_budgets_bank_account_id_bank_accounts_id_fk" FOREIGN KEY ("bank_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "balance_snapshots_account_date_idx" ON "balance_snapshots" USING btree ("bank_account_id","snapshot_date");--> statement-breakpoint
CREATE INDEX "balance_snapshots_date_idx" ON "balance_snapshots" USING btree ("snapshot_date");--> statement-breakpoint
CREATE INDEX "bank_accounts_user_id_idx" ON "bank_accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "bank_accounts_plaid_item_id_idx" ON "bank_accounts" USING btree ("plaid_item_id");--> statement-breakpoint
CREATE INDEX "bank_accounts_primary_idx" ON "bank_accounts" USING btree ("is_primary","user_id");--> statement-breakpoint
CREATE INDEX "daily_allocations_budget_date_idx" ON "daily_allocations" USING btree ("weekly_budget_id","allocation_date");--> statement-breakpoint
CREATE INDEX "daily_allocations_date_idx" ON "daily_allocations" USING btree ("allocation_date");--> statement-breakpoint
CREATE INDEX "daily_allocations_reconciled_idx" ON "daily_allocations" USING btree ("is_reconciled","allocation_date");--> statement-breakpoint
CREATE INDEX "plaid_items_user_idx" ON "plaid_items" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "plaid_items_item_id_idx" ON "plaid_items" USING btree ("plaid_item_id");--> statement-breakpoint
CREATE INDEX "plaid_items_status_idx" ON "plaid_items" USING btree ("status");--> statement-breakpoint
CREATE INDEX "savings_transactions_bucket_date_idx" ON "savings_transactions" USING btree ("savings_bucket_id","transaction_date");--> statement-breakpoint
CREATE INDEX "savings_transactions_allocation_idx" ON "savings_transactions" USING btree ("daily_allocation_id");--> statement-breakpoint
CREATE INDEX "weekly_budgets_user_week_idx" ON "weekly_budgets" USING btree ("user_id","week_start_date");--> statement-breakpoint
CREATE INDEX "weekly_budgets_active_idx" ON "weekly_budgets" USING btree ("is_active","user_id");