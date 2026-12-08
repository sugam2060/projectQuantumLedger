import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { setupSwagger } from '../../src/swagger.setup';
import { createOfflineApp } from '../common/helpers/create-offline-app';

describe('Swagger docs (offline)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    ({ app } = await createOfflineApp());
    expect(setupSwagger(app)).toBe(true);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves Swagger UI at /docs', async () => {
    const res = await request(app.getHttpServer()).get('/docs').expect(200);
    expect(res.text).toContain('swagger-ui');
  });

  it('serves an OpenAPI document with the API routes and bearer auth', async () => {
    const res = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    const doc = res.body as {
      openapi: string;
      paths: Record<string, unknown>;
      components: { securitySchemes: Record<string, unknown> };
    };
    expect(doc.openapi).toMatch(/^3\./);
    expect(Object.keys(doc.paths).length).toBeGreaterThan(0);
    expect(Object.keys(doc.paths).every((p) => p.startsWith('/api/v1'))).toBe(
      true,
    );
    expect(doc.components.securitySchemes).toHaveProperty('bearer');
  });
});
