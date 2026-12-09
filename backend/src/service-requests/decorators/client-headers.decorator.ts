import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/**
 * `x-client-type` and `Idempotency-Key` of the request; validated against the
 * header DTO named in the handler parameter's type (global ValidationPipe).
 */
export const ClientHeaders = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<Request>();
    const idempotencyKey = request.headers['idempotency-key'];
    // Only present when sent: routes that take no key must not see the property
    // (the whitelist validation rejects unknown properties, even undefined ones).
    return {
      clientType: request.headers['x-client-type'],
      ...(idempotencyKey === undefined ? {} : { idempotencyKey }),
    };
  },
);
