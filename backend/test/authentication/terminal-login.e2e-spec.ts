import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createOfflineApp } from '../common/helpers/create-offline-app';

/** POST /authentication/terminal-login input handling, before any database work. */
describe('POST /authentication/terminal-login (e2e, no database)', () => {
  let app: INestApplication;
  const TERMINAL_ID = '00000000-0000-4000-8000-0000000000f1';
  const body = {
    email: 'cashier@fortis.test',
    password: 'correct-horse-battery',
    terminalId: TERMINAL_ID,
    deviceKey: 'k'.repeat(43),
  };
  const post = () =>
    request(app.getHttpServer()).post('/api/v1/authentication/terminal-login');

  beforeAll(async () => {
    ({ app } = await createOfflineApp());
  });

  afterAll(async () => {
    await app.close();
  });

  it('is public (a bad body is 400, not 401)', async () => {
    await post().set('x-client-type', 'desktop').send({}).expect(400);
  });

  it('requires a terminal client type', async () => {
    await post().send(body).expect(400);
    await post().set('x-client-type', 'web').send(body).expect(400);
    await post().set('x-client-type', 'laptop').send(body).expect(400);
  });

  it('requires a UUID terminalId in the body', async () => {
    const { terminalId: _terminalId, ...withoutTerminal } = body;
    await post()
      .set('x-client-type', 'desktop')
      .send(withoutTerminal)
      .expect(400);
    await post()
      .set('x-client-type', 'desktop')
      .send({ ...body, terminalId: 'terminal-1' })
      .expect(400);
  });

  it('requires a deviceKey (shape variants are covered by the DTO unit spec)', async () => {
    const { deviceKey: _deviceKey, ...withoutKey } = body;
    await post().set('x-client-type', 'desktop').send(withoutKey).expect(400);
  });

  it('rejects unknown properties', async () => {
    await post()
      .set('x-client-type', 'desktop')
      .send({ ...body, isOwner: true })
      .expect(400);
  });

  it('rejects a short password and a malformed email', async () => {
    await post()
      .set('x-client-type', 'desktop')
      .send({ ...body, password: 'short' })
      .expect(400);
    await post()
      .set('x-client-type', 'desktop')
      .send({ ...body, email: 'nope' })
      .expect(400);
  });
});
