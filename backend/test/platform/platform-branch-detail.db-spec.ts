import type { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import request from 'supertest';
import { TokenService } from '../../src/authentication/token.service';
import { EMAIL_QUEUE } from '../../src/jobs/email/types';
import { createTestApp } from '../common/helpers/create-test-app';
import {
  createBranch,
  createBusiness,
  createPlatformUser,
  createTerminal,
} from '../database/helpers/factories';
import { closePools, truncateAll } from '../database/helpers/test-db';

/** GET /platform/business/:business_id/:branch_id through the real stack. */
describe('GET /platform/business/:business_id/:branch_id (real database)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp((builder) =>
      builder
        .overrideProvider(getQueueToken(EMAIL_QUEUE))
        .useValue({ add: async () => undefined }),
    );
  });

  beforeEach(truncateAll);

  afterAll(async () => {
    await app.close();
    await closePools();
  });

  it.each(['admin', 'manager', 'support'] as const)(
    'returns the branch with its terminals, never the device key hash (%s)',
    async (role) => {
      const staff = await createPlatformUser({ role });
      const businessId = await createBusiness({ createdBy: staff.id });
      const branchId = await createBranch(businessId);
      await createTerminal(businessId, branchId);
      const { token } = await app.get(TokenService).signPlatformToken({
        sub: staff.id,
        platformUserId: staff.id,
        email: staff.email,
        isPlatform: true,
        isBootstrap: false,
        role,
      });

      const response = await request(app.getHttpServer())
        .get(`/api/v1/platform/business/${businessId}/${branchId}`)
        .set('Authorization', `Bearer ${token}`)
        .set('x-client-type', 'web')
        .expect(200);

      expect(response.body.terminalCounts.total).toBe(1);
      expect(response.body.terminals).toHaveLength(1);
      expect(response.body.terminals[0]).not.toHaveProperty('deviceKeyHash');
    },
  );
});
