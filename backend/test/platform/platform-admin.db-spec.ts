import type { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import request from 'supertest';
import { TokenService } from '../../src/authentication/token.service';
import { EMAIL_QUEUE } from '../../src/jobs/email/types';
import type { MailJob } from '../../src/jobs/email/types';
import { createTestApp } from '../common/helpers/create-test-app';
import {
  createBusiness,
  createBranch,
  createPlatformUser,
  createTerminal,
  TEST_PASSWORD,
} from '../database/helpers/factories';
import { closePools, owner, truncateAll } from '../database/helpers/test-db';

const API = '/api/v1/platform';
const DOCS =
  '{"panCard":{"frontImage":{"fileId":"f1","url":"https://files.test/front"},"backImage":{"fileId":"f2","url":"https://files.test/back"}},"businessRegistrationCertificate":{"fileId":"f3","url":"https://files.test/cert"}}';

/** Round 1 platform routes through the real stack and RLS. */
describe('platform admin routes (real database)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const queued: MailJob[] = [];

  beforeAll(async () => {
    app = await createTestApp((builder) =>
      builder.overrideProvider(getQueueToken(EMAIL_QUEUE)).useValue({
        add: async (_name: string, job: MailJob) => {
          queued.push(job);
        },
      }),
    );
    http = request(app.getHttpServer());
  });

  beforeEach(async () => {
    await truncateAll();
    queued.length = 0;
  });

  afterAll(async () => {
    await app.close();
    await closePools();
  });

  /**
   * A staff access token signed directly (no sign-in): platform sign-in is
   * throttled per hour across the whole run, and these tests need many callers.
   * Real sign-in is used where a refresh token matters.
   */
  async function tokenFor(user: {
    id: string;
    email: string;
    role?: 'admin' | 'manager' | 'support';
    isBootstrap?: boolean;
  }) {
    const { token } = await app.get(TokenService).signPlatformToken({
      sub: user.id,
      platformUserId: user.id,
      email: user.email,
      isPlatform: true,
      isBootstrap: user.isBootstrap ?? false,
      role: user.role ?? 'admin',
    });
    return { Authorization: `Bearer ${token}` };
  }

  async function login(user: { email: string }) {
    const response = await http
      .post(`${API}/user/login`)
      .set('x-client-type', 'desktop')
      .send({ email: user.email, password: TEST_PASSWORD })
      .expect(200);
    return {
      auth: { Authorization: `Bearer ${response.body.accessToken as string}` },
      refreshToken: response.body.refreshToken as string,
    };
  }

  async function insertRequest(
    name: string,
    createdAt: string,
    status = 'pending',
  ): Promise<string> {
    const { rows } = await owner().query<{ id: string }>(
      `INSERT INTO business_provisioning_requests
         (legal_name, display_name, documents, address, primary_contact_name,
          primary_contact_email, primary_contact_phone, status, created_at)
       VALUES ($1, $1, $2,
         '{"country":"NP","city":"Kathmandu","postalCode":"44600","addressLine1":"Street 1"}',
         'Contact', $3, '+9779800000000', $4, $5) RETURNING id`,
      [
        name,
        DOCS,
        `${name.toLowerCase().replace(/\W/g, '')}@example.com`,
        status,
        createdAt,
      ],
    );
    return rows[0].id;
  }

  describe('dashboard', () => {
    it('counts across tenants for every staff role', async () => {
      const admin = await createPlatformUser({ role: 'admin' });
      const support = await createPlatformUser({ role: 'support' });
      await createPlatformUser({ role: 'manager', status: 'disabled' });
      const active = await createBusiness({
        isActive: true,
        createdBy: admin.id,
      });
      const pending = await createBusiness({
        isActive: false,
        createdBy: admin.id,
      });
      const branch = await createBranch(active);
      const branch2 = await createBranch(pending);
      await createTerminal(active, branch, 'active');
      await createTerminal(active, branch, 'inactive');
      await createTerminal(pending, branch2, 'maintenance');
      await owner().query(
        `UPDATE terminals SET status = 'revoked', revoked_at = now()
          WHERE business_id = $1 AND status = 'inactive'`,
        [active],
      );
      await insertRequest('One', '2026-01-01T00:00:00Z');
      await insertRequest('Two', '2026-01-02T00:00:00Z', 'rejected');

      for (const [user, role] of [
        [admin, 'admin'],
        [support, 'support'],
      ] as const) {
        const auth = await tokenFor({ ...user, role });
        const response = await http
          .get(`${API}/dashboard/summary`)
          .set(auth)
          .expect(200);
        expect(response.body).toEqual({
          businesses: { total: 2, active: 1, inactive: 1 },
          businessRequests: { pending: 1 },
          branches: { total: 2 },
          terminals: {
            total: 3,
            active: 1,
            inactive: 0,
            maintenance: 1,
            revoked: 1,
          },
          platformUsers: { total: 3, active: 2 },
        });
      }
    });
  });

  describe('business requests', () => {
    it('lists newest first with keyset pages and a status filter', async () => {
      const staff = await createPlatformUser({ role: 'support' });
      const oldest = await insertRequest('Alpha', '2026-01-01T00:00:00Z');
      const middle = await insertRequest('Bravo', '2026-01-02T00:00:00Z');
      const newest = await insertRequest('Charlie', '2026-01-03T00:00:00Z');
      await insertRequest('Delta', '2026-01-04T00:00:00Z', 'rejected');
      const auth = await tokenFor({ ...staff, role: 'support' });

      const first = await http
        .get(`${API}/business-requests?status=pending&limit=2`)
        .set(auth)
        .expect(200);
      expect(first.body.items.map((item: { id: string }) => item.id)).toEqual([
        newest,
        middle,
      ]);
      expect(first.body.items[0]).toMatchObject({
        legalName: 'Charlie',
        status: 'pending',
        address: { city: 'Kathmandu', addressLine2: null },
      });
      expect(first.body.items[0]).not.toHaveProperty('documents');
      expect(first.body.nextCursor).toEqual(expect.any(String));

      const second = await http
        .get(
          `${API}/business-requests?status=pending&limit=2&cursor=${first.body.nextCursor}`,
        )
        .set(auth)
        .expect(200);
      expect(second.body.items.map((item: { id: string }) => item.id)).toEqual([
        oldest,
      ]);
      expect(second.body.nextCursor).toBeNull();

      await http
        .get(`${API}/business-requests?limit=2&cursor=${first.body.nextCursor}`)
        .set(auth)
        .expect(400);

      const all = await http
        .get(`${API}/business-requests`)
        .set(auth)
        .expect(200);
      expect(all.body.items).toHaveLength(4);
    });

    it('returns the detail with document links and 404 for an unknown id', async () => {
      const staff = await createPlatformUser({ role: 'support' });
      const id = await insertRequest('Echo', '2026-01-01T00:00:00Z');
      const auth = await tokenFor({ ...staff, role: 'support' });
      const detail = await http
        .get(`${API}/business-requests/${id}`)
        .set(auth)
        .expect(200);
      expect(detail.body).toMatchObject({
        id,
        reviewedBy: null,
        documents: {
          panCardFront: 'https://files.test/front',
          panCardBack: 'https://files.test/back',
          businessRegistrationCertificate: 'https://files.test/cert',
        },
      });
      await http
        .get(`${API}/business-requests/00000000-0000-4000-8000-000000000999`)
        .set(auth)
        .expect(404);
    });

    it('rejects a pending request once, records the reviewer and audits it', async () => {
      const manager = await createPlatformUser({ role: 'manager' });
      const id = await insertRequest('Foxtrot', '2026-01-01T00:00:00Z');
      const auth = await tokenFor({ ...manager, role: 'manager' });

      const rejected = await http
        .post(`${API}/business-requests/${id}/reject`)
        .set(auth)
        .send({ notes: '  Registration certificate unreadable  ' })
        .expect(200);
      expect(rejected.body).toMatchObject({
        id,
        status: 'rejected',
        reviewNotes: 'Registration certificate unreadable',
        reviewedBy: manager.id,
      });
      expect(rejected.body.reviewedAt).toEqual(expect.any(String));

      await http
        .post(`${API}/business-requests/${id}/reject`)
        .set(auth)
        .send({ notes: 'again' })
        .expect(409);

      const audit = await owner().query(
        `SELECT platform_user_id, request_id, metadata FROM platform_audit_logs
          WHERE action = 'BUSINESS_REQUEST_REJECTED'`,
      );
      expect(audit.rows).toEqual([
        expect.objectContaining({
          platform_user_id: manager.id,
          request_id: id,
        }),
      ]);
    });

    it('does not let support reject, and keeps the request pending', async () => {
      const support = await createPlatformUser({ role: 'support' });
      const id = await insertRequest('Golf', '2026-01-01T00:00:00Z');
      const auth = await tokenFor({ ...support, role: 'support' });
      await http
        .post(`${API}/business-requests/${id}/reject`)
        .set(auth)
        .send({ notes: 'no' })
        .expect(403);
      const { rows } = await owner().query(
        'SELECT status FROM business_provisioning_requests WHERE id = $1',
        [id],
      );
      expect(rows[0].status).toBe('pending');
    });
  });

  describe('staff accounts', () => {
    it('lists the directory (admin only) with filters and no secrets', async () => {
      const admin = await createPlatformUser({ role: 'admin' });
      const manager = await createPlatformUser({ role: 'manager' });
      await createPlatformUser({ role: 'support', status: 'disabled' });
      const auth = await tokenFor(admin);

      const all = await http.get(`${API}/users`).set(auth).expect(200);
      expect(all.body.items).toHaveLength(3);
      expect(all.body.items[0]).toEqual({
        id: expect.any(String),
        email: expect.any(String),
        name: 'Platform Staff',
        role: expect.any(String),
        status: expect.any(String),
        isBootstrap: false,
        createdAt: expect.any(String),
      });
      expect(JSON.stringify(all.body)).not.toMatch(/password/i);

      const managers = await http
        .get(`${API}/users?role=manager`)
        .set(auth)
        .expect(200);
      expect(
        managers.body.items.map((item: { id: string }) => item.id),
      ).toEqual([manager.id]);
      const disabled = await http
        .get(`${API}/users?status=disabled`)
        .set(auth)
        .expect(200);
      expect(disabled.body.items).toHaveLength(1);

      const paged = await http
        .get(`${API}/users?limit=2`)
        .set(auth)
        .expect(200);
      expect(paged.body.items).toHaveLength(2);
      const rest = await http
        .get(`${API}/users?limit=2&cursor=${paged.body.nextCursor}`)
        .set(auth)
        .expect(200);
      expect(rest.body.items).toHaveLength(1);
      expect(rest.body.nextCursor).toBeNull();

      const managerAuth = await tokenFor({ ...manager, role: 'manager' });
      await http.get(`${API}/users`).set(managerAuth).expect(403);
    });

    it('disables an account: its refresh token and next sign-in stop working', async () => {
      const admin = await createPlatformUser({ role: 'admin' });
      const manager = await createPlatformUser({ role: 'manager' });
      const adminAuth = await tokenFor(admin);
      const managerSession = await login(manager);

      const updated = await http
        .patch(`${API}/users/${manager.id}`)
        .set(adminAuth)
        .send({ status: 'disabled' })
        .expect(200);
      expect(updated.body).toMatchObject({
        id: manager.id,
        status: 'disabled',
        role: 'manager',
      });

      await http
        .post(`${API}/user/refresh`)
        .set('x-client-type', 'desktop')
        .send({ refreshToken: managerSession.refreshToken })
        .expect(401);
      await http
        .post(`${API}/user/login`)
        .set('x-client-type', 'desktop')
        .send({ email: manager.email, password: TEST_PASSWORD })
        .expect(401);

      const reactivated = await http
        .patch(`${API}/users/${manager.id}`)
        .set(adminAuth)
        .send({ status: 'active', role: 'support' })
        .expect(200);
      expect(reactivated.body).toMatchObject({
        status: 'active',
        role: 'support',
      });
      await login(manager);

      const audit = await owner().query(
        `SELECT metadata FROM platform_audit_logs WHERE action = 'PLATFORM_USER_UPDATED' ORDER BY created_at`,
      );
      expect(audit.rows.map((row) => row.metadata)).toEqual([
        { targetPlatformUserId: manager.id, status: 'disabled' },
        { targetPlatformUserId: manager.id, status: 'active', role: 'support' },
      ]);
    });

    it('answers 403 for self, bootstrap and admin-escalation attempts, 404 and 400 otherwise', async () => {
      const bootstrap = await createPlatformUser({ isBootstrap: true });
      const admin = await createPlatformUser({ role: 'admin' });
      const support = await createPlatformUser({ role: 'support' });
      const auth = await tokenFor(admin);

      for (const [id, body] of [
        [admin.id, { status: 'disabled' }],
        [bootstrap.id, { status: 'disabled' }],
        [support.id, { role: 'admin' }],
      ] as const) {
        await http.patch(`${API}/users/${id}`).set(auth).send(body).expect(403);
      }
      await http
        .patch(`${API}/users/00000000-0000-4000-8000-000000000999`)
        .set(auth)
        .send({ role: 'manager' })
        .expect(404);
      await http
        .patch(`${API}/users/${support.id}`)
        .set(auth)
        .send({})
        .expect(400);

      const { rows } = await owner().query(
        'SELECT role, status FROM platform_users WHERE id = $1',
        [support.id],
      );
      expect(rows[0]).toEqual({ role: 'support', status: 'active' });

      const bootstrapAuth = await tokenFor({ ...bootstrap, isBootstrap: true });
      await http
        .patch(`${API}/users/${support.id}`)
        .set(bootstrapAuth)
        .send({ role: 'admin' })
        .expect(200);
    });
  });

  describe('invitations', () => {
    async function invite(auth: Record<string, string>, email: string) {
      await http
        .post(`${API}/users/invite`)
        .set(auth)
        .set('x-client-type', 'web')
        .set(
          'x-idempotency-key',
          `invite-${email.replace(/\W/g, '-')}-${queued.length}`,
        )
        .send({ name: 'New Staff', email, role: 'manager' })
        .expect(200);
      const mail = queued.find((job) => job.to === email);
      const url = new URL(String(mail?.context.invitationUrl));
      return url.searchParams.get('token') as string;
    }

    it('lists open invitations with a derived status and never the token', async () => {
      const admin = await createPlatformUser({ role: 'admin' });
      const auth = await tokenFor(admin);
      const token = await invite(auth, 'newhire@fortis.test');
      await owner().query(
        `INSERT INTO invitations (invitation_type, email_normalized, invitee_name, platform_role, token_hash, expires_at, invited_by_platform_user_id)
         VALUES ('platform_user', 'old@fortis.test', 'Old', 'support', repeat('a', 64), now() - interval '1 day', $1)`,
        [admin.id],
      );

      const open = await http
        .get(`${API}/users/invitations?status=open`)
        .set(auth)
        .expect(200);
      expect(open.body.items).toEqual([
        {
          id: expect.any(String),
          email: 'newhire@fortis.test',
          inviteeName: 'New Staff',
          role: 'manager',
          status: 'open',
          expiresAt: expect.any(String),
          createdAt: expect.any(String),
          invitedByPlatformUserId: admin.id,
        },
      ]);
      const everything = await http
        .get(`${API}/users/invitations`)
        .set(auth)
        .expect(200);
      expect(
        everything.body.items
          .map((item: { status: string }) => item.status)
          .sort(),
      ).toEqual(['expired', 'open']);
      const expired = await http
        .get(`${API}/users/invitations?status=expired`)
        .set(auth)
        .expect(200);
      expect(expired.body.items).toHaveLength(1);
      expect(JSON.stringify(everything.body)).not.toContain(token);
      expect(JSON.stringify(everything.body)).not.toMatch(/token/i);
    });

    it('revokes an open invitation so it can no longer be accepted', async () => {
      const admin = await createPlatformUser({ role: 'admin' });
      const auth = await tokenFor(admin);
      const token = await invite(auth, 'revokeme@fortis.test');
      const listed = await http
        .get(`${API}/users/invitations`)
        .set(auth)
        .expect(200);
      const id = listed.body.items[0].id as string;

      await http
        .post(`${API}/users/invitations/${id}/revoke`)
        .set(auth)
        .expect(200)
        .expect({ message: 'Invitation revoked' });
      await http
        .post(`${API}/users/invitations/${id}/revoke`)
        .set(auth)
        .expect(404);

      const after = await http
        .get(`${API}/users/invitations?status=revoked`)
        .set(auth)
        .expect(200);
      expect(after.body.items).toEqual([
        expect.objectContaining({ id, status: 'revoked' }),
      ]);

      await http
        .post(`${API}/users/invitations/accept`)
        .send({ token, password: 'A-long-enough-password-1' })
        .expect(400);

      // The address can be invited again once the old invitation is revoked.
      await invite(auth, 'revokeme@fortis.test');
    });

    it('does not let a manager list or revoke', async () => {
      const manager = await createPlatformUser({ role: 'manager' });
      const auth = await tokenFor({ ...manager, role: 'manager' });
      await http.get(`${API}/users/invitations`).set(auth).expect(403);
      await http
        .post(
          `${API}/users/invitations/00000000-0000-4000-8000-000000000999/revoke`,
        )
        .set(auth)
        .expect(403);
    });
  });
});
