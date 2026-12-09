import { createHash, randomBytes } from 'node:crypto';
import {
  createBranch,
  createBusinessWithOwner,
  createMembership,
  createPlatformUser,
  createTerminal,
  createUser,
} from './helpers/factories';
import { asApp, closePools, owner, truncateAll } from './helpers/test-db';

const hash = (): string =>
  createHash('sha256').update(randomBytes(32)).digest('hex');

async function systemRole(key: string): Promise<string> {
  const { rows } = await owner().query<{ id: string }>(
    'SELECT id FROM roles WHERE business_id IS NULL AND key = $1',
    [key],
  );
  return rows[0].id;
}

/** A live session row (owner insert, so it does not depend on the functions under test). */
async function insertSession(input: {
  userId?: string;
  platformUserId?: string;
  terminalId?: string;
}): Promise<string> {
  const { rows } = await owner().query<{ id: string }>(
    `INSERT INTO sessions (user_id, platform_user_id, refresh_token_hash, client_type, terminal_id, expires_at)
     VALUES ($1, $2, $3, 'desktop', $4, now() + interval '1 day') RETURNING id`,
    [
      input.userId ?? null,
      input.platformUserId ?? null,
      hash(),
      input.terminalId ?? null,
    ],
  );
  return rows[0].id;
}

async function revokedAt(sessionId: string): Promise<Date | null> {
  const { rows } = await owner().query<{ revoked_at: Date | null }>(
    'SELECT revoked_at FROM sessions WHERE id = $1',
    [sessionId],
  );
  return rows[0].revoked_at;
}

/** Calls app.update_platform_user as `actorId`, committing so the effects can be inspected. */
function updateStaff(
  actorId: string,
  targetId: string,
  role: string | null,
  status: string | null,
): Promise<string> {
  return asApp({ 'app.platform_user_id': actorId }, async (client) => {
    const { rows } = await client.query<{ outcome: string }>(
      'SELECT app.update_platform_user($1, $2, $3) AS outcome',
      [targetId, role, status],
    );
    await client.query('COMMIT');
    await client.query('BEGIN');
    return rows[0].outcome;
  });
}

/** app.platform_revoke_terminal as the given session settings, committed so effects can be inspected. */
function revokeTerminal(
  settings: Record<string, string>,
  businessId: string,
  terminalId: string,
): Promise<string> {
  return asApp(settings, async (client) => {
    const { rows } = await client.query<{ outcome: string }>(
      'SELECT app.platform_revoke_terminal($1, $2) AS outcome',
      [businessId, terminalId],
    );
    await client.query('COMMIT');
    await client.query('BEGIN');
    return rows[0].outcome;
  });
}

function revokeBranch(
  settings: Record<string, string>,
  businessId: string,
  branchId: string,
): Promise<string> {
  return asApp(settings, async (client) => {
    const { rows } = await client.query<{ outcome: string }>(
      'SELECT app.platform_revoke_branch($1, $2) AS outcome',
      [businessId, branchId],
    );
    await client.query('COMMIT');
    await client.query('BEGIN');
    return rows[0].outcome;
  });
}

const asStaff = (id: string): Record<string, string> => ({
  'app.platform_user_id': id,
});

