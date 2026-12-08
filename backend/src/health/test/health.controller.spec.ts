import { jest } from '@jest/globals';
import { HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';
import { SKIP_THROTTLE_KEY } from '../../common/throttling/throttling.constants';
import { HealthController } from '../health.controller';
import type { HealthService } from '../health.service';

describe('HealthController', () => {
  const health = { readiness: jest.fn<HealthService['readiness']>() };
  const controller = new HealthController(health as unknown as HealthService);
  const response = () => {
    const status = jest.fn();
    return { status, res: { status } as unknown as Response };
  };

  it('is public and not throttled', () => {
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, HealthController)).toBe(true);
    expect(Reflect.getMetadata(SKIP_THROTTLE_KEY, HealthController)).toBe(true);
  });

  it('live answers without touching a dependency', () => {
    expect(controller.live()).toEqual({ status: 'ok' });
    expect(health.readiness).not.toHaveBeenCalled();
  });

  it('ready answers 200 when everything is up', async () => {
    const report = {
      status: 'ok' as const,
      checks: { database: 'up' as const, redis: 'up' as const },
    };
    health.readiness.mockResolvedValue(report);
    const { status, res } = response();
    await expect(controller.ready(res)).resolves.toEqual(report);
    expect(status).toHaveBeenCalledWith(HttpStatus.OK);
  });

  it('ready answers 503 when a dependency is down', async () => {
    const report = {
      status: 'error' as const,
      checks: { database: 'down' as const, redis: 'up' as const },
    };
    health.readiness.mockResolvedValue(report);
    const { status, res } = response();
    await expect(controller.ready(res)).resolves.toEqual(report);
    expect(status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
  });
});
