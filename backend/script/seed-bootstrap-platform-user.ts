import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { hash, type Algorithm } from '@node-rs/argon2';
import { Pool } from 'pg';

const backendDirectory = resolve(__dirname, '..');

async function seedBootstrapPlatformUser(): Promise<void> {
  const envFile = resolve(backendDirectory, '.env');
  if (existsSync(envFile)) process.loadEnvFile(envFile);

  const connectionString = process.env.DATABASE_MIGRATION_URL?.trim();
  const email = process.env.BOOTSTRAP_PLATFORM_EMAIL?.trim().toLowerCase();
  const name = process.env.BOOTSTRAP_PLATFORM_NAME?.trim();
  const password = process.env.BOOTSTRAP_PLATFORM_PASSWORD;

  if (!connectionString) throw new Error('DATABASE_MIGRATION_URL must be set.');
  if (!email || !name || !password) {
    throw new Error(
      'Set BOOTSTRAP_PLATFORM_EMAIL, BOOTSTRAP_PLATFORM_NAME, and BOOTSTRAP_PLATFORM_PASSWORD in the environment or backend/.env.',
    );
  }
  if (password.length < 6 || password.length > 128) {
    throw new Error('Bootstrap password must be between 6 and 128 characters.');
  }

  const pool = new Pool({ connectionString, max: 1 });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Serialize concurrent runs and ensure there can be only one bootstrap user.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('fortis:bootstrap-platform-user'))");

    const bootstrap = await client.query<{ email_normalized: string }>(
      'SELECT email_normalized FROM public.platform_users WHERE is_bootstrap FOR UPDATE',
    );
    if (bootstrap.rowCount) {
      if (bootstrap.rows[0].email_normalized !== email) {
        throw new Error(
          `A bootstrap platform user already exists (${bootstrap.rows[0].email_normalized}); refusing to create another.`,
        );
      }
      await client.query('COMMIT');
      console.info(`Bootstrap platform user ${email} already exists; no changes made.`);
      return;
    }

    const existing = await client.query(
      'SELECT 1 FROM public.platform_users WHERE email_normalized = $1',
      [email],
    );
    if (existing.rowCount) {
      throw new Error(`Platform user ${email} exists but is not the bootstrap user; refusing to promote it.`);
    }

    const passwordHash = await hash(password, {
      algorithm: 2 as Algorithm,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
    });
    await client.query(
      `INSERT INTO public.platform_users
         (email_normalized, password_hash, name, status, is_bootstrap, role)
       VALUES ($1, $2, $3, 'active', true, 'admin')`,
      [email, passwordHash, name],
    );
    await client.query('COMMIT');
    console.info(`Created bootstrap platform user ${email}.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seedBootstrapPlatformUser().catch((error: unknown) => {
  console.error('Bootstrap platform user seed failed:', error);
  process.exitCode = 1;
});
