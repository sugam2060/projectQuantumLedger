"use client";

import { useRef } from "react";
import { ApiError } from "@/api/errors";

/**
 * One Idempotency-Key per logical attempt. The key is reused only when the previous attempt ended in an
 * unknown state (network failure or 5xx) with an identical payload, so the backend replays the stored
 * result instead of creating a duplicate. Any definite answer (success or 4xx) discards the key.
 */
export function useIdempotencyKey() {
  const unresolved = useRef<{ signature: string; key: string } | null>(null);
  return {
    keyFor(payload: unknown): string {
      const signature = JSON.stringify(payload);
      if (unresolved.current?.signature === signature) return unresolved.current.key;
      const key = crypto.randomUUID();
      unresolved.current = { signature, key };
      return key;
    },
    settle(error?: Error) {
      if (error instanceof ApiError && (error.status === 0 || error.status >= 500)) return;
      if (error !== undefined && !(error instanceof ApiError)) return;
      unresolved.current = null;
    },
  };
}
