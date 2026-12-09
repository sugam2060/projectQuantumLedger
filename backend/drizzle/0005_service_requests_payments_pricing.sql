CREATE TABLE "pricing_items" (
	"item" text PRIMARY KEY NOT NULL,
	"amount_paisa" integer NOT NULL,
	"currency" text DEFAULT 'NPR' NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone,
	CONSTRAINT "pricing_items_item_chk" CHECK (item IN ('branch', 'terminal')),
	CONSTRAINT "pricing_items_amount_chk" CHECK (amount_paisa >= 0),
	CONSTRAINT "pricing_items_currency_chk" CHECK (currency = 'NPR')
);
--> statement-breakpoint
ALTER TABLE "pricing_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "service_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"business_id" uuid NOT NULL,
	"requested_by" uuid,
	"kind" text NOT NULL,
	"status" text DEFAULT 'awaiting_payment' NOT NULL,
	"payload" jsonb NOT NULL,
	"branch_code" text,
	"target_id" uuid,
	"branch_id" uuid,
	"amount_paisa" integer NOT NULL,
	"currency" text DEFAULT 'NPR' NOT NULL,
	"price_snapshot" jsonb,
	"paid_at" timestamp with time zone,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"review_notes" text,
	"fulfilled_at" timestamp with time zone,
	"result" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "service_requests_kind_chk" CHECK (kind IN ('branch_create', 'terminal_create', 'terminal_revoke', 'branch_revoke')),
	CONSTRAINT "service_requests_status_chk" CHECK (status IN ('awaiting_payment', 'paid', 'provisioned', 'rejected', 'cancelled', 'completed')),
	CONSTRAINT "service_requests_amount_chk" CHECK (amount_paisa >= 0),
	CONSTRAINT "service_requests_currency_chk" CHECK (currency = 'NPR'),
	CONSTRAINT "service_requests_revoke_free_chk" CHECK (kind NOT IN ('terminal_revoke', 'branch_revoke') OR amount_paisa = 0)
);
--> statement-breakpoint
ALTER TABLE "service_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"amount_paisa" integer NOT NULL,
	"currency" text DEFAULT 'NPR' NOT NULL,
	"status" text DEFAULT 'initiated' NOT NULL,
	"provider_ref" text NOT NULL,
	"provider_transaction_id" text,
	"raw" jsonb,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_provider_chk" CHECK (provider IN ('esewa', 'khalti', 'fonepay')),
	CONSTRAINT "payments_status_chk" CHECK (status IN ('initiated', 'verified', 'failed')),
	CONSTRAINT "payments_amount_chk" CHECK (amount_paisa > 0),
	CONSTRAINT "payments_currency_chk" CHECK (currency = 'NPR'),
	CONSTRAINT "payments_verified_at_chk" CHECK ((status = 'verified') = (verified_at IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pricing_items" ADD CONSTRAINT "pricing_items_updated_by_platform_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."platform_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_business_id_business_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."business"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_reviewed_by_platform_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."platform_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "service_requests_business_created_idx" ON "service_requests" USING btree ("business_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "service_requests_status_created_idx" ON "service_requests" USING btree ("status","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "service_requests_open_branch_code_uq" ON "service_requests" USING btree ("business_id","branch_code") WHERE kind = 'branch_create' AND status IN ('awaiting_payment', 'paid');--> statement-breakpoint
CREATE UNIQUE INDEX "service_requests_open_revoke_target_uq" ON "service_requests" USING btree ("business_id","kind","target_id") WHERE kind IN ('terminal_revoke', 'branch_revoke') AND status IN ('awaiting_payment', 'paid');--> statement-breakpoint
CREATE UNIQUE INDEX "payments_provider_ref_uq" ON "payments" USING btree ("provider","provider_ref");--> statement-breakpoint
CREATE UNIQUE INDEX "payments_provider_txn_uq" ON "payments" USING btree ("provider","provider_transaction_id") WHERE provider_transaction_id IS NOT NULL;--> statement-breakpoint
CREATE INDEX "payments_reference_created_idx" ON "payments" USING btree ("reference_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE POLICY "pricing_items_select" ON "pricing_items" AS PERMISSIVE FOR SELECT TO "fortis_app" USING (app.current_user_id() IS NOT NULL OR app.is_platform_user());--> statement-breakpoint
CREATE POLICY "pricing_items_update" ON "pricing_items" AS PERMISSIVE FOR UPDATE TO "fortis_app" USING (app.is_platform_user()) WITH CHECK (app.is_platform_user());--> statement-breakpoint
CREATE POLICY "service_requests_select" ON "service_requests" AS PERMISSIVE FOR SELECT TO "fortis_app" USING (
        app.has_permission(business_id, NULL, 'request:read')
        OR app.is_platform_user()
      );--> statement-breakpoint
CREATE POLICY "service_requests_insert" ON "service_requests" AS PERMISSIVE FOR INSERT TO "fortis_app" WITH CHECK (
        app.has_permission(business_id, NULL, 'request:create')
        AND requested_by = app.current_user_id()
        AND (
          (kind IN ('branch_create', 'terminal_create') AND status = 'awaiting_payment')
          OR (kind IN ('terminal_revoke', 'branch_revoke') AND status = 'paid' AND amount_paisa = 0)
        )
      );--> statement-breakpoint
CREATE POLICY "service_requests_update_platform" ON "service_requests" AS PERMISSIVE FOR UPDATE TO "fortis_app" USING (app.is_platform_user()) WITH CHECK (app.is_platform_user());--> statement-breakpoint
CREATE POLICY "service_requests_update_business" ON "service_requests" AS PERMISSIVE FOR UPDATE TO "fortis_app" USING (
        app.has_permission(business_id, NULL, 'request:create')
        AND status = 'awaiting_payment'
      ) WITH CHECK (
        app.has_permission(business_id, NULL, 'request:create')
        AND status IN ('cancelled', 'paid')
      );--> statement-breakpoint
CREATE POLICY "payments_select" ON "payments" AS PERMISSIVE FOR SELECT TO "fortis_app" USING (
        app.is_platform_user()
        OR EXISTS (SELECT 1 FROM service_requests sr WHERE sr.id = reference_id)
      );--> statement-breakpoint
CREATE POLICY "payments_insert" ON "payments" AS PERMISSIVE FOR INSERT TO "fortis_app" WITH CHECK (
        EXISTS (
          SELECT 1 FROM service_requests sr
           WHERE sr.id = reference_id
             AND app.has_permission(sr.business_id, NULL, 'request:create')
        )
      );--> statement-breakpoint
CREATE POLICY "payments_update" ON "payments" AS PERMISSIVE FOR UPDATE TO "fortis_app" USING (
        EXISTS (
          SELECT 1 FROM service_requests sr
           WHERE sr.id = reference_id
             AND app.has_permission(sr.business_id, NULL, 'request:create')
        )
      ) WITH CHECK (
        EXISTS (
          SELECT 1 FROM service_requests sr
           WHERE sr.id = reference_id
             AND app.has_permission(sr.business_id, NULL, 'request:create')
        )
      );--> statement-breakpoint
-- Default prices in paisa: a new branch 5,000 NPR, a new terminal 1,500 NPR. Platform staff change them later.
INSERT INTO "pricing_items" ("item", "amount_paisa") VALUES ('branch', 500000), ('terminal', 150000);--> statement-breakpoint
-- Businesses no longer revoke terminals themselves: they request it and platform staff approve (service_requests).
-- The cascade removes the key from role grants and member overrides.
DELETE FROM "permissions" WHERE "key" = 'terminal:revoke';
