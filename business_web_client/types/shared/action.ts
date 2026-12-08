/** What every Server Action returns instead of throwing for expected failures. */
export type ActionResult<T = null> =
  | { ok: true; data: T }
  | {
      ok: false;
      /** HTTP status of the failed backend call; 0 means the API was unreachable, 400 a rejected input. */
      status: number;
      /** Backend validation text for 4xx answers (safe to show); empty for 5xx and network errors. */
      message: string;
    };
