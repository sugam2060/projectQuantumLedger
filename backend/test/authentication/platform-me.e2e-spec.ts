import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createOfflineApp } from '../common/helpers/create-offline-app';

/** GET /platform/user/me: authentication and header validation, before any database work. */
describe('GET /platform/user/me (e2e, no database)', () => {
  let app: INestApplication;
  let platformToken: Awaited<
    ReturnType<typeof createOfflineApp>
  >['platformToken'];
  let userToken: Awaited<ReturnType<typeof createOfflineApp>>['userToken'];
  const get = () =>
    request(app.getHttpServer()).get('/api/v1/platform/user/me');

  beforeAll(async () => {
    ({ app, platformToken, userToken } = await createOfflineApp());
  });

  afterAll(async () => {
    await app.close();
  });

  it('needs a token', async () => {
    await get().expect(401);
  });

  it('refuses a business token', async () => {
    await get()
      .set('Authorization', `Bearer ${await userToken()}`)
      .expect(401);
  });

  it.each(['yes', '1', 'TRUE', ''])(
    'rejects x-initial-load "%s" with 400 before touching the database',
    async (value) => {
      await get()
        .set('Authorization', `Bearer ${await platformToken('support')}`)
        .set('x-initial-load', value)
        .expect(400);
    },
  );
});
