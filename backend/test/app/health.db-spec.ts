import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../common/helpers/create-test-app';
import { closePools } from '../database/helpers/test-db';

describe('health probes (real Postgres and Redis)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
    await closePools();
  });

  it('reports ready when both dependencies answer', async () => {
    const response = await request(app.getHttpServer()).get(
      '/api/v1/health/ready',
    );
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ok',
      checks: { database: 'up', redis: 'up' },
    });
  });

  it('reports live', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/health/live')
      .expect(200, { status: 'ok' });
  });
});
