import {
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { RedisService } from '../redis/redis.service';

const RESULT_TTL_SECONDS = 7 * 24 * 60 * 60;
const LOCK_TTL_SECONDS = 5 * 60;

/** A stored response to replay for a repeated Idempotency-Key. */
export type IdempotentReplay<T> = { kind: 'replay'; response: T };

/** The key is now reserved for this request; call `complete`, then always `release`. */
export type IdempotentReservation = {
  kind: 'reserved';
  redisKey: string;
  requestHash: string;
  reservation: string;
};

export type IdempotencyState<T> = IdempotentReplay<T> | IdempotentReservation;

/**
 * Redis-backed idempotency for the service request routes that create something
 * (the request itself, a payment attempt). Same contract as
 * `BusinessUpdateIdempotencyService`: `begin` replays the stored response or
 * reserves the key, the caller `complete`s after commit and always `release`s.
 * A repeated key with a different body is a 409.
 */
@Injectable()
export class ServiceRequestIdempotencyService {
  private readonly logger = new Logger(ServiceRequestIdempotencyService.name);

  constructor(private readonly redis: RedisService) {}

  async begin<T>(
    userId: string,
    operation: string,
    scope: string,
    idempotencyKey: string,
    body: unknown,
  ): Promise<IdempotencyState<T>> {
    const requestHash = createHash('sha256')
      .update(JSON.stringify({ scope, body }))
      .digest('hex');
    const keyHash = createHash('sha256').update(idempotencyKey).digest('hex');
    const redisKey = `idempotency:${userId}:${operation}:${scope}:${keyHash}`;

    const cached = await this.readResult<T>(redisKey, requestHash);
    if (cached) return { kind: 'replay', response: cached.response };

    const reservation = JSON.stringify({ requestHash, owner: randomUUID() });
    let reserved: boolean;
    try {
      reserved = await this.redis.setIfAbsent(
        `${redisKey}:lock`,
        reservation,
        LOCK_TTL_SECONDS,
      );
    } catch {
      throw new ServiceUnavailableException(
        'Idempotency service is unavailable',
      );
    }
    if (!reserved) {
      const replay = await this.readResult<T>(redisKey, requestHash);
      if (replay) return { kind: 'replay', response: replay.response };
      throw new ConflictException(
        'A request with this Idempotency-Key is in progress',
      );
    }
    return { kind: 'reserved', redisKey, requestHash, reservation };
  }

  async complete(
    context: IdempotentReservation,
    response: unknown,
  ): Promise<void> {
    try {
      await this.redis.set(
        `${context.redisKey}:result`,
        JSON.stringify({ requestHash: context.requestHash, response }),
        RESULT_TTL_SECONDS,
      );
    } catch {
      this.logger.warn(
        'Operation committed but its idempotency result could not be cached',
      );
    }
  }

  async release(context: IdempotentReservation): Promise<void> {
    try {
      await this.redis.compareAndDelete(
        `${context.redisKey}:lock`,
        context.reservation,
      );
    } catch {
      this.logger.warn('Could not release an idempotency lock');
    }
  }

  private async readResult<T>(
    redisKey: string,
    requestHash: string,
  ): Promise<{ response: T } | null> {
    let value: string | null;
    try {
      value = await this.redis.get(`${redisKey}:result`);
    } catch {
      throw new ServiceUnavailableException(
        'Idempotency service is unavailable',
      );
    }
    if (!value) return null;
    const entry = JSON.parse(value) as { requestHash: string; response: T };
    if (entry.requestHash !== requestHash) {
      throw new ConflictException(
        'Idempotency-Key was already used with a different request',
      );
    }
    return { response: entry.response };
  }
}
