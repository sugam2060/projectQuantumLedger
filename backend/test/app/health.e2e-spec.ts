import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { HealthRepository } from '../../src/health/health.repository';
import { RedisService } from '../../src/redis/redis.service';
import { createOfflineApp } from '../common/helpers/create-offline-app';

describe('Health routes (e2e)', () => {
  let app: INestApplication;
  const dependencies = { database: true, redis: true };

  beforeAll(async () => {
    ({ app } = await createOfflineApp((builder) =>
      builder
        .overrideProvider(HealthRepository)
        .useValue({
          ping: async () => {
            if (!dependencies.database) throw new Error('db down');
          },
        })
        .overrideProvider(RedisService)
        .useValue({
          ping: async () => {
            if (!dependencies.redis) throw new Error('redis down');
            return true;
          },
        }),
    ));
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    dependencies.database = true;
    dependencies.redis = true;
  });

  it('GET /health/live is public and does not need a token', async () => {
    const response = await request(app.getHttpServer()).get(
      '/api/v1/health/live',
    );
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers['x-ratelimit-limit']).toBeUndefined();
  });

  it('GET /health/ready is 200 when Postgres and Redis answer', async () => {
    const response = await request(app.getHttpServer()).get(
      '/api/v1/health/ready',
    );
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ok',
      checks: { database: 'up', redis: 'up' },
    });
  });

  it.each([
    ['database', { database: 'down', redis: 'up' }],
    ['redis', { database: 'up', redis: 'down' }],
  ] as const)(
    'GET /health/ready is 503 when %s is down',
    async (name, checks) => {
      dependencies[name] = false;
      const response = await request(app.getHttpServer()).get(
        '/api/v1/health/ready',
      );
      expect(response.status).toBe(503);
      expect(response.body).toEqual({ status: 'error', checks });
      expect(JSON.stringify(response.body)).not.toMatch(
        /down\b.*(db|redis) down/,
      );
    },
  );

  it('is never throttled', async () => {
    for (let i = 0; i < 5; i += 1) {
      await request(app.getHttpServer()).get('/api/v1/health/live').expect(200);
    }
  });
});
