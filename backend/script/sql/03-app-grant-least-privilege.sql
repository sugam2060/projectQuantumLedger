-- 03: least-privilege grants for fortis_app. Applied after the Drizzle
-- migrations (tables must exist). Idempotent, re-run on every migration.
--
-- fortis_app gets DML on application tables (RLS decides which rows), EXECUTE on
-- the app.* functions, and nothing else: no DDL, no migration ledger, and PUBLIC
-- loses its default rights on both schemas.

REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON SCHEMA app FROM PUBLIC;
GRANT USAGE ON SCHEMA app TO fortis_app;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO fortis_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA app REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- Table privileges let the application perform its operations; RLS policies
-- limit the rows each request can see or change. Keep the migration ledger
-- inaccessible to the runtime role.
DO $grant_application_tables$
DECLARE
  table_record RECORD;
BEGIN
  FOR table_record IN
    SELECT schemaname, tablename
    FROM pg_catalog.pg_tables
    WHERE schemaname = 'public'
      AND tablename <> '__drizzle_migrations'
  LOOP
    EXECUTE pg_catalog.format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I.%I TO fortis_app',
      table_record.schemaname,
      table_record.tablename
    );
  END LOOP;
END
$grant_application_tables$;

GRANT USAGE ON SCHEMA public TO fortis_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO fortis_app;

REVOKE ALL ON FUNCTION
  public.app_business_id(),
  public.app_branch_id(),
  public.app_user_id(),
  public.app_is_platform(),
  public.app_is_owner(),
  public.app_platform_user_id(),
  public.app_is_bootstrap_platform()
FROM PUBLIC;

-- Legacy helpers: still defined because historical migrations (0000-0017)
-- create policies that call them, but no live policy does any more. The runtime
-- role may not call them, so any leftover dependency fails loudly.
REVOKE EXECUTE ON FUNCTION
  public.app_business_id(),
  public.app_branch_id(),
  public.app_user_id(),
  public.app_is_platform(),
  public.app_is_owner(),
  public.app_platform_user_id(),
  public.app_is_bootstrap_platform()
FROM fortis_app;

-- Applies to future objects created by the migration connection's role.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO fortis_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO fortis_app;

DO $revoke_migration_ledger$
BEGIN
  IF pg_catalog.to_regclass('public.__drizzle_migrations') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL PRIVILEGES ON TABLE public.__drizzle_migrations FROM fortis_app';
  END IF;
END
$revoke_migration_ledger$;

-- Password hashes are not readable by the runtime role, even on rows RLS lets it
-- see. Sign-in and password changes read them only through app.auth_* functions.
REVOKE SELECT ON TABLE public.users FROM fortis_app;
GRANT SELECT (id, email_normalized, name, status, created_at, updated_at)
  ON TABLE public.users TO fortis_app;
REVOKE SELECT ON TABLE public.platform_users FROM fortis_app;
GRANT SELECT (id, email_normalized, name, status, is_bootstrap, role, created_at, updated_at)
  ON TABLE public.platform_users TO fortis_app;

-- The device-key hash binds a terminal to its machine. Only app.auth_terminal_device_hash
-- (sign-in) reads it; the runtime role can set it at activation but never read it back.
REVOKE SELECT ON TABLE public.terminals FROM fortis_app;
GRANT SELECT (id, business_id, branch_id, name, terminal_code, status,
              last_active_at, revoked_at, activated_at, created_at, updated_at)
  ON TABLE public.terminals TO fortis_app;

-- The permission catalogue is seeded by migrations and read-only at runtime.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.permissions FROM fortis_app;
-- Role grants are added or removed, never rewritten in place.
REVOKE UPDATE ON TABLE public.role_permissions FROM fortis_app;

-- Internal helpers: evaluate other users or act on them. Only the security
-- definer functions above call them; the runtime role may not.
REVOKE EXECUTE ON FUNCTION app.member_has_permission(uuid, uuid, uuid, text) FROM fortis_app;
REVOKE EXECUTE ON FUNCTION app.revoke_user_sessions(uuid) FROM fortis_app;
REVOKE EXECUTE ON FUNCTION app.role_permission_keys(uuid) FROM fortis_app;

-- Roles, role grants and overrides change only through the security definer
-- functions in 02 (app.save_role, app.delete_role, app.set_member_override, ...).
REVOKE INSERT, UPDATE, DELETE ON TABLE public.roles FROM fortis_app;
REVOKE INSERT, DELETE ON TABLE public.role_permissions FROM fortis_app;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.member_permission_overrides FROM fortis_app;

-- Role template versioning (needs the roles table, so it lives here, not in 02).
-- roles.version counts edits of a role template. Any UPDATE raises it by one
-- unless the statement already set a new value (the authorization seed does).
CREATE OR REPLACE FUNCTION public.bump_role_template_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NEW.version = OLD.version THEN
    NEW.version := OLD.version + 1;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bump_role_template_version() FROM PUBLIC;

DROP TRIGGER IF EXISTS roles_bump_template_version ON public.roles;
CREATE TRIGGER roles_bump_template_version
BEFORE UPDATE ON public.roles
FOR EACH ROW
EXECUTE FUNCTION public.bump_role_template_version();
