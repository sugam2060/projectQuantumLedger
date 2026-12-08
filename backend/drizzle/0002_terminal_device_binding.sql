ALTER TABLE "terminals" ADD COLUMN "device_key_hash" text;--> statement-breakpoint
ALTER TABLE "terminals" ADD COLUMN "activated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "terminals" ADD CONSTRAINT "terminals_device_binding_chk" CHECK (status <> 'inactive' OR (device_key_hash IS NULL AND activated_at IS NULL));