describe('Round 1 SQL: staff management function', () => {
  beforeEach(truncateAll);
  afterAll(closePools);

  async function staff() {
    const bootstrap = await createPlatformUser({ isBootstrap: true });
    const admin = await createPlatformUser({ role: 'admin' });
    const otherAdmin = await createPlatformUser({ role: 'admin' });
    const manager = await createPlatformUser({ role: 'manager' });
    const support = await createPlatformUser({ role: 'support' });
    return { bootstrap, admin, otherAdmin, manager, support };
  }

  const roleOf = async (id: string) =>
    (
      await owner().query<{ role: string; status: string }>(
        'SELECT role, status FROM platform_users WHERE id = $1',
        [id],
      )
    ).rows[0];

  it('lets an admin change a manager and ends their sessions on disable', async () => {
    const { admin, manager } = await staff();
    const session = await insertSession({ platformUserId: manager.id });

    expect(await updateStaff(admin.id, manager.id, null, 'disabled')).toBe(
      'ok',
    );
    expect(await roleOf(manager.id)).toEqual({
      role: 'manager',
      status: 'disabled',
    });
    expect(await revokedAt(session)).not.toBeNull();
  });

  it('ends sessions on a role change but not on a no-op or re-enable', async () => {
    const { admin, support } = await staff();
    const first = await insertSession({ platformUserId: support.id });
    expect(await updateStaff(admin.id, support.id, 'support', 'active')).toBe(
      'ok',
    );
    expect(await revokedAt(first)).toBeNull();

    expect(await updateStaff(admin.id, support.id, 'manager', null)).toBe('ok');
    expect(await roleOf(support.id)).toEqual({
      role: 'manager',
      status: 'active',
    });
    expect(await revokedAt(first)).not.toBeNull();
  });

  it('never lets anyone change themselves or the bootstrap account', async () => {
    const { bootstrap, admin } = await staff();
    expect(await updateStaff(admin.id, admin.id, 'support', null)).toBe(
      'forbidden',
    );
    expect(
      await updateStaff(bootstrap.id, bootstrap.id, null, 'disabled'),
    ).toBe('forbidden');
    expect(await updateStaff(admin.id, bootstrap.id, null, 'disabled')).toBe(
      'forbidden',
    );
    expect(await roleOf(bootstrap.id)).toMatchObject({ status: 'active' });
  });

  it('keeps admins and the admin role to the bootstrap account', async () => {
    const { bootstrap, admin, otherAdmin, manager } = await staff();
    expect(await updateStaff(admin.id, otherAdmin.id, null, 'disabled')).toBe(
      'forbidden',
    );
    expect(await updateStaff(admin.id, manager.id, 'admin', null)).toBe(
      'forbidden',
    );
    expect(await roleOf(otherAdmin.id)).toMatchObject({ status: 'active' });
    expect(await roleOf(manager.id)).toMatchObject({ role: 'manager' });

    expect(
      await updateStaff(bootstrap.id, otherAdmin.id, 'manager', null),
    ).toBe('ok');
    expect(await updateStaff(bootstrap.id, manager.id, 'admin', null)).toBe(
      'ok',
    );
  });

  it('refuses callers that are not active admins', async () => {
    const { admin, manager, support } = await staff();
    expect(await updateStaff(manager.id, support.id, null, 'disabled')).toBe(
      'forbidden',
    );
    expect(await updateStaff(support.id, manager.id, 'support', null)).toBe(
      'forbidden',
    );
    await owner().query(
      "UPDATE platform_users SET status = 'disabled' WHERE id = $1",
      [admin.id],
    );
    expect(await updateStaff(admin.id, support.id, 'manager', null)).toBe(
      'forbidden',
    );
  });

  it('answers not_found and invalid', async () => {
    const { admin, support } = await staff();
    expect(
      await updateStaff(
        admin.id,
        '00000000-0000-4000-8000-000000000999',
        null,
        'disabled',
      ),
    ).toBe('not_found');
    expect(await updateStaff(admin.id, support.id, null, null)).toBe('invalid');
    expect(await updateStaff(admin.id, support.id, 'owner', null)).toBe(
      'invalid',
    );
    expect(await updateStaff(admin.id, support.id, null, 'suspended')).toBe(
      'invalid',
    );
  });

  it('lets staff read the directory but gives the app role no password hashes', async () => {
    const { manager, support } = await staff();
    const names = await asApp(
      { 'app.platform_user_id': support.id },
      async (client) => {
        const { rows } = await client.query<{ id: string }>(
          'SELECT id FROM platform_users',
        );
        return rows.length;
      },
    );
    expect(names).toBe(5);
    await asApp({ 'app.platform_user_id': manager.id }, async (client) => {
      await expect(
        client.query('SELECT password_hash FROM platform_users'),
      ).rejects.toThrow(/permission denied/);
    });
  });

  it('hides the directory from business users and anonymous requests', async () => {
    await staff();
    const { owner: boss } = await createBusinessWithOwner();
    for (const ctx of [
      { 'app.user_id': boss.id },
      {} as Record<string, string>,
    ]) {
      const count = await asApp(
        ctx,
        async (client) =>
          (await client.query('SELECT id FROM platform_users')).rowCount,
      );
      expect(count).toBe(0);
    }
  });
});

