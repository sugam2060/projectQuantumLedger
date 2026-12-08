import type { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import request from 'supertest';
import { EMAIL_QUEUE } from '../../src/jobs/email/types';
import { createTestApp } from '../common/helpers/create-test-app';
import {
  createBranch,
  createBusinessWithOwner,
  createMembership,
  createPlatformUser,
  createTerminal,
  createUser,
  TEST_DEVICE_KEY,
  TEST_PASSWORD,
} from '../database/helpers/factories';
import { closePools, owner, truncateAll } from '../database/helpers/test-db';

const API = '/api/v1';

async function systemRole(key: string): Promise<string> {
  const { rows } = await owner().query<{ id: string }>(
    'SELECT id FROM roles WHERE business_id IS NULL AND key = $1',
    [key],
  );
  return rows[0].id;
}

/** Terminal list, update, revoke, audit logs and profile through the real stack and RLS. */
describe('terminals, audit logs and profile (real database)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;

  beforeAll(async () => {
    app = await createTestApp((builder) =>
      builder
        .overrideProvider(getQueueToken(EMAIL_QUEUE))
        .useValue({ add: async () => undefined }),
    );
    http = request(app.getHttpServer());
  });

  beforeEach(truncateAll);

  afterAll(async () => {
    await app.close();
    await closePools();
  });

  async function signIn(email: string) {
    const response = await http
      .post(`${API}/authentication/login`)
      .set('x-client-type', 'web')
      .send({ email, password: TEST_PASSWORD })
      .expect(200);
    return { Authorization: `Bearer ${response.body.accessToken as string}` };
  }

  async function member(
    businessId: string,
    roleKey: string,
    branchId?: string,
  ) {
    const user = await createUser();
    await createMembership({
      businessId,
      userId: user.id,
      roleId: await systemRole(roleKey),
      branchId: branchId ?? null,
    });
    return signIn(user.email);
  }

  async function tenant() {
    const world = await createBusinessWithOwner();
    const branch2 = await createBranch(world.businessId);
    const inactive = await createTerminal(
      world.businessId,
      branch2,
      'inactive',
    );
    const other = await createBusinessWithOwner();
    return {
      ...world,
      branch2,
      inactive,
      other,
      auth: await signIn(world.owner.email),
      base: `${API}/businesses/${world.businessId}`,
    };
  }

  describe('GET /businesses/:id/terminals', () => {
    it('lists terminals, shows the activation code only while inactive', async () => {
      const t = await tenant();
      const list = await http
        .get(`${t.base}/terminals`)
        .set(t.auth)
        .expect(200);
      expect(list.body.items).toHaveLength(2);
      const byId = new Map<
        string,
        { terminalCode: string | null; status: string; branchId: string }
      >(list.body.items.map((item: { id: string }) => [item.id, item]));
      expect(byId.get(t.terminalId)).toMatchObject({
        status: 'active',
        terminalCode: null,
        branchId: t.branchId,
      });
      expect(byId.get(t.inactive)).toMatchObject({
        status: 'inactive',
        terminalCode: expect.stringMatching(/^POS-/),
      });
      expect(list.body.items[0]).toEqual({
        id: expect.any(String),
        branchId: expect.any(String),
        name: 'POS',
        terminalCode: expect.anything(),
        status: expect.any(String),
        lastActiveAt: null,
        revokedAt: null,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
    });

    it('filters by branch and status and pages with a cursor', async () => {
      const t = await tenant();
      const byBranch = await http
        .get(`${t.base}/terminals?branchId=${t.branch2}`)
        .set(t.auth)
        .expect(200);
      expect(byBranch.body.items.map((i: { id: string }) => i.id)).toEqual([
        t.inactive,
      ]);
      const byStatus = await http
        .get(`${t.base}/terminals?status=active`)
        .set(t.auth)
        .expect(200);
      expect(byStatus.body.items.map((i: { id: string }) => i.id)).toEqual([
        t.terminalId,
      ]);

      const first = await http
        .get(`${t.base}/terminals?limit=1`)
        .set(t.auth)
        .expect(200);
      expect(first.body.items).toHaveLength(1);
      const second = await http
        .get(`${t.base}/terminals?limit=1&cursor=${first.body.nextCursor}`)
        .set(t.auth)
        .expect(200);
      expect(second.body.items).toHaveLength(1);
      expect(second.body.items[0].id).not.toBe(first.body.items[0].id);
      expect(second.body.nextCursor).toBeNull();
      await http
        .get(
          `${t.base}/terminals?limit=1&status=active&cursor=${first.body.nextCursor}`,
        )
        .set(t.auth)
        .expect(400);
    });

    it('lets a cashier read but never sees another business', async () => {
      const t = await tenant();
      const cashier = await member(t.businessId, 'cashier');
      await http.get(`${t.base}/terminals`).set(cashier).expect(200);
      await http
        .get(`${API}/businesses/${t.other.businessId}/terminals`)
        .set(t.auth)
        .expect(403);
    });

    it('is business-wide: a branch-limited manager gets 403', async () => {
      const t = await tenant();
      const manager = await member(t.businessId, 'branch-manager', t.branchId);
      await http.get(`${t.base}/terminals`).set(manager).expect(403);
    });
  });

  describe('PATCH /businesses/:id/terminals/:terminalId', () => {
    it('renames and toggles maintenance, and audits both', async () => {
      const t = await tenant();
      const url = `${t.base}/terminals/${t.terminalId}`;
      const renamed = await http
        .patch(url)
        .set(t.auth)
        .send({ name: '  Front desk  ' })
        .expect(200);
      expect(renamed.body).toMatchObject({
        id: t.terminalId,
        name: 'Front desk',
        status: 'active',
        terminalCode: null,
      });
      const maint = await http
        .patch(url)
        .set(t.auth)
        .send({ status: 'maintenance' })
        .expect(200);
      expect(maint.body.status).toBe('maintenance');
      await http.patch(url).set(t.auth).send({ status: 'active' }).expect(200);

      const { rows } = await owner().query(
        `SELECT metadata FROM access_logs WHERE event_type = 'TERMINAL_UPDATED' ORDER BY created_at`,
      );
      expect(rows.map((r) => r.metadata)).toEqual([
        { terminalId: t.terminalId, name: 'Front desk' },
        { terminalId: t.terminalId, status: 'maintenance' },
        { terminalId: t.terminalId, status: 'active' },
      ]);
    });

    it('rejects bad input, system statuses and empty bodies with 400', async () => {
      const t = await tenant();
      const url = `${t.base}/terminals/${t.terminalId}`;
      for (const body of [
        {},
        { name: '' },
        { status: 'revoked' },
        { status: 'inactive' },
        { terminalCode: 'x' },
      ]) {
        await http.patch(url).set(t.auth).send(body).expect(400);
      }
    });

    it('answers 409 for an inactive or revoked terminal and 404 for strangers', async () => {
      const t = await tenant();
      await http
        .patch(`${t.base}/terminals/${t.inactive}`)
        .set(t.auth)
        .send({ name: 'x' })
        .expect(409);
      await http
        .post(`${t.base}/terminals/${t.terminalId}/revoke`)
        .set(t.auth)
        .expect(200);
      await http
        .patch(`${t.base}/terminals/${t.terminalId}`)
        .set(t.auth)
        .send({ name: 'x' })
        .expect(409);
      await http
        .patch(`${t.base}/terminals/${t.other.terminalId}`)
        .set(t.auth)
        .send({ name: 'x' })
        .expect(404);
    });

    it('needs terminal:update', async () => {
      const t = await tenant();
      const cashier = await member(t.businessId, 'cashier');
      await http
        .patch(`${t.base}/terminals/${t.terminalId}`)
        .set(cashier)
        .send({ name: 'x' })
        .expect(403);
      const { rows } = await owner().query(
        'SELECT name FROM terminals WHERE id = $1',
        [t.terminalId],
      );
      expect(rows[0].name).toBe('POS');
    });
  });

  describe('POST /businesses/:id/terminals/:terminalId/revoke', () => {
    it('revokes for good: sign-in, refresh and re-activation all stop', async () => {
      const t = await tenant();
      const login = await http
        .post(`${API}/authentication/terminal-login`)
        .set('x-client-type', 'desktop')
        .send({
          email: t.owner.email,
          password: TEST_PASSWORD,
          terminalId: t.terminalId,
          deviceKey: TEST_DEVICE_KEY,
        })
        .expect(200);

      const revoked = await http
        .post(`${t.base}/terminals/${t.terminalId}/revoke`)
        .set(t.auth)
        .expect(200);
      expect(revoked.body).toMatchObject({
        id: t.terminalId,
        status: 'revoked',
        revokedAt: expect.any(String),
      });

      await http
        .post(`${API}/authentication/refresh`)
        .set('x-client-type', 'desktop')
        .set('x-terminal-id', t.terminalId)
        .send({ refreshToken: login.body.refreshToken })
        .expect(401);
      await http
        .post(`${API}/authentication/terminal-login`)
        .set('x-client-type', 'desktop')
        .send({
          email: t.owner.email,
          password: TEST_PASSWORD,
          terminalId: t.terminalId,
          deviceKey: TEST_DEVICE_KEY,
        })
        .expect(401);
      await http
        .post(`${t.base}/branches/${t.branchId}/terminals/activate`)
        .set(t.auth)
        .send({
          terminalCode: (
            await owner().query(
              'SELECT terminal_code FROM terminals WHERE id = $1',
              [t.terminalId],
            )
          ).rows[0].terminal_code,
        })
        .expect(409);

      // The owner's browser session is not tied to the terminal and keeps working.
      await http.get(`${t.base}/terminals`).set(t.auth).expect(200);

      const again = await http
        .post(`${t.base}/terminals/${t.terminalId}/revoke`)
        .set(t.auth)
        .expect(200);
      expect(again.body.revokedAt).toBe(revoked.body.revokedAt);
      const events = await owner().query(
        "SELECT 1 FROM access_logs WHERE event_type = 'TERMINAL_REVOKED'",
      );
      expect(events.rowCount).toBe(1);
    });

    it('needs terminal:revoke and never crosses businesses', async () => {
      const t = await tenant();
      const cashier = await member(t.businessId, 'cashier');
      await http
        .post(`${t.base}/terminals/${t.terminalId}/revoke`)
        .set(cashier)
        .expect(403);
      await http
        .post(`${t.base}/terminals/${t.other.terminalId}/revoke`)
        .set(t.auth)
        .expect(404);
      await http
        .post(`${t.base}/terminals/nope/revoke`)
        .set(t.auth)
        .expect(400);
      const { rows } = await owner().query(
        'SELECT status FROM terminals WHERE id = ANY($1)',
        [[t.terminalId, t.other.terminalId]],
      );
      expect(rows.map((r) => r.status)).toEqual(['active', 'active']);
    });

    it('revokes a terminal that was never activated', async () => {
      const t = await tenant();
      const response = await http
        .post(`${t.base}/terminals/${t.inactive}/revoke`)
        .set(t.auth)
        .expect(200);
      expect(response.body).toMatchObject({
        status: 'revoked',
        terminalCode: null,
      });
    });
  });

  describe('GET /businesses/:id/audit-logs', () => {
    async function seedEvents(t: Awaited<ReturnType<typeof tenant>>) {
      await http
        .patch(`${t.base}/terminals/${t.terminalId}`)
        .set(t.auth)
        .send({ name: 'A' })
        .expect(200);
      await http
        .patch(`${t.base}/terminals/${t.terminalId}`)
        .set(t.auth)
        .send({ name: 'B' })
        .expect(200);
      await http
        .post(`${t.base}/terminals/${t.inactive}/revoke`)
        .set(t.auth)
        .expect(200);
    }

    it('returns the business trail newest first with the documented fields', async () => {
      const t = await tenant();
      await seedEvents(t);
      const response = await http
        .get(`${t.base}/audit-logs`)
        .set(t.auth)
        .expect(200);
      const types = response.body.items.map(
        (i: { eventType: string }) => i.eventType,
      );
      expect(types).toEqual([
        'TERMINAL_REVOKED',
        'TERMINAL_UPDATED',
        'TERMINAL_UPDATED',
        'USER_LOGIN_SUCCESS',
      ]);
      expect(response.body.items[1]).toEqual({
        id: expect.any(String),
        eventType: 'TERMINAL_UPDATED',
        userId: t.owner.id,
        terminalId: null,
        httpMethod: 'PATCH',
        endpointPath: expect.stringContaining('terminals'),
        responseStatus: 200,
        requestId: expect.any(String),
        clientType: null,
        ipAddress: expect.any(String),
        userAgent: null,
        metadata: { terminalId: t.terminalId, name: 'B' },
        createdAt: expect.any(String),
      });
    });

    it('filters and pages', async () => {
      const t = await tenant();
      await seedEvents(t);
      const updates = await http
        .get(
          `${t.base}/audit-logs?eventType=TERMINAL_UPDATED&userId=${t.owner.id}&limit=1`,
        )
        .set(t.auth)
        .expect(200);
      expect(updates.body.items).toHaveLength(1);
      const rest = await http
        .get(
          `${t.base}/audit-logs?eventType=TERMINAL_UPDATED&userId=${t.owner.id}&limit=1&cursor=${updates.body.nextCursor}`,
        )
        .set(t.auth)
        .expect(200);
      expect(rest.body.items).toHaveLength(1);
      expect(rest.body.items[0].id).not.toBe(updates.body.items[0].id);
      expect(rest.body.nextCursor).toBeNull();

      const future = await http
        .get(`${t.base}/audit-logs?from=2999-01-01T00:00:00Z`)
        .set(t.auth)
        .expect(200);
      expect(future.body.items).toEqual([]);
      await http
        .get(
          `${t.base}/audit-logs?from=2999-01-01T00:00:00Z&to=2000-01-01T00:00:00Z`,
        )
        .set(t.auth)
        .expect(400);
      await http
        .get(`${t.base}/audit-logs?eventType=bad type`)
        .set(t.auth)
        .expect(400);
    });

    it('is limited to audit:read holders and to the own business', async () => {
      const t = await tenant();
      await seedEvents(t);
      const otherAuth = await signIn(t.other.owner.email);
      await http.get(`${t.base}/audit-logs`).set(otherAuth).expect(403);
      const cashier = await member(t.businessId, 'cashier');
      const accountant = await member(t.businessId, 'accountant');
      await http.get(`${t.base}/audit-logs`).set(cashier).expect(403);
      await http.get(`${t.base}/audit-logs`).set(accountant).expect(200);

      const own = await http
        .get(`${API}/businesses/${t.other.businessId}/audit-logs`)
        .set(otherAuth)
        .expect(200);
      expect(JSON.stringify(own.body)).not.toContain(t.owner.id);
    });
  });

  describe('PATCH /authentication/me', () => {
    it('renames the caller, shows in GET /me, and is audited', async () => {
      const t = await tenant();
      const response = await http
        .patch(`${API}/authentication/me`)
        .set(t.auth)
        .send({ name: '  Renamed Owner ' })
        .expect(200);
      expect(response.body).toEqual({
        user: { id: t.owner.id, email: t.owner.email, name: 'Renamed Owner' },
      });
      const me = await http
        .get(`${API}/authentication/me`)
        .set(t.auth)
        .set('x-client-type', 'web')
        .expect(200);
      expect(me.body.user.name).toBe('Renamed Owner');
      const { rows } = await owner().query(
        "SELECT user_id FROM access_logs WHERE event_type = 'USER_PROFILE_UPDATED'",
      );
      expect(rows).toEqual([{ user_id: t.owner.id }]);
    });

    it('only ever changes the caller, whatever the body says', async () => {
      const t = await tenant();
      await http
        .patch(`${API}/authentication/me`)
        .set(t.auth)
        .send({ name: 'Mine', id: t.other.owner.id })
        .expect(400);
      await http
        .patch(`${API}/authentication/me`)
        .set(t.auth)
        .send({ name: 'Mine' })
        .expect(200);
      const { rows } = await owner().query(
        'SELECT name FROM users WHERE id = $1',
        [t.other.owner.id],
      );
      expect(rows[0].name).toBe('Test User');
    });

    it('is not available to platform tokens', async () => {
      const staff = await createPlatformUser();
      const login = await http
        .post(`${API}/platform/user/login`)
        .set('x-client-type', 'web')
        .send({ email: staff.email, password: TEST_PASSWORD })
        .expect(200);
      await http
        .patch(`${API}/authentication/me`)
        .set('Authorization', `Bearer ${login.body.accessToken}`)
        .send({ name: 'x' })
        .expect(401);
    });
  });
});
