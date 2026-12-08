import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import { HealthRepository } from './health.repository';
import type { DependencyState, ReadinessReport } from './types';

/** A probe must answer well inside a typical 5 s orchestrator timeout. */
export const DEPENDENCY_TIMEOUT_MS = 2_000;

/** Liveness is the process answering; readiness is Postgres and Redis answering. */
@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(
    private readonly repository: HealthRepository,
    private readonly redis: RedisService,
  ) {}

  async readiness(): Promise<ReadinessReport> {
    const [database, redis] = await Promise.all([
      this.check('database', () => this.repository.ping()),
      this.check('redis', async () => {
        if (!(await this.redis.ping())) throw new Error('No PONG');
      }),
    ]);
    return {
      status: database === 'up' && redis === 'up' ? 'ok' : 'error',
      checks: { database, redis },
    };
  }

  private async check(
    name: string,
    probe: () => Promise<void>,
  ): Promise<DependencyState> {
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        probe(),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(
            () =>
              reject(new Error(`timed out after ${DEPENDENCY_TIMEOUT_MS} ms`)),
            DEPENDENCY_TIMEOUT_MS,
          );
        }),
      ]);
      return 'up';
    } catch (error) {
      this.logger.warn(
        `Readiness: ${name} is down (${error instanceof Error ? error.message : String(error)})`,
      );
      return 'down';
    } finally {
      clearTimeout(timer);
    }
  }
}
