import { ForbiddenException } from '@nestjs/common';
import { PERMISSION_DENIED } from '../../authorization';
import type { RequestSession } from '../../database/database.types';

/** A business user's request context inside one business. */
export type BusinessUserSession = RequestSession & {
  userId: string;
  businessId: string;
};

/** The session for a business user acting inside `businessId`; platform tokens are refused. */
export function businessSession(
  user: RequestSession,
  businessId: string,
): BusinessUserSession {
  if (!user.userId || user.isPlatform === true) {
    throw new ForbiddenException(PERMISSION_DENIED);
  }
  return { userId: user.userId, businessId };
}