describe('Round 1 SQL: terminals', () => {
  beforeEach(truncateAll);
  afterAll(closePools);

  async function tenant() {
    const world = await createBusinessWithOwner();
    const branch2 = await createBranch(world.businessId);
    const terminal2 = await createTerminal(world.businessId, branch2);
    const cashier = await createUser();
    await createMembership({
      businessId: world.businessId,
      userId: cashier.id,
      roleId: await systemRole('cashier'),
    });
    const manager = await createUser();
    await createMembership({
      businessId: world.businessId,
      userId: manager.id,
      roleId: await systemRole('branch-manager'),
      branchId: world.branchId,
    });
    const staff = await createPlatformUser();
    return { ...world, branch2, terminal2, cashier, manager, staff };
  }

  const statusOf = async (id: string) =>
    (
      await owner().query<{ status: string; revoked_at: Date | null }>(
        'SELECT status, revoked_at FROM terminals WHERE id = $1',
        [id],
      )
    ).rows[0];

  describe('app.platform_revoke_terminal', () => {
    it('revokes the terminal and ends only its sessions', async () => {
      const t = await tenant();
      const onTerminal = await insertSession({
        userId: t.owner.id,
        terminalId: t.terminalId,
      });
      const elsewhere = await insertSession({
        userId: t.owner.id,
        terminalId: t.terminal2,
      });
      const web = await insertSession({ userId: t.owner.id });

      expect(
        await revokeTerminal(asStaff(t.staff.id), t.businessId, t.terminalId),
      ).toBe('ok');
      const row = await statusOf(t.terminalId);
      expect(row.status).toBe('revoked');
      expect(row.revoked_at).not.toBeNull();
      expect(await revokedAt(onTerminal)).not.toBeNull();
      expect(await revokedAt(elsewhere)).toBeNull();
      expect(await revokedAt(web)).toBeNull();
    });

    it('is idempotent and keeps the first revocation time', async () => {
      const t = await tenant();
      await revokeTerminal(asStaff(t.staff.id), t.businessId, t.terminalId);
      const first = (await statusOf(t.terminalId)).revoked_at;
      expect(
        await revokeTerminal(asStaff(t.staff.id), t.businessId, t.terminalId),
      ).toBe('ok');
      expect((await statusOf(t.terminalId)).revoked_at).toEqual(first);
    });

    it('is for platform staff only: business users, even owners, are forbidden', async () => {
      const t = await tenant();
      for (const user of [t.owner, t.manager, t.cashier]) {
        expect(
          await revokeTerminal(
            { 'app.user_id': user.id },
            t.businessId,
            t.terminalId,
          ),
        ).toBe('forbidden');
      }
      expect(await revokeTerminal({}, t.businessId, t.terminalId)).toBe(
        'forbidden',
      );
      expect((await statusOf(t.terminalId)).status).toBe('active');
    });

    it('does not touch a disabled staff account request or another business', async () => {
      const t = await tenant();
      const other = await createBusinessWithOwner();
      expect(
        await revokeTerminal(
          asStaff(t.staff.id),
          t.businessId,
          other.terminalId,
        ),
      ).toBe('not_found');
      expect((await statusOf(other.terminalId)).status).toBe('active');
      const disabled = await createPlatformUser({ status: 'disabled' });
      expect(
        await revokeTerminal(asStaff(disabled.id), t.businessId, t.terminalId),
      ).toBe('forbidden');
    });

    it('revokes terminals that were never activated', async () => {
      const t = await tenant();
      const fresh = await createTerminal(t.businessId, t.branchId, 'inactive');
      expect(
        await revokeTerminal(asStaff(t.staff.id), t.businessId, fresh),
      ).toBe('ok');
      expect((await statusOf(fresh)).status).toBe('revoked');
    });

    it('no longer exists as a business-facing function', async () => {
      const { rows } = await owner().query(
        `SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'app' AND p.proname = 'revoke_terminal'`,
      );
      expect(rows).toEqual([]);
    });
  });

  describe('app.platform_revoke_branch', () => {
    const branchState = async (id: string) =>
      (
        await owner().query<{ is_active: boolean }>(
          'SELECT is_active FROM branches WHERE id = $1',
          [id],
        )
      ).rows[0];

    it('deactivates the branch, revokes all its terminals and ends their sessions', async () => {
      const t = await tenant();
      const second = await createTerminal(t.businessId, t.branchId);
      const session = await insertSession({
        userId: t.owner.id,
        terminalId: t.terminalId,
      });
      const elsewhere = await insertSession({
        userId: t.owner.id,
        terminalId: t.terminal2,
      });

      expect(
        await revokeBranch(asStaff(t.staff.id), t.businessId, t.branchId),
      ).toBe('ok');
      expect((await branchState(t.branchId)).is_active).toBe(false);
      expect((await statusOf(t.terminalId)).status).toBe('revoked');
      expect((await statusOf(second)).status).toBe('revoked');
      expect(await revokedAt(session)).not.toBeNull();
      // another branch is untouched
      expect((await branchState(t.branch2)).is_active).toBe(true);
      expect((await statusOf(t.terminal2)).status).toBe('active');
      expect(await revokedAt(elsewhere)).toBeNull();
    });

    it('is idempotent, platform-only and scoped to the business', async () => {
      const t = await tenant();
      const other = await createBusinessWithOwner();
      expect(
        await revokeBranch(asStaff(t.staff.id), t.businessId, t.branchId),
      ).toBe('ok');
      expect(
        await revokeBranch(asStaff(t.staff.id), t.businessId, t.branchId),
      ).toBe('ok');
      expect(
        await revokeBranch(
          { 'app.user_id': t.owner.id },
          t.businessId,
          t.branch2,
        ),
      ).toBe('forbidden');
      expect(
        await revokeBranch(asStaff(t.staff.id), t.businessId, other.branchId),
      ).toBe('not_found');
      expect((await branchState(other.branchId)).is_active).toBe(true);
    });
  });

  describe('table rules', () => {
    it('requires revoked_at exactly when the status is revoked', async () => {
      const t = await tenant();
      await expect(
        owner().query("UPDATE terminals SET status = 'revoked' WHERE id = $1", [
          t.terminalId,
        ]),
      ).rejects.toThrow(/terminals_revoked_at_chk/);
      await expect(
        owner().query('UPDATE terminals SET revoked_at = now() WHERE id = $1', [
          t.terminalId,
        ]),
      ).rejects.toThrow(/terminals_revoked_at_chk/);
    });

    it('lets terminal:update rename and toggle maintenance, nothing else', async () => {
      const t = await tenant();
      const ctx = { 'app.user_id': t.owner.id };
      await asApp(ctx, async (client) => {
        const renamed = await client.query(
          "UPDATE terminals SET name = 'Renamed' WHERE id = $1",
          [t.terminalId],
        );
        expect(renamed.rowCount).toBe(1);
        const maintenance = await client.query(
          "UPDATE terminals SET status = 'maintenance' WHERE id = $1",
          [t.terminalId],
        );
        expect(maintenance.rowCount).toBe(1);
      });
      for (const target of ['revoked', 'inactive']) {
        await asApp(ctx, async (client) => {
          await expect(
            client.query(
              'UPDATE terminals SET status = $2, revoked_at = NULL WHERE id = $1',
              [t.terminalId, target],
            ),
          ).rejects.toThrow(/row-level security|terminals_revoked_at_chk/);
        });
      }
    });

    it('does not let terminal:update reopen a revoked or touch an inactive terminal', async () => {
      const t = await tenant();
      await revokeTerminal(asStaff(t.staff.id), t.businessId, t.terminalId);
      const inactive = await createTerminal(
        t.businessId,
        t.branchId,
        'inactive',
      );
      await asApp({ 'app.user_id': t.owner.id }, async (client) => {
        for (const id of [t.terminalId, inactive]) {
          const result = await client.query(
            "UPDATE terminals SET name = 'x' WHERE id = $1",
            [id],
          );
          expect(result.rowCount).toBe(0);
        }
      });
    });

    it('denies members without terminal:update, and other branches', async () => {
      const t = await tenant();
      await asApp({ 'app.user_id': t.cashier.id }, async (client) => {
        const result = await client.query(
          "UPDATE terminals SET name = 'x' WHERE id = $1",
          [t.terminalId],
        );
        expect(result.rowCount).toBe(0);
      });
      await asApp({ 'app.user_id': t.manager.id }, async (client) => {
        const own = await client.query(
          "UPDATE terminals SET name = 'x' WHERE id = $1",
          [t.terminalId],
        );
        const foreign = await client.query(
          "UPDATE terminals SET name = 'x' WHERE id = $1",
          [t.terminal2],
        );
        expect([own.rowCount, foreign.rowCount]).toEqual([1, 0]);
      });
    });

    it('stops sign-in lookups for a revoked terminal', async () => {
      const t = await tenant();
      const lookup = () =>
        asApp(
          {},
          async (client) =>
            (
              await client.query(
                'SELECT * FROM app.auth_find_active_terminal($1)',
                [t.terminalId],
              )
            ).rowCount,
        );
      expect(await lookup()).toBe(1);
      await revokeTerminal(asStaff(t.staff.id), t.businessId, t.terminalId);
      expect(await lookup()).toBe(0);
    });
  });
});
