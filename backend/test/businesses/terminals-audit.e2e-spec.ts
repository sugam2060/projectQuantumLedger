import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  BUSINESS_ID,
  createOfflineApp,
} from '../common/helpers/create-offline-app';

/**
 * Business terminal, audit-log and profile routes through the real guards and
 * pipes, without a database: authentication and input validation only. Data paths
 * are in terminals-audit.db-spec.ts.
 */
describe('Terminal, audit-log and profile routes (e2e, no database)', () => {
  let app: INestApplication;
  let platformToken: Awaited<
    ReturnType<typeof createOfflineApp>
  >['platformToken'];
  let userToken: Awaited<ReturnType<typeof createOfflineApp>>['userToken'];
  const TERMINAL_ID = '00000000-0000-4000-8000-0000000000e1';
  const BASE = `/api/v1/businesses/${BUSINESS_ID}`;

  beforeAll(async () => {
    ({ app, platformToken, userToken } = await createOfflineApp());
  });

  afterAll(async () => {
    await app.close();
  });

  const routes = [
    ['get', `${BASE}/terminals`],
    ['patch', `${BASE}/terminals/${TERMINAL_ID}`],
    ['post', `${BASE}/terminals/${TERMINAL_ID}/revoke`],
    ['post', `${BASE}/terminals/${TERMINAL_ID}/reset-activation`],
    ['get', `${BASE}/audit-logs`],
    ['patch', '/api/v1/authentication/me'],
  ] as const;

  it.each(routes)('%s %s needs a token', async (method, path) => {
    await request(app.getHttpServer())[method](path).expect(401);
  });

  it.each(routes.slice(0, 5))(
    '%s %s refuses a platform token',
    async (method, path) => {
      await request(app.getHttpServer())
        [method](path)
        .set('Authorization', `Bearer ${await platformToken('admin')}`)
        .expect(401);
    },
  );

  it('rejects malformed ids before any permission lookup', async () => {
    const auth = `Bearer ${await userToken()}`;
    await request(app.getHttpServer())
      .get('/api/v1/businesses/not-a-uuid/terminals')
      .set('Authorization', auth)
      .expect(400);
    await request(app.getHttpServer())
      .patch(`${BASE.replace(BUSINESS_ID, 'nope')}/terminals/${TERMINAL_ID}`)
      .set('Authorization', auth)
      .send({ name: 'x' })
      .expect(400);
  });

  describe('PATCH /authentication/me validation', () => {
    it.each([
      {},
      { name: '' },
      { name: '   ' },
      { name: 'x'.repeat(101) },
      { name: 'ok', email: 'a@b.c' },
      { name: 5 },
    ])('rejects %j', async (body) => {
      await request(app.getHttpServer())
        .patch('/api/v1/authentication/me')
        .set('Authorization', `Bearer ${await userToken()}`)
        .send(body)
        .expect(400);
    });

    it('refuses a platform token', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/authentication/me')
        .set('Authorization', `Bearer ${await platformToken('admin')}`)
        .send({ name: 'Sam' })
        .expect(401);
    });
  });
});
