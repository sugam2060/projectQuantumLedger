import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createOfflineApp } from '../common/helpers/create-offline-app';

/**
 * Round 1 platform routes through the real guards and pipes. Nothing here reaches
 * the database: 401/403 come from the guards, 400 from validation. The data paths
 * run against Postgres in platform-admin.db-spec.ts.
 */
describe('Platform admin routes (e2e, no database)', () => {
  let app: INestApplication;
  let platformToken: Awaited<
    ReturnType<typeof createOfflineApp>
  >['platformToken'];
  let userToken: Awaited<ReturnType<typeof createOfflineApp>>['userToken'];
  const REQUEST_ID = '00000000-0000-4000-8000-0000000000d1';
  const API = '/api/v1/platform';

  beforeAll(async () => {
    ({ app, platformToken, userToken } = await createOfflineApp());
  });

  afterAll(async () => {
    await app.close();
  });

  const routes = [
    ['get', `${API}/dashboard/summary`],
    ['get', `${API}/business-requests`],
    ['get', `${API}/business-requests/${REQUEST_ID}`],
    ['post', `${API}/business-requests/${REQUEST_ID}/reject`],
    ['get', `${API}/users`],
    ['patch', `${API}/users/${REQUEST_ID}`],
    ['get', `${API}/users/invitations`],
    ['post', `${API}/users/invitations/${REQUEST_ID}/revoke`],
  ] as const;

  it.each(routes)('%s %s needs a token', async (method, path) => {
    await request(app.getHttpServer())[method](path).expect(401);
  });

  it.each(routes)(
    '%s %s rejects a business-user token',
    async (method, path) => {
      await request(app.getHttpServer())
        [method](path)
        .set('Authorization', `Bearer ${await userToken()}`)
        .expect(401);
    },
  );

  describe('role permissions', () => {
    it.each([
      ['support', 'get', `${API}/users`],
      ['manager', 'get', `${API}/users`],
      ['support', 'patch', `${API}/users/${REQUEST_ID}`],
      ['manager', 'get', `${API}/users/invitations`],
      ['manager', 'post', `${API}/users/invitations/${REQUEST_ID}/revoke`],
      ['support', 'post', `${API}/business-requests/${REQUEST_ID}/reject`],
    ] as const)(
      '%s is denied %s %s with the generic 403',
      async (role, method, path) => {
        const response = await request(app.getHttpServer())
          [method](path)
          .set('Authorization', `Bearer ${await platformToken(role)}`)
          .send({ notes: 'x', status: 'disabled' });
        expect(response.status).toBe(403);
        expect(response.body.message).toBe(
          'You do not have permission for this action',
        );
      },
    );
  });

  describe('validation (admin)', () => {
    const asAdmin = async (
      method: 'get' | 'post' | 'patch',
      path: string,
      body?: object,
    ) =>
      request(app.getHttpServer())
        [method](path)
        .set('Authorization', `Bearer ${await platformToken('admin')}`)
        .send(body);

    it('rejects a non-UUID id', async () => {
      expect(
        (await asAdmin('patch', `${API}/users/nope`, { status: 'disabled' }))
          .status,
      ).toBe(400);
      expect(
        (await asAdmin('get', `${API}/business-requests/nope`)).status,
      ).toBe(400);
      expect(
        (await asAdmin('post', `${API}/users/invitations/nope/revoke`)).status,
      ).toBe(400);
    });

    it('rejects bad list filters and limits', async () => {
      for (const query of [
        'status=bogus',
        'limit=0',
        'limit=101',
        'limit=abc',
        'cursor=@@@',
        'unknown=1',
      ]) {
        const response = await asAdmin(
          'get',
          `${API}/business-requests?${query}`,
        );
        expect({ query, status: response.status }).toEqual({
          query,
          status: 400,
        });
      }
      expect((await asAdmin('get', `${API}/users?role=owner`)).status).toBe(
        400,
      );
      expect(
        (await asAdmin('get', `${API}/users/invitations?status=pending`))
          .status,
      ).toBe(400);
    });

    it('rejects a malformed cursor', async () => {
      const response = await asAdmin(
        'get',
        `${API}/business-requests?cursor=abcd`,
      );
      expect(response.status).toBe(400);
    });

    it('rejects invalid user changes', async () => {
      for (const body of [
        { role: 'owner' },
        { status: 'suspended' },
        { isBootstrap: true },
        { role: 5 },
      ]) {
        expect(
          (await asAdmin('patch', `${API}/users/${REQUEST_ID}`, body)).status,
        ).toBe(400);
      }
    });

    it('rejects a missing or oversized rejection note', async () => {
      const path = `${API}/business-requests/${REQUEST_ID}/reject`;
      expect((await asAdmin('post', path, {})).status).toBe(400);
      expect((await asAdmin('post', path, { notes: '   ' })).status).toBe(400);
      expect(
        (await asAdmin('post', path, { notes: 'x'.repeat(1001) })).status,
      ).toBe(400);
      expect(
        (await asAdmin('post', path, { notes: 'ok', extra: 1 })).status,
      ).toBe(400);
    });
  });
});
