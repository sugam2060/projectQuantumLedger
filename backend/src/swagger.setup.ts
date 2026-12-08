import type { INestApplication } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { appConfig } from './config';

export const SWAGGER_PATH = 'docs';

/**
 * Serves Swagger UI at `/docs` and the OpenAPI JSON at `/docs-json` (outside the `/api/v1`
 * prefix). Only `main.ts` calls this, so e2e tests and the route baseline are unaffected.
 * Returns false when disabled (`SWAGGER_ENABLED`, default off in production).
 */
export function setupSwagger(app: INestApplication): boolean {
  const { swaggerEnabled } = app.get<ConfigType<typeof appConfig>>(
    appConfig.KEY,
  );
  if (!swaggerEnabled) {
    return false;
  }

  const document = new DocumentBuilder()
    .setTitle('Fortis POS API')
    .setDescription(
      'Billing, inventory and staff management API. Sign in via /authentication/login (or /platform/...) and authorize with the returned access token.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addSecurityRequirements('bearer')
    .build();

  SwaggerModule.setup(
    SWAGGER_PATH,
    app,
    () => SwaggerModule.createDocument(app, document),
    { swaggerOptions: { persistAuthorization: true } },
  );
  return true;
}
