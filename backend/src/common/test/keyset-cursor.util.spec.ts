import { BadRequestException } from '@nestjs/common';
import {
  decodeKeysetCursor,
  encodeKeysetCursor,
  pageOf,
} from '../utils/keyset-cursor.util';

const ID = '00000000-0000-4000-8000-000000000001';
const AT = new Date('2026-01-02T03:04:05.678Z');

describe('keyset cursor', () => {
  it('round-trips under the same scope', () => {
    const scope = { list: 'x', status: 'active' };
    const cursor = encodeKeysetCursor({ createdAt: AT, id: ID }, scope);
    expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeKeysetCursor(cursor, scope)).toEqual({
      createdAt: AT,
      id: ID,
    });
  });

  it('rejects a cursor replayed under other filters', () => {
    const cursor = encodeKeysetCursor({ createdAt: AT, id: ID }, { s: 'a' });
    expect(() => decodeKeysetCursor(cursor, { s: 'b' })).toThrow(
      BadRequestException,
    );
  });

  it.each([
    ['not base64 json', '!!!'],
    ['wrong shape', Buffer.from('{"version":2}').toString('base64url')],
    [
      'bad id',
      Buffer.from(
        JSON.stringify({ version: 1, createdAt: AT.toISOString(), id: 'x' }),
      ).toString('base64url'),
    ],
  ])('rejects %s', (_name, value) => {
    expect(() => decodeKeysetCursor(value, {})).toThrow(BadRequestException);
  });

  describe('pageOf', () => {
    const row = (n: number) => ({
      id: `00000000-0000-4000-8000-00000000000${n}`,
      createdAt: new Date(AT.getTime() - n),
    });

    it('returns no cursor on the last page', () => {
      expect(pageOf([row(1), row(2)], 2, {})).toEqual({
        items: [row(1), row(2)],
        nextCursor: null,
      });
    });

    it('trims the extra row and points the cursor at the last kept row', () => {
      const page = pageOf([row(1), row(2), row(3)], 2, { a: 1 });
      expect(page.items).toHaveLength(2);
      expect(decodeKeysetCursor(page.nextCursor ?? '', { a: 1 })).toEqual(
        row(2),
      );
    });
  });
});
