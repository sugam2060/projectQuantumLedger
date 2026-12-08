ALTER TABLE "terminals" DROP CONSTRAINT "terminals_status_chk";--> statement-breakpoint
ALTER TABLE "terminals" ADD COLUMN "revoked_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "access_logs_business_created_idx" ON "access_logs" USING btree ("business_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "terminals" ADD CONSTRAINT "terminals_revoked_at_chk" CHECK ((status = 'revoked') = (revoked_at IS NOT NULL));--> statement-breakpoint
ALTER TABLE "terminals" ADD CONSTRAINT "terminals_status_chk" CHECK (status IN ('active', 'inactive', 'maintenance', 'revoked'));--> statement-breakpoint
CREATE POLICY "terminals_update_by_permission" ON "terminals" AS PERMISSIVE FOR UPDATE TO "fortis_app" USING (
        app.has_permission(business_id, branch_id, 'terminal:update')
        AND status IN ('active', 'maintenance')
      ) WITH CHECK (
        app.has_permission(business_id, branch_id, 'terminal:update')
        AND status IN ('active', 'maintenance')
      );--> statement-breakpoint
ALTER POLICY "platform_users_select" ON "platform_users" TO fortis_app USING (
        id = app.current_platform_user_id() OR app.is_platform_user()
      );