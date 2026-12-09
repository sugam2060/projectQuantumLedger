import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export const PlatformMeHeaders = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<Request>();
    return { initialLoad: request.headers['x-initial-load'] };
  },
);
