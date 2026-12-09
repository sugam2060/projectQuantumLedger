import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  BUSINESS_ID,
  createOfflineApp,
} from '../common/helpers/create-offline-app';

/**
 * Service-request, payment and pricing routes through the real guards and pipes,
 * without a database: authentication, platform permissions and input validation.
 * Data paths are in service-requests.db-spec.ts.
 */
describe('Service request routes (e2e, no database)', () => {
  let app: INestApplication;
  let platformToken: Awaited<
    ReturnType<typeof createOfflineApp>
  >['platformToken'];
  let userToken: Awaited<ReturnType<typeof createOfflineApp>>['userToken'];
  const ID = '00000000-0000-4000-8000-0000000000e1';
  const BASE = `/api/v1/businesses/${BUSINESS_ID}`;
  const PLATFORM = '/api/v1/platform';

  beforeAll(async () => {
    ({ app, platformToken, userToken } = await createOfflineApp());
  });

  afterAll(async () => {
    await app.close();
  });

  const businessRoutes = [
    ['get', `${BASE}/pricing`],
    ['post', `${BASE}/service-requests`],
    ['get', `${BASE}/service-requests`],
    ['get', `${BASE}/service-requests/${ID}`],
    ['post', `${BASE}/service-requests/${ID}/cancel`],
    ['post', `${BASE}/service-requests/${ID}/payments`],
    ['post', `${BASE}/service-requests/${ID}/payments/${ID}/verify`],
  ] as const;

  const platformRoutes = [
    ['get', `${PLATFORM}/service-requests`],
    ['get', `${PLATFORM}/service-requests/${ID}`],
    ['post', `${PLATFORM}/service-requests/${ID}/provision`],
    ['post', `${PLATFORM}/service-requests/${ID}/reject`],
    ['post', `${PLATFORM}/service-requests/${ID}/approve-revoke`],
    ['get', `${PLATFORM}/pricing`],
    ['put', `${PLATFORM}/pricing`],
  ] as const;

  it.each([...businessRoutes, ...platformRoutes])(
    '%s %s needs a token',
    async (method, path) => {
      await request(app.getHttpServer())[method](path).expect(401);
    },
  );

  it.each(businessRoutes)(
    'business route %s %s refuses platform staff',
    async (method, path) => {
      const token = await platformToken('admin');
      await request(app.getHttpServer())
        [method](path)
        .set('Authorization', `Bearer ${token}`)
        .set('x-client-type', 'web')
        .expect(401);
    },
  );

  it.each(platformRoutes)(
    'platform route %s %s refuses a business token',
    async (method, path) => {
      await request(app.getHttpServer())
        [method](path)
        .set('Authorization', `Bearer ${await userToken()}`)
        .expect(401);
    },
  );

  it('keeps review and price changes away from support staff', async () => {
    const token = await platformToken('support');
    const calls: Array<['post' | 'put', string, object?]> = [
      ['post', `${PLATFORM}/service-requests/${ID}/provision`],
      ['post', `${PLATFORM}/service-requests/${ID}/reject`],
      ['post', `${PLATFORM}/service-requests/${ID}/approve-revoke`],
      [
        'put',
        `${PLATFORM}/pricing`,
        { items: [{ item: 'branch', amountPaisa: 1 }] },
      ],
    ];
    for (const [method, path, body] of calls) {
      await request(app.getHttpServer())
        [method](path)
        .set('Authorization', `Bearer ${token}`)
        .set('x-client-type', 'web')
        .send(body)
        .expect(403);
    }
  });

  it('validates ids, filters, reject notes and the price body before any work', async () => {
    const token = await platformToken('admin');
    const send = (
      method: 'get' | 'post' | 'put',
      path: string,
      body?: object,
    ) =>
      request(app.getHttpServer())
        [method](path)
        .set('Authorization', `Bearer ${token}`)
        .set('x-client-type', 'web')
        .send(body);

    await send('get', `${PLATFORM}/service-requests/not-a-uuid`).expect(400);
    await send('get', `${PLATFORM}/service-requests?kind=nope`).expect(400);
    await send('get', `${PLATFORM}/service-requests?paid=maybe`).expect(400);
    await send('get', `${PLATFORM}/service-requests?limit=0`).expect(400);
    await send('post', `${PLATFORM}/service-requests/${ID}/reject`, {
      notes: 'no',
    }).expect(400);
    await send('post', `${PLATFORM}/service-requests/${ID}/reject`, {
      notes: 'fine notes',
      extra: true,
    }).expect(400);
    await send('put', `${PLATFORM}/pricing`, { items: [] }).expect(400);
    await send('put', `${PLATFORM}/pricing`, {
      items: [{ item: 'branch', amountPaisa: -5 }],
    }).expect(400);
    await send('put', `${PLATFORM}/pricing`, {
      items: [{ item: 'seat', amountPaisa: 5 }],
    }).expect(400);
  });

  it('no longer has the removed business and platform routes', async () => {
    const token = await platformToken('admin');
    await request(app.getHttpServer())
      .post(`${BASE}/terminals/${ID}/revoke`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
    await request(app.getHttpServer())
      .post(`${PLATFORM}/businesses/${BUSINESS_ID}/branches`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });
});
