import type { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import request from 'supertest';
import { TokenService } from '../../src/authentication/token.service';
import { EMAIL_QUEUE } from '../../src/jobs/email/types';
import { createTestApp } from '../common/helpers/create-test-app';
import {
  createBranch,
  createBusiness,
  createPlatformUser,
  createTerminal,
} from '../database/helpers/factories';
import { closePools, owner, truncateAll } from '../database/helpers/test-db';

type Role = 'admin' | 'manager' | 'support';

/** Counts, audit-log read and add-terminals of the platform businesses console, on a real database. */
describe('Platform business console (real database)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp((builder) =>
      builder
        .overrideProvider(getQueueToken(EMAIL_QUEUE))
        .useValue({ add: async () => undefined }),
    );
  });

  beforeEach(truncateAll);

  afterAll(async () => {
    await app.close();
    await closePools();
  });

  async function tokenFor(role: Role) {
    const staff = await createPlatformUser({ role });
    const { token } = await app.get(TokenService).signPlatformToken({
      sub: staff.id,
      platformUserId: staff.id,
      email: staff.email,
      isPlatform: true,
      isBootstrap: false,
      role,
    });
    return { staff, token };
  }

  const get = (path: string, token: string) =>
    request(app.getHttpServer())
      .get(`/api/v1${path}`)
      .set('Authorization', `Bearer ${token}`)
      .set('x-client-type', 'web');

  const addTerminals = (
    businessId: string,
    branchId: string,
    token: string,
    key: string,
    body: object,
  ) =>
    request(app.getHttpServer())
      .post(
        `/api/v1/platform/businesses/${businessId}/branches/${branchId}/terminals`,
      )
      .set('Authorization', `Bearer ${token}`)
      .set('x-client-type', 'web')
      .set('Idempotency-Key', key)
      .send(body);

  it('lists businesses with city, country, branch and terminal counts', async () => {
    const { staff, token } = await tokenFor('support');
    const businessId = await createBusiness({ createdBy: staff.id });
    await owner().query(
      `UPDATE business SET address_details = $2::jsonb WHERE id = $1`,
      [businessId, JSON.stringify({ city: 'Pokhara', country: 'NP' })],
    );
    const branchId = await createBranch(businessId);
    await createBranch(businessId);
    await createTerminal(businessId, branchId, 'active');
    await createTerminal(businessId, branchId, 'inactive');
    await createTerminal(businessId, branchId, 'maintenance');
    const emptyBusinessId = await createBusiness({ createdBy: staff.id });

    const response = await get('/platform/businesses', token).expect(200);
    const items = response.body.data as Array<Record<string, unknown>>;
    const item = items.find((row) => row.id === businessId);
    expect(item).toMatchObject({
      city: 'Pokhara',
      country: 'NP',
      branchCount: 2,
      terminalCounts: {
        total: 3,
        active: 1,
        inactive: 1,
        maintenance: 1,
        revoked: 0,
      },
    });
    expect(items.find((row) => row.id === emptyBusinessId)).toMatchObject({
      city: null,
      country: null,
      branchCount: 0,
      terminalCounts: { total: 0 },
    });
  });

  it('returns managerName and terminalCounts per branch, plus revoked and lastActiveAt on branch detail', async () => {
    const { staff, token } = await tokenFor('manager');
    const businessId = await createBusiness({ createdBy: staff.id });
    const branchId = await createBranch(businessId);
    const terminalId = await createTerminal(businessId, branchId, 'active');
    await owner().query(
      `UPDATE terminals SET last_active_at = now() WHERE id = $1`,
      [terminalId],
    );

    const detail = await get(`/platform/business/${businessId}`, token).expect(
      200,
    );
    expect(detail.body.branches[0]).toMatchObject({
      id: branchId,
      managerName: null,
      terminalCounts: { total: 1, active: 1, revoked: 0 },
    });

    const branch = await get(
      `/platform/business/${businessId}/${branchId}`,
      token,
    ).expect(200);
    expect(branch.body.terminalCounts).toHaveProperty('revoked', 0);
    expect(typeof branch.body.terminals[0].lastActiveAt).toBe('string');
    expect(branch.body.terminals[0]).not.toHaveProperty('deviceKeyHash');
  });

  describe('direct creation routes were replaced by service requests', () => {
    it('has no platform route that creates terminals directly', async () => {
      const { staff, token } = await tokenFor('admin');
      const businessId = await createBusiness({ createdBy: staff.id });
      const branchId = await createBranch(businessId);
      await addTerminals(businessId, branchId, token, 'k-1', {
        terminals: [{ name: 'Counter 1' }],
      }).expect(404);
      const { rows } = await owner().query('SELECT 1 FROM terminals');
      expect(rows).toHaveLength(0);
    });
  });

  describe('GET /platform/businesses/:businessId/audit-logs', () => {
    async function seed() {
      const { staff, token } = await tokenFor('support');
      const businessId = await createBusiness({ createdBy: staff.id });
      const branchId = await createBranch(businessId);
      const otherBranchId = await createBranch(businessId);
      const terminalId = await createTerminal(businessId, branchId, 'active');
      const otherBusinessId = await createBusiness({ createdBy: staff.id });
      await owner().query(
        `INSERT INTO platform_audit_logs (platform_user_id, business_id, action, response_status, metadata, created_at)
         VALUES ($1, $2, 'branch.created', 201, $3::jsonb, now() - interval '3 minutes'),
                ($1, $2, 'branch.created', 201, $4::jsonb, now() - interval '2 minutes'),
                ($1, $5, 'branch.created', 201, '{}'::jsonb, now())`,
        [
          staff.id,
          businessId,
          JSON.stringify({ branchId, terminalIds: [terminalId] }),
          JSON.stringify({ branchId: otherBranchId, terminalIds: [] }),
          otherBusinessId,
        ],
      );
      await owner().query(
        `INSERT INTO access_logs (business_id, event_type, terminal_id, response_status, created_at)
         VALUES ($1, 'TERMINAL_LOGIN', $2, 200, now() - interval '1 minute')`,
        [businessId, terminalId],
      );
      return { token, businessId, branchId, otherBranchId, terminalId };
    }

    it('returns the union of platform and access logs, newest first, scoped to the business', async () => {
      const { token, businessId } = await seed();
      const response = await get(
        `/platform/businesses/${businessId}/audit-logs`,
        token,
      ).expect(200);
      expect(response.body.nextCursor).toBeNull();
      expect(
        response.body.items.map((item: { source: string }) => item.source),
      ).toEqual(['access', 'platform', 'platform']);
      expect(response.body.items[0]).toMatchObject({
        action: 'TERMINAL_LOGIN',
        responseStatus: 200,
      });
      expect(response.body.items[1].actor).toEqual(expect.any(String));
    });

    it('filters by branch, terminal and action', async () => {
      const { token, businessId, branchId, terminalId } = await seed();
      const byBranch = await get(
        `/platform/businesses/${businessId}/audit-logs?branchId=${branchId}`,
        token,
      ).expect(200);
      expect(byBranch.body.items).toHaveLength(2);
      const byTerminal = await get(
        `/platform/businesses/${businessId}/audit-logs?terminalId=${terminalId}`,
        token,
      ).expect(200);
      expect(byTerminal.body.items).toHaveLength(2);
      const byAction = await get(
        `/platform/businesses/${businessId}/audit-logs?action=TERMINAL_LOGIN`,
        token,
      ).expect(200);
      expect(byAction.body.items).toHaveLength(1);
    });

    it('pages with a cursor and rejects a cursor from other filters', async () => {
      const { token, businessId } = await seed();
      const base = `/platform/businesses/${businessId}/audit-logs`;
      const page1 = await get(`${base}?limit=2`, token).expect(200);
      expect(page1.body.items).toHaveLength(2);
      expect(page1.body.nextCursor).toEqual(expect.any(String));
      const page2 = await get(
        `${base}?limit=2&cursor=${page1.body.nextCursor}`,
        token,
      ).expect(200);
      expect(page2.body.items).toHaveLength(1);
      expect(page2.body.nextCursor).toBeNull();
      await get(
        `${base}?limit=2&action=branch.created&cursor=${page1.body.nextCursor}`,
        token,
      ).expect(400);
    });

    it('404s an unknown business and rejects business-user style requests without a platform token', async () => {
      const { token } = await tokenFor('admin');
      await get(
        '/platform/businesses/00000000-0000-4000-8000-000000000099/audit-logs',
        token,
      ).expect(404);
      await request(app.getHttpServer())
        .get(
          '/api/v1/platform/businesses/00000000-0000-4000-8000-000000000099/audit-logs',
        )
        .expect(401);
    });
  });
});
