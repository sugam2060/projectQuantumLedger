import { getQueueToken } from '@nestjs/bullmq';
import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import { AppModule } from '../../../src/app.module';
import { configureApp } from '../../../src/app.setup';
import { TokenService } from '../../../src/authentication/token.service';
import { EMAIL_QUEUE } from '../../../src/jobs/email/types';
import { REDIS_CLIENT } from '../../../src/redis/redis.constants';

export const STAFF_ID = '00000000-0000-4000-8000-0000000000a1';
export const USER_ID = '00000000-0000-4000-8000-0000000000b1';
export const BUSINESS_ID = '00000000-0000-4000-8000-0000000000c1';

/**
 * The real AppModule and HTTP pipeline with Redis and the mail queue stubbed and
 * no database traffic expected: for e2e checks of what happens before a service
 * runs (authentication, platform permissions, validation). `override` swaps further
 * providers.
 */
export async function createOfflineApp(
  override: (builder: TestingModuleBuilder) => TestingModuleBuilder = (b) => b,
): Promise<{
  app: INestApplication;
  platformToken: (role: 'admin' | 'manager' | 'support') => Promise<string>;
  userToken: () => Promise<string>;
}> {
  const moduleRef = await override(
    Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(REDIS_CLIENT)
      .useValue({ quit: async () => 'OK' })
      .overrideProvider(getQueueToken(EMAIL_QUEUE))
      .useValue({ add: async () => undefined }),
  ).compile();
  const app = configureApp(moduleRef.createNestApplication());
  await app.init();
  const tokens = app.get(TokenService);
  return {
    app,
    platformToken: async (role) =>
      (
        await tokens.signPlatformToken({
          sub: STAFF_ID,
          platformUserId: STAFF_ID,
          email: 'staff@fortis.test',
          isPlatform: true,
          isBootstrap: false,
          role,
        })
      ).token,
    userToken: async () =>
      (
        await tokens.signUserToken({
          sub: USER_ID,
          email: 'user@fortis.test',
          name: 'User',
          businessId: BUSINESS_ID,
          isOwner: false,
        })
      ).token,
  };
}
