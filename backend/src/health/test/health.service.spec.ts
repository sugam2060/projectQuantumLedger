import { jest } from '@jest/globals';
import type { RedisService } from '../../redis/redis.service';
import { HealthRepository } from '../health.repository';
import { HealthService } from '../health.service';

describe('HealthService.readiness', () => {
  const repository = { ping: jest.fn<() => Promise<void>>() };
  const redis = { ping: jest.fn<() => Promise<boolean>>() };
  const service = new HealthService(
    repository as unknown as HealthRepository,
    redis as unknown as RedisService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('is ok when both dependencies answer', async () => {
    repository.ping.mockResolvedValue(undefined);
    redis.ping.mockResolvedValue(true);
    await expect(service.readiness()).resolves.toEqual({
      status: 'ok',
      checks: { database: 'up', redis: 'up' },
    });
  });

  it('reports the database down without hiding redis', async () => {
    repository.ping.mockRejectedValue(new Error('connection refused'));
    redis.ping.mockResolvedValue(true);
    await expect(service.readiness()).resolves.toEqual({
      status: 'error',
      checks: { database: 'down', redis: 'up' },
    });
  });

  it('reports redis down when it throws or does not answer PONG', async () => {
    repository.ping.mockResolvedValue(undefined);
    redis.ping.mockRejectedValue(new Error('ECONNRESET'));
    await expect(service.readiness()).resolves.toMatchObject({
      status: 'error',
      checks: { database: 'up', redis: 'down' },
    });
    redis.ping.mockResolvedValue(false);
    await expect(service.readiness()).resolves.toMatchObject({
      checks: { redis: 'down' },
    });
  });

  it('reports a hung dependency down after the timeout', async () => {
    jest.useFakeTimers();
    try {
      repository.ping.mockReturnValue(new Promise(() => undefined));
      redis.ping.mockResolvedValue(true);
      const pending = service.readiness();
      await jest.advanceTimersByTimeAsync(2_001);
      await expect(pending).resolves.toMatchObject({
        status: 'error',
        checks: { database: 'down', redis: 'up' },
      });
    } finally {
      jest.useRealTimers();
    }
  });
});
