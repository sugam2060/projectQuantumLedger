export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

/** Result of a Server Action: expected failures are returned, never thrown. */
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; message: string };

/** Keyset-paginated list: pass `nextCursor` back as `?cursor=` to get the next page. */
export type CursorPage<T> = {
  items: T[];
  nextCursor: string | null;
};
