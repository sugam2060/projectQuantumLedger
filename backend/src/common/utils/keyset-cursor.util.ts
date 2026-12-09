import { BadRequestException } from '@nestjs/common';
import { createHash } from 'node:crypto';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Keyset position: the last row of the previous page (newest-first lists). */
export type KeysetCursor = { createdAt: Date; id: string };

/** Hash of the list filters, so a cursor cannot be replayed under other filters. */
function scopeHash(scope: unknown): string {
  return createHash('sha256').update(JSON.stringify(scope)).digest('hex');
}

/** Encodes an opaque base64url cursor bound to `scope` (the list filters). */
export function encodeKeysetCursor(
  cursor: KeysetCursor,
  scope: unknown,
): string {
  return Buffer.from(
    JSON.stringify({
      version: 1,
      createdAt: cursor.createdAt.toISOString(),
      id: cursor.id,
      scope: scopeHash(scope),
    }),
  ).toString('base64url');
}

/** Decodes a cursor; 400 when malformed or issued for different filters. */
export function decodeKeysetCursor(
  value: string,
  scope: unknown,
): KeysetCursor {
  try {
    const payload = JSON.parse(
      Buffer.from(value, 'base64url').toString('utf8'),
    ) as {
      version?: unknown;
      createdAt?: unknown;
      id?: unknown;
      scope?: unknown;
    };
    if (
      payload.version !== 1 ||
      typeof payload.createdAt !== 'string' ||
      typeof payload.id !== 'string' ||
      !UUID_PATTERN.test(payload.id) ||
      payload.scope !== scopeHash(scope)
    ) {
      throw new Error('Invalid cursor payload');
    }
    const createdAt = new Date(payload.createdAt);
    if (
      Number.isNaN(createdAt.getTime()) ||
      createdAt.toISOString() !== payload.createdAt
    ) {
      throw new Error('Invalid cursor timestamp');
    }
    return { createdAt, id: payload.id };
  } catch {
    throw new BadRequestException('Invalid or out-of-scope pagination cursor');
  }
}

/**
 * Splits the `limit + 1` rows a keyset query fetched into the page and the cursor
 * of the next page (null on the last page).
 */
export function pageOf<T extends KeysetCursor>(
  rows: readonly T[],
  limit: number,
  scope: unknown,
): { items: T[]; nextCursor: string | null } {
  const items = rows.slice(0, limit);
  const last = items[items.length - 1];
  return {
    items,
    nextCursor:
      rows.length > limit && last
        ? encodeKeysetCursor({ createdAt: last.createdAt, id: last.id }, scope)
        : null,
  };
}
