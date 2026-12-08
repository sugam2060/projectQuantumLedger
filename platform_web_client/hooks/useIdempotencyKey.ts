"use client";

import { useCallback, useState } from "react";

/**
 * One idempotency key per "attempt". Reuse it for retries of the same submission (the backend then
 * replays the saved response instead of repeating the write) and call `rotate()` once it succeeded.
 */
export function useIdempotencyKey() {
  const [key, setKey] = useState(() => crypto.randomUUID());
  const rotate = useCallback(() => setKey(crypto.randomUUID()), []);
  return { key, rotate };
}
