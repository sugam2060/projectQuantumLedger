import type { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import request from 'supertest';
import { TokenService } from '../../src/authentication/token.service';
import { PLATFORM_ROLE_PERMISSIONS } from '../../src/authorization';
import { EMAIL_QUEUE } from '../../src/jobs/email/types';
import { createTestApp } from '../common/helpers/create-test-app';
import {
  createBusinessWithOwner,
  createPlatformUser,
} from '../database/helpers/factories';
import { closePools, owner, truncateAll } from '../database/helpers/test-db';

const ME = '/api/v1/platform/user/me';

/** GET /platform/user/me through the real stack. */
describe('GET /platform/user/me (real database)', () => {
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

  async function tokenFor(
    user: { id: string; email: string },
    role: 'admin' | 'manager' | 'support',
    isBootstrap = false,
  ) {
    const { token } = await app.get(TokenService).signPlatformToken({
      sub: user.id,
      platformUserId: user.id,
      email: user.email,
      isPlatform: true,
      isBootstrap,
      role,
    });
    return `Bearer ${token}`;
  }

  it.each(['admin', 'manager', 'support'] as const)(
    'returns the %s profile with that role’s permissions on the initial load',
    async (role) => {
      const staff = await createPlatformUser({ role });
      const auth = await tokenFor(staff, role);
      const response = await http
        .get(ME)
        .set('Authorization', auth)
        .expect(200);
      expect(response.body).toEqual({
        user: { id: staff.id, name: 'Platform Staff', email: staff.email },
        role,
        status: 'active',
        isBootstrap: false,
        effectivePermissions: [...PLATFORM_ROLE_PERMISSIONS[role]].sort(),
        session: {
          issuedAt: expect.any(String),
          expiresAt: expect.any(String),
          expiresInSeconds: expect.any(Number),
        },
      });
      expect(response.body.session.expiresInSeconds).toBeGreaterThan(0);
    },
  );

  it('gives admin more permissions than support', async () => {
    const admin = await createPlatformUser({ role: 'admin' });
    const support = await createPlatformUser({ role: 'support' });
    const a = await http
      .get(ME)
      .set('Authorization', await tokenFor(admin, 'admin'))
      .expect(200);
    const s = await http
      .get(ME)
      .set('Authorization', await tokenFor(support, 'support'))
      .expect(200);
    expect(a.body.effectivePermissions).toContain('platform:user:invite');
    expect(s.body.effectivePermissions).not.toContain('platform:user:invite');
    expect(s.body.effectivePermissions.length).toBeLessThan(
      a.body.effectivePermissions.length,
    );
  });

  it('omits the permission list when x-initial-load is false', async () => {
    const staff = await createPlatformUser({ role: 'manager' });
    const auth = await tokenFor(staff, 'manager');
    const response = await http
      .get(ME)
      .set('Authorization', auth)
      .set('x-initial-load', 'false')
      .expect(200);
    expect(response.body).not.toHaveProperty('effectivePermissions');
    expect(response.body.role).toBe('manager');
    await http
      .get(ME)
      .set('Authorization', auth)
      .set('x-initial-load', 'true')
      .expect(200)
      .expect(({ body }) => expect(body.effectivePermissions).toBeDefined());
  });

  it('reads the current role from the database, not the token, and treats bootstrap as admin', async () => {
    const staff = await createPlatformUser({ role: 'support' });
    const stale = await tokenFor(staff, 'admin');
    const response = await http.get(ME).set('Authorization', stale).expect(200);
    expect(response.body.role).toBe('support');
    expect(response.body.effectivePermissions).not.toContain(
      'platform:user:invite',
    );

    const boot = await createPlatformUser({ isBootstrap: true });
    const bootstrap = await http
      .get(ME)
      .set('Authorization', await tokenFor(boot, 'admin', true))
      .expect(200);
    expect(bootstrap.body).toMatchObject({ role: 'admin', isBootstrap: true });
  });

  it.each(['true', 'false'])(
    'answers 401 for a disabled account (x-initial-load %s)',
    async (flag) => {
      const staff = await createPlatformUser({ role: 'admin' });
      const auth = await tokenFor(staff, 'admin');
      await http
        .get(ME)
        .set('Authorization', auth)
        .set('x-initial-load', flag)
        .expect(200);
      await owner().query(
        "UPDATE platform_users SET status = 'disabled' WHERE id = $1",
        [staff.id],
      );
      await http
        .get(ME)
        .set('Authorization', auth)
        .set('x-initial-load', flag)
        .expect(401);
    },
  );

  it('rejects bad x-initial-load values with 400', async () => {
    const staff = await createPlatformUser();
    const auth = await tokenFor(staff, 'admin');
    for (const bad of ['yes', '1', 'TRUE', '']) {
      await http
        .get(ME)
        .set('Authorization', auth)
        .set('x-initial-load', bad)
        .expect(400);
    }
  });

  it('rejects business tokens and unauthenticated calls', async () => {
    await http.get(ME).expect(401);
    const world = await createBusinessWithOwner();
    const { token } = await app.get(TokenService).signUserToken({
      sub: world.owner.id,
      email: world.owner.email,
      name: 'Owner',
      businessId: world.businessId,
      isOwner: true,
    });
    await http.get(ME).set('Authorization', `Bearer ${token}`).expect(401);
  });
});
